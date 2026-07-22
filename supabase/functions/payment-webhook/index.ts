import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ── Fonction utilitaire pour envoyer une notification
async function notifyUser(userId: string, title: string, body: string) {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SERVICE_ROLE_KEY")!; // Utilise la clé correcte

    await fetch(`${supabaseUrl}/functions/v1/send-notification`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({ userId, title, body }),
    });
  } catch (error) {
    console.error("⚠️ Échec de l'envoi de la notification webhook :", error);
  }
}

Deno.serve(async (req: Request) => {
  try {
    // 1. Vérification Signature FedaPay
    const signature = req.headers.get("x-fedapay-signature") || "";
    const webhookSecret = Deno.env.get("FEDAPAY_WEBHOOK_SECRET") || "";
    const body = await req.text();

    const encoder = new TextEncoder();
    const keyData = encoder.encode(webhookSecret);
    const messageData = encoder.encode(body);
    const cryptoKey = await crypto.subtle.importKey(
      "raw", keyData, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
    );
    const signatureBuffer = await crypto.subtle.sign("HMAC", cryptoKey, messageData);
    const computedSignature = Array.from(new Uint8Array(signatureBuffer))
      .map(b => b.toString(16).padStart(2, "0"))
      .join("");

    if (computedSignature !== signature) {
      console.error("❌ Signature webhook invalide");
      return new Response("Signature invalide", { status: 403 });
    }

    // 2. Parser le payload
    const payload = JSON.parse(body);
    if (payload.name !== "transaction.approved") {
      return new Response("Événement ignoré", { status: 200 });
    }

    const transaction = payload.entity;
    const blakrockTxId = transaction?.metadata?.blakrock_transaction_id;
    if (!blakrockTxId) return new Response("Metadata manquante", { status: 400 });

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // 3. Récupérer notre transaction (Idempotence)
    const { data: existingTx, error: fetchError } = await supabaseAdmin
      .from("transactions")
      .select("*, profiles!inner(full_name)") // Jointure pour avoir le nom pour la notif
      .eq("provider_transaction_id", blakrockTxId)
      .single();

    if (fetchError || !existingTx || existingTx.status === "completed") {
      return new Response("Déjà traité ou introuvable", { status: 200 });
    }

    // 4. Vérification du montant
    const montantAttendu = Number(existingTx.amount);
    const montantRecu = Number(transaction.amount);
    if (montantRecu !== montantAttendu) {
      console.error(`❌ Montant incohérent: attendu ${montantAttendu}, reçu ${montantRecu}`);
      await supabaseAdmin.from("transactions").update({ status: "failed" }).eq("id", existingTx.id);
      return new Response("Montant incohérent", { status: 400 });
    }

    // 5. Marquer la transaction comme complétée
    // NOTE: Le trigger de base de données mettra AUTOMATIQUEMENT à jour le solde via la vue user_balances
    await supabaseAdmin
      .from("transactions")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("id", existingTx.id);

    // ══════════════════════════════════════════════════════════════
    // 6. TRAITEMENT SELON LE TYPE + NOTIFICATIONS
    // ══════════════════════════════════════════════════════════════

    if (existingTx.type === "deposit") {
      console.log("🔄 Traitement DÉPÔT...");
      
      // ✅ NOTIFICATION DÉPÔT
      await notifyUser(
        existingTx.user_id,
        "✅ Dépôt confirmé !",
        `Votre dépôt de ${montantAttendu} ${existingTx.currency} a été crédité avec succès sur votre compte.`
      );
      console.log("✅ Solde mis à jour automatiquement par le trigger et notification envoyée.");

    } else if (existingTx.type === "share_purchase" && existingTx.fund_share_id) {
      console.log("🔄 Traitement ACHAT DE PACK...");
      
      // ✅ CORRECTION : Utiliser 'tarif_plans' et 'price' au lieu de 'fund_shares' et 'unit_price'
      const { data: pack, error: packError } = await supabaseAdmin
        .from("tarif_plans")
        .select("price, cycle_jours, nom, barils")
        .eq("id", existingTx.fund_share_id)
        .single();

      if (packError || !pack) {
        console.error("❌ Pack introuvable");
        return new Response("Pack introuvable", { status: 400 });
      }

      const unitsAchetees = pack.barils || (montantAttendu / Number(pack.price));
      const cycleJours = Number(pack.cycle_jours || 30);
      const dateExpiration = new Date(Date.now() + cycleJours * 24 * 60 * 60 * 1000).toISOString();

      console.log(`Barils: ${unitsAchetees}, Cycle: ${cycleJours}j, Expire le: ${dateExpiration}`);

      const { data: existingInv } = await supabaseAdmin
        .from("investments")
        .select("*")
        .eq("user_id", existingTx.user_id)
        .eq("fund_share_id", existingTx.fund_share_id)
        .maybeSingle();

      if (existingInv) {
        await supabaseAdmin
          .from("investments")
          .update({ 
            units_held: Number(existingInv.units_held) + unitsAchetees,
            date_fin: dateExpiration,
            statut: 'actif'
          })
          .eq("id", existingInv.id);
      } else {
        await supabaseAdmin.from("investments").insert({
          user_id: existingTx.user_id,
          fund_share_id: existingTx.fund_share_id,
          units_held: unitsAchetees,
          average_purchase_price: pack.price / unitsAchetees,
          date_debut: new Date().toISOString(),
          date_fin: dateExpiration,
          statut: 'actif'
        });
      }

      // ✅ NOTIFICATION ACHAT DE PACK
      await notifyUser(
        existingTx.user_id,
        "🎉 Achat confirmé !",
        `Votre achat du pack "${pack.nom}" pour ${montantAttendu} ${existingTx.currency} a été validé. Vos barils sont ajoutés !`
      );
      console.log("✅ Investment mis à jour et notification envoyée.");
    }

    return new Response("OK", { status: 200 });

  } catch (error: any) {
    console.error("❌ Erreur webhook:", error);
    return new Response("Erreur traitée", { status: 200 }); // Retourne 200 pour que FedaPay arrête de réessayer
  }
});
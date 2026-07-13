import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
      .select("*")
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
    await supabaseAdmin
      .from("transactions")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("id", existingTx.id);

    // ══════════════════════════════════════════════════════════════
    // 6. TRAITEMENT SELON LE TYPE
    // ══════════════════════════════════════════════════════════════

    if (existingTx.type === "deposit") {
      console.log("🔄 Traitement DÉPÔT...");
      const { data: currentBalance } = await supabaseAdmin
        .from("user_balances")
        .select("balance")
        .eq("user_id", existingTx.user_id)
        .maybeSingle();

      const newBalance = (currentBalance?.balance || 0) + montantAttendu;
      await supabaseAdmin
        .from("user_balances")
        .upsert({ user_id: existingTx.user_id, balance: newBalance });
      console.log("✅ Solde crédité:", newBalance);

    } 
    else if (existingTx.type === "share_purchase" && existingTx.fund_share_id) {
      console.log("🔄 Traitement ACHAT DE PACK...");
      
      // Récupérer les infos du pack (prix et durée du cycle)
      const { data: fundShare } = await supabaseAdmin
        .from("fund_shares")
        .select("unit_price, cycle_jours")
        .eq("id", existingTx.fund_share_id)
        .single();

      if (!fundShare) {
        console.error("❌ Fund share introuvable");
        return new Response("Fund share introuvable", { status: 400 });
      }

      const unitsAchetees = montantAttendu / Number(fundShare.unit_price);
      const cycleJours = Number(fundShare.cycle_jours || 30);

      // ⚠️ CALCUL DE LA DATE D'EXPIRATION FIGÉE À L'ACHAT
      const dateDebut = new Date().toISOString();
      const dateExpiration = new Date(Date.now() + cycleJours * 24 * 60 * 60 * 1000).toISOString();

      console.log(`Barils: ${unitsAchetees}, Cycle: ${cycleJours}j, Expire le: ${dateExpiration}`);

      // Vérifier si l'utilisateur a déjà ce pack
      const { data: existingInv } = await supabaseAdmin
        .from("investments")
        .select("*")
        .eq("user_id", existingTx.user_id)
        .eq("fund_share_id", existingTx.fund_share_id)
        .maybeSingle();

      if (existingInv) {
        // Mise à jour si le pack existe déjà
        await supabaseAdmin
          .from("investments")
          .update({ 
            units_held: Number(existingInv.units_held) + unitsAchetees,
            date_fin: dateExpiration, // On repousse la date d'expiration
            statut: 'actif'
          })
          .eq("id", existingInv.id);
      } else {
        // Création d'un nouveau pack
        await supabaseAdmin.from("investments").insert({
          user_id: existingTx.user_id,
          fund_share_id: existingTx.fund_share_id,
          units_held: unitsAchetees,
          average_purchase_price: fundShare.unit_price,
          date_debut: dateDebut,
          date_fin: dateExpiration, // DATE D'EXPIRATION FIGÉE
          statut: 'actif'
        });
      }
      console.log("✅ Investment mis à jour/créé avec date d'expiration");
    }

    return new Response("OK", { status: 200 });

  } catch (error) {
    console.error("❌ Erreur webhook:", error);
    return new Response("Erreur traitée", { status: 200 });
  }
});
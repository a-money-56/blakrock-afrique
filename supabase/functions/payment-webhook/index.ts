// ============================================================
// EDGE FUNCTION : payment-webhook (FedaPay)
// ============================================================
// Rôle : reçoit les notifications FedaPay quand un paiement
// change de statut. Valide la signature, met à jour la BDD.
// ============================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  try {
    // ── 1. Vérifier la signature FedaPay
    const signature = req.headers.get("x-fedapay-signature") || "";
    const webhookSecret = Deno.env.get("FEDAPAY_WEBHOOK_SECRET") || "";
    const body = await req.text();

    // Calcul de la signature HMAC-SHA256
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
      console.error("Signature webhook invalide");
      return new Response("Signature invalide", { status: 403 });
    }

    // ── 2. Parser le body
    const payload = JSON.parse(body);
    const event = payload.name;
    const transaction = payload.entity;

    // On ne traite que les paiements approuvés
    if (event !== "transaction.approved") {
      return new Response("Événement ignoré", { status: 200 });
    }

    // ── 3. Récupérer notre transaction_id depuis les métadonnées
    const blakrockTransactionId = transaction?.metadata?.blakrock_transaction_id;
    if (!blakrockTransactionId) {
      console.error("blakrock_transaction_id manquant dans metadata");
      return new Response("Metadata manquante", { status: 400 });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // ── 4. Récupérer notre transaction en BDD
    const { data: existingTx, error: fetchError } = await supabaseAdmin
      .from("transactions")
      .select("*")
      .eq("provider_transaction_id", blakrockTransactionId)
      .single();

    if (fetchError || !existingTx) {
      console.error("Transaction introuvable:", blakrockTransactionId);
      return new Response("Transaction introuvable", { status: 404 });
    }

    // ── 5. Idempotence : ne pas traiter deux fois
    if (existingTx.status === "completed") {
      return new Response("Déjà traité", { status: 200 });
    }

    // ── 6. Vérifier le montant
    const montantAttendu = Number(existingTx.amount);
    const montantRecu = Number(transaction.amount);
    if (montantRecu !== montantAttendu) {
      console.error(`Montant incohérent: attendu ${montantAttendu}, reçu ${montantRecu}`);
      await supabaseAdmin.from("transactions").update({ status: "failed" }).eq("id", existingTx.id);
      return new Response("Montant incohérent", { status: 400 });
    }

    // ── 7. Marquer la transaction comme complétée
    await supabaseAdmin
      .from("transactions")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("id", existingTx.id);

    // ── 8. Si c'est un achat de barils, mettre à jour investments
    if (existingTx.type === "share_purchase" && existingTx.fund_share_id) {
      const { data: fundShare } = await supabaseAdmin
        .from("fund_shares")
        .select("unit_price")
        .eq("id", existingTx.fund_share_id)
        .single();

      const unitsAchetees = fundShare ? montantAttendu / Number(fundShare.unit_price) : 0;

      const { data: existingInv } = await supabaseAdmin
        .from("investments")
        .select("*")
        .eq("user_id", existingTx.user_id)
        .eq("fund_share_id", existingTx.fund_share_id)
        .maybeSingle();

      if (existingInv) {
        await supabaseAdmin
          .from("investments")
          .update({ units_held: Number(existingInv.units_held) + unitsAchetees })
          .eq("id", existingInv.id);
      } else {
        await supabaseAdmin.from("investments").insert({
          user_id: existingTx.user_id,
          fund_share_id: existingTx.fund_share_id,
          units_held: unitsAchetees,
          average_purchase_price: fundShare?.unit_price || 200,
        });
      }

      // Mettre à jour le total vendu
      await supabaseAdmin.rpc("increment_units_sold", {
        p_fund_share_id: existingTx.fund_share_id,
        p_units: unitsAchetees,
      });
    }

    console.log(`Transaction ${blakrockTransactionId} traitée avec succès`);
    return new Response("OK", { status: 200 });

  } catch (error) {
    console.error("Erreur inattendue webhook:", error);
    return new Response("Erreur traitée", { status: 200 });
  }
});
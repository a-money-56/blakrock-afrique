import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Fonction utilitaire pour envoyer une notification
async function notifyUser(userId: string, title: string, body: string) {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SERVICE_ROLE_KEY")!;
    await fetch(`${supabaseUrl}/functions/v1/send-notification`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${serviceRoleKey}` },
      body: JSON.stringify({ userId, title, body }),
    });
  } catch (error) {
    console.error("⚠️ Échec de l'envoi de la notification :", error);
  }
}

Deno.serve(async (req: Request) => {
  try {
    // 1. Parser le payload du webhook
    const body = await req.text();
    let payload;
    try {
      payload = JSON.parse(body);
    } catch (e) {
      return new Response("Invalid JSON", { status: 400 });
    }

    const { merchant_transaction_id, notify_token } = payload;
    if (!merchant_transaction_id || !notify_token) {
      return new Response("Missing data", { status: 400 });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // 2. Récupérer la transaction en base de données
    const { data: tx, error: fetchError } = await supabaseAdmin
      .from("transactions")
      .select("*")
      .eq("provider_transaction_id", merchant_transaction_id)
      .single();

    if (fetchError || !tx) {
      return new Response("Transaction not found", { status: 200 }); // 200 pour éviter les retries inutiles de CinetPay
    }

    // Idempotence : si déjà complété, on arrête ici et on dit OK
    if (tx.status === "completed") {
      return new Response("Already processed", { status: 200 });
    }

    // 3. 🛡️ VÉRIFICATION DE SÉCURITÉ 1 : Vérifier le notify_token
    if (tx.notify_token !== notify_token) {
      console.error("❌ Webhook rejeté : notify_token invalide pour", merchant_transaction_id);
      return new Response("Invalid token", { status: 403 });
    }

    // 4. 🛡️ VÉRIFICATION DE SÉCURITÉ 2 : Interroger l'API pour le statut canonique (Règle d'or CinetPay)
    const baseUrl = Deno.env.get("CINETPAY_BASE_URL")!;
    const apiKey = Deno.env.get("CINETPAY_API_KEY")!;
    const apiPassword = Deno.env.get("CINETPAY_API_PASSWORD")!;

    const loginRes = await fetch(`${baseUrl}/v1/oauth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: apiKey, api_password: apiPassword }),
    });
    const loginData = await loginRes.json();
    
    if (loginRes.ok && loginData.code === 200) {
      const statusRes = await fetch(`${baseUrl}/v1/payment/${merchant_transaction_id}`, {
        method: "GET",
        headers: { "Authorization": `Bearer ${loginData.access_token}` },
      });
      const statusData = await statusRes.json();

      // CinetPay retourne "SUCCESS" en statut quand c'est bon
      if (statusData.status === "SUCCESS") {
        // 5. Marquer comme complété (Le trigger DB gérera automatiquement le solde)
        await supabaseAdmin
          .from("transactions")
          .update({ status: "completed", completed_at: new Date().toISOString() })
          .eq("id", tx.id);

        // 6. Déclencher la notification push
        await notifyUser(
          tx.user_id,
          "✅ Paiement confirmé !",
          `Votre transaction de ${tx.amount} ${tx.currency} a été validée avec succès via CinetPay.`
        );

        console.log("✅ Transaction validée et notification envoyée pour:", merchant_transaction_id);
        return new Response("OK", { status: 200 });
        
      } else {
        console.log(`ℹ️ Statut CinetPay pour ${merchant_transaction_id} : ${statusData.status}`);
        // Si c'est FAILED, on met à jour le statut pour arrêter les retries
        if (statusData.status === "FAILED") {
           await supabaseAdmin.from("transactions").update({ status: "failed" }).eq("id", tx.id);
        }
        return new Response("Status not success", { status: 200 });
      }
    }

    return new Response("Auth failed", { status: 500 });

  } catch (error: any) {
    console.error("❌ Erreur critique webhook CinetPay:", error);
    // On retourne 200 pour que CinetPay n'essaie pas indéfiniment en cas de bug de notre code
    return new Response("Error handled", { status: 200 }); 
  }
});
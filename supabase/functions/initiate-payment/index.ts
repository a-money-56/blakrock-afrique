// ============================================================
// EDGE FUNCTION : initiate-payment (FedaPay)
// ============================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { amount, currency = "XOF", fund_share_id, description = "Investissement BlakRock" } = await req.json();

    if (!amount || amount <= 0) {
      return new Response(JSON.stringify({ error: "Montant invalide" }), { status: 400, headers: corsHeaders });
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Non authentifié" }), { status: 401, headers: corsHeaders });
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      console.error("Erreur auth getUser:", userError?.message);
      return new Response(JSON.stringify({ error: "Session invalide" }), { status: 401, headers: corsHeaders });
    }

    console.log("Utilisateur authentifié:", user.id);

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: profil } = await supabaseAdmin
      .from("profiles")
      .select("full_name, phone_number")
      .eq("id", user.id)
      .single();

    console.log("Profil récupéré:", profil ? "OK" : "null");

    const transactionId = `BLK-${Date.now()}-${Math.floor(Math.random() * 9999)}`;

    // ── LOG AVANT INSERTION
    console.log("Tentative insertion transaction:", JSON.stringify({
      user_id: user.id,
      type: fund_share_id ? "share_purchase" : "deposit",
      amount: amount,
      currency: currency,
      status: "pending",
      payment_provider: "fedapay",
      provider_transaction_id: transactionId,
      fund_share_id: fund_share_id || null,
    }));

    const { error: insertError } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: user.id,
        type: fund_share_id ? "share_purchase" : "deposit",
        amount: amount,
        currency: currency,
        status: "pending",
        payment_provider: "fedapay",
        provider_transaction_id: transactionId,
        fund_share_id: fund_share_id || null,
      });

    if (insertError) {
      console.error("Erreur insertion détaillée - code:", insertError.code);
      console.error("Erreur insertion détaillée - message:", insertError.message);
      console.error("Erreur insertion détaillée - details:", insertError.details);
      console.error("Erreur insertion détaillée - hint:", insertError.hint);
      return new Response(
        JSON.stringify({ error: "Erreur création transaction", details: insertError.message }),
        { status: 500, headers: corsHeaders }
      );
    }

    console.log("Transaction insérée avec succès:", transactionId);

    const fedapayResponse = await fetch("https://sandbox-api.fedapay.com/v1/transactions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${Deno.env.get("FEDAPAY_SECRET_KEY")}`,
      },
      body: JSON.stringify({
        description: description,
        amount: amount,
        currency: { iso: currency },
        callback_url: `${Deno.env.get("SUPABASE_URL")}/functions/v1/payment-webhook`,
        customer: {
          email: user.email,
          firstname: profil?.full_name?.split(" ")[0] || "Investisseur",
          lastname: profil?.full_name?.split(" ")[1] || "",
          phone_number: {
            number: profil?.phone_number || "",
            country: "cm",
          }
        },
        metadata: {
          blakrock_transaction_id: transactionId,
          user_id: user.id,
        }
      }),
    });

    const fedapayData = await fedapayResponse.json();

    if (!fedapayResponse.ok) {
      console.error("Erreur FedaPay status:", fedapayResponse.status);
      console.error("Erreur FedaPay body:", JSON.stringify(fedapayData));
      await supabaseAdmin
        .from("transactions")
        .update({ status: "failed" })
        .eq("provider_transaction_id", transactionId);
      return new Response(JSON.stringify({ error: "Erreur FedaPay", details: fedapayData }), { status: 502, headers: corsHeaders });
    }

    console.log("Réponse FedaPay OK:", JSON.stringify(fedapayData).substring(0, 200));

const fedapayId = fedapayData["v1/transaction"]?.id;
    if (!fedapayId) {
      console.error("Structure réponse FedaPay inattendue:", JSON.stringify(fedapayData));
      return new Response(JSON.stringify({ error: "ID FedaPay manquant" }), { status: 502, headers: corsHeaders });
    }

    const tokenResponse = await fetch(`https://sandbox-api.fedapay.com/v1/transactions/${fedapayId}/token`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${Deno.env.get("FEDAPAY_SECRET_KEY")}`,
        "Content-Type": "application/json",
      },
    });

    const tokenData = await tokenResponse.json();
const paymentUrl = `https://sandbox-process.fedapay.com/?token=${tokenData.token}`;

    console.log("Lien paiement généré pour:", transactionId);

    return new Response(
      JSON.stringify({ payment_url: paymentUrl, transaction_id: transactionId, fedapay_id: fedapayId }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Erreur inattendue:", error);
    return new Response(JSON.stringify({ error: "Erreur serveur" }), { status: 500, headers: corsHeaders });
  }
});
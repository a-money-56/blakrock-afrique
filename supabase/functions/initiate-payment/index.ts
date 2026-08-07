import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { amount, fund_share_id, description = "Investissement BlakRock", telephone } = await req.json();
    const currency = "XAF"; 

    if (!amount || Number(amount) <= 0) {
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
      return new Response(JSON.stringify({ error: "Session invalide" }), { status: 401, headers: corsHeaders });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: profil } = await supabaseAdmin.from("profiles").select("full_name").eq("id", user.id).single();

    const transactionId = `BLK-${Date.now()}-${Math.floor(Math.random() * 9999)}`;

    // 1. Enregistrer la transaction en attente
    const { data: insertedTx, error: insertError } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: user.id,
        type: fund_share_id ? "share_purchase" : "deposit",
        amount: Number(amount),
        currency: currency,
        status: "pending",
        payment_provider: "cinetpay",
        provider_transaction_id: transactionId,
        fund_share_id: fund_share_id || null,
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (insertError) {
      return new Response(JSON.stringify({ error: "Erreur création transaction" }), { status: 500, headers: corsHeaders });
    }

    // 2. VÉRIFICATION STRICTE DU TÉLÉPHONE (SANS NUMÉRO DE TEST)
    const cleanPhone = String(telephone || "").replace(/\D/g, '');
    if (!cleanPhone.startsWith("237") || cleanPhone.length !== 12) {
        await supabaseAdmin.from("transactions").update({ status: "failed" }).eq("id", insertedTx.id);
        return new Response(JSON.stringify({ error: "Numéro de téléphone invalide. Format attendu : 237 suivi de 9 chiffres." }), { status: 400, headers: corsHeaders });
    }
    const formattedPhone = `+${cleanPhone}`;

    // 3. Appel au VPS avec le secret sécurisé
    const vpsIp = Deno.env.get("VPS_IP_ADDRESS") || "137.74.168.229"; 
    const bridgeSecret = Deno.env.get("VPS_BRIDGE_SECRET"); 

    if (!bridgeSecret) {
        return new Response(JSON.stringify({ error: "Erreur de configuration serveur" }), { status: 500, headers: corsHeaders });
    }

    const vpsResponse = await fetch(`http://${vpsIp}:3001/initiate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bridge-secret": bridgeSecret,
      },
      body: JSON.stringify({
        amount: Number(amount),
        currency: "XAF",
        merchant_transaction_id: transactionId,
        client_email: user.email || "client@blakrock.com",
        client_first_name: profil?.full_name?.split(" ")[0] || "Client",
        client_last_name: profil?.full_name?.split(" ")[1] || "BlakRock",
        client_phone_number: formattedPhone,
        description: description,
      }),
    });

    const vpsData = await vpsResponse.json();

    if (!vpsResponse.ok || !vpsData.success) {
      await supabaseAdmin.from("transactions").update({ status: "failed" }).eq("id", insertedTx.id);
      return new Response(JSON.stringify({ error: "Erreur passerelle de paiement" }), { status: 502, headers: corsHeaders });
    }

    await supabaseAdmin.from("transactions").update({ notify_token: vpsData.notify_token }).eq("id", insertedTx.id);

    return new Response(
      JSON.stringify({ payment_url: vpsData.payment_url, transaction_id: transactionId }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    return new Response(JSON.stringify({ error: "Erreur serveur: " + error.message }), { status: 500, headers: corsHeaders });
  }
});
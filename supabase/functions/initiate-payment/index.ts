import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    // 🛡️ On force la devise à "XAF" ici pour garantir que CinetPay (Cameroun) l'accepte
    const { amount, fund_share_id, description = "Investissement BlakRock" } = await req.json();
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

    const { data: profil } = await supabaseAdmin.from("profiles").select("full_name, phone_number").eq("id", user.id).single();

    const transactionId = `BLK-${Date.now()}-${Math.floor(Math.random() * 9999)}`;

    // 1. Enregistrer la transaction en attente dans Supabase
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
      console.error("❌ ERREUR D'INSERTION:", insertError.message);
      return new Response(JSON.stringify({ error: "Erreur création transaction", details: insertError.message }), { status: 500, headers: corsHeaders });
    }

    // 🛡️ 2. FORMATAGE DU TÉLÉPHONE
    let rawPhone = profil?.phone_number || "";
    let cleanPhone = String(rawPhone).replace(/\D/g, '');

    if (!cleanPhone.startsWith("237") || cleanPhone.length !== 12) {
        cleanPhone = "237699990700"; // Numéro de test officiel CinetPay pour succès immédiat au Cameroun
        console.log("⚠️ Numéro invalide ou manquant. Bascule sur le numéro de test CinetPay: +237699990700");
    }
    const formattedPhone = `+${cleanPhone}`;
    console.log(`📱 Téléphone préparé: ${formattedPhone}`);

    // 3. Appel au VPS (Pont de paiement)
    const vpsIp = "137.74.168.229"; 
    const bridgeSecret = "Supabase_VPS_ovh_secret_2026"; 

    const vpsResponse = await fetch(`http://${vpsIp}:3001/initiate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-bridge-secret": bridgeSecret,
      },
      body: JSON.stringify({
        amount: Number(amount),
        currency: "XAF", // ✅ CORRECTION ICI : Ajout des guillemets autour de "XAF"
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
      console.error("❌ Erreur VPS Bridge:", vpsData);
      await supabaseAdmin.from("transactions").update({ status: "failed" }).eq("id", insertedTx.id);
      return new Response(JSON.stringify({ error: "Erreur passerelle de paiement", details: vpsData.error || vpsData }), { status: 502, headers: corsHeaders });
    }

    // 4. Sauvegarder le notify_token renvoyé par le VPS
    await supabaseAdmin
      .from("transactions")
      .update({ notify_token: vpsData.notify_token })
      .eq("id", insertedTx.id);

    console.log("✅ Paiement initialisé via VPS. URL:", vpsData.payment_url);

    return new Response(
      JSON.stringify({ 
        payment_url: vpsData.payment_url, 
        transaction_id: transactionId 
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("❌ Erreur inattendue initiate-payment:", error);
    return new Response(JSON.stringify({ error: "Erreur serveur: " + error.message }), { status: 500, headers: corsHeaders });
  }
});
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ── Fonction utilitaire pour envoyer une notification (avec logs de traçage)
async function notifyUser(userId: string, title: string, body: string) {
  try {
    console.log("📡 [TRACE] 1. Début de notifyUser pour l'utilisateur:", userId);
    
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    // ⚠️ IMPORTANT : Utilise bien "SERVICE_ROLE_KEY" (sans le préfixe SUPABASE_)
    const serviceRoleKey = Deno.env.get("SERVICE_ROLE_KEY")!; 

    console.log("📡 [TRACE] 2. Clés récupérées, tentative d'appel fetch...");
    
    const response = await fetch(`${supabaseUrl}/functions/v1/send-notification`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({ userId, title, body }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("❌ [TRACE] 3. Erreur HTTP de send-notification:", response.status, errorText);
    } else {
      console.log("✅ [TRACE] 3. Appel à send-notification RÉUSSI !");
    }
  } catch (error) {
    console.error("⚠️ [TRACE] 3. Échec total (catch) de l'envoi de la notification :", error);
  }
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { fund_share_id } = await req.json();
    console.log("=== BUY-PACK START ===");
    
    if (!fund_share_id) {
      return new Response(JSON.stringify({ error: "Pack manquant" }), { status: 400, headers: corsHeaders });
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
      console.error("Erreur auth:", userError);
      return new Response(JSON.stringify({ error: "Session invalide" }), { status: 401, headers: corsHeaders });
    }
    console.log("Utilisateur authentifié:", user.id);

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")! // Ici, Supabase fournit automatiquement cette variable
    );

    // 1. Récupérer les infos du pack
    const { data: pack, error: packError } = await supabaseAdmin
      .from("tarif_plans")
      .select("*")
      .eq("id", fund_share_id)
      .maybeSingle();

    if (packError || !pack) {
      return new Response(JSON.stringify({ error: "Pack introuvable" }), { status: 404, headers: corsHeaders });
    }
    console.log("✅ Pack trouvé:", pack.nom, "Prix:", pack.price);

    // 2. Vérifier le solde
    const { data: balanceData } = await supabaseAdmin
      .from("user_balances")
      .select("balance")
      .eq("user_id", user.id)
      .maybeSingle();

    const currentBalance = balanceData?.balance || 0;
    if (currentBalance < pack.price) {
      return new Response(JSON.stringify({ error: `Solde insuffisant.` }), { status: 400, headers: corsHeaders });
    }
    console.log("Solde actuel:", currentBalance, "Prix du pack:", pack.price);

    // 3. Enregistrer la transaction
    console.log("Insertion transaction...");
    const { error: txError } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: user.id,
        type: "share_purchase",
        amount: pack.price,
        currency: "XAF",
        status: "completed",
        payment_provider: "internal_balance",
        fund_share_id: fund_share_id,
        completed_at: new Date().toISOString(),
      });

    if (txError) {
      console.error("Erreur transaction:", txError);
      return new Response(JSON.stringify({ error: "Erreur transaction" }), { status: 500, headers: corsHeaders });
    }
    console.log("✅ Transaction insérée");

    // 4. Créer ou mettre à jour l'investissement
    const unitsAchetees = pack.barils || (pack.price / 200);
    const cycleJours = pack.cycle_jours || 30;
    const dateExpiration = new Date(Date.now() + cycleJours * 24 * 60 * 60 * 1000).toISOString();

    const { data: existingInv } = await supabaseAdmin
      .from("investments")
      .select("*")
      .eq("user_id", user.id)
      .eq("fund_share_id", fund_share_id)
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
        user_id: user.id,
        fund_share_id: fund_share_id,
        units_held: unitsAchetees,
        average_purchase_price: pack.price / unitsAchetees,
        date_debut: new Date().toISOString(),
        date_fin: dateExpiration,
        statut: 'actif'
      });
    }
    console.log("✅ Investment mis à jour");
    console.log("=== BUY-PACK SUCCESS ===");

    // 🎉 5. APPEL DE LA NOTIFICATION (Juste AVANT le return)
    await notifyUser(
      user.id, 
      "🎉 Achat confirmé !", 
      `Vous avez acheté avec succès le pack "${pack.nom}" pour ${pack.price} FCFA.`
    );

    return new Response(
      JSON.stringify({ message: "Pack acheté avec succès !" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("❌ Erreur buy-pack:", error);
    return new Response(JSON.stringify({ error: "Erreur serveur: " + error.message }), { status: 500, headers: corsHeaders });
  }
});
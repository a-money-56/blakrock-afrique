import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { fund_share_id } = await req.json();
    
    console.log("=== BUY-PACK START ===");
    console.log("fund_share_id reçu:", fund_share_id);
    console.log("Type de fund_share_id:", typeof fund_share_id);
    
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
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // 1. Récupérer les infos du pack depuis tarif_plans
    console.log("Recherche du pack avec ID:", fund_share_id);
    
    const { data: pack, error: packError } = await supabaseAdmin
      .from("tarif_plans")
      .select("*")
      .eq("id", fund_share_id)
      .maybeSingle(); // Changé de .single() à .maybeSingle() pour éviter les erreurs

    console.log("Résultat recherche pack:", { pack, packError });

    if (packError) {
      console.error("Erreur lors de la recherche du pack:", packError);
      return new Response(JSON.stringify({ error: "Erreur base de données: " + packError.message }), { status: 500, headers: corsHeaders });
    }

    if (!pack) {
      console.error("Pack introuvable pour ID:", fund_share_id);
      
      // Debug: lister tous les packs disponibles
      const { data: allPacks } = await supabaseAdmin.from("tarif_plans").select("id, nom");
      console.log("Packs disponibles dans la base:", allPacks);
      
      return new Response(JSON.stringify({ error: "Pack introuvable" }), { status: 404, headers: corsHeaders });
    }

    console.log("✅ Pack trouvé:", pack.nom, "Prix:", pack.price);

    // 2. Vérifier le solde de l'utilisateur
    const { data: balanceData } = await supabaseAdmin
      .from("user_balances")
      .select("balance")
      .eq("user_id", user.id)
      .maybeSingle();

    const currentBalance = balanceData?.balance || 0;
    console.log("Solde actuel:", currentBalance, "Prix du pack:", pack.price);

    if (currentBalance < pack.price) {
      return new Response(
        JSON.stringify({ error: `Solde insuffisant. Prix du pack : ${pack.price} FCFA, Votre solde : ${currentBalance} FCFA` }), 
        { status: 400, headers: corsHeaders }
      );
    }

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
      return new Response(JSON.stringify({ error: "Erreur transaction: " + txError.message }), { status: 500, headers: corsHeaders });
    }

    console.log("✅ Transaction insérée");

    // 4. Créer ou mettre à jour l'investissement
    const unitsAchetees = pack.barils || (pack.price / 200);
    const cycleJours = pack.cycle_jours || 30;
    const dateExpiration = new Date(Date.now() + cycleJours * 24 * 60 * 60 * 1000).toISOString();

    console.log("Barils:", unitsAchetees, "Cycle:", cycleJours, "Expiration:", dateExpiration);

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
      console.log("✅ Investment mis à jour");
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
      console.log("✅ Nouvel investment créé");
    }

    console.log("=== BUY-PACK SUCCESS ===");

    return new Response(
      JSON.stringify({ message: "Pack acheté avec succès !" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("❌ Erreur buy-pack:", error);
    return new Response(JSON.stringify({ error: "Erreur serveur: " + error.message }), { status: 500, headers: corsHeaders });
  }
});
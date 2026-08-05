import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    // 🔐 SÉCURITÉ : Vérifier le header personnalisé X-Cron-Secret
    const cronSecret = req.headers.get("X-Cron-Secret");
    const expectedSecret = Deno.env.get("CRON_SECRET");
    
    if (!cronSecret || cronSecret !== expectedSecret) {
      console.error("❌ [SECURITY] Tentative d'accès non autorisée. Secret reçu:", cronSecret);
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const today = new Date().toISOString().split('T')[0];
    console.log(`🚀 [START] Début distribution dividendes pour le ${today}`);

    // 🆕 MODIFICATION 1 : On ajoute la jointure avec 'profiles' pour récupérer le fcm_token
    const { data: activeInvestments, error: invError } = await supabaseAdmin
      .from("investments")
      .select(`
        id,
        user_id,
        fund_share_id,
        units_held,
        date_fin,
        tarif_plans:fund_share_id (id, nom, daily_income),
        profiles:user_id (fcm_token)
      `)

      .gt("date_fin", new Date().toISOString());

    if (invError) {
      console.error("❌ [ERROR] Erreur récupération investments:", invError);
      return new Response(JSON.stringify({ error: invError.message }), { status: 500, headers: corsHeaders });
    }

    console.log(`📊 [INFO] ${activeInvestments?.length || 0} investment(s) actif(s) trouvé(s)`);

    if (!activeInvestments || activeInvestments.length === 0) {
      return new Response(JSON.stringify({ message: "Aucun dividende à distribuer", count: 0 }), { status: 200, headers: corsHeaders });
    }

    let totalDistributed = 0;
    let successCount = 0;
    let skippedCount = 0;

    for (const inv of activeInvestments) {
      const pack = inv.tarif_plans;
      
      if (!pack) {
        console.warn(`⚠️ [WARN] Pack introuvable pour investment ${inv.id}`);
        skippedCount++;
        continue;
      }

      const montantDividende = Number(pack.daily_income || 0);
      if (montantDividende <= 0) {
        console.warn(`⚠️ [WARN] Daily income à 0 pour le pack ${pack.nom}`);
        skippedCount++;
        continue;
      }

      const { data: existing } = await supabaseAdmin
        .from("dividend_distributions")
        .select("id")
        .eq("investment_id", inv.id)
        .eq("distribution_date", today)
        .maybeSingle();

      if (existing) {
        console.log(`⏭️ [SKIP] Déjà distribué aujourd'hui pour investment ${inv.id}`);
        skippedCount++;
        continue;
      }

      const { error: txError } = await supabaseAdmin
        .from("transactions")
        .insert({
          user_id: inv.user_id,
          type: "dividend_payout",
          amount: montantDividende,
          currency: "XAF",
          status: "completed",
          payment_provider: "daily_dividend",
          completed_at: new Date().toISOString(),
        });

      if (txError) {
        console.error(`❌ [ERROR] Échec transaction pour user ${inv.user_id}:`, txError);
        continue;
      }

      const { error: distError } = await supabaseAdmin
        .from("dividend_distributions")
        .insert({
          investment_id: inv.id,
          user_id: inv.user_id,
          distribution_date: today,
          amount: montantDividende,
        });

      if (distError) {
        console.error(`❌ [ERROR] Échec enregistrement distribution ${inv.id}:`, distError);
        continue;
      }

      totalDistributed += montantDividende;
      successCount++;
      console.log(`✅ [SUCCESS] ${montantDividende} FCFA distribués à ${inv.user_id} (Pack: ${pack.nom})`);

      // 🆕 MODIFICATION 2 : Envoi de la notification Push
      try {
        const fcmToken = inv.profiles?.fcm_token;
        
        if (fcmToken) {
          await fetch(`${supabaseUrl}/functions/v1/send-notification`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${serviceRoleKey}`,
            },
            body: JSON.stringify({
              userId: inv.user_id,
              title: "💰 Dividende reçu !",
              body: `Vous avez gagné ${montantDividende} FCFA sur votre investissement ${pack.nom}.`
            }),
          });
          console.log(`🔔 [NOTIF] Notification envoyée avec succès à ${inv.user_id}`);
        } else {
          console.log(`ℹ️ [INFO] Pas de token FCM pour l'utilisateur ${inv.user_id}, notification ignorée.`);
        }
      } catch (notifError) {
        // On log l'erreur mais on ne bloque pas la boucle si une notification échoue
        console.error(`⚠️ [WARN] Échec de l'envoi de la notification pour ${inv.user_id}:`, notifError);
      }
    }

    console.log(`🎉 [END] Total: ${totalDistributed} FCFA, ${successCount} succès, ${skippedCount} ignorés`);

    return new Response(
      JSON.stringify({
        message: "Distribution terminée",
        date: today,
        total_distributed: totalDistributed,
        success_count: successCount,
        skipped_count: skippedCount,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("❌ [FATAL] Erreur inattendue:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
  }
});
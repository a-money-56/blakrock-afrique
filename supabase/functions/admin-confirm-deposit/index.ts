import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ── Fonction utilitaire pour envoyer une notification sans bloquer le processus
async function notifyUser(userId: string, title: string, body: string) {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    await fetch(`${supabaseUrl}/functions/v1/send-notification`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({ userId, title, body }),
    });
  } catch (error) {
    console.error("⚠️ Échec de l'envoi de la notification :", error);
    // On continue l'exécution même si la notification échoue
  }
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { transaction_id } = await req.json();
    if (!transaction_id) {
      return new Response(JSON.stringify({ error: "ID de transaction manquant" }), { status: 400, headers: corsHeaders });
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

    // 1. VÉRIFICATION ADMIN
    const { data: profil } = await supabaseAdmin
      .from("profiles")
      .select("is_admin, full_name")
      .eq("id", user.id)
      .single();

    if (!profil || !profil.is_admin) {
      return new Response(JSON.stringify({ error: "Accès refusé. Droits admin requis." }), { status: 403, headers: corsHeaders });
    }

    // 2. Récupérer la transaction
    const { data: tx, error: txError } = await supabaseAdmin
      .from("transactions")
      .select("*")
      .eq("id", transaction_id)
      .single();

    if (txError || !tx) {
      return new Response(JSON.stringify({ error: "Transaction introuvable" }), { status: 404, headers: corsHeaders });
    }

    if (tx.type !== "deposit") {
      return new Response(JSON.stringify({ error: "Ce n'est pas un dépôt" }), { status: 400, headers: corsHeaders });
    }

    if (tx.status === "completed") {
      return new Response(JSON.stringify({ error: "Ce dépôt est déjà confirmé" }), { status: 400, headers: corsHeaders });
    }

    // 3. Mettre à jour le statut du dépôt
    const { error: updateError } = await supabaseAdmin
      .from("transactions")
      .update({ 
        status: "completed", 
        completed_at: new Date().toISOString() 
      })
      .eq("id", transaction_id);

    if (updateError) {
      return new Response(JSON.stringify({ error: "Erreur mise à jour: " + updateError.message }), { status: 500, headers: corsHeaders });
    }

    // 🎉 3.5. ENVOYER LA NOTIFICATION AUTOMATIQUE (NOUVELLE LIGNE AJOUTÉE)
    await notifyUser(
      tx.user_id,
      "✅ Dépôt confirmé !",
      `Votre dépôt de ${tx.amount} ${tx.currency} a été validé avec succès et ajouté à votre solde.`
    );

    // 4. GESTION DU BONUS DE PARRAINAGE
    const { data: profilUser } = await supabaseAdmin
      .from("profiles")
      .select("referred_by")
      .eq("id", tx.user_id)
      .single();

    if (profilUser?.referred_by) {
      const { data: settings } = await supabaseAdmin
        .from("app_settings")
        .select("value")
        .eq("key", "referral_bonus_rate")
        .single();

      const tauxBonus = Number(settings?.value || 10);
      const montantBonus = (tx.amount * tauxBonus) / 100;

      await supabaseAdmin.from("transactions").insert({
        user_id: profilUser.referred_by,
        type: "referral_bonus",
        amount: montantBonus,
        currency: "XAF",
        status: "completed",
        payment_provider: "internal_referral",
        completed_at: new Date().toISOString(),
      });
      
      // Optionnel :Notifier aussi le parrain !
      await notifyUser(
        profilUser.referred_by,
        "🎉 Bonus de parrainage !",
        `Votre filleul a effectué un dépôt. Vous avez gagné ${montantBonus} FCFA de bonus !`
      );
    }

    // 5. Log dans admin_logs pour traçabilité
    await supabaseAdmin.from("admin_logs").insert({
      admin_id: user.id,
      action: "CONFIRM_DEPOSIT",
      target_table: "transactions",
      target_id: transaction_id,
      old_value: { status: tx.status, amount: tx.amount },
      new_value: { status: "completed" }
    });

    return new Response(
      JSON.stringify({ message: "Dépôt confirmé avec succès" }), 
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: any) {
    console.error("❌ Erreur admin-confirm-deposit:", error);
    return new Response(JSON.stringify({ error: "Erreur serveur: " + error.message }), { status: 500, headers: corsHeaders });
  }
});
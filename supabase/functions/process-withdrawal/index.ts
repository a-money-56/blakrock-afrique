import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ── Fonction utilitaire pour envoyer une notification sans bloquer le processus principal
async function notifyUser(userId: string, title: string, body: string) {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    // Note: On utilise SERVICE_ROLE_KEY (sans le préfixe SUPABASE_) comme nous l'avons configuré précédemment
    const serviceRoleKey = Deno.env.get("SERVICE_ROLE_KEY")!;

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
  }
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { amount, moyen_paiement, numero_reception } = await req.json();

    if (!amount || amount <= 0 || !moyen_paiement || !numero_reception) {
      return new Response(JSON.stringify({ error: "Données manquantes ou invalides" }), { status: 400, headers: corsHeaders });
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

    // Insérer la transaction de retrait.
    // Le trigger 'verifier_solde_avant_retrait' en base de données vérifiera 
    // automatiquement si l'utilisateur a assez de solde.
    const { error: insertError } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: user.id,
        type: "withdrawal",
        amount: amount,
        currency: "XAF",
        status: "pending",
        payment_provider: "fedapay",
        moyen_paiement: moyen_paiement,
        numero_reception: numero_reception,
      });

    if (insertError) {
      console.error("Erreur insertion retrait:", insertError);
      // Si le trigger rejette l'insertion à cause du solde, on adapte le message
      const errorMsg = insertError.message.toLowerCase().includes("solde") 
        ? "Solde insuffisant pour ce retrait." 
        : "Erreur lors de la demande de retrait.";
        
      return new Response(JSON.stringify({ error: errorMsg }), { status: 400, headers: corsHeaders });
    }

    // 🎉 ENVOYER LA NOTIFICATION AUTOMATIQUE (NOUVELLE LIGNE AJOUTÉE)
    await notifyUser(
      user.id,
      "⏳ Demande de retrait enregistrée",
      `Votre demande de retrait de ${amount} FCFA a bien été enregistrée et est en attente de validation par un administrateur.`
    );

    return new Response(
      JSON.stringify({ message: "Demande de retrait enregistrée avec succès." }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Erreur inattendue:", error);
    return new Response(JSON.stringify({ error: "Erreur serveur" }), { status: 500, headers: corsHeaders });
  }
});
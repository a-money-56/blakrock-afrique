import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  try {
    // 1. Vérification de l'authentification
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Non autorisé");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Vérifier le token
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(
      authHeader.replace("Bearer ", "")
    );
    if (authError || !user) throw new Error("Utilisateur non authentifié");

    // 2. Récupération des données du formulaire
    const body = await req.json();
    const { full_name, birth_date, gender, country, city, photo_url, id_document_url } = body;

    if (!full_name || !birth_date || !gender || !country || !city || !photo_url || !id_document_url) {
      throw new Error("Tous les champs sont obligatoires");
    }

    // 3. Insertion de la candidature en statut "pending_payment"
    const { data: candidate, error: insertError } = await supabaseAdmin
      .from("ambassador_candidates")
      .insert({
        user_id: user.id,
        full_name,
        birth_date,
        gender,
        country,
        city,
        photo_url,
        id_document_url,
        status: "pending_payment"
      })
      .select()
      .single();

    if (insertError) throw new Error("Erreur lors de la création de la candidature");

    // 4. Création d'une transaction en attente pour les frais d'inscription
    const { error: txError } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: user.id,
        type: "ambassador_fee", // Nouveau type à ajouter dans ta table transactions si ce n'est pas fait
        amount: 5150,
        currency: "XAF",
        status: "pending",
        description: "Frais d'inscription Concours Ambassadeur"
      });

    if (txError) throw new Error("Erreur lors de la création de la transaction");

    // 5. Initiation du paiement (ICI : Structure pour FedaPay ou CinetPay)
    // Remplace ceci par ton vrai appel API vers FedaPay/CinetPay
    // Pour l'exemple, on simule une URL de paiement
    const paymentUrl = `https://sandbox.fedapay.com/checkout?transaction_id=${candidate.id}`; 
    // NOTE: En production, tu feras un fetch() vers l'API de FedaPay/CinetPay ici pour obtenir la vraie URL.

    return new Response(JSON.stringify({ 
      success: true, 
      candidate_id: candidate.id,
      payment_url: paymentUrl 
    }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    console.error("❌ Erreur register-ambassador:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { "Content-Type": "application/json" },
      status: 400,
    });
  }
});
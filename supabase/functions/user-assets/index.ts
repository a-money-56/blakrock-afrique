//Recevoir la requête du frontend, avec le token JWT de l'utilisateur connecté (pas un userId envoyé en paramètre — c'est important pour la sécurité : on ne fait jamais confiance à un ID envoyé par le client, on extrait l'identité directement et de façon sûre depuis le token d'authentification)
//Vérifier que ce token est valide
//Aller chercher dans la table profiles le balance_fcfa et total_barrels correspondant à cet utilisateur
//Renvoyer ces infos en JSON
//
//


import { createClient } from "jsr:@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  // On ne traite que les requetes GET
  if (req.method !== "GET") {
    return new Response(
      JSON.stringify({ error: "Methode non autorisee" }),
      { status: 405, headers: { "Content-Type": "application/json" } }
    );
  }

  // On recupere le token JWT envoye dans le header Authorization
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return new Response(
      JSON.stringify({ error: "Authentification requise" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  // Client Supabase configure avec les variables d'environnement
  // automatiquement disponibles dans une Edge Function
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    {
      global: {
        headers: { Authorization: authHeader },
      },
    }
  );

  // On extrait l'utilisateur reel a partir du token,
  // jamais a partir d'un userId fourni par le client
  const { data: userData, error: userError } = await supabaseClient.auth.getUser();

  if (userError || !userData?.user) {
    return new Response(
      JSON.stringify({ error: "Token invalide ou expire" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  const userId = userData.user.id;

  // On va chercher le solde et les barils dans la table profiles
  const { data: profile, error: profileError } = await supabaseClient
    .from("profiles")
    .select("balance_fcfa, total_barrels")
    .eq("id", userId)
    .single();

  if (profileError || !profile) {
    return new Response(
      JSON.stringify({ error: "Profil introuvable" }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(
    JSON.stringify({
      balance: profile.balance_fcfa,
      barrels: profile.total_barrels,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
});




import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { pack_id, updates } = await req.json();
    if (!updates) {
      return new Response(JSON.stringify({ error: "Données manquantes" }), { status: 400, headers: corsHeaders });
    }

    const authHeader = req.headers.get("Authorization");
    console.log("🔑 Header Authorization reçu:", authHeader ? "Présent" : "MANQUANT");

    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Non authentifié (Header manquant)" }), { status: 401, headers: corsHeaders });
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL")!, 
      Deno.env.get("SUPABASE_ANON_KEY")!, 
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    
    if (userError || !user) {
      console.error("❌ Échec de l'authentification dans l'Edge Function:", userError);
      return new Response(JSON.stringify({ error: "Session invalide: " + (userError?.message || "Aucun utilisateur trouvé") }), { status: 401, headers: corsHeaders });
    }

    console.log("✅ Utilisateur authentifié:", user.id);

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!, 
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // VÉRIFICATION ADMIN
    const { data: profil, error: profilError } = await supabaseAdmin
      .from("profiles")
      .select("is_admin, full_name")
      .eq("id", user.id)
      .single();

    if (profilError || !profil || !profil.is_admin) {
      console.error("❌ Utilisateur non admin ou erreur profil:", profilError);
      return new Response(JSON.stringify({ error: "Accès refusé. Droits admin requis." }), { status: 403, headers: corsHeaders });
    }

    console.log("✅ Admin vérifié:", profil.full_name);

    // CRÉATION OU MISE À JOUR
    if (pack_id && pack_id !== "new") {
      const { data: oldPack } = await supabaseAdmin.from("tarif_plans").select("*").eq("id", pack_id).single();
      if (!oldPack) return new Response(JSON.stringify({ error: "Pack introuvable" }), { status: 404, headers: corsHeaders });

      const { error: updateError } = await supabaseAdmin.from("tarif_plans").update(updates).eq("id", pack_id);
      if (updateError) return new Response(JSON.stringify({ error: "Erreur mise à jour: " + updateError.message }), { status: 500, headers: corsHeaders });

      await supabaseAdmin.from("admin_logs").insert({ 
        admin_id: user.id, action: "UPDATE_PACK", target_table: "tarif_plans", target_id: pack_id, old_value: oldPack, new_value: updates 
      });
      
      return new Response(JSON.stringify({ message: "Pack mis à jour avec succès" }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    } else {
      const newPackData = { ...updates, ordre_affichage: 99 };
      const { data: newPack, error: insertError } = await supabaseAdmin.from("tarif_plans").insert(newPackData).select().single();
      if (insertError) return new Response(JSON.stringify({ error: "Erreur création: " + insertError.message }), { status: 500, headers: corsHeaders });

      await supabaseAdmin.from("admin_logs").insert({ 
        admin_id: user.id, action: "CREATE_PACK", target_table: "tarif_plans", target_id: newPack.id, new_value: newPack 
      });

      return new Response(JSON.stringify({ message: "Pack créé avec succès" }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
  } catch (error: any) {
    console.error("❌ Erreur fatale dans admin-update-pack:", error);
    return new Response(JSON.stringify({ error: "Erreur serveur: " + error.message }), { status: 500, headers: corsHeaders });
  }
});
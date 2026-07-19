import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { initializeApp, cert, getApps } from "npm:firebase-admin@11.11.0/app";
import { getMessaging } from "npm:firebase-admin@11.11.0/messaging";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req) => {
  // 🚨 LOG ULTRA VISIBLE POUR CONFIRMER QUE LE SERVEUR REÇOIT LA REQUÊTE
  console.log("🚨🚨🚨 [SEND-NOTIFICATION] REQUÊTE REÇUE SUR LE SERVEUR ! 🚨🚨🚨");
  
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const firebaseProjectId = Deno.env.get("FIREBASE_PROJECT_ID");
    const firebaseClientEmail = Deno.env.get("FIREBASE_CLIENT_EMAIL");
    const firebasePrivateKey = Deno.env.get("FIREBASE_PRIVATE_KEY")?.replace(/\\n/g, "\n");

    if (!firebaseProjectId || !firebaseClientEmail || !firebasePrivateKey) {
      throw new Error("Variables d'environnement Firebase manquantes.");
    }

    if (getApps().length === 0) {
      initializeApp({
        credential: cert({
          projectId: firebaseProjectId,
          clientEmail: firebaseClientEmail,
          privateKey: firebasePrivateKey,
        }),
      });
    }

    const messaging = getMessaging();
    const { userId, title, body, data } = await req.json();

    console.log(`📩 Tentative d'envoi à l'utilisateur : ${userId}`);

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("fcm_token")
      .eq("id", userId)
      .single();

    if (profileError || !profile?.fcm_token) {
      console.error("❌ Utilisateur non trouvé ou pas de token FCM");
      return new Response(JSON.stringify({ error: "Utilisateur non trouvé ou pas de token FCM" }), { 
        status: 404, 
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } 
      });
    }

    const message = {
      notification: { title, body },
      data: data || {},
      token: profile.fcm_token,
    };

    console.log("📤 Envoi à Firebase en cours...");
    const response = await messaging.send(message);
    
    console.log("✅ NOTIFICATION ENVOYÉE AVEC SUCCÈS ! ID:", response);
    
    return new Response(JSON.stringify({ success: true, messageId: response }), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      status: 200,
    });

  } catch (error: any) {
    console.error("❌ ERREUR FATALE DANS SEND-NOTIFICATION:", error.message);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      status: 500,
    });
  }
});
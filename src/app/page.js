"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { messaging, getToken, onMessage } from "@/lib/firebase";

const TYPES = {
  deposit: { label: "Dépôt", couleur: "#22c55e", signe: "+" },
  withdrawal: { label: "Retrait", couleur: "#ef4444", signe: "−" },
  share_purchase: { label: "Achat", couleur: "#f59e0b", signe: "−" },
  dividend_payout: { label: "Dividende", couleur: "#22c55e", signe: "+" },
  referral_bonus: { label: "Bonus Parrainage", couleur: "#8b5cf6", signe: "+" },
};

const fmt = (n) => Number(n || 0).toLocaleString("fr-FR");

export default function Home() {
  const [user, setUser] = useState(null);
  const [profil, setProfil] = useState(null);
  const [solde, setSolde] = useState(0);
  const [plans, setPlans] = useState([]);
  const [barils, setBarils] = useState(0);
  const [totalBarils, setTotalBarils] = useState(1250450);
  const [transactions, setTransactions] = useState([]);
  const [soldeVisible, setSoldeVisible] = useState(true);
  const [overlay, setOverlay] = useState(null);
  const [popupLogo, setPopupLogo] = useState(false);
  const [fInscription, setFInscription] = useState({ nom: "", email: "", telephone: "", motdepasse: "", motdepasse2: "" });
  const [modeInscription, setModeInscription] = useState('email');
  const [showParrainage, setShowParrainage] = useState(false);
  const [fConnexion, setFConnexion] = useState({ identifiant: "", motdepasse: "" });
  const [fMdp, setFMdp] = useState({ email: "" });
const [fDepot, setFDepot] = useState({ montant: "", moyen: "", telephone: "" });
  const [fRetrait, setFRetrait] = useState({ montant: "", moyen: "", numero: "" });
  const [fAmbassadeur, setFAmbassadeur] = useState({ 
    nom: "", anniversaire: "", sexe: "", pays: "", ville: "", 
    photo: null, piece: null, photoUrl: "", pieceUrl: "" 
  });
  const [uploadEnCours, setUploadEnCours] = useState(false);
  const [showPwdInsc, setShowPwdInsc] = useState(false);
  const [showPwdInsc2, setShowPwdInsc2] = useState(false);
  const [showPwdConn, setShowPwdConn] = useState(false);
  const [codeParrainage, setCodeParrainage] = useState("");
  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");
  const [chargement, setChargement] = useState(false);
  const [etapeInscription, setEtapeInscription] = useState(1);
  const [showNotifBanner, setShowNotifBanner] = useState(false);
  const [fcmToken, setFcmToken] = useState(null);
  const [nouvelEmail, setNouvelEmail] = useState("");
  const [docData, setDocData] = useState({ pdf_url: "", liens: [] });
  const logoRef = useRef(null);

  useEffect(() => {
    if (user && messaging) {
      const unsubscribe = onMessage(messaging, (payload) => {
        if (Notification.permission === "granted") {
          new Notification(payload.notification.title, {
            body: payload.notification.body,
            icon: "/favicon.ico"
          });
        } else {
          setSucces(`${payload.notification.title} : ${payload.notification.body}`);
          setTimeout(() => setSucces(""), 4000);
        }
      });
      return () => unsubscribe();
    }
  }, [user]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const refCode = urlParams.get('ref');
      if (refCode) {
        setCodeParrainage(refCode.toUpperCase());
      }
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError || !refreshData?.session) {
        const { data: { session: existing } } = await supabase.auth.getSession();
        if (existing?.user) chargerProfil(existing.user, existing.access_token);
        return;
      }
      chargerProfil(refreshData.session.user, refreshData.session.access_token);
    };
    init();
    chargerPlans();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        chargerProfil(session.user, session.access_token);
      } else {
        setUser(null); setProfil(null); setSolde(0); setBarils(0);
        setTransactions([]);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const fn = (e) => { if (logoRef.current && !logoRef.current.contains(e.target)) setPopupLogo(false); };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, []);

  useEffect(() => {
    document.body.style.overflow = overlay ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [overlay]);

  useEffect(() => {
    if (user && !fcmToken && typeof window !== "undefined") {
      if (Notification.permission !== "denied") {
        const timer = setTimeout(() => {
          setShowNotifBanner(true);
        }, 2000);
        return () => clearTimeout(timer);
      }
    }
  }, [user, fcmToken]);

  useEffect(() => {
    const fn = (e) => { if (e.key === "Escape") fermer(); };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);

  const chargerProfil = async (u, token) => {
    setUser(u);
    if (!token) return;
    
    const headers = {
      'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      'Authorization': 'Bearer ' + token,
      'Content-Type': 'application/json',
    };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';

    try {
      const pRes = await fetch(base + '/profiles?select=*&id=eq.' + u.id, { headers });
      const pData = await pRes.json();
      setProfil(Array.isArray(pData) ? pData[0] || null : null);

      const bRes = await fetch(base + '/user_balances?select=balance&user_id=eq.' + u.id, { headers });
      const bData = await bRes.json();
      setSolde(Array.isArray(bData) ? bData[0]?.balance || 0 : 0);

      const iRes = await fetch(base + '/investments?select=units_held&user_id=eq.' + u.id, { headers });
      const iData = await iRes.json();
      setBarils(Array.isArray(iData) ? iData.reduce(function(acc, i) { return acc + Number(i.units_held); }, 0) : 0);

      const tRes = await fetch(base + '/transactions?select=*&user_id=eq.' + u.id + '&order=created_at.desc&limit=100', { headers });
      const tData = await tRes.json();
      
      let filteredTransactions = [];
      if (Array.isArray(tData)) {
        filteredTransactions = tData.filter(function(t) {
          if (t.status === 'completed' || t.status === 'failed' || t.status === 'cancelled') {
            return true;
          }
          if (t.status === 'pending' && (t.type === 'withdrawal' || t.type === 'share_purchase')) {
            return true;
          }
          return false;
        });
      }
      
      // On limite l'affichage final à 35 lignes maximum
      setTransactions(filteredTransactions.slice(0, 35));
    } catch (err) {
      console.error("Erreur chargement donnees:", err);
    }
  };

  const chargerPlans = async () => {
    const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const cleanBase = rawUrl.trim().replace(/\/$/, "");
    const headers = {
      'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    };
    const fullUrl = `${cleanBase}/rest/v1/tarif_plans?select=*&actif=eq.true&order=ordre_affichage.asc`;
    try {
      const res = await fetch(fullUrl, { headers });
      if (!res.ok) console.error("❌ Erreur HTTP :", res.status, res.statusText);
      const data = await res.json();
      setPlans(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("❌ Erreur chargement plans :", err);
    }
  };

  const ouvrir = (type) => {
    setOverlay(type);
    setErreur("");
    setSucces("");
    if (type === "acheter") chargerPlans();
    if (type === "documentation") chargerDocumentation();
  };

  const fermer = () => { setOverlay(null); setErreur(""); setSucces(""); };

  const getComptesLocaux = () => {
    if (typeof window === "undefined") return [];
    const comptes = localStorage.getItem("blakrock_comptes");
    return comptes ? JSON.parse(comptes) : [];
  };

  const ajouterCompteLocal = (email) => {
    let comptes = getComptesLocaux();
    if (!comptes.includes(email)) {
      if (comptes.length >= 2) comptes.shift();
      comptes.push(email);
      localStorage.setItem("blakrock_comptes", JSON.stringify(comptes));
    }
  };

  const changerDeCompte = async () => {
    await supabase.auth.signOut();
    setUser(null); setProfil(null); setSolde(0); setBarils(0); setTransactions([]);
    setSucces("Déconnecté. Veuillez vous connecter à votre autre compte.");
    ouvrir("connexion");
  };

  const chargerDocumentation = async () => {
    try {
      const { data, error } = await supabase
        .from("app_settings")
        .select("cle, valeur")
        .in("cle", ["doc_pdf_url", "doc_liens_presse"]);
      
      if (!error && data) {
        const pdf = data.find(d => d.cle === "doc_pdf_url")?.valeur || "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf";
        const liensRaw = data.find(d => d.cle === "doc_liens_presse")?.valeur || "[]";
        setDocData({ pdf_url: pdf, liens: JSON.parse(liensRaw) });
      } else {
        setDocData({
          pdf_url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
          liens: [
            { titre: "Article sur BlakRock - TechAfrique", url: "https://example.com/article1" },
            { titre: "BlakRock élu meilleur projet 2026", url: "https://example.com/article2" }
          ]
        });
      }
    } catch (err) {
      console.error("Erreur chargement doc:", err);
    }
  };

  const inscrire = async (e) => {
    e.preventDefault();
    setErreur("");
    
    if (!fInscription.motdepasse) { setErreur("Mot de passe obligatoire."); return; }
    if (fInscription.motdepasse.length < 8) { setErreur("Mot de passe : minimum 8 caractères."); return; }
    if (fInscription.motdepasse !== fInscription.motdepasse2) { setErreur("Les mots de passe ne correspondent pas."); return; }
    if (!fInscription.nom) { setErreur("Nom complet obligatoire."); return; }

    let finalEmail = fInscription.email;
    if (modeInscription === 'phone') {
       if (!fInscription.telephone) { setErreur("Numéro de téléphone obligatoire."); return; }
       if (!finalEmail) {
          const cleanPhone = fInscription.telephone.replace(/[^0-9]/g, '');
          finalEmail = `${cleanPhone}@blakrock.phone`;
       }
    } else {
       if (!finalEmail) { setErreur("Email obligatoire."); return; }
    }

    setChargement(true);
    
    let parrainId = null;
    if (codeParrainage && codeParrainage.trim().length >= 6) {
      const cleanCode = codeParrainage.trim().toUpperCase();
      const { data: parrainData, error: parrainError } = await supabase
        .from('profiles')
        .select('id')
        .eq('referral_code', cleanCode)
        .single();
      
      if (parrainError || !parrainData) {
        setChargement(false);
        setErreur("Code de parrainage invalide ou introuvable.");
        return;
      }
      parrainId = parrainData.id;
    }

    const { data, error } = await supabase.auth.signUp({
      email: finalEmail,
      password: fInscription.motdepasse,
      options: {
        data: { 
          full_name: fInscription.nom,
          phone_number: fInscription.telephone 
        }
      }
    });
    
    if (error) { 
      setChargement(false);
      setErreur(error.message); 
      return; 
    }

    if (data?.user && parrainId) {
      await supabase
        .from('profiles')
        .update({ referred_by: parrainId })
        .eq('id', data.user.id);
    }

    setChargement(false);
    setEtapeInscription(2);
  };

  const connecter = async (e) => {
    e.preventDefault();
    setErreur("");
    
    if (!fConnexion.identifiant || !fConnexion.motdepasse) { 
      setErreur("Remplissez tous les champs."); 
      return; 
    }
    
    setChargement(true);

    let emailDeConnexion = fConnexion.identifiant;
    
    if (!emailDeConnexion.includes('@')) {
      const cleanPhone = emailDeConnexion.replace(/[^0-9]/g, '');
      emailDeConnexion = `${cleanPhone}@blakrock.phone`;
    }

    const { error } = await supabase.auth.signInWithPassword({ 
      email: emailDeConnexion, 
      password: fConnexion.motdepasse 
    });
    
    setChargement(false);
    
    if (error) { 
      console.error("❌ Erreur Supabase :", error.message);
      setErreur("Identifiant ou mot de passe incorrect."); 
      return; 
    }
    
    ajouterCompteLocal(emailDeConnexion);
    fermer();
  };

  const deconnecter = async () => { await supabase.auth.signOut(); fermer(); };

  const resetMdp = async (e) => {
    e.preventDefault(); setErreur("");
    if (!fMdp.email) { setErreur("Entrez votre email."); return; }
    setChargement(true);
    const { error } = await supabase.auth.resetPasswordForEmail(fMdp.email, { redirectTo: window.location.origin });
    setChargement(false);
    if (error) { setErreur(error.message); return; }
    setSucces("Email de réinitialisation envoyé !");
  };

  const lienParrainage = profil?.referral_code
    ? `${typeof window !== "undefined" ? window.location.origin : ""}?ref=${profil.referral_code}`
    : "";

  const copierLien = () => {
    navigator.clipboard.writeText(lienParrainage);
    setSucces("Lien copié !");
    setTimeout(() => setSucces(""), 2000);
  };

  const activerNotifications = async () => {
    if (!messaging) {
      setErreur("Les notifications ne sont pas supportées sur ce navigateur.");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      
      if (permission === "granted") {
        const token = await getToken(messaging, {
          vapidKey: "BMHIE3x-D2DFKeuagBqeppGPCeNK386hT6TFcJB_Nb8j60Kiv0JbYmMA8CofPH0MkjVr9SMkuqxz-yXWO7DBwUM"
        });

        if (token) {
          setFcmToken(token);
          const { error: dbError } = await supabase
            .from('profiles')
            .update({ fcm_token: token })
            .eq('id', user.id);

          if (dbError) {
            console.error("Erreur sauvegarde token:", dbError);
            setErreur("Erreur lors de la sauvegarde du token.");
          } else {
            setSucces("🔔 Notifications activées et sauvegardées !");
            setShowNotifBanner(false);
            setTimeout(() => setSucces(""), 3000);
          }
        } else {
          setErreur("Impossible d'obtenir le token de notification.");
        }
      } else {
        setErreur("Permission de notification refusée.");
        setShowNotifBanner(false);
      }
    } catch (err) {
      console.error("Erreur notification:", err);
      setErreur("Erreur lors de l'activation des notifications.");
    }
  };

  const mettreAJourEmail = async (e) => {
    e.preventDefault();
    setErreur("");
    setSucces("");
    
    if (!nouvelEmail) { setErreur("Email obligatoire."); return; }
    if (!user) { setErreur("Vous devez être connecté."); return; }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(nouvelEmail)) {
      setErreur("Format d'email invalide.");
      return;
    }

    setChargement(true);
    
    try {
      const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();
      
      if (refreshError || !refreshData?.session) {
        setErreur("Session expirée. Veuillez vous reconnecter.");
        setChargement(false);
        fermer();
        setTimeout(() => ouvrir("connexion"), 100);
        return;
      }

      const { data, error } = await supabase.auth.updateUser({ email: nouvelEmail });
      
      setChargement(false);
      
      if (error) { 
        console.error("🔴 ERREUR SUPABASE DÉTAILLÉE :", error); 
        
        if (error.message.includes("already registered")) {
          setErreur("Cet email est déjà utilisé par un autre compte.");
        } else {
          setErreur(error.message || "Erreur lors de la mise à jour de l'email.");
        }
        return; 
      }
      
      setSucces("✅ Lien de confirmation envoyé ! Vérifiez votre nouvelle boîte mail.");
      setTimeout(() => { 
        setNouvelEmail(""); 
        fermer(); 
        setSucces("");
      }, 3000);
      
    } catch (err) {
      console.error("🔴 ERREUR RÉSEAU/CRITIQUE :", err);
      setErreur("Erreur réseau. Réessayez.");
      setChargement(false);
    }
  };

  const uploaderFichierAmbassadeur = async (fichier, type) => {
    if (!fichier) return null;
    const nomFichier = `${Date.now()}-${user.id}-${type}-${fichier.name}`;
    const { error } = await supabase.storage
      .from('ambassador-docs')
      .upload(nomFichier, fichier, { cacheControl: '3600', upsert: false });
    
    if (error) {
      console.error("Erreur upload:", error);
      setErreur("Échec de l'upload du fichier. Vérifiez la taille (max 5Mo).");
      return null;
    }
    
    const { data } = supabase.storage.from('ambassador-docs').getPublicUrl(nomFichier);
    return data.publicUrl;
  };

  const acheterPack = async (pack) => {
    console.log("Pack sélectionné:", pack);
    setErreur("");
    setSucces("");
    setChargement(true);

    try {
      const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError || !refreshData?.session) {
        console.error("Erreur refresh:", refreshError);
        setErreur("Session expirée. Veuillez vous reconnecter.");
        setChargement(false);
        fermer();
        setTimeout(() => ouvrir("connexion"), 100);
        return;
      }

      const token = refreshData.session.access_token;
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/buy-pack`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
            "apikey": process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({ fund_share_id: pack.id }),
        }
      );

      const data = await response.json();
      if (!response.ok || data.error) {
        setErreur(data.error || "Erreur lors de l'achat du pack.");
        setChargement(false);
        return;
      }

      setSucces("✅ Pack acheté avec succès !");
      chargerProfil(refreshData.session.user, token);
      setTimeout(() => { fermer(); setSucces(""); }, 2000);
    } catch (err) {
      console.error("Erreur achat pack:", err);
      setErreur("Erreur réseau. Réessayez.");
    }
    setChargement(false);
  };

  const initierPaiement = async () => {
    setErreur("");
    if (!fDepot.montant || !fDepot.moyen || !fDepot.telephone) { setErreur("Veuillez remplir le montant, le moyen et le numéro de téléphone."); return; }
    if (Number(fDepot.montant) < 2000) { setErreur("Montant minimum : 2 000 FCFA."); return; }

    setChargement(true);
    try {
      const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();
      const token = refreshData?.session?.access_token;
      if (refreshError || !token) {
        setErreur("Session expirée. Veuillez vous reconnecter.");
        setChargement(false);
        fermer();
        setTimeout(() => ouvrir("connexion"), 100);
        return;
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/initiate-payment`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`,
            "apikey": process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({
            amount: Number(fDepot.montant),
            currency: "XAF",
            description: `Dépôt BlakRock — ${fDepot.moyen}`,
            telephone: fDepot.telephone,
          }),
        }
      );

      const data = await response.json();
      
      console.log("🔍 RÉPONSE BRUTE DU SERVEUR :", JSON.stringify(data, null, 2));

      if (!response.ok || data.error) {
        console.error("❌ Erreur détectée :", data);
        setErreur(data.error || "Erreur lors de l'initiation du paiement.");
        setChargement(false);
        return;
      }

      if (data.payment_url) {
        console.log("✅ URL de paiement trouvée. Redirection en cours...");
        window.location.href = data.payment_url;
      } else {
        console.error("❌ L'URL de paiement est manquante dans la réponse :", data);
        setErreur("L'URL de paiement n'a pas été générée. Vérifiez les logs du serveur.");
        setChargement(false);
      }
      
    } catch (err) {
      console.error("Erreur réseau:", err);
      setErreur("Erreur réseau. Réessayez.");
      setChargement(false);
    }
  };

  const demanderRetrait = async () => {
    setErreur("");
    if (!fRetrait.montant || !fRetrait.moyen || !fRetrait.numero) { setErreur("Remplissez tous les champs."); return; }
    if (Number(fRetrait.montant) < 1000) { setErreur("Montant minimum : 1 000 FCFA."); return; }

    setChargement(true);
    try {
      const { error: insertError } = await supabase.from("transactions").insert({
        user_id: user.id,
        type: "withdrawal",
        amount: Number(fRetrait.montant),
        currency: "XAF",
        status: "pending",
        payment_provider: "fedapay",
        moyen_paiement: fRetrait.moyen,
        numero_reception: fRetrait.numero,
      });

      if (insertError) {
        if (insertError.message.toLowerCase().includes("solde") || insertError.code === "P0001") {
          setErreur("Solde insuffisant pour ce retrait.");
        } else {
          setErreur("Erreur lors de la demande de retrait.");
        }
        setChargement(false);
        return;
      }

      setSucces("✅ Demande de retrait enregistrée ! Elle sera traitée sous peu.");
      setFRetrait({ montant: "", moyen: "", numero: "" });
      const { data: { session } } = await supabase.auth.getSession();
      if (session) chargerProfil(session.user, session.access_token);
      setTimeout(() => { fermer(); setSucces(""); }, 2000);
    } catch (err) {
      console.error("Erreur réseau:", err);
      setErreur("Erreur réseau. Réessayez.");
    }
    setChargement(false);
  };

  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet" />
      
      <style>{`
        :root {
          --bg: #F2F2F7; --blanc: #FFFFFF; --noir: #111111; --gris: #8E8E93;
          --gris-clair: #E5E5EA; --or: #F0A500; --or-pale: #F7C94B;
          --vert: #22c55e; --rouge: #ef4444;
          --ombre: 0 4px 24px rgba(0,0,0,0.08); --ombre-lg: 0 8px 40px rgba(0,0,0,0.14);
          --font: 'Inter', system-ui, sans-serif;
        }
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html { scroll-behavior: smooth; }
        body { font-family: var(--font); background: var(--bg); color: var(--noir); -webkit-font-smoothing: antialiased; min-height: 100vh; }
        button { font-family: var(--font); cursor: pointer; }
        a { color: inherit; text-decoration: none; }
        input, select { font-family: var(--font); }
        .header { position: fixed; top: 0; left: 0; right: 0; z-index: 50; display: flex; align-items: center; justify-content: space-between; padding: 1rem 2rem; background: var(--blanc); border-bottom: 1px solid var(--gris-clair); }
        .logo-btn { background: none; border: none; cursor: pointer; font-size: 1.5rem; font-weight: 800; letter-spacing: -.03em; color: var(--noir); padding: 0; position: relative; }
        .logo-btn span { color: var(--or); }
        .logo-popup { position: absolute; top: calc(100% + .75rem); left: 0; background: var(--blanc); border-radius: 12px; box-shadow: var(--ombre-lg); padding: 1.25rem 1.5rem; min-width: 220px; z-index: 200; border: 1px solid var(--gris-clair); text-align: left; }
        .logo-popup-item { display: flex; align-items: center; gap: .75rem; padding: .5rem 0; border-bottom: 1px solid var(--gris-clair); }
        .logo-popup-item:last-child { border-bottom: none; }
        .logo-popup-item .lbl { font-size: .75rem; color: var(--gris); font-weight: 500; }
        .logo-popup-item .val { font-size: 1rem; font-weight: 700; color: var(--noir); }
        .drop-icon { font-size: 1.4rem; }
        .header-r { display: flex; align-items: center; gap: 1rem; }
        .btn-auth { background: none; border: 1px solid var(--gris-clair); padding: .5rem 1.25rem; font-size: .875rem; font-weight: 500; color: var(--noir); border-radius: 8px; transition: background .15s; }
        .btn-auth:hover { background: var(--gris-clair); }
        .btn-auth.or { background: var(--or); border-color: var(--or); color: var(--blanc); font-weight: 600; }
        .btn-auth.or:hover { background: var(--or-pale); border-color: var(--or-pale); }
        .profil-btn { width: 2.5rem; height: 2.5rem; border-radius: 50%; background: var(--gris-clair); border: none; display: flex; align-items: center; justify-content: center; font-size: 1.1rem; position: relative; transition: background .15s; }
        .profil-btn:hover { background: #D1D1D6; }
        .profil-dot { position: absolute; bottom: 2px; right: 2px; width: 10px; height: 10px; border-radius: 50%; background: var(--vert); border: 2px solid var(--blanc); }
        .main { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 6rem 1.5rem 2rem; }
        .carte-centrale { background: var(--blanc); border-radius: 20px; box-shadow: var(--ombre-lg); padding: 3.5rem 3rem; width: 100%; max-width: 700px; text-align: center; position: relative; }
        .solde-label { font-size: .75rem; font-weight: 600; color: var(--gris); letter-spacing: .12em; text-transform: uppercase; display: flex; align-items: center; justify-content: center; gap: .5rem; margin-bottom: 1rem; }
        .oeil-btn { background: none; border: none; font-size: 1rem; color: var(--gris); cursor: pointer; padding: 0; }
        .solde-val { font-size: clamp(2.8rem, 7vw, 5rem); font-weight: 900; color: var(--noir); letter-spacing: -.03em; line-height: 1; margin-bottom: .25rem; cursor: pointer; transition: opacity .2s; display: flex; align-items: baseline; justify-content: center; gap: .75rem; }
        .solde-val:hover { opacity: .75; }
        .solde-devise { font-size: clamp(1.5rem, 4vw, 2.8rem); font-weight: 700; color: var(--gris); }
        .solde-hint { display: flex; align-items: center; justify-content: center; gap: .75rem; font-size: .8125rem; color: var(--gris); margin: 1.5rem 0 0; }
        .hint-line { flex: 1; height: 1px; background: var(--or); opacity: .4; max-width: 80px; }
        .hint-chevron { display: block; text-align: center; color: var(--gris); font-size: .75rem; margin-top: .5rem; }
        .actions { display: flex; gap: 1rem; justify-content: center; margin: 2.5rem 0 0; flex-wrap: wrap; }
        .action-btn { display: flex; align-items: center; gap: .6rem; padding: 1rem 2.5rem; font-size: .9375rem; font-weight: 700; border-radius: 10px; border: none; transition: all .15s; letter-spacing: .04em; text-transform: uppercase; }
        .action-btn.depot { background: var(--or); color: var(--blanc); }
        .action-btn.depot:hover { background: var(--or-pale); transform: translateY(-1px); box-shadow: 0 4px 12px rgba(240,165,0,.3); }
        .action-btn.retrait { background: var(--blanc); color: var(--noir); border: 1.5px solid var(--gris-clair); }
        .action-btn.retrait:hover { border-color: var(--noir); transform: translateY(-1px); }
        .action-btn.acheter { background: var(--noir); color: var(--blanc); }
        .action-btn.acheter:hover { background: #333; transform: translateY(-1px); }
        .footer-pay { margin-top: 3rem; text-align: center; width: 100%; max-width: 700px; }
        .footer-pay p { font-size: .8rem; color: var(--gris); font-weight: 500; margin-bottom: 1rem; letter-spacing: .06em; text-transform: uppercase; }
        .pay-logos { display: flex; align-items: center; justify-content: center; gap: 2rem; flex-wrap: wrap; }
        .pay-logo { display: flex; align-items: center; gap: .4rem; font-size: .9rem; font-weight: 700; }
        .ico-img { width: 2rem; height: 2rem; object-fit: contain; }
        .momo-color { color: #F0A500; } .om-color { color: #FF6600; } .wave-color { color: #1E3A5F; }
        .footer-copy { font-size: .75rem; color: var(--gris); margin-top: 2rem; text-align: center; }
        .ov-fond { position: fixed; inset: 0; z-index: 300; background: rgba(0,0,0,.5); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; padding: 1.5rem; animation: fadeIn .18s ease; }
        @keyframes fadeIn { from{opacity:0} to{opacity:1} }
        .ov-box { background: var(--blanc); border-radius: 16px; box-shadow: var(--ombre-lg); width: 100%; max-width: 460px; padding: 2.5rem; position: relative; animation: slideUp .22s ease; max-height: 90vh; overflow-y: auto; }
        .ov-box.large { max-width: 900px; }
        .ov-box.profil-box { max-width: 340px; padding: 1.75rem; }
        @keyframes slideUp { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:none} }
        .ov-close { position: absolute; top: 1.25rem; right: 1.25rem; background: var(--gris-clair); border: none; width: 2rem; height: 2rem; border-radius: 50%; font-size: .9rem; color: var(--gris); display: flex; align-items: center; justify-content: center; transition: background .15s; }
        .ov-close:hover { background: #D1D1D6; color: var(--noir); }
        .ov-logo { font-size: 1.1rem; font-weight: 800; letter-spacing: -.02em; margin-bottom: 1.75rem; display: block; }
        .ov-logo span { color: var(--or); }
        .ov-h { font-size: 1.5rem; font-weight: 800; margin-bottom: .35rem; letter-spacing: -.02em; }
        .ov-sub { font-size: .875rem; color: var(--gris); margin-bottom: 1.75rem; }
        .ov-sub button { background: none; border: none; color: var(--or); font-size: .875rem; font-weight: 600; padding: 0; }
        .of { display: flex; flex-direction: column; gap: .9rem; }
        .oc { display: flex; flex-direction: column; gap: .35rem; }
        .oc label { font-size: .72rem; font-weight: 600; color: var(--gris); letter-spacing: .08em; text-transform: uppercase; }
        .oc input, .oc select, .oc textarea { background: var(--bg); border: 1.5px solid var(--gris-clair); color: var(--noir); padding: .8rem 1rem; border-radius: 8px; font-size: .9375rem; outline: none; transition: border-color .15s; width: 100%; appearance: none; }
        .oc input::placeholder, .oc textarea::placeholder { color: #B0B0B8; }
        .oc input:focus, .oc select:focus, .oc textarea:focus { border-color: var(--or); }
        .pwd-wrapper { position: relative; width: 100%; }
        .pwd-wrapper input { padding-right: 2.5rem; }
        .pwd-toggle {
          position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
          background: none; border: none; cursor: pointer; color: var(--gris);
          padding: 4px; display: flex; align-items: center; justify-content: center;
          border-radius: 4px; transition: all 0.15s;
        }
        .pwd-toggle:hover { background: var(--gris-clair); color: var(--noir); }
        .o-err { background: #FEF2F2; border: 1px solid #FECACA; color: var(--rouge); padding: .75rem 1rem; border-radius: 8px; font-size: .875rem; }
        .o-ok-msg { background: #F0FDF4; border: 1px solid #BBF7D0; color: #16a34a; padding: .75rem 1rem; border-radius: 8px; font-size: .875rem; }
        .obtn { background: var(--or); color: var(--blanc); padding: .9rem; font-weight: 700; font-size: .9375rem; border: none; border-radius: 8px; width: 100%; transition: background .15s; margin-top: .25rem; display: flex; align-items: center; justify-content: center; gap: .5rem; }
        .obtn:hover:not(:disabled) { background: var(--or-pale); }
        .obtn:disabled { opacity: .6; cursor: not-allowed; }
        .obtn.noir { background: var(--noir); }
        .obtn.noir:hover:not(:disabled) { background: #333; }
        @keyframes spin { to{transform:rotate(360deg)} }
        .spin { width:1rem;height:1rem;border:2px solid rgba(255,255,255,.3);border-top-color:#fff;border-radius:50%;animation:spin .7s linear infinite; }
        .omention { font-size:.72rem;color:var(--gris);line-height:1.6;margin-top:.25rem; }
        .omention a { color:var(--or);cursor:pointer; }
        .profil-user { display:flex;flex-direction:column;gap:.2rem;padding-bottom:1rem;margin-bottom:1rem;border-bottom:1px solid var(--gris-clair); }
        .profil-nom { font-size:1rem;font-weight:700; }
        .profil-info { font-size:.8125rem;color:var(--gris); }
        .profil-menu { display:flex;flex-direction:column;gap:.25rem; }
        .profil-item { display:flex;align-items:center;gap:.75rem; padding:.7rem .5rem;border-radius:8px;background:none;border:none; font-size:.875rem;color:var(--noir);transition:background .15s;width:100%;text-align:left; }
        .profil-item:hover { background:var(--bg); }
        .profil-item.rouge { color:var(--rouge); }
        .profil-item .pi { width:1.5rem;text-align:center;font-size:1rem; }
        .hist-table { width:100%;border-collapse:collapse;margin-top:.5rem; }
        .hist-table th { font-size:.7rem;font-weight:600;color:var(--gris);text-transform:uppercase;letter-spacing:.08em;padding:.6rem .75rem;text-align:left;border-bottom:1px solid var(--gris-clair); }
        .hist-table td { padding:.8rem .75rem;font-size:.875rem;border-bottom:1px solid var(--gris-clair); }
        .hist-table tr:last-child td { border-bottom:none; }
        .badge { font-size:.7rem;font-weight:600;padding:.2rem .6rem;border-radius:99px;display:inline-block; }
        .td-amt { font-weight:700;text-align:right; }
        .packs-grid { display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:1rem;margin-top:1rem; }
        .pack-card { background:var(--bg);border-radius:12px;padding:1.25rem; border:2px solid transparent;transition:all .2s;text-align:center; cursor:pointer; }
        .pack-card:hover,.pack-card.selected { border-color:var(--or);background:var(--blanc);box-shadow:var(--ombre); }
        .pack-nom { font-size:.75rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--gris);margin-bottom:.5rem; }
        .pack-barils { font-size:1.5rem;font-weight:900;color:var(--noir);margin-bottom:.2rem; }
        .pack-barils span { font-size:.875rem;font-weight:500;color:var(--gris); }
        .pack-prix { font-size:.9rem;font-weight:700;color:var(--or);margin-bottom:.75rem; }
        .pack-details { font-size:.75rem;color:var(--gris);display:flex;flex-direction:column;gap:.2rem; }
        .pack-details span { display:flex;justify-content:space-between; }
        .pack-details strong { color:var(--noir); }
        .pack-acheter { background:var(--or);color:var(--blanc);border:none;border-radius:8px;padding:.6rem 1rem;font-weight:700;font-size:.8rem;width:100%;margin-top:.75rem;transition:background .15s; }
        .pack-acheter:hover { background:var(--or-pale); }
        .moyens-grid { display:grid;grid-template-columns:repeat(2,1fr);gap:.75rem;margin-top:.5rem; }
        .moyen-btn { display:flex;align-items:center;gap:.75rem; padding:1rem;border-radius:10px;border:1.5px solid var(--gris-clair); background:var(--blanc);transition:all .15s;font-size:.875rem;font-weight:600; }
        .moyen-btn:hover,.moyen-btn.selected { border-color:var(--or);background:#FFFBF0; }
        .moyen-ico { font-size:1.5rem; }
        .moyen-img { width:1.5rem; height:1.5rem; object-fit:contain; }
        .parrainage-lien { background:var(--bg);border:1.5px solid var(--gris-clair); border-radius:8px;padding:.8rem 1rem; font-size:.8125rem;color:var(--gris); word-break:break-all;margin:1rem 0; font-family:monospace; }
        .of-row { display:grid;grid-template-columns:1fr 1fr;gap:.9rem; }
        .upload-zone { border:1.5px dashed var(--gris-clair);border-radius:8px; padding:1.5rem;text-align:center;cursor:pointer; transition:border-color .15s;background:var(--bg); }
        .upload-zone:hover { border-color:var(--or); }
        .upload-ico { font-size:1.5rem;margin-bottom:.4rem; }
        .upload-lbl { font-size:.8rem;color:var(--gris); }
        .o-confirm { display:flex;flex-direction:column;align-items:flex-start;gap:1rem; }
        .check-cercle { width:3rem;height:3rem;border-radius:50%;background:#F0FDF4;border:2px solid var(--vert);display:flex;align-items:center;justify-content:center;color:var(--vert);font-size:1.2rem; }
        @media(max-width:600px){
          .header { padding:1rem; }
          .carte-centrale { padding:2.5rem 1.5rem; border-radius:16px; }
          .actions { flex-direction:column; }
          .action-btn { width:100%;justify-content:center; }
          .packs-grid { grid-template-columns:1fr 1fr; }
          .of-row { grid-template-columns:1fr; }
          .ov-box { padding:2rem 1.25rem; }
          .moyens-grid { grid-template-columns:1fr; }
        }
      `}</style>

      {overlay && (
        <div className="ov-fond" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
          
          {overlay === "inscription" && (
            <div className="ov-box">
              <button className="ov-close" onClick={fermer}>✕</button>
              <span className="ov-logo">Blak<span>Rock</span></span>
              {etapeInscription === 1 ? (
                <>
                  <h2 className="ov-h">Créer un compte</h2>
                  <p className="ov-sub">Déjà inscrit ? <button onClick={() => { setEtapeInscription(1); ouvrir("connexion"); }}>Se connecter</button></p>
                  
                  <div style={{display:'flex', gap:'0.5rem', marginBottom:'1rem', background:'var(--bg)', padding:'0.25rem', borderRadius:'8px'}}>
                    <button type="button" onClick={() => setModeInscription('email')} style={{flex:1, padding:'0.5rem', borderRadius:'6px', border:'none', fontWeight:600, background: modeInscription==='email' ? 'var(--blanc)' : 'transparent', boxShadow: modeInscription==='email' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none'}}>
                      📧 Par Email
                    </button>
                    <button type="button" onClick={() => setModeInscription('phone')} style={{flex:1, padding:'0.5rem', borderRadius:'6px', border:'none', fontWeight:600, background: modeInscription==='phone' ? 'var(--blanc)' : 'transparent', boxShadow: modeInscription==='phone' ? '0 2px 4px rgba(0,0,0,0.05)' : 'none'}}>
                       Par Téléphone
                    </button>
                  </div>

                  <form className="of" onSubmit={inscrire}>
                    <div className="oc"><label>Nom complet *</label><input type="text" placeholder="Ex: Jean Dupont" value={fInscription.nom} onChange={e => setFInscription({...fInscription, nom: e.target.value})} autoComplete="name" /></div>
                    
                    {modeInscription === 'email' ? (
                      <div className="oc"><label>Email *</label><input type="email" placeholder="vous@exemple.com" value={fInscription.email} onChange={e => setFInscription({...fInscription, email: e.target.value})} autoComplete="email" /></div>
                    ) : (
                      <div className="oc"><label>Numéro de téléphone *</label><input type="tel" placeholder="+237 6XX XXX XXX" value={fInscription.telephone} onChange={e => setFInscription({...fInscription, telephone: e.target.value})} autoComplete="tel" /></div>
                    )}

                    {modeInscription === 'email' && (
                      <div className="oc"><label>Téléphone (Optionnel)</label><input type="tel" placeholder="+237 6XX XXX XXX" value={fInscription.telephone} onChange={e => setFInscription({...fInscription, telephone: e.target.value})} autoComplete="tel" /></div>
                    )}

                    <div className="oc">
                      <label>Mot de passe *</label>
                      <div className="pwd-wrapper">
                        <input type={showPwdInsc ? "text" : "password"} placeholder="Minimum 8 caractères" value={fInscription.motdepasse || ""} onChange={e => setFInscription({...fInscription, motdepasse: e.target.value})} autoComplete="new-password" />
                        <button type="button" className="pwd-toggle" onClick={() => setShowPwdInsc(!showPwdInsc)}>{showPwdInsc ? "🙈" : "👁️"}</button>
                      </div>
                    </div>
                    <div className="oc">
                      <label>Confirmer le mot de passe *</label>
                      <div className="pwd-wrapper">
                        <input type={showPwdInsc2 ? "text" : "password"} placeholder="Répétez le mot de passe" value={fInscription.motdepasse2 || ""} onChange={e => setFInscription({...fInscription, motdepasse2: e.target.value})} autoComplete="new-password" />
                        <button type="button" className="pwd-toggle" onClick={() => setShowPwdInsc2(!showPwdInsc2)}>{showPwdInsc2 ? "" : "👁️"}</button>
                      </div>
                    </div>
                    
                    <div style={{marginTop: '0.5rem'}}>
                      <button 
                        type="button" 
                        onClick={() => setShowParrainage(!showParrainage)} 
                        style={{background: 'none', border: 'none', color: 'var(--or)', fontSize: '0.85rem', fontWeight: 600, padding: 0, cursor: 'pointer'}}
                      >
                        {showParrainage ? "— Masquer le code de parrainage" : "+ J'ai un code de parrainage"}
                      </button>
                      
                      {showParrainage && (
                        <div className="oc" style={{marginTop: '0.75rem'}}>
                          <label>Code de parrainage</label>
                          <input 
                            type="text" 
                            placeholder="Ex: A1B2C3D4" 
                            value={codeParrainage} 
                            onChange={e => setCodeParrainage(e.target.value.toUpperCase())}
                            style={{textTransform: 'uppercase'}}
                          />
                          {codeParrainage && (
                            <small style={{color: "#22c55e", fontSize: "0.75rem", marginTop: "4px", display: "block"}}>
                              ✅ Code pré-rempli depuis le lien
                            </small>
                          )}
                        </div>
                      )}
                    </div>

                    {erreur && <div className="o-err">{erreur}</div>}
                    <button type="submit" className="obtn" disabled={chargement}>{chargement ? <span className="spin" /> : "Créer mon compte →"}</button>
                    <p className="omention">En créant un compte, vous acceptez nos <a>Conditions d&apos;utilisation</a>.</p>
                  </form>
                </>
              ) : (
                <div className="o-confirm">
                  <div className="check-cercle">✓</div>
                  <h2 className="ov-h">Vérifiez votre email !</h2>
                  <p style={{color:"var(--gris)",fontSize:".9rem",lineHeight:1.7}}>Un lien de confirmation a été envoyé à <strong style={{color:"var(--noir)"}}>{fInscription.email}</strong>. Cliquez sur ce lien pour activer votre compte.</p>
                  <button className="obtn" onClick={fermer}>Fermer</button>
                </div>
              )}
            </div>
          )}

          {overlay === "connexion" && (
            <div className="ov-box">
              <button className="ov-close" onClick={fermer}>✕</button>
              <span className="ov-logo">Blak<span>Rock</span></span>
              <h2 className="ov-h">Se connecter</h2>
              <p className="ov-sub">Pas de compte ? <button onClick={() => ouvrir("inscription")}>Créer un compte</button></p>
              <form className="of" onSubmit={connecter}>
                <div className="oc">
                  <label>Email ou Numéro de téléphone</label>
                  <input 
                    type="text" 
                    placeholder="vous@exemple.com ou 6XX XXX XXX" 
                    value={fConnexion.identifiant} 
                    onChange={e => setFConnexion({...fConnexion, identifiant: e.target.value})} 
                    autoComplete="username" 
                  />
                </div>

                <div className="oc">
                  <label>Mot de passe</label>
                  <div className="pwd-wrapper">
                    <input 
                      type={showPwdConn ? "text" : "password"} 
                      placeholder="••••••••" 
                      value={fConnexion.motdepasse} 
                      onChange={e => setFConnexion({...fConnexion, motdepasse: e.target.value})}
                      autoComplete="current-password"
                    />
                    <button type="button" className="pwd-toggle" onClick={() => setShowPwdConn(!showPwdConn)}>
                      {showPwdConn ? "🙈" : "👁️"}
                    </button>
                  </div>
                </div>
                
                {erreur && <div className="o-err">{erreur}</div>}
                <button type="submit" className="obtn" disabled={chargement}>{chargement ? <span className="spin" /> : "Se connecter →"}</button>
                <p className="omention"><a onClick={() => ouvrir("mdp")}>Mot de passe oublié ?</a></p>
              </form>
            </div>
          )}

          {overlay === "mdp" && (
            <div className="ov-box">
              <button className="ov-close" onClick={fermer}>✕</button>
              <span className="ov-logo">Blak<span>Rock</span></span>
              <h2 className="ov-h">Changer le mot de passe</h2>
              <p className="ov-sub">Entrez votre email pour recevoir un lien de réinitialisation.</p>
              <form className="of" onSubmit={resetMdp}>
                <div className="oc"><label>Email</label><input type="email" placeholder="vous@exemple.com" value={fMdp.email} onChange={e => setFMdp({email: e.target.value})} autoComplete="email" /></div>
                {erreur && <div className="o-err">{erreur}</div>}
                {succes && <div className="o-ok-msg">{succes}</div>}
                <button type="submit" className="obtn" disabled={chargement}>{chargement ? <span className="spin" /> : "Envoyer le lien →"}</button>
              </form>
            </div>
          )}

{overlay === "profil" && (
  <div className="ov-box profil-box">
    <button className="ov-close" onClick={fermer}>✕</button>
    <div className="profil-user">
      <span className="profil-nom">{profil?.full_name || "Utilisateur"}</span>
      <span className="profil-info">{user?.email}</span>
      <span className="profil-info">{profil?.phone_number || "—"}</span>
    </div>
    <div className="profil-menu">
      <button className="profil-item" onClick={() => ouvrir("parrainage")}><span className="pi">📌</span> Lien de parrainage</button>
      <button className="profil-item" onClick={() => ouvrir("documentation")}><span className="pi">📚</span> Documentation & Support</button>
      <button className="profil-item" onClick={() => ouvrir("ambassadeur")}><span className="pi">🏆</span> Programme Ambassadeur</button>
      <button className="profil-item" onClick={() => ouvrir("update-email")}><span className="pi">📧</span> Mettre à jour l'email</button>
      
      {/* Le simple et efficace bouton de déconnexion suffit pour changer de compte */}
      <button className="profil-item rouge" onClick={deconnecter}><span className="pi">↩</span> Déconnexion</button>
    </div>
  </div>
)}
          {overlay === "parrainage" && (
            <div className="ov-box">
              <button className="ov-close" onClick={fermer}>✕</button>
              <span className="ov-logo">Blak<span>Rock</span></span>
              <h2 className="ov-h">Votre lien de parrainage</h2>
              <p className="ov-sub" style={{marginBottom:0}}>Partagez ce lien. Chaque inscription via votre lien vous rapporte des récompenses.</p>
              <div className="parrainage-lien">{lienParrainage || "Chargement..."}</div>
              {succes && <div className="o-ok-msg" style={{marginBottom:"1rem"}}>{succes}</div>}
              <button className="obtn" onClick={copierLien}>📋 Copier le lien</button>
            </div>
          )}

          {overlay === "historique" && (
            <div className="ov-box large">
              <button className="ov-close" onClick={fermer}>✕</button>
              <h2 className="ov-h" style={{marginBottom:"1.5rem"}}>Historique des transactions</h2>
              <div style={{overflowX:"auto"}}>
                <table className="hist-table">
                  <thead><tr><th>Date</th><th>Description</th><th>Type</th><th style={{textAlign:"right"}}>Montant</th></tr></thead>
                  <tbody>
                    {!user ? (
                      <tr>
                        <td colSpan="4" style={{textAlign:"center", color:"var(--gris)", padding:"2rem"}}>
                          Veuillez vous connecter pour consulter votre historique des transactions.
                          <br />
                          <button 
                            className="obtn" 
                            style={{marginTop:"1rem", width:"auto", display:"inline-flex", padding:"0.5rem 1.5rem", fontSize:"0.85rem"}} 
                            onClick={() => { fermer(); setTimeout(() => ouvrir("connexion"), 150); }}
                          >
                            Se connecter
                          </button>
                        </td>
                      </tr>
                    ) : transactions.length === 0 ? (
                      <tr>
                        <td colSpan="4" style={{textAlign:"center", color:"var(--gris)", padding:"2rem"}}>
                          Aucune transaction pour le moment.
                        </td>
                      </tr>
                    ) : (
                      transactions.map(t => {
                        const type = TYPES[t.type] || TYPES.deposit;
                        return (
                          <tr key={t.id}>
                            <td style={{color:"var(--gris)",fontSize:".8rem"}}>{new Date(t.created_at).toLocaleDateString("fr-FR")}</td>
                            <td>{t.description || "—"}</td>
                            <td><span className="badge" style={{background:type.couleur+"18",color:type.couleur}}>{type.label}</span></td>
                            <td className="td-amt" style={{color:type.signe==="+"?"var(--vert)":"var(--noir)"}}>{type.signe}{fmt(t.amount)} FCFA</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

                    {overlay === "depot" && (
            <div className="ov-box">
              <button className="ov-close" onClick={fermer}>✕</button>
              <span className="ov-logo">Blak<span>Rock</span></span>
              <h2 className="ov-h">Dépôt</h2>
              <p className="ov-sub">Choisissez votre moyen de paiement</p>
              <div className="of">
                <div className="oc"><label>Montant (FCFA)</label><input type="number" placeholder="Ex: 10 000" min="2000" value={fDepot.montant} onChange={e => setFDepot({...fDepot, montant: e.target.value})} /></div>
                
                {/* CHAMP TÉLÉPHONE OBLIGATOIRE */}
                <div className="oc">
                  <label>Numéro de téléphone pour le paiement *</label>
                  <input type="tel" placeholder="Ex: 2376XXXXXXXX" value={fDepot.telephone} onChange={e => setFDepot({...fDepot, telephone: e.target.value})} />
                </div>

                <div className="moyens-grid">
                  {[
                    {id:"momo", ico:"📱", img:"/img/payment/mtn-momo.svg", nom:"MTN MoMo"},
                    {id:"om", ico:"🟠", img:"/img/payment/orange-money.svg", nom:"Orange Money"},
                    {id:"wave", ico:"🌊", img:"/img/payment/wave.svg", nom:"Wave"},
                    {id:"card", ico:"", img:"/img/payment/card.svg", nom:"Carte"},
                  ].map(m => (
                    <button key={m.id} className={`moyen-btn ${fDepot.moyen===m.id?"selected":""}`} onClick={() => setFDepot({...fDepot, moyen: m.id})}>
                      <span className="moyen-ico">{m.img ? <img src={m.img} alt={m.nom} className="moyen-img" /> : m.ico}</span>{m.nom}
                    </button>
                  ))}
                </div>
                {erreur && <div className="o-err">{erreur}</div>}
                <button className="obtn" onClick={initierPaiement} disabled={chargement}>
                  {chargement ? <span className="spin" /> : "Procéder au paiement →"}
                </button>
                {succes && <div className="o-ok-msg">{succes}</div>}
              </div>
            </div>
          )}

          {overlay === "retrait" && (
            <div className="ov-box">
              <button className="ov-close" onClick={fermer}>✕</button>
              <span className="ov-logo">Blak<span>Rock</span></span>
              <h2 className="ov-h">Retrait</h2>
              <p className="ov-sub">Solde disponible : <strong>{fmt(solde)} FCFA</strong></p>
              <div className="of">
                <div className="oc"><label>Montant (FCFA)</label><input type="number" placeholder="Ex: 5 000" min="1000" max={solde} value={fRetrait.montant} onChange={e => setFRetrait({...fRetrait, montant: e.target.value})} /></div>
                <div className="oc"><label>Numéro de réception</label><input type="tel" placeholder="+237 6XX XXX XXX" value={fRetrait.numero} onChange={e => setFRetrait({...fRetrait, numero: e.target.value})} /></div>
                <div className="moyens-grid">
                  {[
                    {id:"momo", ico:"📱", img:"/img/payment/mtn-momo.svg", nom:"MTN MoMo"},
                    {id:"om", ico:"🟠", img:"/img/payment/orange-money.svg", nom:"Orange Money"},
                    {id:"wave", ico:"🌊", img:"/img/payment/wave.svg", nom:"Wave"},
                  ].map(m => (
                    <button key={m.id} className={`moyen-btn ${fRetrait.moyen===m.id?"selected":""}`} onClick={() => setFRetrait({...fRetrait, moyen: m.id})}>
                      <span className="moyen-ico">{m.img ? <img src={m.img} alt={m.nom} className="moyen-img" /> : m.ico}</span>{m.nom}
                    </button>
                  ))}
                </div>
                {erreur && <div className="o-err">{erreur}</div>}
                {succes && <div className="o-ok-msg">{succes}</div>}
                <button className="obtn noir" onClick={demanderRetrait} disabled={chargement}>
                  {chargement ? <span className="spin" /> : "Confirmer le retrait →"}
                </button>
              </div>
            </div>
          )}

          {overlay === "acheter" && (
            <div className="ov-box large">
              <button className="ov-close" onClick={fermer}>✕</button>
              <h2 className="ov-h">Acheter des barils</h2>
              <p className="ov-sub" style={{marginBottom:"1.5rem"}}>Choisissez votre pack d'investissement</p>
              {erreur && <div className="o-err" style={{marginBottom:"1rem"}}>{erreur}</div>}
              {succes && <div className="o-ok-msg" style={{marginBottom:"1rem"}}>{succes}</div>}
              <div className="packs-grid">
                {plans.map(pack => (
                  <div key={pack.id} className="pack-card">
                    <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:".8rem"}}>
                      <div>
                        <p className="pack-nom">{pack.nom}</p>
                        <p className="pack-barils">{pack.barils} <span>barils</span></p>  
                      </div>
                      {pack.image_url && (
                        <img src={pack.image_url} alt={pack.nom} style={{width: "80px", height: "80px", objectFit: "cover", borderRadius: "8px"}} />
                      )}
                    </div>
                    <p className="pack-prix">{fmt(pack.price)} FCFA</p>
                    <div className="pack-details">
                      <span><span>Revenu/jour</span><strong>{fmt(pack.daily_income)} F</strong></span>
                      <span><span>Cycle</span><strong>{pack.cycle_jours} jours</strong></span>
                      <span><span>Total</span><strong>{fmt(pack.total_income)} F</strong></span>
                      <span><span>Taux</span><strong>{pack.rate_of_return}%</strong></span>
                      <span><span>Tirages</span><strong>{pack.number_of_draws}</strong></span>
                    </div>
                    <button className="pack-acheter" onClick={() => {
                      if (!user) {
                        fermer();
                        setTimeout(() => ouvrir("inscription"), 150);
                      } else {
                        acheterPack(pack);
                      }
                    }}>Acheter →</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {overlay === "ambassadeur" && (
            <div className="ov-box">
              <button className="ov-close" onClick={fermer}>✕</button>
              <span className="ov-logo">Blak<span>Rock</span></span>
              <h2 className="ov-h">Programme Ambassadeur</h2>
              <p className="ov-sub">Concours d&apos;égéries — 2 sélectionnés par pays · 5 pays</p>
              
              {!user ? (
                <div style={{textAlign:"center", padding:"2rem 0"}}>
                  <p style={{marginBottom:"1rem", color:"var(--gris)"}}>Vous devez être connecté pour participer.</p>
                  <button className="obtn" onClick={() => { fermer(); ouvrir("connexion"); }}>Se connecter</button>
                </div>
              ) : (
                <form className="of" onSubmit={async (e) => {
                  e.preventDefault();
                  setErreur("");
                  setUploadEnCours(true);

                  const photoUrl = await uploaderFichierAmbassadeur(fAmbassadeur.photo, "photo");
                  const pieceUrl = await uploaderFichierAmbassadeur(fAmbassadeur.piece, "piece");

                  if (!photoUrl || !pieceUrl) {
                    setUploadEnCours(false);
                    return;
                  }

                  try {
                    const { data: { session } } = await supabase.auth.getSession();
                    const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/register-ambassador`, {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${session.access_token}`,
                        "apikey": process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
                      },
                      body: JSON.stringify({
                        full_name: fAmbassadeur.nom,
                        birth_date: fAmbassadeur.anniversaire,
                        gender: fAmbassadeur.sexe,
                        country: fAmbassadeur.pays,
                        city: fAmbassadeur.ville,
                        photo_url: photoUrl,
                        id_document_url: pieceUrl
                      }),
                    });

                    const data = await response.json();
                    if (!response.ok || data.error) {
                      setErreur(data.error || "Erreur lors de l'inscription.");
                      setUploadEnCours(false);
                      return;
                    }

                    setSucces("Candidature enregistrée ! Redirection vers le paiement...");
                    setTimeout(() => {
                      window.open(data.payment_url, "_blank");
                      fermer();
                      setFAmbassadeur({ nom: "", anniversaire: "", sexe: "", pays: "", ville: "", photo: null, piece: null, photoUrl: "", pieceUrl: "" });
                      setSucces("");
                    }, 1500);

                  } catch (err) {
                    console.error("Erreur réseau:", err);
                    setErreur("Erreur réseau. Réessayez.");
                  }
                  setUploadEnCours(false);
                }}>
                  <div className="of-row">
                    <div className="oc"><label>Nom complet *</label><input required placeholder="Jean Dupont" value={fAmbassadeur.nom} onChange={e => setFAmbassadeur({...fAmbassadeur, nom: e.target.value})} /></div>
                    <div className="oc"><label>Date de naissance *</label><input type="date" required value={fAmbassadeur.anniversaire} onChange={e => setFAmbassadeur({...fAmbassadeur, anniversaire: e.target.value})} /></div>
                  </div>
                  <div className="of-row">
                    <div className="oc"><label>Sexe *</label>
                      <select required value={fAmbassadeur.sexe} onChange={e => setFAmbassadeur({...fAmbassadeur, sexe: e.target.value})}>
                        <option value="">Sélectionner</option>
                        <option>Homme</option><option>Femme</option>
                      </select>
                    </div>
                    <div className="oc"><label>Pays *</label>
                      <select required value={fAmbassadeur.pays} onChange={e => setFAmbassadeur({...fAmbassadeur, pays: e.target.value})}>
                        <option value="">Sélectionner</option>
                        <option>Cameroun</option><option>Sénégal</option>
                        <option>Côte d'Ivoire</option><option>Ghana</option><option>Nigeria</option>
                      </select>
                    </div>
                  </div>
                  <div className="oc"><label>Ville *</label><input required placeholder="Douala, Dakar..." value={fAmbassadeur.ville} onChange={e => setFAmbassadeur({...fAmbassadeur, ville: e.target.value})} /></div>
                  
                  <div className="oc">
                    <label>Photo de profil *</label>
                    <input type="file" accept="image/*" required onChange={e => setFAmbassadeur({...fAmbassadeur, photo: e.target.files[0]})} style={{padding: ".5rem"}} />
                  </div>
                  <div className="oc">
                    <label>Pièce d'identité *</label>
                    <input type="file" accept="image/*,application/pdf" required onChange={e => setFAmbassadeur({...fAmbassadeur, piece: e.target.files[0]})} style={{padding: ".5rem"}} />
                  </div>

                  {erreur && <div className="o-err">{erreur}</div>}
                  {succes && <div className="o-ok-msg">{succes}</div>}
                  
                  <button type="submit" className="obtn" style={{background:"var(--noir)"}} disabled={uploadEnCours || !fAmbassadeur.photo || !fAmbassadeur.piece}>
                    {uploadEnCours ? <span className="spin" /> : "Payer les frais d'inscription (5 150 FCFA) →"}
                  </button>
                </form>
              )}
            </div>
          )}

          {overlay === "update-email" && (
            <div className="ov-box">
              <button className="ov-close" onClick={fermer}>✕</button>
              <span className="ov-logo">Blak<span>Rock</span></span>
              <h2 className="ov-h">Mettre à jour l'email</h2>
              <p className="ov-sub">Entrez votre vraie adresse email. Un lien de confirmation vous sera envoyé.</p>
              <form className="of" onSubmit={mettreAJourEmail}>
                <div className="oc"><label>Nouvel Email *</label><input type="email" placeholder="vous@exemple.com" value={nouvelEmail} onChange={e => setNouvelEmail(e.target.value)} /></div>
                {erreur && <div className="o-err">{erreur}</div>}
                {succes && <div className="o-ok-msg">{succes}</div>}
                <button type="submit" className="obtn" disabled={chargement}>{chargement ? <span className="spin" /> : "Envoyer le lien →"}</button>
              </form>
            </div>
          )}

               {overlay === "documentation" && (
            <div className="ov-box large">
              <button className="ov-close" onClick={fermer}>✕</button>
              <span className="ov-logo">Blak<span>Rock</span></span>
              <h2 className="ov-h">Documentation & Support</h2>
              <p className="ov-sub">Tout ce que vous devez savoir pour maîtriser la plateforme.</p>
              
              <div style={{ marginBottom: "2rem" }}>
                <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.5rem" }}>📄 Guide d'utilisation (PDF)</h3>
                
                {/* ✅ CORRECTION ICI : On vérifie si l'URL existe avant d'afficher l'iframe */}
                {docData.pdf_url ? (
                  <>
                    <div style={{ 
                      border: "1px solid var(--gris-clair)", 
                      borderRadius: "8px", 
                      overflow: "hidden", 
                      height: "400px", 
                      background: "var(--bg)" 
                    }}>
                      <iframe 
                        src={docData.pdf_url} 
                        width="100%" 
                        height="100%" 
                        style={{ border: "none" }}
                        title="Guide BlakRock"
                      />
                    </div>
                    <a 
                      href={docData.pdf_url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      style={{ 
                        display: "inline-block", 
                        marginTop: "0.75rem", 
                        color: "var(--or)", 
                        fontWeight: 600, 
                        fontSize: "0.875rem",
                        textDecoration: "underline"
                      }}
                    >
                      ⬇️ Télécharger le PDF
                    </a>
                  </>
                ) : (
                  // Message de secours si aucun PDF n'est configuré
                  <div style={{ 
                    padding: "2rem", 
                    textAlign: "center", 
                    color: "var(--gris)", 
                    background: "var(--bg)", 
                    borderRadius: "8px", 
                    border: "1px dashed var(--gris-clair)" 
                  }}>
                    📄 Le guide PDF n'est pas encore disponible. Veuillez contacter l'administration.
                  </div>
                )}
              </div>

              <div style={{ marginBottom: "2rem" }}>
                <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.5rem" }}>📰 Ils parlent de nous</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {docData.liens && docData.liens.length > 0 ? (
                    docData.liens.map((lien, index) => (
                      <a 
                        key={index}
                        href={lien.url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        style={{ 
                          display: "flex", 
                          alignItems: "center", 
                          gap: "0.75rem",
                          padding: "1rem",
                          background: "var(--bg)",
                          borderRadius: "8px",
                          border: "1px solid var(--gris-clair)",
                          transition: "all 0.15s",
                          color: "var(--noir)",
                          textDecoration: "none"
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.borderColor = "var(--or)"}
                        onMouseLeave={(e) => e.currentTarget.style.borderColor = "var(--gris-clair)"}
                      >
                        <span style={{ fontSize: "1.2rem" }}>🔗</span>
                        <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>{lien.titre}</span>
                      </a>
                    ))
                  ) : (
                    <p style={{ fontSize: "0.875rem", color: "var(--gris)", fontStyle: "italic" }}>Aucun article de presse pour le moment.</p>
                  )}
                </div>
              </div>

              <div>
                <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.5rem" }}>📞 Besoin d'aide ?</h3>
                <p style={{ fontSize: "0.875rem", color: "var(--gris)", marginBottom: "1rem" }}>
                  Notre équipe support est disponible pour répondre à toutes vos questions.
                </p>
                <a 
                  href="mailto:support@blakrock.com" 
                  className="obtn" 
                  style={{ textAlign: "center", textDecoration: "none" }}
                >
                  Contacter le support
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      <header className="header">
        <div style={{position:"relative"}} ref={logoRef}>
          <button className="logo-btn" onClick={() => setPopupLogo(!popupLogo)}>
            Blak<span>Rock</span>
          </button>
          {popupLogo && (
            <div className="logo-popup">
              <div className="logo-popup-item">
                <span className="drop-icon">🛢️</span>
                <div>
                  <p className="lbl">Total actif (Plateforme)</p>
                  <p className="val">{fmt(totalBarils)} Barils</p>
                </div>
              </div>
              <div className="logo-popup-item">
                <span className="drop-icon">🛢️</span>
                <div>
                  <p className="lbl">Vos actifs (Vous)</p>
                  <p className="val">{fmt(barils)} Barils</p>
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="header-r">
          {user ? (
            <button className="profil-btn" onClick={() => ouvrir("profil")}>
              👤
              <span className="profil-dot" />
            </button>
          ) : (
            <>
              <button className="btn-auth" onClick={() => ouvrir("connexion")}>Se connecter</button>
              <button className="btn-auth or" onClick={() => ouvrir("inscription")}>S&apos;inscrire</button>
            </>
          )}
        </div>
      </header>

      <main className="main">
        <div className="carte-centrale">
          <p className="solde-label">
            Solde disponible
            <button className="oeil-btn" onClick={() => setSoldeVisible(!soldeVisible)}>
              {soldeVisible ? "👁" : "🙈"}
            </button>
          </p>
          <div className="solde-val" onClick={() => ouvrir("historique")}>
            {soldeVisible ? fmt(solde) : "••••••"}
            <span className="solde-devise">FCFA</span>
          </div>

          <div className="actions">
            <button className="action-btn depot" onClick={() => user ? ouvrir("depot") : ouvrir("connexion")}>
              <span>↑</span> Dépôt
            </button>
            <button className="action-btn retrait" onClick={() => user ? ouvrir("retrait") : ouvrir("connexion")}>
              <span>↓</span> Retrait
            </button>
            <button className="action-btn acheter" onClick={() => ouvrir("acheter")}>
              <span>🛒</span> Acheter
            </button>
          </div>

          {user && (
            <>
              <div className="solde-hint" onClick={() => ouvrir("historique")} style={{cursor:"pointer"}}>
                <span className="hint-line" />
                Cliquez sur le solde pour voir l&apos;historique des transactions
                <span className="hint-line" />
              </div>
              <span className="hint-chevron">∨</span>
            </>
          )}
        </div>

        <div className="footer-pay">
          <p>Moyens de paiement acceptés</p>
          <div className="pay-logos">
            <div className="pay-logo momo-color"><img src="/img/payment/mtn-momo.svg" alt="MTN MoMo" className="ico-img" />MoMo</div>
            <div className="pay-logo om-color"><img src="/img/payment/orange-money.svg" alt="Orange Money" className="ico-img" />Orange Money</div>
            <div className="pay-logo wave-color"><img src="/img/payment/wave.svg" alt="Wave" className="ico-img" />wave</div>
            <div className="pay-logo wave-color"><img src="/img/payment/card.svg" alt="Card" className="ico-img" />card</div>
          </div>
        </div>

        <p className="footer-copy">© 2026 BlakRock. Tous droits réservés.</p>
      </main>

      {showNotifBanner && (
        <div style={{
          position: "fixed",
          bottom: "20px",
          left: "50%",
          transform: "translateX(-50%)",
          background: "var(--noir)",
          color: "var(--blanc)",
          padding: "1rem 1.5rem",
          borderRadius: "12px",
          boxShadow: "0 8px 32px rgba(0,0,0,0.2)",
          display: "flex",
          alignItems: "center",
          gap: "1rem",
          zIndex: 1000,
          maxWidth: "90vw",
          width: "400px",
          animation: "slideUp 0.3s ease"
        }}>
          <span style={{ fontSize: "1.5rem" }}>🔔</span>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: "0.875rem", fontWeight: 600, margin: 0 }}>Restez informé en temps réel</p>
            <p style={{ fontSize: "0.75rem", color: "#A0A0A0", margin: "0.25rem 0 0 0" }}>Recevez vos dividendes et alertes directement ici.</p>
          </div>
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button 
              onClick={() => setShowNotifBanner(false)}
              style={{ background: "transparent", border: "none", color: "#A0A0A0", fontSize: "0.8rem", cursor: "pointer", padding: "0.5rem" }}
            >
              Plus tard
            </button>
            <button 
              onClick={activerNotifications}
              style={{ background: "var(--or)", color: "var(--blanc)", border: "none", borderRadius: "6px", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer", padding: "0.5rem 1rem" }}
            >
              Activer
            </button>
          </div>
        </div>
      )}
    </>
  );
}
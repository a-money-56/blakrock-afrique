"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

// ══════════════════════════════════════════════════════════════
// COMPOSANT : Formulaire de Plan (Création / Modification)
// ══════════════════════════════════════════════════════════════
function PlanForm({ planInitial, onSave, onUploadImage, onCancel }) {
  const [form, setForm] = useState(planInitial || {
    nom: "", barils: "", price: "", daily_income: "",
    cycle_jours: "", rate_of_return: "", number_of_draws: "", image_url: ""
  });
  const [fichierImage, setFichierImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(planInitial?.image_url || "");
  const [enCours, setEnCours] = useState(false);

  const handleFichier = (e) => {
    const f = e.target.files[0];
    if (f) {
      setFichierImage(f);
      setPreviewUrl(URL.createObjectURL(f));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setEnCours(true);
    let imageUrl = form.image_url;
    if (fichierImage) {
      const url = await onUploadImage(fichierImage);
      if (url) imageUrl = url;
    }
    await onSave({ ...form, image_url: imageUrl });
    setEnCours(false);
  };

  return (
    <form onSubmit={handleSubmit} style={{display:"flex", flexDirection:"column", gap:".9rem"}}>
      <div>
        <label style={{fontSize:".7rem", color:"var(--gris)", textTransform:"uppercase", display:"block", marginBottom:".4rem"}}>Image du produit</label>
        {previewUrl && <img src={previewUrl} alt="Aperçu" style={{width:"100%", height:"120px", objectFit:"cover", borderRadius:"8px", marginBottom:".6rem"}} />}
        <input type="file" accept="image/*" onChange={handleFichier} style={{fontSize:".8rem", color:"var(--gris)"}} />
      </div>
      <div>
        <label style={{fontSize:".7rem", color:"var(--gris)", textTransform:"uppercase", display:"block", marginBottom:".4rem"}}>Nom du plan</label>
        <input value={form.nom} onChange={e => setForm({...form, nom: e.target.value})} placeholder="Ex: Starter" style={{width:"100%", background:"#0F0F12", border:"1px solid #2A2A31", color:"#fff", padding:".7rem 1rem", borderRadius:"8px"}} />
      </div>
      <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:".7rem"}}>
        <div>
          <label style={{fontSize:".7rem", color:"var(--gris)", textTransform:"uppercase", display:"block", marginBottom:".4rem"}}>Barils</label>
          <input type="number" value={form.barils} onChange={e => setForm({...form, barils: e.target.value})} style={{width:"100%", background:"#0F0F12", border:"1px solid #2A2A31", color:"#fff", padding:".7rem 1rem", borderRadius:"8px"}} />
        </div>
        <div>
          <label style={{fontSize:".7rem", color:"var(--gris)", textTransform:"uppercase", display:"block", marginBottom:".4rem"}}>Prix (FCFA)</label>
          <input type="number" value={form.price} onChange={e => setForm({...form, price: e.target.value})} style={{width:"100%", background:"#0F0F12", border:"1px solid #2A2A31", color:"#fff", padding:".7rem 1rem", borderRadius:"8px"}} />
        </div>
      </div>
      <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:".7rem"}}>
        <div>
          <label style={{fontSize:".7rem", color:"var(--gris)", textTransform:"uppercase", display:"block", marginBottom:".4rem"}}>Daily Income</label>
          <input type="number" value={form.daily_income} onChange={e => setForm({...form, daily_income: e.target.value})} style={{width:"100%", background:"#0F0F12", border:"1px solid #2A2A31", color:"#fff", padding:".7rem 1rem", borderRadius:"8px"}} />
        </div>
        <div>
          <label style={{fontSize:".7rem", color:"var(--gris)", textTransform:"uppercase", display:"block", marginBottom:".4rem"}}>Cycle (jours)</label>
          <input type="number" value={form.cycle_jours} onChange={e => setForm({...form, cycle_jours: e.target.value})} style={{width:"100%", background:"#0F0F12", border:"1px solid #2A2A31", color:"#fff", padding:".7rem 1rem", borderRadius:"8px"}} />
        </div>
      </div>
      <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:".7rem"}}>
        <div>
          <label style={{fontSize:".7rem", color:"var(--gris)", textTransform:"uppercase", display:"block", marginBottom:".4rem"}}>Taux de rendement (%)</label>
          <input type="number" value={form.rate_of_return} onChange={e => setForm({...form, rate_of_return: e.target.value})} style={{width:"100%", background:"#0F0F12", border:"1px solid #2A2A31", color:"#fff", padding:".7rem 1rem", borderRadius:"8px"}} />
        </div>
        <div>
          <label style={{fontSize:".7rem", color:"var(--gris)", textTransform:"uppercase", display:"block", marginBottom:".4rem"}}>Nombre de tirages</label>
          <input type="number" value={form.number_of_draws} onChange={e => setForm({...form, number_of_draws: e.target.value})} style={{width:"100%", background:"#0F0F12", border:"1px solid #2A2A31", color:"#fff", padding:".7rem 1rem", borderRadius:"8px"}} />
        </div>
      </div>
      <div style={{display:"flex", gap:".7rem", marginTop:".5rem"}}>
        <button type="submit" disabled={enCours} style={{flex:1, background:"#F0A500", color:"#000", border:"none", padding:".8rem", borderRadius:"8px", fontWeight:700}}>
          {enCours ? "Enregistrement..." : "Enregistrer"}
        </button>
        <button type="button" onClick={onCancel} style={{flex:1, background:"#2A2A31", color:"#fff", border:"none", padding:".8rem", borderRadius:"8px", fontWeight:600}}>Annuler</button>
      </div>
    </form>
  );
}

const fmt = (n) => Number(n || 0).toLocaleString("fr-FR");

export default function AdminDashboard() {
  const [verifie, setVerifie] = useState(false);
  const [autorise, setAutorise] = useState(false);
  const [chargementAcces, setChargementAcces] = useState(true);

  const [emailLogin, setEmailLogin] = useState("");
  const [mdpLogin, setMdpLogin] = useState("");
  const [erreurLogin, setErreurLogin] = useState("");
  const [chargementLogin, setChargementLogin] = useState(false);

  const [onglet, setOnglet] = useState("utilisateurs");
  const [utilisateurs, setUtilisateurs] = useState([]);
  const [chargementData, setChargementData] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [filtreKyc, setFiltreKyc] = useState("tous");
  const [utilisateurSelectionne, setUtilisateurSelectionne] = useState(null);

  const [plans, setPlans] = useState([]);
  const [chargementPlans, setChargementPlans] = useState(false);
  const [planEnEdition, setPlanEnEdition] = useState(null);
  const [nouveauPlan, setNouveauPlan] = useState(false);

  const [statsFonds, setStatsFonds] = useState({ total_depots_confirmed: 0, montant_total_depots: 0, total_retraits_confirmed: 0, montant_total_retraits: 0, depots_en_attente: 0, retraits_en_attente: 0, investments_actifs: 0, barils_actifs: 0 });
  const [chargementStats, setChargementStats] = useState(false);
  
  const [depots, setDepots] = useState([]);
  const [chargementDepots, setChargementDepots] = useState(false);
  
  const [retraits, setRetraits] = useState([]);
  const [chargementRetraits, setChargementRetraits] = useState(false);

  const [settings, setSettings] = useState({ auto_withdrawals: true, parrainage_niveau1_pct: 5, parrainage_niveau2_pct: 2 });
  const [chargementSettings, setChargementSettings] = useState(false);

  // NOUVEAU : États pour la documentation
  const [docSettings, setDocSettings] = useState({ pdf_url: "", liens: [] });
  const [chargementDoc, setChargementDoc] = useState(false);

  const [logs, setLogs] = useState([]);
  const [chargementLogs, setChargementLogs] = useState(false);

  useEffect(() => { verifierAcces(); }, []);

  const verifierAcces = async () => {
    setChargementAcces(true);
    const { data: refreshData } = await supabase.auth.refreshSession();
    const session = refreshData?.session;

    if (!session) { setVerifie(true); setAutorise(false); setChargementAcces(false); return; }

    const headers = { 'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Authorization': `Bearer ${session.access_token}` };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';

    try {
      const res = await fetch(`${base}/profiles?select=is_admin,full_name&id=eq.${session.user.id}`, { headers });
      const data = await res.json();
      const isAdmin = Array.isArray(data) ? data[0]?.is_admin : false;

      if (isAdmin) {
        setAutorise(true);
        chargerUtilisateurs(session.access_token);
      } else {
        setAutorise(false);
      }
    } catch (err) {
      console.error("Erreur vérification rôle:", err);
      setAutorise(false);
    }
    setVerifie(true);
    setChargementAcces(false);
  };

  const connecterAdmin = async (e) => {
    e.preventDefault(); setErreurLogin("");
    if (!emailLogin || !mdpLogin) { setErreurLogin("Remplissez tous les champs."); return; }
    setChargementLogin(true);
    const { error } = await supabase.auth.signInWithPassword({ email: emailLogin, password: mdpLogin });
    setChargementLogin(false);
    if (error) { setErreurLogin("Email ou mot de passe incorrect."); return; }
    verifierAcces();
  };

  const deconnecter = async () => { await supabase.auth.signOut(); setAutorise(false); setUtilisateurs([]); };

  const chargerUtilisateurs = async (token) => {
    setChargementData(true);
    const headers = { 'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Authorization': `Bearer ${token}` };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';
    try {
      const res = await fetch(`${base}/profiles?select=*&order=created_at.desc`, { headers });
      const data = await res.json();
      setUtilisateurs(Array.isArray(data) ? data : []);
    } catch (err) { console.error("Erreur chargement utilisateurs:", err); }
    setChargementData(false);
  };

  const chargerPlans = async () => {
    setChargementPlans(true);
    const { data: { session } } = await supabase.auth.getSession();
    const headers = { 'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Authorization': `Bearer ${session.access_token}` };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';
    try {
      const res = await fetch(`${base}/tarif_plans?select=*&order=ordre_affichage.asc`, { headers });
      const data = await res.json();
      setPlans(Array.isArray(data) ? data : []);
    } catch (err) { console.error("Erreur chargement plans:", err); }
    setChargementPlans(false);
  };

  const sauvegarderPlan = async (plan) => {
    try {
      const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError || !refreshData?.session) {
        alert("Session expirée. Veuillez vous reconnecter.");
        await supabase.auth.signOut();
        window.location.href = "/admin";
        return;
      }
      const token = refreshData.session.access_token;

      const updates = {
        nom: plan.nom,
        barils: Number(plan.barils),
        price: Number(plan.price),
        daily_income: Number(plan.daily_income),
        cycle_jours: Number(plan.cycle_jours),
        total_income: Number(plan.daily_income) * Number(plan.cycle_jours),
        rate_of_return: Number(plan.rate_of_return),
        number_of_draws: Number(plan.number_of_draws),
        actif: plan.actif !== undefined ? plan.actif : true,
        image_url: plan.image_url,
      };

      const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-update-pack`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
          "apikey": process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ pack_id: plan.id || "new", updates: updates }),
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        alert("Erreur : " + (data.error || "Erreur inconnue"));
        return;
      }

      alert("✅ Plan enregistré avec succès !");
      chargerPlans();
      setPlanEnEdition(null);
      setNouveauPlan(false);
    } catch (err) {
      console.error("Erreur sauvegarde plan:", err);
      alert("Erreur réseau lors de la sauvegarde.");
    }
  };

  const chargerStatsFonds = async () => {
    setChargementStats(true);
    const { data: { session } } = await supabase.auth.getSession();
    const headers = { 'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Authorization': `Bearer ${session.access_token}` };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';
    try {
      const res = await fetch(`${base}/stats_fonds_admin?select=*`, { headers });
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) setStatsFonds(data[0]);
    } catch (err) { console.error("Erreur chargement stats fonds:", err); }
    setChargementStats(false);
  };

  const chargerDepots = async () => {
    setChargementDepots(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setChargementDepots(false); return; }
    
    const headers = { 'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Authorization': `Bearer ${session.access_token}` };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';

    try {
      const res = await fetch(`${base}/transactions?select=*,profiles(full_name,phone_number)&type=eq.deposit&status=eq.pending&order=created_at.desc`, { headers });
      const data = await res.json();
      setDepots(Array.isArray(data) ? data : []);
    } catch (err) { console.error("Erreur chargement dépôts:", err); }
    setChargementDepots(false);
  };

  const confirmerDepot = async (transactionId) => {
    if (!confirm("Confirmer ce dépôt ? Le solde de l'utilisateur sera crédité et les bonus de parrainage distribués.")) return;
    
    try {
      const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError || !refreshData?.session) {
        alert("Session expirée. Veuillez vous reconnecter.");
        await supabase.auth.signOut();
        window.location.href = "/admin";
        return;
      }
      const token = refreshData.session.access_token;

      const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-confirm-deposit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
          "apikey": process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ transaction_id: transactionId }),
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        alert("Erreur : " + (data.error || "Erreur inconnue"));
        return;
      }

      alert("✅ " + data.message);
      chargerDepots();
      chargerStatsFonds();
    } catch (err) {
      console.error("Erreur confirmation dépôt:", err);
      alert("Erreur réseau lors de la confirmation.");
    }
  };

  const chargerRetraits = async () => {
    setChargementRetraits(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setChargementRetraits(false); return; }
    
    const headers = { 'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Authorization': `Bearer ${session.access_token}` };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';

    try {
      const res = await fetch(`${base}/transactions?select=*,profiles(full_name,phone_number)&type=eq.withdrawal&status=eq.pending&order=created_at.desc`, { headers });
      const data = await res.json();
      setRetraits(Array.isArray(data) ? data : []);
    } catch (err) { console.error("Erreur chargement retraits:", err); }
    setChargementRetraits(false);
  };

  const validerRetrait = async (transactionId) => {
    if (!confirm("Valider ce retrait ? Le statut passera à 'Effectué' et sera enregistré dans les logs.")) return;
    try {
      const { data: refreshData, error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError || !refreshData?.session) {
        alert("Session expirée. Veuillez vous reconnecter.");
        await supabase.auth.signOut();
        window.location.href = "/admin";
        return;
      }
      const token = refreshData.session.access_token;

      const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-validate-withdrawal`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
          "apikey": process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ transaction_id: transactionId }),
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        alert("Erreur : " + (data.error || "Erreur inconnue"));
        return;
      }

      alert("✅ " + data.message);
      chargerRetraits();
      chargerStatsFonds();
    } catch (err) {
      console.error("Erreur validation retrait:", err);
      alert("Erreur réseau lors de la validation.");
    }
  };

  const chargerSettings = async () => {
    setChargementSettings(true);
    const { data: { session } } = await supabase.auth.getSession();
    const headers = { 'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Authorization': `Bearer ${session.access_token}` };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';
    try {
      const res = await fetch(`${base}/platform_settings?select=cle,valeur`, { headers });
      const data = await res.json();
      if (Array.isArray(data)) {
        const newSettings = { ...settings };
        data.forEach(item => {
          if (item.cle === 'auto_withdrawals') newSettings.auto_withdrawals = item.valeur === 'true';
          if (item.cle === 'parrainage_niveau1_pct') newSettings.parrainage_niveau1_pct = Number(item.valeur);
          if (item.cle === 'parrainage_niveau2_pct') newSettings.parrainage_niveau2_pct = Number(item.valeur);
        });
        setSettings(newSettings);
      }
    } catch (err) { console.error("Erreur chargement settings:", err); }
    setChargementSettings(false);
  };

  const sauvegarderSettings = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const headers = { 'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Authorization': `Bearer ${session.access_token}`, 'Content-Type': 'application/json' };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';
    try {
      await fetch(`${base}/platform_settings?cle=eq.auto_withdrawals`, { method: 'PATCH', headers, body: JSON.stringify({ valeur: String(settings.auto_withdrawals) }) });
      await fetch(`${base}/platform_settings?cle=eq.parrainage_niveau1_pct`, { method: 'PATCH', headers, body: JSON.stringify({ valeur: String(settings.parrainage_niveau1_pct) }) });
      await fetch(`${base}/platform_settings?cle=eq.parrainage_niveau2_pct`, { method: 'PATCH', headers, body: JSON.stringify({ valeur: String(settings.parrainage_niveau2_pct) }) });
      alert("Paramètres sauvegardés !");
    } catch (err) { alert("Erreur lors de la sauvegarde."); }
  };

  // NOUVEAU : Charger les paramètres de documentation
  const chargerDocSettings = async () => {
    setChargementDoc(true);
    const { data: { session } } = await supabase.auth.getSession();
    const headers = { 'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Authorization': `Bearer ${session.access_token}` };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';
    try {
      const res = await fetch(`${base}/app_settings?select=cle,valeur&cle=in.(doc_pdf_url,doc_liens_presse)`, { headers });
      const data = await res.json();
      if (Array.isArray(data)) {
        const pdf = data.find(d => d.cle === 'doc_pdf_url')?.valeur || "";
        const liensRaw = data.find(d => d.cle === 'doc_liens_presse')?.valeur || "[]";
        setDocSettings({ pdf_url: pdf, liens: JSON.parse(liensRaw) });
      }
    } catch (err) { console.error("Erreur chargement doc settings:", err); }
    setChargementDoc(false);
  };

  // NOUVEAU : Sauvegarder les paramètres de documentation (Upsert)
  const sauvegarderDocSettings = async () => {
    setChargementDoc(true);
    const { data: { session } } = await supabase.auth.getSession();
    const headers = { 
      'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 
      'Authorization': `Bearer ${session.access_token}`, 
      'Content-Type': 'application/json',
      'Prefer': 'resolution=merge-duplicates' // Active l'upsert (création ou mise à jour)
    };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';
    try {
      // 1. Sauvegarder l'URL du PDF
      await fetch(`${base}/app_settings`, { 
        method: 'POST', 
        headers, 
        body: JSON.stringify({ cle: 'doc_pdf_url', valeur: docSettings.pdf_url }) 
      });
      
      // 2. Sauvegarder les liens (en tant que chaîne JSON)
      await fetch(`${base}/app_settings`, { 
        method: 'POST', 
        headers, 
        body: JSON.stringify({ cle: 'doc_liens_presse', valeur: JSON.stringify(docSettings.liens) }) 
      });
      alert("✅ Documentation mise à jour avec succès !");
      chargerDocSettings(); // Recharger pour être sûr
    } catch (err) { 
      alert("Erreur lors de la sauvegarde."); 
      console.error(err);
    }
    setChargementDoc(false);
  };

  const uploaderImage = async (fichier) => {
    if (!fichier) return null;
    const nomFichier = `${Date.now()}-${fichier.name}`;
    const { data, error } = await supabase.storage.from('plan-images').upload(nomFichier, fichier, { cacheControl: '3600', upsert: false });
    if (error) { console.error("Erreur upload image:", error); return null; }
    const { data: urlData } = supabase.storage.from('plan-images').getPublicUrl(nomFichier);
    return urlData.publicUrl;
  };

  const toggleActifPlan = async (planId, actifActuel) => {
    const { data: { session } } = await supabase.auth.getSession();
    const headers = { 'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Authorization': `Bearer ${session.access_token}`, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';
    await fetch(`${base}/tarif_plans?id=eq.${planId}`, { method: 'PATCH', headers, body: JSON.stringify({ actif: !actifActuel }) });
    chargerPlans();
  };

  const supprimerPlan = async (planId, nom) => {
    if (!confirm(`Supprimer définitivement le plan "${nom}" ?`)) return;
    const { data: { session } } = await supabase.auth.getSession();
    const headers = { 'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Authorization': `Bearer ${session.access_token}` };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';
    try {
      await fetch(`${base}/tarif_plans?id=eq.${planId}`, { method: 'DELETE', headers });
      chargerPlans();
    } catch (err) { alert("Impossible de supprimer ce plan."); }
  };

  const changerKycStatus = async (userId, nouveauStatut) => {
    const { data: { session } } = await supabase.auth.getSession();
    const headers = { 'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Authorization': `Bearer ${session.access_token}`, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';
    try {
      await fetch(`${base}/profiles?id=eq.${userId}`, { method: 'PATCH', headers, body: JSON.stringify({ kyc_status: nouveauStatut }) });
      chargerUtilisateurs(session.access_token);
      setUtilisateurSelectionne(null);
    } catch (err) { console.error("Erreur mise à jour KYC:", err); }
  };

  const chargerLogs = async () => {
    setChargementLogs(true);
    const { data: { session } } = await supabase.auth.getSession();
    const headers = { 'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 'Authorization': `Bearer ${session.access_token}` };
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL + '/rest/v1';
    try {
      const res = await fetch(`${base}/admin_logs?select=*,profiles(full_name)&order=created_at.desc&limit=50`, { headers });
      const data = await res.json();
      setLogs(Array.isArray(data) ? data : []);
    } catch (err) { console.error("Erreur chargement logs:", err); }
    setChargementLogs(false);
  };

  const utilisateursFiltres = utilisateurs.filter(u => {
    const matchRecherche = !recherche || u.full_name?.toLowerCase().includes(recherche.toLowerCase()) || u.phone_number?.includes(recherche) || u.id.includes(recherche);
    const matchKyc = filtreKyc === "tous" || u.kyc_status === filtreKyc;
    return matchRecherche && matchKyc;
  });

  const KYC_BADGES = { not_submitted: { label: "Non soumis", couleur: "#8E8E93" }, pending: { label: "En attente", couleur: "#F0A500" }, approved: { label: "Validé", couleur: "#22c55e" }, rejected: { label: "Rejeté", couleur: "#ef4444" } };

  const css = `
    :root { --bg:#0F0F12; --panel:#18181C; --panel2:#212127; --gris:#8E8E93; --gris-clair:#2A2A31; --blanc:#FFFFFF; --or:#F0A500; --or-pale:#F7C94B; --vert:#22c55e; --rouge:#ef4444; --font:'Inter',system-ui,sans-serif; --font-mono:'JetBrains Mono',monospace; }
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;} body{font-family:var(--font);background:var(--bg);color:var(--blanc);min-height:100vh;} button{font-family:var(--font);cursor:pointer;} input,select{font-family:var(--font);}
    .login-wrap{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:2rem;} .login-box{background:var(--panel);border-radius:16px;padding:3rem;width:100%;max-width:400px;border:1px solid var(--gris-clair);} .login-logo{font-size:1.3rem;font-weight:800;margin-bottom:.3rem;} .login-logo span{color:var(--or);} .login-sub{font-size:.8rem;color:var(--gris);margin-bottom:2rem;} .login-form{display:flex;flex-direction:column;gap:1rem;} .login-field label{font-size:.7rem;color:var(--gris);text-transform:uppercase;letter-spacing:.08em;display:block;margin-bottom:.4rem;} .login-field input{width:100%;background:var(--bg);border:1px solid var(--gris-clair);color:var(--blanc);padding:.8rem 1rem;border-radius:8px;font-size:.9rem;outline:none;} .login-field input:focus{border-color:var(--or);} .login-btn{background:var(--or);color:#000;padding:.9rem;border:none;border-radius:8px;font-weight:700;margin-top:.5rem;} .login-btn:hover{background:var(--or-pale);} .login-err{background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.3);color:var(--rouge);padding:.7rem 1rem;border-radius:8px;font-size:.85rem;}
    .refuse-wrap{min-height:100vh;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:1rem;}
    .layout{display:grid;grid-template-columns:230px 1fr;min-height:100vh;} .sidebar{background:var(--panel);border-right:1px solid var(--gris-clair);padding:1.5rem;display:flex;flex-direction:column;gap:1.5rem;} .s-logo{font-size:1.1rem;font-weight:800;} .s-logo span{color:var(--or);} .s-badge{font-size:.65rem;color:var(--or);background:rgba(240,165,0,.1);padding:.3rem .6rem;border-radius:6px;display:inline-block;width:fit-content;font-weight:600;letter-spacing:.05em;} .s-nav{display:flex;flex-direction:column;gap:.2rem;flex:1;} .s-item{display:flex;align-items:center;gap:.7rem;padding:.7rem .8rem;border-radius:8px;background:none;border:none;color:var(--gris);font-size:.85rem;text-align:left;transition:all .15s;} .s-item:hover{background:var(--panel2);color:var(--blanc);} .s-item.on{background:rgba(240,165,0,.1);color:var(--or);} .s-deco{background:none;border:none;color:var(--gris);font-size:.8rem;padding:.7rem .8rem;text-align:left;} .s-deco:hover{color:var(--rouge);}
    .main{padding:2.5rem;overflow-x:auto;} .ptitle{font-size:1.4rem;font-weight:800;margin-bottom:.2rem;} .psub{font-size:.85rem;color:var(--gris);margin-bottom:2rem;}
    .filtres{display:flex;gap:1rem;margin-bottom:1.5rem;flex-wrap:wrap;} .filtres input,.filtres select{background:var(--panel);border:1px solid var(--gris-clair);color:var(--blanc);padding:.7rem 1rem;border-radius:8px;font-size:.85rem;outline:none;} .filtres input{flex:1;min-width:200px;} .filtres input:focus,.filtres select:focus{border-color:var(--or);}
    .stats-row{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--gris-clair);margin-bottom:2rem;border-radius:12px;overflow:hidden;} .stat-card{background:var(--panel);padding:1.5rem;} .stat-val{font-family:var(--font-mono);font-size:1.6rem;font-weight:700;color:var(--or);} .stat-lbl{font-size:.7rem;color:var(--gris);text-transform:uppercase;letter-spacing:.06em;margin-top:.3rem;}
    table{width:100%;border-collapse:collapse;background:var(--panel);border-radius:12px;overflow:hidden;} thead th{font-size:.7rem;text-transform:uppercase;letter-spacing:.06em;color:var(--gris);padding:.9rem 1rem;text-align:left;border-bottom:1px solid var(--gris-clair);background:var(--panel2);} tbody tr{border-bottom:1px solid var(--gris-clair);transition:background .15s;} tbody tr:hover{background:var(--panel2);} tbody td{padding:.9rem 1rem;font-size:.85rem;} .badge{font-size:.7rem;font-weight:600;padding:.25rem .6rem;border-radius:99px;display:inline-block;} .btn-voir{background:none;border:1px solid var(--gris-clair);color:var(--blanc);padding:.4rem .9rem;border-radius:6px;font-size:.75rem;} .btn-voir:hover{border-color:var(--or);color:var(--or);} .id-court{font-family:var(--font-mono);font-size:.75rem;color:var(--gris);}
    .modal-fond{position:fixed;inset:0;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;z-index:100;padding:1.5rem;} .modal-box{background:var(--panel);border-radius:16px;padding:2rem;width:100%;max-width:420px;border:1px solid var(--gris-clair);} .modal-h{font-size:1.1rem;font-weight:700;margin-bottom:1.25rem;} .modal-row{display:flex;justify-content:space-between;padding:.6rem 0;border-bottom:1px solid var(--gris-clair);font-size:.85rem;} .modal-row span:first-child{color:var(--gris);} .modal-actions{display:flex;gap:.7rem;margin-top:1.5rem;} .modal-btn{flex:1;padding:.7rem;border-radius:8px;border:none;font-weight:600;font-size:.8rem;} .modal-btn.approve{background:var(--vert);color:#000;} .modal-btn.reject{background:var(--rouge);color:#fff;} .modal-btn.close{background:var(--gris-clair);color:var(--blanc);}
    .btn-nouveau{background:var(--vert);color:#000;border:none;padding:.8rem 1.5rem;border-radius:8px;font-weight:700;cursor:pointer;} .btn-nouveau:hover{opacity:0.9;}
  `;

  if (!verifie || chargementAcces) {
    return (<><style>{css}</style><div className="refuse-wrap"><p style={{ color: "var(--gris)" }}>Vérification en cours...</p></div></>);
  }

  if (!autorise) {
    return (
      <><style>{css}</style>
      <div className="login-wrap">
        <div className="login-box">
          <p className="login-logo">Blak<span>Rock</span></p>
          <p className="login-sub">Accès administrateur</p>
          <form className="login-form" onSubmit={connecterAdmin}>
            <div className="login-field"><label>Email</label><input type="email" value={emailLogin} onChange={e => setEmailLogin(e.target.value)} placeholder="admin@blakrock.com" /></div>
            <div className="login-field"><label>Mot de passe</label><input type="password" value={mdpLogin} onChange={e => setMdpLogin(e.target.value)} placeholder="••••••••" /></div>
            {erreurLogin && <div className="login-err">{erreurLogin}</div>}
            <button type="submit" className="login-btn" disabled={chargementLogin}>{chargementLogin ? "Connexion..." : "Se connecter"}</button>
          </form>
        </div>
      </div></>
    );
  }

  return (
    <>
      <style>{css}</style>
      <div className="layout">
        <aside className="sidebar">
          <div><p className="s-logo">Blak<span>Rock</span></p><span className="s-badge" style={{marginTop:".5rem"}}>ADMIN</span></div>
          <nav className="s-nav">
            <button className={`s-item ${onglet==="utilisateurs"?"on":""}`} onClick={() => setOnglet("utilisateurs")}>👥 Utilisateurs</button>
            <button className={`s-item ${onglet==="fonds"?"on":""}`} onClick={() => { setOnglet("fonds"); chargerStatsFonds(); chargerDepots(); chargerRetraits(); chargerSettings(); }}>💰 Fonds</button>
            <button className={`s-item ${onglet==="tarifs"?"on":""}`} onClick={() => { setOnglet("tarifs"); chargerPlans(); }}>📊 Tarifs</button>
            <button className={`s-item ${onglet==="documentation"?"on":""}`} onClick={() => { setOnglet("documentation"); chargerDocSettings(); }}>📚 Documentation</button>
            <button className={`s-item ${onglet==="logs"?"on":""}`} onClick={() => { setOnglet("logs"); chargerLogs(); }}>📋 Logs d'Audit</button>
          </nav>
          <button className="s-deco" onClick={deconnecter}>↩ Déconnexion</button>
        </aside>

        <main className="main">
          {onglet === "utilisateurs" && (
            <>
              <h1 className="ptitle">Utilisateurs</h1>
              <p className="psub">{utilisateurs.length} inscrits au total</p>
              <div className="stats-row">
                <div className="stat-card"><p className="stat-val">{utilisateurs.length}</p><p className="stat-lbl">Total inscrits</p></div>
                <div className="stat-card"><p className="stat-val">{utilisateurs.filter(u => u.kyc_status === 'approved').length}</p><p className="stat-lbl">KYC validés</p></div>
                <div className="stat-card"><p className="stat-val">{utilisateurs.filter(u => u.kyc_status === 'pending').length}</p><p className="stat-lbl">KYC en attente</p></div>
                <div className="stat-card"><p className="stat-val">{utilisateurs.filter(u => u.kyc_status === 'not_submitted').length}</p><p className="stat-lbl">Sans KYC</p></div>
              </div>
              <div className="filtres">
                <input placeholder="Rechercher par nom, téléphone ou ID..." value={recherche} onChange={e => setRecherche(e.target.value)} />
                <select value={filtreKyc} onChange={e => setFiltreKyc(e.target.value)}>
                  <option value="tous">Tous les statuts KYC</option>
                  <option value="not_submitted">Non soumis</option>
                  <option value="pending">En attente</option>
                  <option value="approved">Validé</option>
                  <option value="rejected">Rejeté</option>
                </select>
              </div>
              {chargementData ? (<p style={{ color: "var(--gris)" }}>Chargement...</p>) : (
                <table>
                  <thead><tr><th>Nom</th><th>Téléphone</th><th>KYC</th><th>Inscrit le</th><th>Code parrainage</th><th></th></tr></thead>
                  <tbody>
                    {utilisateursFiltres.map(u => {
                      const kyc = KYC_BADGES[u.kyc_status] || KYC_BADGES.not_submitted;
                      return (
                        <tr key={u.id}>
                          <td>{u.full_name || <span className="id-court">Sans nom</span>}</td>
                          <td>{u.phone_number || "—"}</td>
                          <td><span className="badge" style={{background:kyc.couleur+"20",color:kyc.couleur}}>{kyc.label}</span></td>
                          <td className="id-court">{new Date(u.created_at).toLocaleDateString("fr-FR")}</td>
                          <td className="id-court">{u.referral_code || "—"}</td>
                          <td><button className="btn-voir" onClick={() => setUtilisateurSelectionne(u)}>Gérer</button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
              
              <div style={{marginTop:"2.5rem", background:"var(--panel)", padding:"1.5rem", borderRadius:"12px", border:"1px solid var(--gris-clair)"}}>
                <h2 style={{fontSize:"1.1rem", fontWeight:700, marginBottom:"1.5rem"}}>⚙️ Configuration des paiements et parrainage</h2>
                {chargementSettings ? (<p style={{ color: "var(--gris)" }}>Chargement des paramètres...</p>) : (
                  <div style={{display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(250px, 1fr))", gap:"1.5rem"}}>
                    <div>
                      <label style={{fontSize:".7rem", color:"var(--gris)", textTransform:"uppercase", display:"block", marginBottom:".5rem"}}>Retraits automatiques (FedaPay)</label>
                      <button onClick={() => setSettings({...settings, auto_withdrawals: !settings.auto_withdrawals})} style={{width:"100%", padding:".8rem", borderRadius:"8px", border:"none", fontWeight:700, cursor:"pointer", background: settings.auto_withdrawals ? "var(--vert)" : "var(--gris-clair)", color: settings.auto_withdrawals ? "#000" : "var(--gris)"}}>
                        {settings.auto_withdrawals ? "ACTIVÉ" : "DÉSACTIVÉ"}
                      </button>
                    </div>
                    <div>
                      <label style={{fontSize:".7rem", color:"var(--gris)", textTransform:"uppercase", display:"block", marginBottom:".5rem"}}>Bonus Parrainage - Niveau 1 (%)</label>
                      <input type="number" value={settings.parrainage_niveau1_pct} onChange={e => setSettings({...settings, parrainage_niveau1_pct: Number(e.target.value)})} style={{width:"100%", background:"var(--bg)", border:"1px solid var(--gris-clair)", color:"var(--blanc)", padding:".8rem", borderRadius:"8px"}} />
                    </div>
                    <div>
                      <label style={{fontSize:".7rem", color:"var(--gris)", textTransform:"uppercase", display:"block", marginBottom:".5rem"}}>Bonus Parrainage - Niveau 2 (%)</label>
                      <input type="number" value={settings.parrainage_niveau2_pct} onChange={e => setSettings({...settings, parrainage_niveau2_pct: Number(e.target.value)})} style={{width:"100%", background:"var(--bg)", border:"1px solid var(--gris-clair)", color:"var(--blanc)", padding:".8rem", borderRadius:"8px"}} />
                    </div>
                  </div>
                )}
                <button onClick={sauvegarderSettings} style={{marginTop:"1.5rem", background:"var(--or)", color:"#000", border:"none", padding:".8rem 1.5rem", borderRadius:"8px", fontWeight:700, cursor:"pointer"}}>💾 Sauvegarder les modifications</button>
              </div>
            </>
          )}

          {onglet === "fonds" && (
            <>
              <h1 className="ptitle">Fonds</h1>
              <p className="psub">Vue d'ensemble et gestion des transactions</p>
              <div className="stats-row">
                <div className="stat-card"><p className="stat-val">{fmt(statsFonds.montant_total_depots)} F</p><p className="stat-lbl">Total dépôts confirmés</p></div>
                <div className="stat-card"><p className="stat-val">{fmt(statsFonds.montant_total_retraits)} F</p><p className="stat-lbl">Total retraits effectués</p></div>
                <div className="stat-card"><p className="stat-val" style={{color: statsFonds.depots_en_attente > 0 ? "var(--or)" : "var(--blanc)"}}>{statsFonds.depots_en_attente}</p><p className="stat-lbl">Dépôts en attente</p></div>
                <div className="stat-card"><p className="stat-val" style={{color: statsFonds.retraits_en_attente > 0 ? "var(--rouge)" : "var(--blanc)"}}>{statsFonds.retraits_en_attente}</p><p className="stat-lbl">Retraits en attente</p></div>
              </div>

              <div style={{marginTop:"2.5rem"}}>
                <h2 style={{fontSize:"1.1rem", fontWeight:700, marginBottom:"1rem", display:"flex", justifyContent:"space-between", alignItems:"center"}}>
                  Dépôts en attente de confirmation
                  <button className="btn-voir" onClick={chargerDepots} style={{fontSize:".7rem"}}> Actualiser</button>
                </h2>
                {chargementDepots ? (<p style={{ color: "var(--gris)" }}>Chargement des dépôts...</p>) : depots.length === 0 ? (
                  <p style={{ color: "var(--gris)", fontStyle:"italic" }}>Aucun dépôt en attente.</p>
                ) : (
                  <table>
                    <thead><tr><th>Date</th><th>Utilisateur</th><th>Téléphone</th><th>Montant</th><th>Moyen</th><th>Preuve SMS</th><th>Action</th></tr></thead>
                    <tbody>
                      {depots.map(d => (
                        <tr key={d.id}>
                          <td className="id-court">{new Date(d.created_at).toLocaleDateString("fr-FR")} {new Date(d.created_at).toLocaleTimeString("fr-FR", {hour:'2-digit', minute:'2-digit'})}</td>
                          <td>{d.profiles?.full_name || <span className="id-court">Anonyme</span>}</td>
                          <td>{d.profiles?.phone_number || "—"}</td>
                          <td style={{fontWeight:700, color:"var(--or)"}}>{fmt(d.amount)} F</td>
                          <td>{d.moyen_paiement?.toUpperCase() || "—"}</td>
                          <td>
                            {d.proof_image_url ? (
                              <a href={d.proof_image_url} target="_blank" rel="noopener noreferrer" style={{color:"var(--or)", textDecoration:"underline", fontSize:".8rem"}}>Voir la capture</a>
                            ) : (<span style={{color:"var(--gris)", fontSize:".8rem"}}>Aucune</span>)}
                          </td>
                          <td><button className="btn-voir" style={{borderColor:"var(--vert)", color:"var(--vert)"}} onClick={() => confirmerDepot(d.id)}>✓ Confirmer</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div style={{marginTop:"2.5rem"}}>
                <h2 style={{fontSize:"1.1rem", fontWeight:700, marginBottom:"1rem", display:"flex", justifyContent:"space-between", alignItems:"center"}}>
                  Retraits en attente de validation
                  <button className="btn-voir" onClick={chargerRetraits} style={{fontSize:".7rem"}}> Actualiser</button>
                </h2>
                {chargementRetraits ? (<p style={{ color: "var(--gris)" }}>Chargement des retraits...</p>) : retraits.length === 0 ? (
                  <p style={{ color: "var(--gris)", fontStyle:"italic" }}>Aucun retrait en attente.</p>
                ) : (
                  <table>
                    <thead><tr><th>Date</th><th>Utilisateur</th><th>Téléphone</th><th>Montant</th><th>Moyen</th><th>N° Réception</th><th>Action</th></tr></thead>
                    <tbody>
                      {retraits.map(r => (
                        <tr key={r.id}>
                          <td className="id-court">{new Date(r.created_at).toLocaleDateString("fr-FR")} {new Date(r.created_at).toLocaleTimeString("fr-FR", {hour:'2-digit', minute:'2-digit'})}</td>
                          <td>{r.profiles?.full_name || <span className="id-court">Anonyme</span>}</td>
                          <td>{r.profiles?.phone_number || "—"}</td>
                          <td style={{fontWeight:700, color:"var(--rouge)"}}>{fmt(r.amount)} F</td>
                          <td>{r.moyen_paiement?.toUpperCase() || "—"}</td>
                          <td className="id-court">{r.numero_reception || "—"}</td>
                          <td><button className="btn-voir" style={{borderColor:"var(--vert)", color:"var(--vert)"}} onClick={() => validerRetrait(r.id)}>✓ Valider</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}

          {onglet === "tarifs" && (
            <>
              <h1 className="ptitle">Plans tarifaires</h1>
              <p className="psub">{plans.length} plans configurés</p>
              <button className="btn-nouveau" onClick={() => setNouveauPlan(true)} style={{marginBottom:"1.5rem"}}>+ Nouveau plan</button>
              {chargementPlans ? (<p style={{ color: "var(--gris)" }}>Chargement...</p>) : (
                <table>
                  <thead><tr><th>Image</th><th>Nom</th><th>Barils</th><th>Prix</th><th>Daily Income</th><th>Cycle</th><th>Total</th><th>Taux</th><th>Tirages</th><th>Statut</th><th></th></tr></thead>
                  <tbody>
                    {plans.map(p => (
                      <tr key={p.id}>
                        <td>{p.image_url ? (<img src={p.image_url} alt={p.nom} style={{width:"50px",height:"50px",objectFit:"cover",borderRadius:"6px"}}/>) : (<span style={{color:"var(--gris)",fontSize:".75rem"}}>Aucune</span>)}</td>
                        <td><strong>{p.nom}</strong></td>
                        <td>{fmt(p.barils)}</td>
                        <td>{fmt(p.price)} F</td>
                        <td>{fmt(p.daily_income)} F</td>
                        <td>{p.cycle_jours} j</td>
                        <td>{fmt(p.total_income)} F</td>
                        <td>{p.rate_of_return}%</td>
                        <td>{p.number_of_draws}</td>
                        <td><button className="badge" style={{background:p.actif?"#22c55e20":"#ef444420",color:p.actif?"#22c55e":"#ef4444",border:"none",cursor:"pointer"}} onClick={() => toggleActifPlan(p.id, p.actif)}>{p.actif ? "Actif" : "Inactif"}</button></td>
                        <td style={{display:"flex",gap:".4rem"}}>
                          <button className="btn-voir" onClick={() => setPlanEnEdition({...p})}>Modifier</button>
                          <button className="btn-voir" style={{borderColor:"#ef4444",color:"#ef4444"}} onClick={() => supprimerPlan(p.id, p.nom)}>Suppr.</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}

          {/* NOUVEAU : Onglet Documentation */}
          {onglet === "documentation" && (
            <>
              <h1 className="ptitle">Documentation & Support</h1>
              <p className="psub">Gérez le guide PDF et les liens de presse affichés aux utilisateurs.</p>
              
              <div style={{background:"var(--panel)", padding:"1.5rem", borderRadius:"12px", border:"1px solid var(--gris-clair)", marginBottom:"1.5rem"}}>
                <h2 style={{fontSize:"1rem", fontWeight:700, marginBottom:"1rem"}}>📄 Guide d'utilisation (PDF)</h2>
                <label style={{fontSize:".7rem", color:"var(--gris)", textTransform:"uppercase", display:"block", marginBottom:".5rem"}}>URL du fichier PDF</label>
                <input 
                  type="text" 
                  value={docSettings.pdf_url} 
                  onChange={e => setDocSettings({...docSettings, pdf_url: e.target.value})} 
                  placeholder="https://..." 
                  style={{width:"100%", background:"var(--bg)", border:"1px solid var(--gris-clair)", color:"var(--blanc)", padding:".8rem", borderRadius:"8px", marginBottom:"1rem"}} 
                />
                <p style={{fontSize:".75rem", color:"var(--gris)"}}>Astuce : Uploadez votre PDF dans Supabase Storage et copiez-collez l'URL publique ici.</p>
              </div>

              <div style={{background:"var(--panel)", padding:"1.5rem", borderRadius:"12px", border:"1px solid var(--gris-clair)"}}>
                <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"1rem"}}>
                  <h2 style={{fontSize:"1rem", fontWeight:700}}>📰 Liens de presse / Articles</h2>
                  <button 
                    onClick={() => setDocSettings({...docSettings, liens: [...docSettings.liens, { titre: "", url: "" }]})} 
                    style={{background:"var(--vert)", color:"#000", border:"none", padding:".5rem 1rem", borderRadius:"6px", fontWeight:700, fontSize:".8rem", cursor:"pointer"}}
                  >
                    + Ajouter un lien
                  </button>
                </div>
                
                {docSettings.liens.map((lien, index) => (
                  <div key={index} style={{display:"grid", gridTemplateColumns:"1fr 1fr auto", gap:".7rem", marginBottom:".7rem", alignItems:"end"}}>
                    <div>
                      <label style={{fontSize:".7rem", color:"var(--gris)", display:"block", marginBottom:".3rem"}}>Titre de l'article</label>
                      <input 
                        type="text" 
                        value={lien.titre} 
                        onChange={e => {
                          const newLiens = [...docSettings.liens];
                          newLiens[index].titre = e.target.value;
                          setDocSettings({...docSettings, liens: newLiens});
                        }}
                        placeholder="Ex: BlakRock dans la presse" 
                        style={{width:"100%", background:"var(--bg)", border:"1px solid var(--gris-clair)", color:"var(--blanc)", padding:".7rem", borderRadius:"6px"}} 
                      />
                    </div>
                    <div>
                      <label style={{fontSize:".7rem", color:"var(--gris)", display:"block", marginBottom:".3rem"}}>URL du lien</label>
                      <input 
                        type="text" 
                        value={lien.url} 
                        onChange={e => {
                          const newLiens = [...docSettings.liens];
                          newLiens[index].url = e.target.value;
                          setDocSettings({...docSettings, liens: newLiens});
                        }}
                        placeholder="https://..." 
                        style={{width:"100%", background:"var(--bg)", border:"1px solid var(--gris-clair)", color:"var(--blanc)", padding:".7rem", borderRadius:"6px"}} 
                      />
                    </div>
                    <button 
                      onClick={() => {
                        const newLiens = docSettings.liens.filter((_, i) => i !== index);
                        setDocSettings({...docSettings, liens: newLiens});
                      }}
                      style={{background:"var(--rouge)", color:"#fff", border:"none", padding:".7rem", borderRadius:"6px", cursor:"pointer", fontSize:"1.2rem", lineHeight:1, height:"42px"}}
                      title="Supprimer ce lien"
                    >
                      🗑️
                    </button>
                  </div>
                ))}
                
                {docSettings.liens.length === 0 && (
                  <p style={{fontSize:".85rem", color:"var(--gris)", fontStyle:"italic", textAlign:"center", padding:"1rem"}}>Aucun lien ajouté pour le moment.</p>
                )}

                <button 
                  onClick={sauvegarderDocSettings} 
                  disabled={chargementDoc} 
                  style={{marginTop:"1.5rem", background:"var(--or)", color:"#000", border:"none", padding:".8rem 1.5rem", borderRadius:"8px", fontWeight:700, cursor:"pointer", width:"100%"}}
                >
                  {chargementDoc ? "Sauvegarde en cours..." : "💾 Sauvegarder la documentation"}
                </button>
              </div>
            </>
          )}

          {onglet === "logs" && (
            <>
              <h1 className="ptitle">Logs d'Audit</h1>
              <p className="psub">Historique des actions administratives</p>
              {chargementLogs ? (<p style={{ color: "var(--gris)" }}>Chargement...</p>) : (
                <table>
                  <thead><tr><th>Date</th><th>Admin</th><th>Action</th><th>Cible</th><th>Détails</th></tr></thead>
                  <tbody>
                    {logs.map(log => (
                      <tr key={log.id}>
                        <td className="id-court">{new Date(log.created_at).toLocaleString("fr-FR")}</td>
                        <td>{log.profiles?.full_name || "Système"}</td>
                        <td><span className="badge" style={{background:"#F0A50020", color:"#F0A500"}}>{log.action}</span></td>
                        <td>{log.target_table} {log.target_id && <span className="id-court">({log.target_id.slice(0,8)}...)</span>}</td>
                        <td className="id-court" style={{maxWidth:"300px", overflow:"hidden", textOverflow:"ellipsis"}}>
                          {log.new_value ? JSON.stringify(log.new_value).substring(0, 50) + "..." : "—"}
                        </td>
                      </tr>
                    ))}
                    {logs.length === 0 && <tr><td colSpan="5" style={{textAlign:"center", padding:"2rem", color:"var(--gris)"}}>Aucun log trouvé.</td></tr>}
                  </tbody>
                </table>
              )}
            </>
          )}
        </main>
      </div>

      {utilisateurSelectionne && (
        <div className="modal-fond" onClick={(e) => { if (e.target === e.currentTarget) setUtilisateurSelectionne(null); }}>
          <div className="modal-box">
            <p className="modal-h">{utilisateurSelectionne.full_name || "Utilisateur sans nom"}</p>
            <div className="modal-row"><span>ID</span><span className="id-court">{utilisateurSelectionne.id.slice(0,8)}...</span></div>
            <div className="modal-row"><span>Téléphone</span><span>{utilisateurSelectionne.phone_number || "—"}</span></div>
            <div className="modal-row"><span>Statut KYC actuel</span><span>{KYC_BADGES[utilisateurSelectionne.kyc_status]?.label}</span></div>
            <div className="modal-row"><span>Parrainé par</span><span>{utilisateurSelectionne.referred_by ? "Oui" : "Non"}</span></div>
            <div className="modal-actions">
              <button className="modal-btn approve" onClick={() => changerKycStatus(utilisateurSelectionne.id, 'approved')}>✓ Valider KYC</button>
              <button className="modal-btn reject" onClick={() => changerKycStatus(utilisateurSelectionne.id, 'rejected')}>✕ Rejeter</button>
            </div>
            <button className="modal-btn close" style={{width:"100%",marginTop:".7rem"}} onClick={() => setUtilisateurSelectionne(null)}>Fermer</button>
          </div>
        </div>
      )}

      {(planEnEdition || nouveauPlan) && (
        <div className="modal-fond" onClick={(e) => { if (e.target === e.currentTarget) { setPlanEnEdition(null); setNouveauPlan(false); } }}>
          <div className="modal-box" style={{maxWidth:"480px"}}>
            <p className="modal-h">{planEnEdition ? "Modifier le plan" : "Nouveau plan"}</p>
            <PlanForm planInitial={planEnEdition} onSave={sauvegarderPlan} onUploadImage={uploaderImage} onCancel={() => { setPlanEnEdition(null); setNouveauPlan(false); }} />
          </div>
        </div>
      )}
    </>
  );
}
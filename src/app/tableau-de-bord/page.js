"use client";

import { useState, useEffect } from "react";

// ============================================================
// DONNEES DE DEMO (remplacées par Supabase plus tard)
// ============================================================
const DEMO = {
  user: { prenom: "Shakur", kyc_status: "approved" },
  solde: 487500,
  parts: 19.5,
  rendement: 14.5,
  prochain_dividende: "01 Août 2026",
  dividende_estime: 5900,
  transactions: [
    { id: 1, date: "15 Juin 2026", type: "deposit",         montant: 250000, libelle: "Dépôt — MTN Mobile Money" },
    { id: 2, date: "15 Juin 2026", type: "share_purchase",  montant: 250000, libelle: "Achat 10 parts du fonds" },
    { id: 3, date: "01 Juil 2026", type: "dividend_payout", montant: 3020,   libelle: "Dividende — Juin 2026" },
    { id: 4, date: "10 Juil 2026", type: "deposit",         montant: 237500, libelle: "Dépôt — Orange Money" },
    { id: 5, date: "10 Juil 2026", type: "share_purchase",  montant: 237500, libelle: "Achat 9.5 parts du fonds" },
  ],
};

const TYPES = {
  deposit:         { label: "Dépôt",     couleur: "#4CAF82", signe: "+" },
  withdrawal:      { label: "Retrait",   couleur: "#E05555", signe: "−" },
  share_purchase:  { label: "Achat",     couleur: "#C9A84C", signe: "−" },
  dividend_payout: { label: "Dividende", couleur: "#4CAF82", signe: "+" },
};

const PAYS = [
  { code: "CM", label: "🇨🇲 Cameroun" },
  { code: "SN", label: "🇸🇳 Sénégal" },
  { code: "CI", label: "🇨🇮 Côte d'Ivoire" },
  { code: "GH", label: "🇬🇭 Ghana" },
  { code: "NG", label: "🇳🇬 Nigeria" },
];

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================
export default function Home() {

  // overlay : null | 'inscription' | 'connexion' | 'dashboard' | 'kyc'
  const [overlay, setOverlay]               = useState(null);
  const [onglet, setOnglet]                 = useState("apercu");
  const [etapeInscription, setEtapeInscription] = useState(1);
  const [etapeKyc, setEtapeKyc]             = useState(1); // 1=infos 2=upload 3=confirme
  const [chargement, setChargement]         = useState(false);
  const [erreur, setErreur]                 = useState("");

  const [form, setForm] = useState({ prenom: "", nom: "", email: "", telephone: "", pays: "", motdepasse: "" });
  const [formCo, setFormCo] = useState({ email: "", motdepasse: "" });
  const [montant, setMontant] = useState("");
  const [paiement, setPaiement] = useState("");

  const fmt = (n) => Number(n).toLocaleString("fr-FR") + " FCFA";

  // Fermer avec Escape
  useEffect(() => {
    const fn = (e) => { if (e.key === "Escape") fermer(); };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);

  // Bloquer scroll body quand overlay ouvert
  useEffect(() => {
    document.body.style.overflow = overlay ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [overlay]);

  // Compteur animé au scroll
  useEffect(() => {
    const els = document.querySelectorAll("[data-to]");
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        const to = parseFloat(el.dataset.to);
        const dec = parseInt(el.dataset.dec || 0);
        const suf = el.dataset.suf || "";
        const dur = 1600; const t0 = performance.now();
        const tick = (now) => {
          const p = Math.min((now - t0) / dur, 1);
          const v = (1 - Math.pow(1 - p, 3)) * to;
          el.textContent = (dec ? v.toFixed(dec) : Math.floor(v).toLocaleString("fr-FR")) + suf;
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        obs.unobserve(el);
      });
    }, { threshold: 0.4 });
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  const ouvrir = (type, ong = "apercu") => {
    setOverlay(type); setOnglet(ong);
    setErreur(""); setEtapeInscription(1); setEtapeKyc(1);
  };
  const fermer = () => { setOverlay(null); setErreur(""); };

  const hForm = (e) => { setForm({ ...form, [e.target.name]: e.target.value }); setErreur(""); };
  const hCo   = (e) => { setFormCo({ ...formCo, [e.target.name]: e.target.value }); setErreur(""); };

  const soumettrInscription = (e) => {
    e.preventDefault();
    if (!form.prenom || !form.email || !form.pays || !form.motdepasse) { setErreur("Remplissez tous les champs obligatoires."); return; }
    if (form.motdepasse.length < 8) { setErreur("Mot de passe : minimum 8 caractères."); return; }
    setChargement(true);
    setTimeout(() => { setChargement(false); setEtapeInscription(2); }, 1200);
  };

  const soumettreConnexion = (e) => {
    e.preventDefault();
    if (!formCo.email || !formCo.motdepasse) { setErreur("Remplissez tous les champs."); return; }
    setChargement(true);
    // TODO: supabase.auth.signInWithPassword(...)
    setTimeout(() => { setChargement(false); ouvrir("dashboard"); }, 1200);
  };

  const soumettreKyc = (e) => {
    e.preventDefault();
    if (etapeKyc < 3) { setEtapeKyc(etapeKyc + 1); return; }
    fermer();
  };

  // ============================================================
  // STYLES (CSS-in-JS dans une balise style)
  // ============================================================
  const css = `
    :root {
      --noir:#0A0A0A; --charbon:#141414; --gris:#2A2A2A; --gris2:#333;
      --muted:#5A5A5A; --blanc:#FFFFFF; --or:#C9A84C; --or-pale:#E8D08A;
      --vert:#4CAF82; --rouge:#E05555;
      --fd:'Playfair Display',Georgia,serif;
      --fb:'Inter',system-ui,sans-serif;
      --fn:'JetBrains Mono',monospace;
    }
    *{box-sizing:border-box;margin:0;padding:0;}
    html{scroll-behavior:smooth;}
    body{font-family:var(--fb);background:var(--noir);color:var(--blanc);-webkit-font-smoothing:antialiased;}
    button{font-family:var(--fb);}

    /* ── NAV ── */
    .nav{position:fixed;top:0;left:0;right:0;z-index:100;display:flex;align-items:center;justify-content:space-between;padding:1.5rem 5%;border-bottom:1px solid rgba(201,168,76,.12);background:rgba(10,10,10,.92);backdrop-filter:blur(16px);}
    .logo{font-family:var(--fd);font-size:1.35rem;font-weight:700;letter-spacing:-.02em;cursor:pointer;background:none;border:none;color:var(--blanc);}
    .logo span{color:var(--or);}
    .nav-r{display:flex;align-items:center;gap:2rem;}
    .nb{background:none;border:none;cursor:pointer;font-size:.8125rem;font-weight:500;color:var(--muted);letter-spacing:.06em;text-transform:uppercase;transition:color .2s;padding:0;}
    .nb:hover{color:var(--blanc);}
    .nb.cta{background:var(--or);color:var(--noir);padding:.6rem 1.4rem;font-weight:600;text-transform:none;letter-spacing:0;transition:background .2s;}
    .nb.cta:hover{background:var(--or-pale);}

    /* ── HERO ── */
    .hero{min-height:100vh;display:flex;flex-direction:column;justify-content:center;padding:10rem 5% 6rem;position:relative;overflow:hidden;}
    .hero::before{content:'';position:absolute;left:5%;top:12rem;bottom:6rem;width:1px;background:linear-gradient(to bottom,transparent,var(--or) 40%,transparent);opacity:.35;}
    .htag{font-family:var(--fn);font-size:.7rem;letter-spacing:.22em;text-transform:uppercase;color:var(--or);margin-bottom:2rem;padding-left:1.25rem;}
    .hero h1{font-family:var(--fd);font-size:clamp(3.2rem,6.5vw,6rem);font-weight:700;line-height:1.05;letter-spacing:-.03em;max-width:13ch;margin-bottom:2.5rem;}
    .hero h1 em{font-style:normal;color:var(--or);}
    .hbtns{display:flex;gap:1rem;flex-wrap:wrap;}
    .bp{background:var(--or);color:var(--noir);padding:.9rem 2rem;font-weight:600;font-size:.9375rem;border:none;cursor:pointer;transition:background .2s,transform .15s;}
    .bp:hover{background:var(--or-pale);transform:translateY(-1px);}
    .bs{background:transparent;color:var(--blanc);padding:.9rem 2rem;font-size:.9375rem;border:1px solid rgba(255,255,255,.18);cursor:pointer;transition:border-color .2s,color .2s;}
    .bs:hover{border-color:var(--or);color:var(--or);}

    /* ── STATS ── */
    .stats{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid rgba(201,168,76,.1);border-bottom:1px solid rgba(201,168,76,.1);}
    .stat{padding:3rem 5%;border-right:1px solid rgba(201,168,76,.08);}
    .stat:last-child{border-right:none;}
    .sv{font-family:var(--fn);font-size:clamp(1.8rem,3vw,2.6rem);font-weight:500;color:var(--or);letter-spacing:-.02em;display:block;margin-bottom:.4rem;}
    .sl{font-size:.75rem;font-weight:500;color:var(--muted);letter-spacing:.1em;text-transform:uppercase;}

    /* ── ETAPES ── */
    .etapes{display:grid;grid-template-columns:repeat(4,1fr);gap:2px;background:rgba(201,168,76,.08);}
    .etape{background:var(--charbon);padding:3rem 2.5rem;position:relative;transition:background .2s;}
    .etape:hover{background:#1e1e1e;}
    .etape::after{content:'';position:absolute;left:0;top:0;bottom:0;width:2px;background:var(--or);transform:scaleY(0);transform-origin:bottom;transition:transform .3s ease;}
    .etape:hover::after{transform:scaleY(1);}
    .en{font-family:var(--fn);font-size:.65rem;color:var(--or);letter-spacing:.18em;margin-bottom:1.75rem;opacity:.6;}
    .etape h3{font-family:var(--fd);font-size:1.15rem;font-weight:600;margin-bottom:.75rem;line-height:1.3;}
    .etape p{font-size:.875rem;color:var(--muted);line-height:1.65;}

    /* ── PAYS ── */
    .pays-band{padding:4rem 5%;background:var(--charbon);display:flex;align-items:center;justify-content:space-between;gap:2rem;flex-wrap:wrap;}
    .pays-label{font-family:var(--fn);font-size:.7rem;color:var(--or);letter-spacing:.2em;text-transform:uppercase;white-space:nowrap;}
    .pays-list{display:flex;gap:.75rem;flex-wrap:wrap;}
    .pays-tag{font-size:.8125rem;padding:.45rem 1.1rem;border:1px solid rgba(201,168,76,.25);color:var(--or);font-family:var(--fn);}

    /* ── CTA FINAL ── */
    .cta-block{padding:9rem 5%;text-align:center;position:relative;}
    .cta-block::before{content:'';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:500px;height:500px;border-radius:50%;background:radial-gradient(circle,rgba(201,168,76,.07) 0%,transparent 70%);pointer-events:none;}
    .cta-block h2{font-family:var(--fd);font-size:clamp(2rem,4vw,3.5rem);font-weight:700;letter-spacing:-.02em;margin-bottom:2.5rem;line-height:1.1;}

    /* ── FOOTER ── */
    footer{border-top:1px solid rgba(255,255,255,.05);padding:2.5rem 5%;display:flex;align-items:center;justify-content:space-between;gap:1.5rem;flex-wrap:wrap;}
    .fl{font-family:var(--fd);font-size:1.1rem;font-weight:700;}
    .fl span{color:var(--or);}
    footer p{font-size:.8rem;color:var(--muted);}
    .fliens{display:flex;gap:1.75rem;list-style:none;}
    .fliens a{font-size:.8rem;color:var(--muted);transition:color .2s;cursor:pointer;}
    .fliens a:hover{color:var(--or);}

    /* ══════════════════════════════════════════
       OVERLAY SYSTÈME
    ══════════════════════════════════════════ */
    .ov-fond{position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.8);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:1.5rem;animation:fadeIn .2s ease;}
    @keyframes fadeIn{from{opacity:0}to{opacity:1}}

    /* Petite boîte (inscription/connexion/kyc) */
    .ov-sm{background:var(--charbon);border:1px solid rgba(201,168,76,.15);width:100%;max-width:480px;padding:3rem;position:relative;animation:slideUp .25s ease;max-height:92vh;overflow-y:auto;}

    /* Grande boîte (dashboard) */
    .ov-lg{background:var(--noir);border:1px solid rgba(201,168,76,.12);width:100%;max-width:1100px;height:90vh;position:relative;animation:slideUp .25s ease;display:grid;grid-template-columns:220px 1fr;overflow:hidden;}
    @keyframes slideUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}

    .ov-close{position:absolute;top:1.25rem;right:1.25rem;background:none;border:none;cursor:pointer;color:var(--muted);font-size:1.25rem;transition:color .2s;z-index:10;padding:.25rem;}
    .ov-close:hover{color:var(--blanc);}

    /* ── Formulaires overlay ── */
    .ov-logo{font-family:var(--fd);font-size:1.1rem;font-weight:700;margin-bottom:2rem;display:block;}
    .ov-logo span{color:var(--or);}
    .ov-h{font-family:var(--fd);font-size:1.6rem;font-weight:700;margin-bottom:.4rem;}
    .ov-sub{font-size:.875rem;color:var(--muted);margin-bottom:2rem;}
    .ov-sub button{background:none;border:none;cursor:pointer;color:var(--or);font-size:.875rem;padding:0;}
    .of{display:flex;flex-direction:column;gap:1rem;}
    .of-row{display:grid;grid-template-columns:1fr 1fr;gap:1rem;}
    .oc{display:flex;flex-direction:column;gap:.4rem;}
    .oc label{font-size:.7rem;font-weight:500;color:var(--muted);letter-spacing:.1em;text-transform:uppercase;}
    .oc input,.oc select{background:var(--gris);border:1px solid rgba(255,255,255,.06);color:var(--blanc);padding:.8rem 1rem;font-family:var(--fb);font-size:.9375rem;outline:none;transition:border-color .2s;width:100%;appearance:none;}
    .oc input::placeholder{color:var(--muted);}
    .oc input:focus,.oc select:focus{border-color:var(--or);}
    .o-err{background:rgba(224,85,85,.08);border:1px solid rgba(224,85,85,.3);color:#E05555;padding:.75rem 1rem;font-size:.875rem;}
    .obtn{background:var(--or);color:var(--noir);padding:1rem;font-weight:600;font-size:.9375rem;border:none;cursor:pointer;width:100%;transition:background .2s;margin-top:.25rem;display:flex;align-items:center;justify-content:center;gap:.5rem;}
    .obtn:hover:not(:disabled){background:var(--or-pale);}
    .obtn:disabled{opacity:.6;cursor:not-allowed;}
    .omention{font-size:.72rem;color:var(--muted);line-height:1.6;}
    .omention a{color:var(--or);cursor:pointer;}

    /* ── Confirmation ── */
    .o-ok{display:flex;flex-direction:column;gap:1.25rem;}
    .o-check{width:3rem;height:3rem;border:1px solid var(--or);display:flex;align-items:center;justify-content:center;color:var(--or);font-size:1.25rem;}

    /* ── KYC steps ── */
    .kyc-steps{display:flex;gap:.5rem;margin-bottom:2rem;}
    .kyc-step{flex:1;height:3px;background:var(--gris);transition:background .3s;}
    .kyc-step.done{background:var(--or);}
    .upload-zone{border:1px dashed rgba(201,168,76,.3);padding:2.5rem;text-align:center;cursor:pointer;transition:border-color .2s;background:rgba(201,168,76,.03);}
    .upload-zone:hover{border-color:var(--or);}
    .upload-icon{font-size:2rem;margin-bottom:.75rem;color:var(--or);}
    .upload-label{font-size:.875rem;color:var(--muted);}

    /* ── DASHBOARD sidebar ── */
    .db-side{background:var(--charbon);border-right:1px solid rgba(201,168,76,.1);padding:2rem 1.5rem;display:flex;flex-direction:column;gap:1.75rem;overflow-y:auto;}
    .db-logo{font-family:var(--fd);font-size:1.1rem;font-weight:700;}
    .db-logo span{color:var(--or);}
    .db-user{padding:1rem;background:var(--gris);border:1px solid rgba(201,168,76,.1);}
    .db-user-nom{font-weight:600;font-size:.9rem;margin-bottom:.2rem;}
    .db-badge{font-family:var(--fn);font-size:.6rem;letter-spacing:.1em;text-transform:uppercase;color:var(--vert);display:flex;align-items:center;gap:.4rem;}
    .dot{width:6px;height:6px;border-radius:50%;background:var(--vert);}
    .db-nav{display:flex;flex-direction:column;gap:.2rem;flex:1;}
    .db-ni{display:flex;align-items:center;gap:.75rem;padding:.7rem 1rem;cursor:pointer;font-size:.875rem;color:var(--muted);border:1px solid transparent;transition:all .2s;background:none;width:100%;text-align:left;}
    .db-ni:hover{color:var(--blanc);background:var(--gris);}
    .db-ni.on{color:var(--or);border-color:rgba(201,168,76,.2);background:rgba(201,168,76,.05);}
    .db-deco{display:flex;align-items:center;gap:.75rem;padding:.7rem 1rem;cursor:pointer;font-size:.8125rem;color:var(--muted);background:none;border:none;width:100%;transition:color .2s;margin-top:auto;}
    .db-deco:hover{color:var(--rouge);}

    /* ── DASHBOARD contenu ── */
    .db-main{padding:2.5rem;overflow-y:auto;}
    .db-ptitle{font-family:var(--fd);font-size:1.5rem;font-weight:700;margin-bottom:.25rem;}
    .db-psub{font-size:.875rem;color:var(--muted);margin-bottom:2rem;}

    /* Cartes solde */
    .db-cartes{display:grid;grid-template-columns:repeat(3,1fr);gap:1.5px;margin-bottom:1.5px;}
    .db-carte{background:var(--charbon);padding:1.5rem 1.75rem;border:1px solid rgba(255,255,255,.04);position:relative;}
    .db-carte::after{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(to right,transparent,var(--or),transparent);opacity:0;transition:opacity .3s;}
    .db-carte:hover::after{opacity:1;}
    .db-carte.main{background:var(--gris2);}
    .dc-label{font-family:var(--fn);font-size:.6rem;letter-spacing:.15em;text-transform:uppercase;color:var(--muted);margin-bottom:.6rem;}
    .dc-val{font-family:var(--fn);font-size:clamp(1.2rem,2vw,1.75rem);font-weight:500;color:var(--blanc);margin-bottom:.25rem;}
    .db-carte.main .dc-val{color:var(--or);}
    .dc-det{font-size:.75rem;color:var(--muted);}
    .pos{color:var(--vert);}

    /* Dividende */
    .div-card{background:var(--charbon);border:1px solid rgba(201,168,76,.15);padding:1.5rem 2rem;display:flex;align-items:center;justify-content:space-between;gap:2rem;flex-wrap:wrap;margin:1.5rem 0;}
    .dv-g{display:flex;flex-direction:column;gap:.3rem;}
    .dv-lbl{font-family:var(--fn);font-size:.6rem;letter-spacing:.15em;text-transform:uppercase;color:var(--muted);}
    .dv-val{font-family:var(--fd);font-size:1.1rem;font-weight:600;}
    .dv-amt{font-family:var(--fn);font-size:1.3rem;color:var(--vert);}
    .dv-note{font-size:.75rem;color:var(--muted);}

    /* Section titre */
    .st{font-family:var(--fd);font-size:1rem;font-weight:600;margin-bottom:1rem;padding-bottom:.6rem;border-bottom:1px solid rgba(255,255,255,.06);display:flex;align-items:center;justify-content:space-between;}
    .st-lien{font-family:var(--fb);font-size:.8rem;color:var(--or);background:none;border:none;cursor:pointer;}

    /* Table */
    .tw{overflow-x:auto;}
    table{width:100%;border-collapse:collapse;}
    thead th{font-family:var(--fn);font-size:.6rem;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);padding:.6rem .75rem;text-align:left;border-bottom:1px solid rgba(255,255,255,.06);}
    tbody tr{border-bottom:1px solid rgba(255,255,255,.04);transition:background .15s;}
    tbody tr:hover{background:rgba(255,255,255,.02);}
    tbody td{padding:.8rem .75rem;font-size:.8375rem;}
    .td-date{color:var(--muted);font-family:var(--fn);font-size:.75rem;}
    .td-badge{font-family:var(--fn);font-size:.6rem;letter-spacing:.08em;text-transform:uppercase;padding:.2rem .5rem;display:inline-block;}
    .td-amt{font-family:var(--fn);font-weight:500;text-align:right;}

    /* Investir form */
    .if{max-width:400px;display:flex;flex-direction:column;gap:1.1rem;}
    .ifc{display:flex;flex-direction:column;gap:.4rem;}
    .ifc label{font-family:var(--fn);font-size:.6rem;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);}
    .ifc input,.ifc select{background:var(--charbon);border:1px solid var(--gris2);color:var(--blanc);padding:.8rem 1rem;font-family:var(--fb);font-size:.9375rem;outline:none;transition:border-color .2s;width:100%;}
    .ifc input:focus,.ifc select:focus{border-color:var(--or);}
    .ifc input::placeholder{color:var(--muted);}
    .if-info{font-size:.8rem;color:var(--muted);padding:.7rem 1rem;background:rgba(201,168,76,.05);border-left:2px solid var(--or);}
    .if-btn{background:var(--or);color:var(--noir);padding:.9rem;font-weight:600;font-size:.9375rem;border:none;cursor:pointer;transition:background .2s;}
    .if-btn:hover{background:var(--or-pale);}

    /* Spinner */
    @keyframes spin{to{transform:rotate(360deg)}}
    .spin{width:1rem;height:1rem;border:2px solid rgba(10,10,10,.3);border-top-color:var(--noir);border-radius:50%;animation:spin .7s linear infinite;}

    /* Responsive */
    @media(max-width:900px){
      .ov-lg{grid-template-columns:1fr;height:95vh;}
      .db-side{display:none;}
    }
    @media(max-width:600px){
      .nav{padding:1rem 5%;}
      .nb:not(.cta){display:none;}
      .hero h1{font-size:2.6rem;}
      .stats{grid-template-columns:repeat(2,1fr);}
      .stat{padding:2rem 1.25rem;}
      .etapes{grid-template-columns:1fr;}
      .pays-band{flex-direction:column;align-items:flex-start;}
      .ov-sm{padding:2rem 1.5rem;}
      .of-row{grid-template-columns:1fr;}
      .db-cartes{grid-template-columns:1fr;}
    }
  `;

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700&family=Inter:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
      <style>{css}</style>

      {/* ════════════════════════════════════════
          OVERLAYS
      ════════════════════════════════════════ */}
      {overlay && (
        <div className="ov-fond" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>

          {/* ── INSCRIPTION ── */}
          {overlay === "inscription" && (
            <div className="ov-sm">
              <button className="ov-close" onClick={fermer}>✕</button>
              <span className="ov-logo">Blak<span>Rock</span></span>

              {etapeInscription === 1 ? (
                <>
                  <h2 className="ov-h">Créer un compte</h2>
                  <p className="ov-sub">Déjà inscrit ? <button onClick={() => ouvrir("connexion")}>Se connecter</button></p>
                  <form className="of" onSubmit={soumettrInscription}>
                    <div className="of-row">
                      <div className="oc"><label>Prénom *</label><input name="prenom" placeholder="Jean" value={form.prenom} onChange={hForm} /></div>
                      <div className="oc"><label>Nom *</label><input name="nom" placeholder="Dupont" value={form.nom} onChange={hForm} /></div>
                    </div>
                    <div className="oc"><label>Email *</label><input name="email" type="email" placeholder="vous@exemple.com" value={form.email} onChange={hForm} /></div>
                    <div className="oc"><label>Téléphone</label><input name="telephone" type="tel" placeholder="+237 6XX XXX XXX" value={form.telephone} onChange={hForm} /></div>
                    <div className="oc">
                      <label>Pays *</label>
                      <select name="pays" value={form.pays} onChange={hForm}>
                        <option value="">Sélectionner</option>
                        {PAYS.map(p => <option key={p.code} value={p.code}>{p.label}</option>)}
                      </select>
                    </div>
                    <div className="oc"><label>Mot de passe *</label><input name="motdepasse" type="password" placeholder="Minimum 8 caractères" value={form.motdepasse} onChange={hForm} /></div>
                    {erreur && <div className="o-err">{erreur}</div>}
                    <button type="submit" className="obtn" disabled={chargement}>
                      {chargement ? <span className="spin" /> : "Créer mon compte →"}
                    </button>
                    <p className="omention">En vous inscrivant, vous acceptez nos <a>Conditions d&apos;utilisation</a>.</p>
                  </form>
                </>
              ) : (
                <div className="o-ok">
                  <div className="o-check">✓</div>
                  <h2 className="ov-h">Compte créé !</h2>
                  <p style={{color:"var(--muted)",fontSize:".9rem",lineHeight:1.7}}>
                    Email de confirmation envoyé à <strong style={{color:"var(--blanc)"}}>{form.email}</strong>.
                    Validez votre KYC pour commencer à investir.
                  </p>
                  <button className="obtn" onClick={() => ouvrir("kyc")}>Compléter mon KYC →</button>
                </div>
              )}
            </div>
          )}

          {/* ── CONNEXION ── */}
          {overlay === "connexion" && (
            <div className="ov-sm">
              <button className="ov-close" onClick={fermer}>✕</button>
              <span className="ov-logo">Blak<span>Rock</span></span>
              <h2 className="ov-h">Se connecter</h2>
              <p className="ov-sub">Pas de compte ? <button onClick={() => ouvrir("inscription")}>Créer un compte</button></p>
              <form className="of" onSubmit={soumettreConnexion}>
                <div className="oc"><label>Email</label><input name="email" type="email" placeholder="vous@exemple.com" value={formCo.email} onChange={hCo} /></div>
                <div className="oc"><label>Mot de passe</label><input name="motdepasse" type="password" placeholder="••••••••" value={formCo.motdepasse} onChange={hCo} /></div>
                {erreur && <div className="o-err">{erreur}</div>}
                <button type="submit" className="obtn" disabled={chargement}>
                  {chargement ? <span className="spin" /> : "Se connecter →"}
                </button>
                <p className="omention"><a>Mot de passe oublié ?</a></p>
              </form>
            </div>
          )}

          {/* ── KYC ── */}
          {overlay === "kyc" && (
            <div className="ov-sm">
              <button className="ov-close" onClick={fermer}>✕</button>
              <span className="ov-logo">Blak<span>Rock</span></span>

              {/* Barre de progression */}
              <div className="kyc-steps">
                {[1,2,3].map(i => <div key={i} className={`kyc-step ${etapeKyc >= i ? "done" : ""}`} />)}
              </div>

              <form className="of" onSubmit={soumettreKyc}>
                {etapeKyc === 1 && (
                  <>
                    <h2 className="ov-h">Identité</h2>
                    <p className="ov-sub" style={{marginBottom:"1.5rem"}}>Étape 1 sur 3 — Informations personnelles</p>
                    <div className="oc"><label>Date de naissance</label><input type="date" /></div>
                    <div className="oc"><label>Nationalité</label>
                      <select>
                        <option value="">Sélectionner</option>
                        {PAYS.map(p => <option key={p.code} value={p.code}>{p.label}</option>)}
                      </select>
                    </div>
                    <div className="oc"><label>Adresse complète</label><input placeholder="Rue, ville, code postal" /></div>
                  </>
                )}
                {etapeKyc === 2 && (
                  <>
                    <h2 className="ov-h">Documents</h2>
                    <p className="ov-sub" style={{marginBottom:"1.5rem"}}>Étape 2 sur 3 — Pièce d&apos;identité</p>
                    <div className="oc">
                      <label>Type de document</label>
                      <select>
                        <option>Carte nationale d&apos;identité</option>
                        <option>Passeport</option>
                        <option>Permis de conduire</option>
                      </select>
                    </div>
                    <div className="upload-zone">
                      <div className="upload-icon">↑</div>
                      <p className="upload-label">Cliquez pour uploader votre document<br /><span style={{fontSize:".75rem",opacity:.6}}>JPG, PNG ou PDF · Max 5 Mo</span></p>
                    </div>
                    <div className="upload-zone">
                      <div className="upload-icon">↑</div>
                      <p className="upload-label">Selfie avec votre document<br /><span style={{fontSize:".75rem",opacity:.6}}>Photo de vous tenant votre pièce</span></p>
                    </div>
                  </>
                )}
                {etapeKyc === 3 && (
                  <div className="o-ok">
                    <div className="o-check">✓</div>
                    <h2 className="ov-h">Documents envoyés</h2>
                    <p style={{color:"var(--muted)",fontSize:".9rem",lineHeight:1.7}}>
                      Votre dossier KYC est en cours d&apos;examen. Vous recevrez une confirmation par email sous 24h.
                    </p>
                  </div>
                )}
                <button type="submit" className="obtn">
                  {etapeKyc === 3 ? "Accéder au tableau de bord →" : etapeKyc === 2 ? "Envoyer les documents →" : "Continuer →"}
                </button>
              </form>
            </div>
          )}

          {/* ── DASHBOARD ── */}
          {overlay === "dashboard" && (
            <div className="ov-lg">
              <button className="ov-close" onClick={fermer}>✕</button>

              {/* Sidebar */}
              <aside className="db-side">
                <div className="db-logo">Blak<span>Rock</span></div>
                <div className="db-user">
                  <p className="db-user-nom">{DEMO.user.prenom}</p>
                  <p className="db-badge"><span className="dot" />KYC validé</p>
                </div>
                <nav className="db-nav">
                  {[
                    { id:"apercu",     ico:"◈", lbl:"Aperçu" },
                    { id:"investir",   ico:"◆", lbl:"Investir" },
                    { id:"historique", ico:"≡", lbl:"Historique" },
                    { id:"kyc-tab",    ico:"✓", lbl:"Mon KYC" },
                  ].map(item => (
                    <button key={item.id} className={`db-ni ${onglet===item.id?"on":""}`} onClick={() => setOnglet(item.id)}>
                      <span style={{width:"1.25rem",textAlign:"center"}}>{item.ico}</span>{item.lbl}
                    </button>
                  ))}
                </nav>
                <button className="db-deco" onClick={fermer}><span>↩</span> Quitter</button>
              </aside>

              {/* Contenu */}
              <main className="db-main">

                {/* APERÇU */}
                {onglet === "apercu" && (<>
                  <h1 className="db-ptitle">Bonjour, {DEMO.user.prenom}</h1>
                  <p className="db-psub">Votre portefeuille BlakRock</p>
                  <div className="db-cartes">
                    <div className="db-carte main">
                      <p className="dc-label">Solde disponible</p>
                      <p className="dc-val">{fmt(DEMO.solde)}</p>
                      <p className="dc-det"><span className="pos">↑ +3 020 FCFA</span> ce mois</p>
                    </div>
                    <div className="db-carte">
                      <p className="dc-label">Parts détenues</p>
                      <p className="dc-val">{DEMO.parts} parts</p>
                      <p className="dc-det">du fonds BlakRock</p>
                    </div>
                    <div className="db-carte">
                      <p className="dc-label">Rendement annuel</p>
                      <p className="dc-val">{DEMO.rendement}%</p>
                      <p className="dc-det">taux cible du fonds</p>
                    </div>
                  </div>
                  <div className="div-card">
                    <div className="dv-g"><span className="dv-lbl">Prochain dividende</span><span className="dv-val">{DEMO.prochain_dividende}</span></div>
                    <div className="dv-g"><span className="dv-lbl">Montant estimé</span><span className="dv-amt">+{fmt(DEMO.dividende_estime)}</span></div>
                    <div className="dv-g"><span className="dv-note">Sur base de {DEMO.parts} parts · {DEMO.rendement}% / an</span></div>
                  </div>
                  <p className="st">Dernières transactions <button className="st-lien" onClick={() => setOnglet("historique")}>Voir tout →</button></p>
                  <div className="tw">
                    <table>
                      <thead><tr><th>Date</th><th>Description</th><th>Type</th><th style={{textAlign:"right"}}>Montant</th></tr></thead>
                      <tbody>
                        {DEMO.transactions.slice(0,3).map(t => (
                          <tr key={t.id}>
                            <td className="td-date">{t.date}</td>
                            <td>{t.libelle}</td>
                            <td><span className="td-badge" style={{background:TYPES[t.type].couleur+"18",color:TYPES[t.type].couleur}}>{TYPES[t.type].label}</span></td>
                            <td className="td-amt" style={{color:TYPES[t.type].signe==="+"?"var(--vert)":"var(--blanc)"}}>{TYPES[t.type].signe}{fmt(t.montant)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>)}

                {/* INVESTIR */}
                {onglet === "investir" && (<>
                  <h1 className="db-ptitle">Investir</h1>
                  <p className="db-psub">Achetez des parts du fonds BlakRock</p>
                  <div className="if">
                    <div className="ifc"><label>Montant (FCFA)</label><input type="number" placeholder="Ex: 50 000" min="25000" step="1000" value={montant} onChange={e=>setMontant(e.target.value)} /></div>
                    <div className="ifc">
                      <label>Moyen de paiement</label>
                      <select value={paiement} onChange={e=>setPaiement(e.target.value)}>
                        <option value="">Sélectionner</option>
                        <option>MTN Mobile Money</option>
                        <option>Orange Money</option>
                        <option>Wave</option>
                        <option>Carte Visa / Mastercard</option>
                        <option>Virement bancaire</option>
                      </select>
                    </div>
                    {montant && <div className="if-info">≈ {(montant/12500).toFixed(2)} parts · Dividende mensuel estimé : {fmt(Math.round(montant*0.145/12))}</div>}
                    <div className="if-info">Solde actuel : {fmt(DEMO.solde)} · Minimum : 25 000 FCFA</div>
                    <button className="if-btn">Procéder au paiement →</button>
                  </div>
                </>)}

                {/* HISTORIQUE */}
                {onglet === "historique" && (<>
                  <h1 className="db-ptitle">Historique</h1>
                  <p className="db-psub">Toutes vos transactions</p>
                  <div className="tw">
                    <table>
                      <thead><tr><th>Date</th><th>Description</th><th>Type</th><th>Statut</th><th style={{textAlign:"right"}}>Montant</th></tr></thead>
                      <tbody>
                        {DEMO.transactions.map(t => (
                          <tr key={t.id}>
                            <td className="td-date">{t.date}</td>
                            <td>{t.libelle}</td>
                            <td><span className="td-badge" style={{background:TYPES[t.type].couleur+"18",color:TYPES[t.type].couleur}}>{TYPES[t.type].label}</span></td>
                            <td style={{fontSize:".75rem",color:"var(--vert)",fontFamily:"var(--fn)"}}>✓ Complété</td>
                            <td className="td-amt" style={{color:TYPES[t.type].signe==="+"?"var(--vert)":"var(--blanc)"}}>{TYPES[t.type].signe}{fmt(t.montant)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>)}

                {/* KYC TAB */}
                {onglet === "kyc-tab" && (<>
                  <h1 className="db-ptitle">Mon KYC</h1>
                  <p className="db-psub">Statut de votre vérification d&apos;identité</p>
                  <div style={{display:"flex",flexDirection:"column",gap:"1rem",maxWidth:"400px"}}>
                    <div style={{background:"var(--charbon)",border:"1px solid rgba(75,207,130,.2)",padding:"1.5rem",display:"flex",alignItems:"center",gap:"1rem"}}>
                      <div style={{width:"2.5rem",height:"2.5rem",border:"1px solid var(--vert)",display:"flex",alignItems:"center",justifyContent:"center",color:"var(--vert)",fontSize:"1.1rem",flexShrink:0}}>✓</div>
                      <div>
                        <p style={{fontWeight:600,marginBottom:".2rem"}}>Identité vérifiée</p>
                        <p style={{fontSize:".8rem",color:"var(--muted)"}}>Votre KYC a été validé. Vous pouvez investir librement.</p>
                      </div>
                    </div>
                    <div style={{background:"var(--charbon)",padding:"1.25rem",border:"1px solid rgba(255,255,255,.04)"}}>
                      <p style={{fontSize:".75rem",color:"var(--muted)",fontFamily:"var(--fn)",letterSpacing:".1em",textTransform:"uppercase",marginBottom:".75rem"}}>Documents soumis</p>
                      {["Carte nationale d'identité","Selfie de vérification"].map(doc => (
                        <div key={doc} style={{display:"flex",alignItems:"center",gap:".75rem",padding:".6rem 0",borderBottom:"1px solid rgba(255,255,255,.04)"}}>
                          <span style={{color:"var(--vert)",fontSize:".875rem"}}>✓</span>
                          <span style={{fontSize:".875rem"}}>{doc}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>)}

              </main>
            </div>
          )}

        </div>
      )}

      {/* ════════════════════════════════════════
          PAGE D'ACCUEIL
      ════════════════════════════════════════ */}

      {/* NAV */}
      <nav className="nav">
        <button className="logo">Blak<span>Rock</span></button>
        <div className="nav-r">
          <button className="nb" onClick={() => document.getElementById("etapes")?.scrollIntoView({behavior:"smooth"})}>Comment ça marche</button>
          <button className="nb" onClick={() => ouvrir("connexion")}>Connexion</button>
          <button className="nb cta" onClick={() => ouvrir("inscription")}>Investir</button>
        </div>
      </nav>

      {/* HERO */}
      <section className="hero">
        <p className="htag">Fonds d&apos;investissement · Raffinerie Dangote</p>
        <h1>L&apos;or noir<br />au service de<br /><em>votre capital</em></h1>
        <div className="hbtns">
          <button className="bp" onClick={() => ouvrir("inscription")}>Ouvrir un compte →</button>
          <button className="bs" onClick={() => document.getElementById("etapes")?.scrollIntoView({behavior:"smooth"})}>Comment ça marche</button>
        </div>
      </section>

      {/* STATS */}
      <div className="stats">
        <div className="stat"><span className="sv" data-to="14.5" data-dec="1" data-suf="%">—</span><span className="sl">Rendement annuel cible</span></div>
        <div className="stat"><span className="sv" data-to="5" data-dec="0" data-suf=" pays">—</span><span className="sl">Marchés couverts</span></div>
        <div className="stat"><span className="sv" data-to="25000" data-dec="0" data-suf=" FCFA">—</span><span className="sl">Mise minimum</span></div>
        <div className="stat"><span className="sv" data-to="1" data-dec="0" data-suf=" mois">—</span><span className="sl">Avant le 1er dividende</span></div>
      </div>

      {/* ETAPES */}
      <div className="etapes" id="etapes">
        {[
          {n:"01",h:"Inscription",t:"Créez votre compte et vérifiez votre identité (KYC) en quelques minutes."},
          {n:"02",h:"Investissement",t:"Déposez via mobile money, carte ou virement. Dès 25 000 FCFA."},
          {n:"03",h:"Dividendes",t:"Vos gains sont calculés et versés chaque mois, automatiquement."},
          {n:"04",h:"Suivi en temps réel",t:"Tableau de bord complet — solde, historique, rendements."},
        ].map(e => (
          <div className="etape" key={e.n}>
            <p className="en">{e.n}</p>
            <h3>{e.h}</h3>
            <p>{e.t}</p>
          </div>
        ))}
      </div>

      {/* PAYS */}
      <div className="pays-band">
        <span className="pays-label">Disponible dans</span>
        <div className="pays-list">
          {["🇨🇲 Cameroun","🇸🇳 Sénégal","🇨🇮 Côte d'Ivoire","🇬🇭 Ghana","🇳🇬 Nigeria"].map(p => (
            <span className="pays-tag" key={p}>{p}</span>
          ))}
        </div>
      </div>

      {/* CTA FINAL */}
      <section className="cta-block">
        <h2>Votre capital<br />mérite mieux<br />qu&apos;un compte épargne.</h2>
        <button className="bp" style={{fontSize:"1rem",padding:"1.1rem 2.75rem"}} onClick={() => ouvrir("inscription")}>
          Commencer maintenant →
        </button>
      </section>

      {/* FOOTER */}
      <footer>
        <div className="fl">Blak<span>Rock</span></div>
        <p>© 2026 BlakRock. Tous droits réservés.</p>
        <ul className="fliens">
          <li><a>Mentions légales</a></li>
          <li><a>CGU</a></li>
          <li><a>Contact</a></li>
        </ul>
      </footer>
    </>
  );
}
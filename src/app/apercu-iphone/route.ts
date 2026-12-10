import { TEMOIN_SANS_APERCU } from "@/lib/apercu/iphone";
import { textes } from "@/textes/fr";

/**
 * Aperçu iPhone 15 Pro : la face avant d'un iPhone 15 Pro (titane blanc), avec
 * CLUB XI dans son écran, tel que Safari l'affiche (barre d'état en haut,
 * barre d'adresse et barre d'outils en bas).
 *
 * Outil de développement seulement : 404 en production. Aucune donnée ici ;
 * l'application tourne dans un cadre (iframe) de la même adresse, donc avec
 * la même session, et garde toutes ses règles (RLS, gardes des modules).
 *
 * Mesures réelles d'un iPhone 15 Pro : écran 393 × 852 points, coins de
 * 55 points, Dynamic Island 126 × 37. Partie visible de la page dans Safari :
 * 393 × 662 (barre d'état 54, barres de Safari 136).
 *
 * `?page=/effectif` ouvre une autre page de l'application dans l'écran.
 */

export const dynamic = "force-dynamic";

const PAGE_PAR_DEFAUT = "/connexion";

/** Une page de cette application seulement : jamais un autre site, jamais l'aperçu lui-même. */
function pageDemandee(brut: string | null): string {
  if (brut === null) return PAGE_PAR_DEFAUT;
  if (!/^\/(?!\/)[\w\-./?=&%]*$/u.test(brut)) return PAGE_PAR_DEFAUT;
  if (brut.startsWith("/apercu-iphone")) return PAGE_PAR_DEFAUT;
  return brut;
}

function echapper(texte: string): string {
  return texte
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function GET(requete: Request): Response {
  if (process.env.NODE_ENV === "production") {
    return new Response(null, { status: 404 });
  }
  const adresse = new URL(requete.url);
  const page = pageDemandee(adresse.searchParams.get("page"));
  const t = textes.apercu;

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${echapper(t.titre)}</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; }
  body {
    background:
      radial-gradient(ellipse at 50% 35%, #16201d 0%, #0b1210 45%, #050a09 100%);
    font-family: -apple-system, "SF Pro Text", "Inter", system-ui, sans-serif;
    overflow: hidden;
  }
  .scene {
    position: fixed; inset: 0;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 14px; padding: 20px;
  }
  .emplacement { position: relative; }
  .aide { margin: 0; color: #8a9a95; font-size: 12px; text-align: center; max-width: 34rem; }
  .aide a { color: #f2f7f5; }

  /* ---- Le téléphone : bande de titane, lunette noire, écran. ---- */
  .telephone {
    position: absolute; top: 0; left: 0;
    width: 425px; height: 884px;
    transform-origin: top left;
  }
  .titane {
    position: absolute; inset: 0;
    border-radius: 71px;
    padding: 4px;
    background:
      linear-gradient(135deg, #f7f6f2 0%, #d9d6cf 18%, #f2f0eb 38%, #c9c5bd 62%, #eeece6 82%, #bfbab1 100%);
    box-shadow:
      0 40px 80px -20px rgba(0,0,0,.75),
      0 18px 36px -18px rgba(0,0,0,.6),
      inset 0 0 0 1px rgba(255,255,255,.55),
      inset 0 0 0 2.5px rgba(120,115,105,.35);
  }
  .lunette {
    position: relative; width: 100%; height: 100%;
    border-radius: 67px;
    background: #050505;
    padding: 12px;
    box-shadow: inset 0 0 0 1.5px #2a2a2a;
  }
  .ecran {
    position: relative; width: 393px; height: 852px;
    border-radius: 55px; overflow: hidden;
    background: #050a09;
    isolation: isolate;
  }
  /* Reflet très léger sur la vitre. */
  .ecran::after {
    content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 5;
    background: linear-gradient(125deg, rgba(255,255,255,.07) 0%, rgba(255,255,255,0) 28%);
  }

  /* Boutons sur la tranche : Action, volume +, volume −, puis côté droit. */
  .bouton {
    position: absolute; width: 5px; border-radius: 3px;
    background: linear-gradient(90deg, #b8b3aa, #eeece6 55%, #c9c5bd);
    box-shadow: 0 0 0 .5px rgba(0,0,0,.25);
  }
  .bouton.gauche { left: -3px; }
  .bouton.droite { right: -3px; }
  .action { top: 168px; height: 34px; }
  .volume-plus { top: 236px; height: 64px; }
  .volume-moins { top: 316px; height: 64px; }
  .marche { top: 270px; height: 102px; }

  /* Dynamic Island. */
  .ile {
    position: absolute; top: 11px; left: 50%; transform: translateX(-50%);
    width: 126px; height: 37px; border-radius: 20px; background: #000; z-index: 6;
  }
  .ile::after {
    content: ""; position: absolute; right: 13px; top: 50%; transform: translateY(-50%);
    width: 11px; height: 11px; border-radius: 50%;
    background: radial-gradient(circle at 35% 35%, #26324a 0%, #0b0f18 55%, #000 100%);
  }

  /* Barre d'état. */
  .etat {
    position: absolute; top: 0; left: 0; right: 0; height: 54px; z-index: 4;
    display: flex; align-items: center; justify-content: space-between;
    padding: 6px 30px 0 52px; color: #fff; background: #050a09;
  }
  .heure { font-size: 17px; font-weight: 600; letter-spacing: -.02em; }
  .icones-etat { display: flex; align-items: center; gap: 6px; }

  /* La page : ce que Safari montre de l'application. */
  .page {
    position: absolute; top: 54px; left: 0; width: 393px; height: 662px;
    border: 0; display: block; background: #050a09; z-index: 1;
  }

  /* Les barres de Safari, en bas (mode sombre). */
  .safari {
    position: absolute; left: 0; right: 0; bottom: 0; height: 136px; z-index: 4;
    background: rgba(28,28,30,.94);
    -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px);
    border-top: .5px solid rgba(255,255,255,.12);
    padding: 8px 10px 0;
  }
  .adresse {
    height: 44px; border-radius: 12px; background: rgba(118,118,128,.24);
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 12px; color: #fff;
  }
  .adresse .aa { font-size: 15px; font-weight: 600; letter-spacing: -.02em; width: 24px; }
  .adresse .domaine { font-size: 17px; letter-spacing: -.01em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .outils {
    height: 44px; margin-top: 4px;
    display: flex; align-items: center; justify-content: space-between; padding: 0 8px;
  }
  button.icone {
    all: unset; cursor: pointer; width: 44px; height: 44px;
    display: flex; align-items: center; justify-content: center; color: #0a84ff;
    border-radius: 10px;
  }
  button.icone:disabled { color: rgba(235,235,245,.3); cursor: default; }
  button.icone:focus-visible { outline: 2px solid #0a84ff; outline-offset: -2px; }
  .indicateur {
    position: absolute; left: 50%; bottom: 8px; transform: translateX(-50%);
    width: 134px; height: 5px; border-radius: 3px; background: #fff;
  }
</style>
</head>
<body>
<div class="scene">
  <div class="emplacement" id="emplacement">
    <div class="telephone" id="telephone">
      <div class="titane">
        <span class="bouton gauche action" aria-hidden="true"></span>
        <span class="bouton gauche volume-plus" aria-hidden="true"></span>
        <span class="bouton gauche volume-moins" aria-hidden="true"></span>
        <span class="bouton droite marche" aria-hidden="true"></span>
        <div class="lunette">
          <div class="ecran">
            <div class="ile" aria-hidden="true"></div>
            <div class="etat" aria-hidden="true">
              <span class="heure">${echapper(t.heure)}</span>
              <span class="icones-etat">
                <svg width="18" height="12" viewBox="0 0 18 12" fill="#fff"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>
                <svg width="16" height="12" viewBox="0 0 16 12" fill="#fff"><path d="M8 2.2c2.4 0 4.6.9 6.3 2.5l1.2-1.3A10.6 10.6 0 0 0 8 .4 10.6 10.6 0 0 0 .5 3.4l1.2 1.3A9 9 0 0 1 8 2.2Zm0 3.6c1.4 0 2.7.5 3.7 1.4l1.2-1.3A7.2 7.2 0 0 0 8 4a7.2 7.2 0 0 0-4.9 1.9l1.2 1.3c1-.9 2.3-1.4 3.7-1.4Zm0 3.5c-.5 0-1 .2-1.4.5L8 11.6l1.4-1.8c-.4-.3-.9-.5-1.4-.5Z"/></svg>
                <svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="#fff" stroke-opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2.5" fill="#fff"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" fill="#fff" fill-opacity=".4"/></svg>
              </span>
            </div>
            <iframe class="page" id="page" title="${echapper(t.cadre)}" src="${echapper(page)}"></iframe>
            <div class="safari">
              <div class="adresse">
                <span class="aa" aria-hidden="true">ᴀA</span>
                <span class="domaine" id="domaine">${echapper(adresse.host)}</span>
                <button type="button" class="icone" id="recharger" aria-label="${echapper(t.recharger)}" style="width:28px;height:28px;color:#fff">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>
                </button>
              </div>
              <div class="outils">
                <button type="button" class="icone" id="precedent" aria-label="${echapper(t.precedent)}">
                  <svg width="13" height="22" viewBox="0 0 13 22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11 2 2 11l9 9"/></svg>
                </button>
                <button type="button" class="icone" id="suivant" aria-label="${echapper(t.suivant)}">
                  <svg width="13" height="22" viewBox="0 0 13 22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m2 2 9 9-9 9"/></svg>
                </button>
                <span class="icone" aria-hidden="true" style="display:flex;width:44px;justify-content:center;color:#0a84ff">
                  <svg width="20" height="24" viewBox="0 0 20 26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 16V2M5 7l5-5 5 5"/><path d="M6 11H3v13h14V11h-3"/></svg>
                </span>
                <span class="icone" aria-hidden="true" style="display:flex;width:44px;justify-content:center;color:#0a84ff">
                  <svg width="24" height="20" viewBox="0 0 26 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M13 4c-2.5-2-6.5-2.5-11-2v17c4.5-.5 8.5 0 11 2 2.5-2 6.5-2.5 11-2V2c-4.5-.5-8.5 0-11 2Z"/><path d="M13 4v17"/></svg>
                </span>
                <span class="icone" aria-hidden="true" style="display:flex;width:44px;justify-content:center;color:#0a84ff">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="7" y="3" width="14" height="14" rx="3"/><path d="M17 21H6a3 3 0 0 1-3-3V7"/></svg>
                </span>
              </div>
              <span class="indicateur" aria-hidden="true"></span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <p class="aide">${echapper(t.aide)} <a href="#" id="plein-ecran">${echapper(t.pleinEcran)}</a></p>
</div>
<script>
(() => {
  const LARGEUR = 425, HAUTEUR = 884;
  const telephone = document.getElementById("telephone");
  const emplacement = document.getElementById("emplacement");
  const aide = document.querySelector(".aide");
  const ajuster = () => {
    const place = window.innerHeight - 40 - aide.offsetHeight - 14;
    const echelle = Math.min(1, place / HAUTEUR, (window.innerWidth - 40) / LARGEUR);
    telephone.style.transform = "scale(" + echelle + ")";
    emplacement.style.width = LARGEUR * echelle + "px";
    emplacement.style.height = HAUTEUR * echelle + "px";
  };
  window.addEventListener("resize", ajuster);
  ajuster();

  const page = document.getElementById("page");
  const domaine = document.getElementById("domaine");
  const fenetre = () => page.contentWindow;
  document.getElementById("precedent").addEventListener("click", () => fenetre().history.back());
  document.getElementById("suivant").addEventListener("click", () => fenetre().history.forward());
  document.getElementById("recharger").addEventListener("click", () => fenetre().location.reload());
  // « Voir sans l'iPhone » : la page en plein écran, jusqu'à ce qu'on rouvre l'aperçu.
  document.getElementById("plein-ecran").addEventListener("click", (evenement) => {
    evenement.preventDefault();
    document.cookie = "${TEMOIN_SANS_APERCU}=non; path=/; max-age=31536000; samesite=lax";
    let cible = "/accueil";
    try { cible = fenetre().location.pathname + fenetre().location.search; } catch (erreur) { /* on garde l'accueil */ }
    window.location.href = cible;
  });
  page.addEventListener("load", () => {
    try { domaine.textContent = fenetre().location.host; } catch (erreur) { /* autre origine : on garde l'adresse */ }
  });
})();
</script>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      // Rouvrir l'aperçu le remet par défaut (efface « Voir sans l'iPhone »).
      "set-cookie": `${TEMOIN_SANS_APERCU}=; Path=/; Max-Age=0; SameSite=Lax`,
    },
  });
}

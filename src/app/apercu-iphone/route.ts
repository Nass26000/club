import { textes } from "@/textes/fr";

/**
 * Aperçu iPhone 15 Pro : la face avant d'un iPhone 15 Pro (titane blanc), avec
 * CLUB XI sur tout son écran.
 *
 * D107 : le seul affichage de CLUB XI hors d'un vrai téléphone (ordinateur,
 * tablette, en développement comme en ligne). Aucune donnée ici ;
 * l'application tourne dans un cadre (iframe) de la même adresse, donc avec
 * la même session, et garde toutes ses règles (RLS, gardes des modules).
 *
 * Mesures réelles d'un iPhone 15 Pro : écran 393 × 852 points, coins de
 * 55 points, Dynamic Island 126 × 37. L'application occupe tout l'écran,
 * comme une app installée : l'heure et la barre d'accueil par-dessus, et
 * l'application qui se range dans les zones libres (59 en haut, 34 en bas).
 *
 * `?page=/effectif` ouvre une autre page de l'application dans l'écran.
 */

export const dynamic = "force-dynamic";

const PAGE_PAR_DEFAUT = "/connexion";

/** Zones libres d'un iPhone 15 Pro tenu droit, en points (heure et Dynamic Island ; barre d'accueil). */
const ZONE_HAUT = 59;
const ZONE_BAS = 34;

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
      radial-gradient(ellipse at 50% 35%, #12262e 0%, #08151b 45%, #030b10 100%);
    font-family: -apple-system, "SF Pro Text", "Inter", system-ui, sans-serif;
    overflow: hidden;
  }
  .scene {
    position: fixed; inset: 0;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 14px; padding: 20px;
  }
  .emplacement { position: relative; }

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
    background: #030b10;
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

  /* Barre d'état, par-dessus l'application (comme une app installée). */
  .etat {
    position: absolute; top: 0; left: 0; right: 0; height: 54px; z-index: 4;
    display: flex; align-items: center; justify-content: space-between;
    padding: 6px 30px 0 52px; color: #fff; pointer-events: none;
  }
  .heure { font-size: 17px; font-weight: 600; letter-spacing: -.02em; }
  .icones-etat { display: flex; align-items: center; gap: 6px; }

  /* L'application, sur tout l'écran : 393 × 852. */
  .page {
    position: absolute; inset: 0; width: 393px; height: 852px;
    border: 0; display: block; background: #030b10; z-index: 1;
  }

  /* Barre d'accueil, par-dessus l'application. */
  .indicateur {
    position: absolute; left: 50%; bottom: 8px; transform: translateX(-50%); z-index: 4;
    width: 134px; height: 5px; border-radius: 3px; background: #fff; pointer-events: none;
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
            <iframe class="page" id="page" title="${echapper(t.cadre)}" src="${echapper(page)}" allow="geolocation"></iframe>
            <span class="indicateur" aria-hidden="true"></span>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
<script>
(() => {
  const LARGEUR = 425, HAUTEUR = 884;
  const telephone = document.getElementById("telephone");
  const emplacement = document.getElementById("emplacement");
  const ajuster = () => {
    const place = window.innerHeight - 40;
    const echelle = Math.min(1, place / HAUTEUR, (window.innerWidth - 40) / LARGEUR);
    telephone.style.transform = "scale(" + echelle + ")";
    emplacement.style.width = LARGEUR * echelle + "px";
    emplacement.style.height = HAUTEUR * echelle + "px";
  };
  window.addEventListener("resize", ajuster);
  ajuster();

  // Les zones de l'iPhone 15 Pro (heure et Dynamic Island en haut, barre
  // d'accueil en bas), posées dans l'application dès que sa page existe, pour
  // qu'elle s'y range comme sur le vrai téléphone (--zone-haut, --zone-bas).
  // Feuille « adoptée » : hors du HTML de la page, donc sans gêner React.
  const page = document.getElementById("page");
  let dernier = null;
  const poserZones = () => {
    try {
      const doc = page.contentDocument;
      const fenetre = page.contentWindow;
      if (doc && fenetre && doc !== dernier && doc.documentElement) {
        const feuille = new fenetre.CSSStyleSheet();
        feuille.replaceSync(":root { --zone-haut: ${ZONE_HAUT}px; --zone-bas: ${ZONE_BAS}px; }");
        doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, feuille];
        dernier = doc;
      }
    } catch (erreur) { /* autre origine : rien à poser */ }
    requestAnimationFrame(poserZones);
  };
  poserZones();
})();
</script>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

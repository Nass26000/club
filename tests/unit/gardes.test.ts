import { describe, expect, it } from "vitest";

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

/**
 * Le garde des modules (D104) : chaque page et chaque adresse d'un module
 * appelle son garde, et chaque action serveur d'un module appelle
 * `exigerModuleAction`. Lecture du code, sans navigateur ni base : une page
 * ajoutée sans garde fait échouer ce test.
 *
 * Les exceptions sont NOMMÉES, chacune avec sa raison : une page publique, une
 * action qui n'appartient à aucun module (créer un club, rejoindre par une
 * invitation, le compte supporter…).
 */

const RACINE = process.cwd();

function fichiers(dossier: string, garder: (chemin: string) => boolean): string[] {
  const trouves: string[] = [];
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) trouves.push(...fichiers(chemin, garder));
    else if (garder(chemin)) trouves.push(chemin);
  }
  return trouves;
}

/** Le chemin relatif, toujours avec des `/` (lisible dans les messages). */
function court(chemin: string): string {
  return relative(RACINE, chemin).split(sep).join("/");
}

function lire(cheminCourt: string): string {
  return readFileSync(join(RACINE, cheminCourt), "utf8");
}

// ---------------------------------------------------------------------------
// Les pages et les adresses
// ---------------------------------------------------------------------------

const PAGES = fichiers(join(RACINE, "src", "app"), (chemin) =>
  /[\\/](page\.tsx|route\.ts)$/u.test(chemin)
).map(court);

/** Les pages publiques ou hors de tout module, avec leur raison. */
const PAGES_SANS_GARDE: Readonly<Record<string, string>> = {
  "src/app/connexion/page.tsx": "la connexion elle-même (D102)",
  "src/app/invitation/[jeton]/page.tsx": "un lien d'invitation, ouvert avant d'avoir un compte",
  "src/app/apercu-iphone/route.ts": "le cadre d'iPhone autour de l'application (aucune donnée, D107)",
};

/** Chaque page d'un module, et l'appel exact qu'on attend en tête. */
const GARDE_ATTENDU: Readonly<Record<string, string>> = {
  "src/app/ateliers/[id]/page.tsx": 'exigerModule("evaluations"',
  "src/app/calendrier/page.tsx": 'exigerModule("calendrier"',
  "src/app/classement/page.tsx": 'exigerModule("classement"',
  "src/app/classement/modifier/page.tsx": 'exigerModule("classement"',
  "src/app/club/actus/page.tsx": 'exigerModule("actus"',
  "src/app/club/nouveau/page.tsx": "exigerConnexion(",
  "src/app/qui-es-tu/page.tsx": "exigerConnexion(",
  "src/app/club/parametres/page.tsx": 'exigerModule("reglages"',
  "src/app/club/shorts/page.tsx": 'exigerModule("shorts-club"',
  "src/app/effectif/page.tsx": 'exigerModule("effectif"',
  "src/app/entrainement/page.tsx": 'exigerModule("entrainement"',
  "src/app/entrainement/exercices/page.tsx": 'exigerModule("entrainement"',
  "src/app/entrainement/exercices/nouveau/page.tsx": 'exigerModule("entrainement"',
  "src/app/evaluations/[id]/page.tsx": 'exigerModule("evaluations"',
  "src/app/evaluations/[id]/rapport/page.tsx": 'exigerModule("evaluations"',
  "src/app/evaluations/[id]/rapport/csv/route.ts": 'exigerModule("evaluations"',
  "src/app/evaluations/tests/page.tsx": 'exigerModule("evaluations"',
  "src/app/evaluations/tests/nouveau/page.tsx": 'exigerModule("evaluations"',
  "src/app/evenements/[id]/page.tsx": 'exigerModule("calendrier"',
  "src/app/evenements/[id]/feuille/page.tsx": 'exigerModule("calendrier"',
  "src/app/evenements/nouveau/page.tsx": 'exigerModule("calendrier"',
  // Évolution fermée : la page reste joignable pour effacer ses données d'un
  // module fermé ou retirer un accord (RGPD, D84, D104), sinon 404.
  "src/app/evolution/page.tsx": 'if (!evolutionOuverte && acces.qui !== "joueur") notFound();',
  // L'Effectif pour le staff, l'Évolution pour le joueur (sa propre fiche).
  "src/app/joueurs/[id]/page.tsx": 'exigerModule(espaceJoueur ? "evolution" : "effectif"',
  // Publique (refusé de la fermer aux visiteurs, 10 déc.) : pas de connexion exigée.
  "src/app/labo/video/page.tsx": 'exigerModuleSiConnecte("labo"',
  "src/app/quete/page.tsx": 'exigerModule("quete"',
  "src/app/shorts/page.tsx": 'exigerModule("shorts"',
  "src/app/statistiques/page.tsx": 'exigerModule("statistiques"',
  "src/app/supporter/choisir/page.tsx": "exigerConnexion(",
  "src/app/supporter/compte/page.tsx": "exigerConnexion(",
};

/** N'importe quel garde : pour les écrans du chantier de la navigation. */
const UN_GARDE = /\b(exigerModule|exigerModuleSiConnecte|exigerConnexion|exigerCompteSupporter)\(/u;

describe("chaque page d'un module appelle son garde (D104)", () => {
  it("trouve des pages à vérifier", () => {
    expect(PAGES.length).toBeGreaterThan(20);
  });

  for (const page of PAGES) {
    if (page in PAGES_SANS_GARDE) continue;

    if (page.startsWith("src/app/demo/")) {
      it(`${page} est fermée sans l'interrupteur de démo (D105)`, () => {
        expect(lire(page)).toMatch(/if \(!accesRapideActif\(\)\) notFound\(\);/u);
      });
      continue;
    }

    const attendu = GARDE_ATTENDU[page];
    it(`${page} appelle ${attendu ?? "un garde"}`, () => {
      const code = lire(page);
      if (attendu === undefined) expect(code).toMatch(UN_GARDE);
      else expect(code).toContain(attendu);
    });
  }

  it("aucune page sans garde n'est oubliée dans la liste des exceptions", () => {
    for (const page of Object.keys(PAGES_SANS_GARDE)) expect(PAGES).toContain(page);
    for (const page of Object.keys(GARDE_ATTENDU)) expect(PAGES).toContain(page);
  });

  it("aucune page ne renvoie encore vers l'ancienne connexion des supporters (D102)", () => {
    const fautifs = fichiers(join(RACINE, "src"), (chemin) => /\.(ts|tsx)$/u.test(chemin))
      .map(court)
      .filter((chemin) => lire(chemin).includes('"/supporter/connexion'));
    expect(fautifs).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Les actions serveur
// ---------------------------------------------------------------------------

/** Le corps de chaque fonction exportée `export async function nom(…) … { … }`. */
function actionsExportees(code: string): Map<string, string> {
  const trouvees = new Map<string, string>();
  const entete = /export async function (\w+)\(/gu;
  for (const correspondance of code.matchAll(entete)) {
    const nom = correspondance[1] ?? "";
    // Les paramètres : jusqu'à la parenthèse qui ferme.
    let i = (correspondance.index ?? 0) + correspondance[0].length;
    let parentheses = 1;
    while (i < code.length && parentheses > 0) {
      if (code[i] === "(") parentheses += 1;
      else if (code[i] === ")") parentheses -= 1;
      i += 1;
    }
    // Le type rendu peut contenir des accolades (`Promise<{ ok: true }>`) :
    // le corps est la première accolade hors des chevrons.
    let chevrons = 0;
    while (i < code.length && !(code[i] === "{" && chevrons === 0)) {
      if (code[i] === "<") chevrons += 1;
      else if (code[i] === ">" && code[i - 1] !== "=") chevrons -= 1;
      i += 1;
    }
    const debut = i;
    let accolades = 0;
    do {
      if (code[i] === "{") accolades += 1;
      else if (code[i] === "}") accolades -= 1;
      i += 1;
    } while (i < code.length && accolades > 0);
    trouvees.set(nom, code.slice(debut, i));
  }
  return trouvees;
}

/** Les fonctions du fichier (exportées ou non) dont le corps appelle le garde. */
function aidesGardees(code: string): string[] {
  const noms: string[] = [];
  for (const correspondance of code.matchAll(/(?:^|\n)(?:export )?async function (\w+)\(/gu)) {
    const nom = correspondance[1] ?? "";
    const corps = actionsExportees(code.replace(`async function ${nom}(`, `export async function ${nom}(`)).get(nom);
    if (corps !== undefined && corps.includes("exigerModuleAction(")) noms.push(nom);
  }
  return noms;
}

/**
 * Tout fichier qui commence par « use server » : chacune de ses fonctions
 * exportées est une action appelable du navigateur, quel que soit son nom.
 */
const FICHIERS_ACTIONS = fichiers(join(RACINE, "src"), (chemin) => /\.tsx?$/u.test(chemin))
  .map(court)
  .filter((chemin) => /^\s*(?:\/\/[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)*["']use server["']/u.test(lire(chemin)));

/** Les actions qui n'appartiennent à aucun module, avec leur raison. */
const ACTIONS_HORS_MODULE: Readonly<Record<string, string>> = {
  "src/lib/club/actions.ts#creerClub": "créer un club : pour qui n'en a pas (hors grille)",
  "src/lib/club/actions.ts#rejoindre": "rejoindre un club par une invitation",
  "src/lib/joueurs/actions.ts#choisirMaFicheAction": "« Qui es-tu ? » : choisir sa fiche en entrant au club (D135)",
  "src/lib/club/actions.ts#changerDeComptePourInvitation": "changer de compte devant une invitation",
  "src/lib/supporter/actions.ts#rejoindreEspaceSupporter": "devenir supporter (compte, case 15 ans)",
  "src/lib/supporter/actions.ts#suivreClubAction": "choisir son club (compte supporter, toujours ouvert)",
  "src/lib/supporter/actions.ts#changerDeClub": "changer de club (compte supporter, toujours ouvert)",
  "src/lib/supporter/actions.ts#supprimerMonCompte": "supprimer son compte (RGPD, toujours ouvert)",
  "src/lib/football/actions.ts#choisirEquipeAction": "un cookie du téléphone, rien dans la base (D94)",
};

/** Les actions gardées autrement, et la preuve attendue dans leur corps. */
const ACTIONS_GARDEES_AUTREMENT: Readonly<Record<string, RegExp>> = {
  // La grille Autorisations : le responsable seul (l'Admin).
  "src/lib/modules/actions.ts#basculerModule": /acces\.qui !== "admin"/u,
  // L'accès rapide de démo : l'interrupteur, revérifié côté serveur (D105).
  "src/lib/comptes/actions-demo.ts#ouvrirSessionDemo": /accesRapideActif\(\)/u,
};

/**
 * Effacer ou se retirer reste permis quand le module est fermé (RGPD, D84,
 * revue de sécurité de la 0025) : ces actions sautent le garde du module
 * (`retrait`), et gardent « connecté » et « joueur du club ». La preuve
 * attendue dans leur corps, et la raison.
 */
const ACTIONS_RETRAIT_RGPD: Readonly<Record<string, { preuve: RegExp; raison: string }>> = {
  "src/lib/quete/actions.ts#effacerMaQueteAction": {
    preuve: /retrait: true/u,
    raison: "effacer toute sa quête (RGPD)",
  },
  "src/lib/quete/actions.ts#annulerUneJournee": {
    preuve: /retrait: true/u,
    raison: "effacer une journée (RGPD)",
  },
  "src/lib/quete/actions.ts#changerMaVisibilite": {
    preuve: /retrait: formulaire\.get\("visible"\) !== "oui"/u,
    raison: "se retirer du classement (entrer au classement reste gardé)",
  },
  "src/lib/sante/actions.ts#effacerMaSanteAction": {
    preuve: /retrait: true/u,
    raison: "effacer toute sa santé (RGPD)",
  },
  "src/lib/sante/actions.ts#supprimerUnRepas": {
    preuve: /retrait: true/u,
    raison: "effacer un repas (RGPD)",
  },
  "src/lib/sante/actions.ts#changerMonAccordPhoto": {
    preuve: /retrait: formulaire\.get\("photo"\) === "retirer"/u,
    raison: "retirer l'accord photo (le donner reste gardé)",
  },
};

describe("chaque action serveur d'un module appelle exigerModuleAction (D104)", () => {
  it("trouve des actions à vérifier", () => {
    expect(FICHIERS_ACTIONS.length).toBeGreaterThan(10);
    // Pas seulement les fichiers `actions*.ts` : la fenêtre joueur aussi.
    expect(FICHIERS_ACTIONS).toContain("src/lib/joueurs/apercu.ts");
  });

  for (const fichier of FICHIERS_ACTIONS) {
    const code = lire(fichier);
    const aides = aidesGardees(code);
    const demo = fichier.startsWith("src/app/demo/");

    for (const [nom, corps] of actionsExportees(code)) {
      const cle = `${fichier}#${nom}`;
      if (cle in ACTIONS_HORS_MODULE) continue;

      const retrait = ACTIONS_RETRAIT_RGPD[cle];
      if (retrait !== undefined) {
        it(`${cle} reste permise module fermé : ${retrait.raison}`, () => {
          expect(corps).toMatch(retrait.preuve);
        });
        continue;
      }

      it(`${cle} est gardée`, () => {
        // Seules les actions nommées plus haut sautent le garde du module.
        expect(corps, `${cle} saute le garde sans être dans ACTIONS_RETRAIT_RGPD`).not.toMatch(/\bretrait:/u);
        const autrement = ACTIONS_GARDEES_AUTREMENT[cle];
        if (autrement !== undefined) {
          expect(corps).toMatch(autrement);
          return;
        }
        if (demo) {
          // Les actions de `/demo` : fermées avec l'interrupteur, directement
          // ou par l'aide qu'elles appellent.
          expect(code).toContain("accesRapideActif()");
          return;
        }
        const gardee =
          corps.includes("exigerModuleAction(") ||
          aides.some((aide) => new RegExp(`\\b${aide}\\(`, "u").test(corps));
        expect(gardee, `${cle} n'appelle pas exigerModuleAction`).toBe(true);
      });
    }
  }

  it("le retrait saute le garde du module, jamais « connecté » ni « joueur »", () => {
    for (const fichier of ["src/lib/quete/actions.ts", "src/lib/sante/actions.ts"]) {
      const code = lire(fichier);
      expect(code).toMatch(/if \(options\.retrait !== true && \(await exigerModuleAction\("(quete|sante)"\)\) === null\)/u);
      expect(code).toContain('if (clubId === null) redirect("/accueil");');
      expect(code).toContain('if (contexte.active?.role !== "joueur") {');
    }
  });

  it("les exceptions nomment des actions qui existent", () => {
    for (const cle of [
      ...Object.keys(ACTIONS_HORS_MODULE),
      ...Object.keys(ACTIONS_GARDEES_AUTREMENT),
      ...Object.keys(ACTIONS_RETRAIT_RGPD),
    ]) {
      const [fichier, nom] = cle.split("#");
      expect(actionsExportees(lire(fichier ?? "")).has(nom ?? "")).toBe(true);
    }
  });
});

import { describe, expect, it } from "vitest";

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import {
  accesRapideActif,
  arriveeDuProfil,
  emailDuProfil,
  estProfilDemo,
  motDePasseDemoPresent,
  PROFILS_DEMO,
} from "@/lib/comptes/demo";
import fixtures from "@/lib/demo/fixtures.json";

/** L'accès rapide de démonstration (D105) : interrupteur, profils, club fictif. */

const RACINE = process.cwd();
const lire = (...chemin: string[]) => readFileSync(join(RACINE, ...chemin), "utf8");

describe("l'interrupteur DEMO_LOGIN_ENABLED", () => {
  it("n'allume qu'avec la valeur exacte « true »", () => {
    expect(accesRapideActif({ DEMO_LOGIN_ENABLED: "true" })).toBe(true);
    expect(accesRapideActif({})).toBe(false);
    expect(accesRapideActif({ DEMO_LOGIN_ENABLED: "false" })).toBe(false);
    expect(accesRapideActif({ DEMO_LOGIN_ENABLED: "TRUE" })).toBe(false);
    expect(accesRapideActif({ DEMO_LOGIN_ENABLED: "1" })).toBe(false);
    expect(accesRapideActif({ DEMO_LOGIN_ENABLED: " true" })).toBe(false);
  });

  it("reste éteint en production, même allumé", () => {
    expect(accesRapideActif({ DEMO_LOGIN_ENABLED: "true", VERCEL_ENV: "production" })).toBe(false);
    expect(accesRapideActif({ DEMO_LOGIN_ENABLED: "true", VERCEL_ENV: "preview" })).toBe(true);
  });

  it("le mot de passe compte s'il a au moins 16 signes", () => {
    expect(motDePasseDemoPresent({})).toBe(false);
    expect(motDePasseDemoPresent({ DEMO_MOT_DE_PASSE: "court" })).toBe(false);
    expect(motDePasseDemoPresent({ DEMO_MOT_DE_PASSE: "x".repeat(16) })).toBe(true);
  });

  it("aucune variable de démo n'est publique (jamais NEXT_PUBLIC_)", () => {
    const fichiers = (dossier: string): string[] =>
      readdirSync(dossier).flatMap((nom) => {
        const chemin = join(dossier, nom);
        return statSync(chemin).isDirectory() ? fichiers(chemin) : [chemin];
      });
    for (const fichier of fichiers(join(RACINE, "src"))) {
      expect(readFileSync(fichier, "utf8"), fichier).not.toMatch(/NEXT_PUBLIC_DEMO/u);
    }
  });
});

describe("les 4 profils", () => {
  it("arrivent au bon endroit", () => {
    expect(arriveeDuProfil("admin")).toBe("/accueil");
    expect(arriveeDuProfil("coach")).toBe("/accueil");
    expect(arriveeDuProfil("joueur")).toBe("/evolution?onglet=profil");
    expect(arriveeDuProfil("supporter")).toBe("/supporter");
  });

  it("n'acceptent que la liste", () => {
    expect(PROFILS_DEMO).toEqual(["admin", "coach", "joueur", "supporter"]);
    for (const profil of PROFILS_DEMO) expect(estProfilDemo(profil)).toBe(true);
    for (const intrus of ["responsable", "Admin", "", null, 3, "admin@x.fr"]) {
      expect(estProfilDemo(intrus)).toBe(false);
    }
  });

  it("ont des e-mails du domaine de démo, jamais celui des tests (le ménage les effacerait)", () => {
    for (const profil of PROFILS_DEMO) {
      expect(emailDuProfil(profil)).toBe(`demo-${profil}@clubxi-demo.fr`);
    }
    // Les données, hors du mot d'explication `_lisezMoi`.
    const donnees = Object.entries(fixtures).filter(([cle]) => cle !== "_lisezMoi");
    expect(JSON.stringify(donnees)).not.toMatch(/clubxi-test\.fr|ESSAI/u);
  });
});

describe("le club de démo (fixtures.json)", () => {
  it("est fictif : XI Démo FC, affiliation 999000001 (jamais 528941)", () => {
    expect(fixtures.club.nom).toBe("XI Démo FC");
    expect(fixtures.club.numeroAffiliation).toBe("999000001");
    expect(JSON.stringify(fixtures)).not.toContain("528941");
  });

  it("ne contient aucun secret", () => {
    // Aucune clé qui porterait un mot de passe ou une clé d'accès.
    const cles = JSON.stringify(fixtures).match(/"[A-Za-z_]+":/gu) ?? [];
    for (const cle of cles) expect(cle).not.toMatch(/pass|secret|cle|key|token/iu);
  });

  it("a Karim Amrani, milieu, pied droit, n° 10, né le 12 avril 2003", () => {
    expect(fixtures.karim).toEqual({
      prenom: "Karim",
      nom: "Amrani",
      dateNaissance: "2003-04-12",
      postes: ["milieu"],
      piedFort: "droit",
      numero: 10,
    });
  });
});

describe("le club de démo, rempli comme le vrai (outils/demo/donnees.json, D118)", () => {
  const club = JSON.parse(lire("outils", "demo", "donnees.json")) as {
    joueurs: {
      prenom: string;
      nom: string;
      statut: string;
      emplacement: number | null;
      fiche: { numero: number; disponibilite: string };
    }[];
    matchs: { id: string; scorePour: number | null }[];
    feuilles: { evenement_id: string; joueur: string; titulaire: boolean; buts: number }[];
    notes: { joueur: string }[];
    tentatives: { joueur: string; source: string }[];
    classement: { lignes: { estNous: boolean }[] };
  };
  const noms = club.joueurs.map((joueur) => `${joueur.prenom} ${joueur.nom}`);

  it("a 30 joueurs, onze titulaires chacun à sa case, et un numéro chacun", () => {
    expect(new Set(noms).size).toBe(30);
    expect(noms).toContain("Karim Amrani");
    const cases = club.joueurs.filter((j) => j.statut === "titulaire").map((j) => j.emplacement);
    expect(cases.sort((a, b) => Number(a) - Number(b))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(new Set(club.joueurs.map((joueur) => joueur.fiche.numero)).size).toBe(30);
  });

  it("aligne onze titulaires par match joué, et les buts retombent sur le score", () => {
    const joues = club.matchs.filter((match) => match.scorePour !== null);
    expect(joues).toHaveLength(12);
    for (const match of joues) {
      const lignes = club.feuilles.filter((ligne) => ligne.evenement_id === match.id);
      expect(lignes.filter((ligne) => ligne.titulaire)).toHaveLength(11);
      expect(lignes.reduce((total, ligne) => total + ligne.buts, 0)).toBe(match.scorePour);
    }
  });

  it("ne cite que ses propres joueurs, sans blessure ni vidéo inventée", () => {
    for (const ligne of [...club.feuilles, ...club.notes, ...club.tentatives]) {
      expect(noms).toContain(ligne.joueur);
    }
    expect(club.joueurs.every((joueur) => joueur.fiche.disponibilite === "disponible")).toBe(true);
    expect(club.tentatives.every((mesure) => mesure.source === "saisie")).toBe(true);
    expect(club.classement.lignes.filter((ligne) => ligne.estNous)).toHaveLength(1);
  });

  it("a mesuré Karim Amrani aux deux journées : c'est lui que le compte Joueur montre", () => {
    expect(club.tentatives.filter((mesure) => mesure.joueur === "Karim Amrani")).toHaveLength(18);
  });

  it("ne porte rien du club pilote", () => {
    expect(lire("outils", "demo", "donnees.json")).not.toMatch(
      /528941|FCM\b|Bagatelle|Crest|Rillieux|Grenoble|Gerland/u
    );
  });
});

describe("le clic et l'affichage", () => {
  it("l'action revérifie l'interrupteur et ne prend ni e-mail ni mot de passe du navigateur", () => {
    const code = lire("src", "lib", "comptes", "actions-demo.ts");
    expect(code.startsWith('"use server"')).toBe(true);
    expect(code).toContain("if (!accesRapideActif())");
    expect(code).toContain("process.env.DEMO_MOT_DE_PASSE");
    expect(code).not.toMatch(/formData\.get\("(email|password|motDePasse)"\)/u);
    expect(code).toContain("signInWithPassword");
    // `redirect` hors du `try` : la dernière ligne de la fonction.
    const finDuTry = code.lastIndexOf("} catch");
    expect(code.indexOf("redirect(arriveeDuProfil(profil))")).toBeGreaterThan(finDuTry);
  });

  it("le composant ne reçoit qu'un booléen, jamais le mot de passe", () => {
    const code = lire("src", "components", "AccesRapideDemo.tsx");
    expect(code).not.toContain("DEMO_MOT_DE_PASSE");
    expect(code).not.toContain("process.env");
    expect(code).toContain('data-test="acces-rapide"');
    expect(code).toContain("useFormStatus");
  });

  it("la page de connexion ne rend la zone qu'avec l'interrupteur", () => {
    const code = lire("src", "app", "connexion", "page.tsx");
    expect(code).toContain("const demo = accesRapideActif();");
    expect(code).toMatch(/\{demo \? \(\s*<AccesRapideDemo/u);
    expect(code).toMatch(/\{demo \? \(\s*<form action=\{ouvrirSessionDemo\} data-test="decouvrir"/u);
  });

  it("chaque retour de l'action (`?demo=echec`, `?demo=absent`) a son message", () => {
    expect(lire("src", "lib", "comptes", "actions-demo.ts")).toContain('redirect("/connexion?demo=absent")');
    const page = lire("src", "app", "connexion", "page.tsx");
    expect(page).toContain('echec={premier(parametres.demo) === "echec"}');
    expect(page).toContain('absent={premier(parametres.demo) === "absent"}');
    const composant = lire("src", "components", "AccesRapideDemo.tsx");
    expect(composant).toContain('data-test="demo-absent"');
    expect(composant).toContain("{T.pasEncoreCrees}");
  });
});

describe("la commande demo:preparer (outils/demo/preparer.mjs) : garde-fous écrits", () => {
  const script = lire("outils", "demo", "preparer.mjs");

  it("refuse sans DEMO_BASE_DEV=oui (la base de développement, déclarée)", () => {
    expect(script).toContain('if (process.env.DEMO_BASE_DEV !== "oui") {');
    expect(lire("README.md")).toContain("`DEMO_BASE_DEV`");
  });

  it("s'arrête sur le numéro d'affiliation du club pilote, dans les fixtures comme dans la base", () => {
    expect(script).toContain('const AFFILIATION_DU_PILOTE = "528941";');
    expect(script).toContain("String(fixtures.club.numeroAffiliation) === AFFILIATION_DU_PILOTE");
    expect(script).toContain('String(fiche.numero_affiliation ?? "") === AFFILIATION_DU_PILOTE');
  });

  it("compte comme en cours une adhésion sans fin OU dont la fin n'est pas passée", () => {
    expect(script).toContain("requete.or(`fin.is.null,fin.gte.${aujourdhui}`)");
    expect(script).not.toContain('.is("fin", null)');
  });
});

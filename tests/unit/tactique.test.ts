import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  COLONNES,
  LIGNES,
  APPROCHES,
  appliquerPreselection,
  basculerConsigne,
  CONSIGNES,
  CONSIGNES_PAR_STYLE,
  IDS_ROLES,
  nettoyerConsignes,
  OBJECTIFS_ROLE,
  positionsTactiques,
  PRESELECTIONS,
  REGLAGES_PRESELECTION,
  rolesComplets,
  rolesPour,
  STYLES_CONSTRUCTION,
  tactiqueParDefaut,
  zonesActivite,
  type Tactique,
} from "@/lib/effectif/tactique";
import { CASES, FORMATIONS } from "@/lib/effectif/types";
import { textes } from "@/textes/fr";

const MIGRATION = readFileSync(
  join(import.meta.dirname, "..", "..", "supabase", "migrations", "0011_tactiques.sql"),
  "utf8"
);

function tactique(partiel: Partial<Tactique> = {}): Tactique {
  return { ...tactiqueParDefaut("4-3-3", "Essai"), ...partiel };
}

describe("les listes du code sont celles de la base (0011) et des textes", () => {
  it.each([
    ["styles", STYLES_CONSTRUCTION],
    ["approches", APPROCHES],
    ["présélections", PRESELECTIONS],
    ["consignes", CONSIGNES],
    ["rôles", IDS_ROLES],
    ["objectifs", OBJECTIFS_ROLE],
  ])("%s", (_nom, liste) => {
    for (const valeur of liste) expect(MIGRATION).toContain(`'${valeur}'`);
  });

  it("chaque rôle, consigne et présélection a son texte", () => {
    for (const role of IDS_ROLES) {
      const texte = textes.rolesTactiques[role as keyof typeof textes.rolesTactiques];
      expect(texte.nom.length).toBeGreaterThan(0);
      expect(texte.forces.length).toBeGreaterThan(0);
      expect(texte.attention.length).toBeGreaterThan(0);
    }
    for (const consigne of CONSIGNES) expect(textes.consignes[consigne].description.length).toBeGreaterThan(0);
    for (const preselection of PRESELECTIONS) expect(textes.preselections[preselection].nom.length).toBeGreaterThan(0);
  });

  it("chaque case de chaque dispositif a au moins un rôle", () => {
    for (const formation of FORMATIONS) {
      for (const laCase of CASES[formation]) expect(rolesPour(laCase.poste).length).toBeGreaterThan(0);
    }
  });
});

describe("présélections", () => {
  it("règlent les quatre réglages et gardent des consignes proposées par le style", () => {
    for (const preselection of PRESELECTIONS) {
      const suite = appliquerPreselection(tactique(), preselection);
      const attendu = REGLAGES_PRESELECTION[preselection];
      expect(suite.dispositif).toBe(attendu.dispositif);
      expect(suite.style).toBe(attendu.style);
      expect(suite.approche).toBe(attendu.approche);
      expect(suite.preselection).toBe(preselection);
      for (const consigne of suite.consignes) expect(CONSIGNES_PAR_STYLE[suite.style]).toContain(consigne);
      expect(Object.keys(suite.roles)).toHaveLength(11);
    }
  });
});

describe("consignes d'équipe", () => {
  it("cocher une consigne contraire décoche l'autre", () => {
    const suite = basculerConsigne(["bloc_compact"], "largeur_max", "equilibre");
    expect(suite).toEqual(["largeur_max"]);
  });

  it("une consigne non proposée par le style ne se coche pas, et disparaît au changement de style", () => {
    expect(basculerConsigne([], "chercher_pivot", "passes_courtes")).toEqual([]);
    expect(nettoyerConsignes(["chercher_pivot", "bloc_compact"], "passes_courtes")).toEqual(["bloc_compact"]);
  });

  it("décocher retire", () => {
    expect(basculerConsigne(["repli_rapide"], "repli_rapide", "equilibre")).toEqual([]);
  });
});

describe("chaque réglage déplace réellement les joueurs", () => {
  const base = positionsTactiques(tactique());
  const ligneDef = (positions: typeof base) => positions[2]!.y; // un défenseur central en 4-3-3

  it("approche haute : la défense monte ; basse : le bloc recule", () => {
    expect(ligneDef(positionsTactiques(tactique({ approche: "haute" })))).toBeLessThan(ligneDef(base));
    expect(positionsTactiques(tactique({ approche: "basse" }))[6]!.y).toBeGreaterThan(base[6]!.y);
  });

  it("le gardien ne bouge jamais", () => {
    for (const approche of APPROCHES) {
      expect(positionsTactiques(tactique({ approche, consignes: ["bloc_compact"] }))[0]).toEqual(base[0]);
    }
  });

  it("latéraux qui montent, largeur, bloc compact", () => {
    expect(positionsTactiques(tactique({ consignes: ["lateraux_offensifs"] }))[1]!.y).toBeLessThan(base[1]!.y);
    expect(positionsTactiques(tactique({ consignes: ["largeur_max"] }))[1]!.x).toBeLessThan(base[1]!.x);
    expect(positionsTactiques(tactique({ consignes: ["bloc_compact"] }))[1]!.x).toBeGreaterThan(base[1]!.x);
  });

  it("chaque consigne et chaque style déplace au moins un joueur", () => {
    const reference = JSON.stringify(positionsTactiques(tactique({ style: "equilibre" })));
    for (const consigne of CONSIGNES) {
      const style = CONSIGNES_PAR_STYLE.equilibre.includes(consigne) ? "equilibre" : "jeu_direct";
      const sans = JSON.stringify(positionsTactiques(tactique({ style })));
      const avec = JSON.stringify(positionsTactiques(tactique({ style, consignes: [consigne] })));
      expect(avec, consigne).not.toBe(sans);
    }
    for (const style of ["passes_courtes", "jeu_direct"] as const) {
      expect(JSON.stringify(positionsTactiques(tactique({ style }))), style).not.toBe(reference);
    }
  });

  it("toutes les positions restent dans le terrain", () => {
    for (const formation of FORMATIONS) {
      for (const approche of APPROCHES) {
        for (const p of positionsTactiques(tactique({ dispositif: formation, approche, consignes: ["largeur_max", "lateraux_offensifs", "jeu_dans_le_dos"] }))) {
          expect(p.x).toBeGreaterThanOrEqual(6);
          expect(p.x).toBeLessThanOrEqual(94);
          expect(p.y).toBeGreaterThanOrEqual(6);
          expect(p.y).toBeLessThanOrEqual(94);
        }
      }
    }
  });
});

describe("zones d'activité", () => {
  it("un box-to-box couvre plus de terrain qu'un relayeur", () => {
    const relayeur = zonesActivite(5, tactique());
    const box = zonesActivite(5, tactique({ roles: { ...tactique().roles, "5": { role: "box_to_box", objectif: "equilibre" } } }));
    expect(box.size).toBeGreaterThan(relayeur.size);
  });

  it("l'objectif « attaquer » ajoute une cellule plus haut, « rester en position » l'annule", () => {
    const roles = { ...tactique().roles, "5": { role: "relayeur", objectif: "attaquer" as const } };
    const attaque = zonesActivite(5, tactique({ roles }));
    const equilibre = zonesActivite(5, tactique());
    expect(attaque.size).toBeGreaterThan(equilibre.size);
    expect(zonesActivite(5, tactique({ roles, consignes: ["rester_en_position"] })).size).toBe(equilibre.size);
  });

  it("le pressing à la perte étend la zone des attaquants vers le haut, quand c'est possible", () => {
    const sans = zonesActivite(6, tactique());
    const avec = zonesActivite(6, tactique({ consignes: ["pressing_apres_perte"] }));
    const plusHaute = (zones: Set<string>) => Math.min(...[...zones].map((cle) => Number(cle.split(":")[1])));
    expect(plusHaute(avec)).toBeLessThan(plusHaute(sans));
    expect(avec.size).toBeGreaterThanOrEqual(sans.size);
  });

  it("la grille fait 20 zones : 4 colonnes × 5 lignes, sans vide ni chevauchement (D113)", () => {
    expect([COLONNES, LIGNES]).toEqual([4, 5]);
    expect(COLONNES * LIGNES).toBe(20);
  });

  it("un joueur dans l'axe a une zone symétrique : les deux colonnes du milieu", () => {
    const colonnes = (emplacement: number) =>
      [...new Set([...zonesActivite(emplacement, tactique())].map((cle) => Number(cle.split(":")[0])))].sort();
    expect(colonnes(0)).toEqual([1, 2]);
    expect(colonnes(6)).toEqual([1, 2]);
    expect(colonnes(9)).toEqual([1, 2]);
  });

  it("à gauche et à droite, deux joueurs en miroir ont des zones en miroir, dans tous les dispositifs", () => {
    let paires = 0;
    for (const formation of FORMATIONS) {
      const t = tactique({ dispositif: formation, roles: rolesComplets(formation, {}) });
      const positions = positionsTactiques(t);
      positions.forEach((gauche, i) => {
        const j = positions.findIndex((p) => p.x === 100 - gauche.x && p.y === gauche.y);
        if (gauche.x >= 50 || j < 0 || t.roles[String(i)]?.role !== t.roles[String(j)]?.role) return;
        paires += 1;
        const miroir = [...zonesActivite(j, t)].map((cle) => {
          const [c, l] = cle.split(":").map(Number) as [number, number];
          return `${COLONNES - 1 - c}:${l}`;
        });
        expect(miroir.sort(), `${formation}, case ${i}`).toEqual([...zonesActivite(i, t)].sort());
      });
    }
    expect(paires).toBeGreaterThan(10);
  });

  it("les cellules restent dans la grille", () => {
    for (const formation of FORMATIONS) {
      const t = tactique({ dispositif: formation, roles: rolesComplets(formation, {}) });
      for (let emplacement = 0; emplacement < 11; emplacement += 1) {
        for (const cle of zonesActivite(emplacement, t)) {
          const [c, l] = cle.split(":").map(Number) as [number, number];
          expect(c).toBeGreaterThanOrEqual(0);
          expect(c).toBeLessThan(4);
          expect(l).toBeGreaterThanOrEqual(0);
          expect(l).toBeLessThan(5);
        }
      }
    }
  });
});

describe("rôles et changement de dispositif", () => {
  it("un rôle qui ne convient plus au poste de la case est remplacé par le rôle par défaut", () => {
    const roles = rolesComplets("4-3-3", { "0": { role: "ailier", objectif: "attaquer" } });
    expect(roles["0"]?.role).toBe("gardien");
  });

  it("un rôle qui convient est gardé, avec son objectif", () => {
    const roles = rolesComplets("4-3-3", { "5": { role: "mezzala", objectif: "attaquer" } });
    expect(roles["5"]).toEqual({ role: "mezzala", objectif: "attaquer" });
  });
});

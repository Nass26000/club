import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { ONGLETS_QUETE, ongletsDisponibles } from "@/components/quete/QueteVue";
import { fabriquerSanteDemo } from "@/lib/donnees/sante";
import { ajouterJours } from "@/lib/quete/calculs";
import {
  courbePoids,
  dernierPoids,
  geometriePoids,
  historiqueRepas,
  imc,
  jourDansLaFenetre,
  lireNombre,
  pasDuJour,
  totalDuJour,
} from "@/lib/sante/calculs";
import {
  activerSante,
  ajouterRepas,
  changerTaille,
  effacerSante,
  enregistrerPas,
  enregistrerPoids,
  type MagasinSante,
  supprimerRepas,
} from "@/lib/sante/operations";
import { BORNES_SANTE, type DonneesSante, FENETRE_SANTE, LIBELLE_MAX, type RepasSante } from "@/lib/sante/types";

/** L'onglet Santé de XI Quête (D83) : calculs, opérations, et accord avec la base. */

const AUJOURDHUI = "2026-12-03";
const HIER = "2026-12-02";

function repas(jour: string, kcal: number, creeLe: string, libelle = ""): RepasSante {
  return { id: `${jour}-${creeLe}`, jour, libelle, kcal, source: "saisie", creeLe };
}

function formulaire(valeurs: Record<string, string>): FormData {
  const f = new FormData();
  for (const [cle, valeur] of Object.entries(valeurs)) f.set(cle, valeur);
  return f;
}

/** Un magasin en mémoire, comme la maquette. */
function magasinEnMemoire(depart: DonneesSante | null = { profil: null, repas: [], poids: [], pas: [] }) {
  let donnees = depart;
  const magasin: MagasinSante = {
    lire: async () => donnees,
    activer: async (tailleCm) => {
      if (donnees !== null) donnees = { ...donnees, profil: { tailleCm, activeLe: AUJOURDHUI } };
    },
    changerTaille: async (tailleCm) => {
      if (donnees?.profil) donnees = { ...donnees, profil: { ...donnees.profil, tailleCm } };
    },
    ajouterRepas: async (r) => {
      if (donnees !== null) donnees = { ...donnees, repas: [...donnees.repas, { ...r, creeLe: "t" }] };
    },
    supprimerRepas: async (id) => {
      if (donnees !== null) donnees = { ...donnees, repas: donnees.repas.filter((r) => r.id !== id) };
    },
    enregistrerPoids: async (p) => {
      if (donnees !== null)
        donnees = { ...donnees, poids: [...donnees.poids.filter((x) => x.jour !== p.jour), p] };
    },
    enregistrerPas: async (p) => {
      if (donnees !== null) donnees = { ...donnees, pas: [...donnees.pas.filter((x) => x.jour !== p.jour), p] };
    },
    effacerTout: async () => {
      donnees = { profil: null, repas: [], poids: [], pas: [] };
    },
  };
  return { magasin, lire: () => donnees };
}

describe("les nombres saisis au téléphone", () => {
  it("lit la virgule française, le point et les espaces", () => {
    expect(lireNombre("74,5", 30, 200, 1)).toBe(74.5);
    expect(lireNombre("74.5", 30, 200, 1)).toBe(74.5);
    expect(lireNombre("12 345", 0, 100_000)).toBe(12_345);
    expect(lireNombre("74,56", 30, 200, 1)).toBe(74.6);
  });

  it("refuse le vide, le texte, le négatif et ce qui sort des bornes", () => {
    for (const brut of ["", "abc", "-3", "1e3", "250", null]) {
      expect(lireNombre(brut, 30, 200, 1)).toBeNull();
    }
  });
});

describe("l'IMC (une mesure brute, sans catégorie)", () => {
  it("vaut le poids divisé par la taille au carré, à un chiffre après la virgule", () => {
    expect(imc(75.2, 181)).toBe(23);
    expect(imc(80, 175)).toBe(26.1);
  });

  it("n'existe pas sans taille", () => {
    expect(imc(75, null)).toBeNull();
  });
});

describe("la nutrition : total du jour et historique", () => {
  const liste = [
    repas(AUJOURDHUI, 520, "08"),
    repas(AUJOURDHUI, 740, "12"),
    repas(HIER, 300, "20"),
    repas(HIER, 810, "12"),
  ];

  it("additionne les kcal des repas pris le même jour, et seulement eux", () => {
    expect(totalDuJour(liste, AUJOURDHUI)).toBe(1260);
    expect(totalDuJour(liste, HIER)).toBe(1110);
    expect(totalDuJour(liste, "2026-11-01")).toBe(0);
  });

  it("range l'historique du jour le plus récent au plus ancien, les repas dans l'ordre", () => {
    const historique = historiqueRepas(liste);
    expect(historique.map((j) => [j.jour, j.total])).toEqual([
      [AUJOURDHUI, 1260],
      [HIER, 1110],
    ]);
    expect(historique[1]?.repas.map((r) => r.kcal)).toEqual([810, 300]);
  });
});

describe("le poids, sa courbe et les pas", () => {
  const poids = [
    { id: "b", jour: "2026-11-26", poidsKg: 75.8 },
    { id: "a", jour: "2026-11-19", poidsKg: 76.4 },
    { id: "c", jour: AUJOURDHUI, poidsKg: 75.2 },
  ];

  it("prend la dernière pesée par date, pas par ordre de saisie", () => {
    expect(dernierPoids(poids)?.poidsKg).toBe(75.2);
    expect(dernierPoids([])).toBeNull();
  });

  it("met l'IMC de chaque pesée sur la courbe, dans l'ordre des dates", () => {
    const points = courbePoids(poids, 181);
    expect(points.map((p) => p.jour)).toEqual(["2026-11-19", "2026-11-26", AUJOURDHUI]);
    expect(points.map((p) => p.imc)).toEqual([23.3, 23.1, 23]);
    expect(courbePoids(poids, null).every((p) => p.imc === null)).toBe(true);
  });

  it("garde les dix dernières pesées", () => {
    const beaucoup = Array.from({ length: 15 }, (_, i) => ({
      id: String(i),
      jour: ajouterJours(AUJOURDHUI, -i),
      poidsKg: 70 + i / 10,
    }));
    const points = courbePoids(beaucoup, 180);
    expect(points).toHaveLength(10);
    expect(points.at(-1)?.jour).toBe(AUJOURDHUI);
  });

  it("place les points dans le cadre, le plus lourd en haut, avec une marge d'un kilo", () => {
    const { points, haut, bas } = geometriePoids(courbePoids(poids, 181), 200, 100);
    expect(haut).toBe(78);
    expect(bas).toBe(74);
    expect(points[0]?.x).toBe(0);
    expect(points.at(-1)?.x).toBe(200);
    for (const point of points) {
      expect(point.y).toBeGreaterThan(0);
      expect(point.y).toBeLessThan(100);
    }
    expect(geometriePoids([], 200, 100).points).toEqual([]);
  });

  it("lit les pas du jour, ou rien", () => {
    const pas = [{ id: "p", jour: AUJOURDHUI, pas: 8432 }];
    expect(pasDuJour(pas, AUJOURDHUI)).toBe(8432);
    expect(pasDuJour(pas, HIER)).toBeNull();
  });
});

describe("le jour d'une saisie", () => {
  it("vaut aujourd'hui par défaut, et reste dans la fenêtre permise", () => {
    expect(jourDansLaFenetre(null, AUJOURDHUI, 1)).toBe(AUJOURDHUI);
    expect(jourDansLaFenetre(HIER, AUJOURDHUI, 1)).toBe(HIER);
    expect(jourDansLaFenetre("2026-12-01", AUJOURDHUI, 1)).toBeNull();
    expect(jourDansLaFenetre("2026-12-04", AUJOURDHUI, 30)).toBeNull();
    expect(jourDansLaFenetre("demain", AUJOURDHUI, 30)).toBeNull();
  });
});

describe("les opérations de l'onglet Santé", () => {
  it("n'active le suivi qu'avec la case d'accord cochée (données de santé)", async () => {
    const { magasin, lire } = magasinEnMemoire();
    expect(await activerSante(magasin, formulaire({ taille: "181" }))).toBe("sante-accord-manquant");
    expect(lire()?.profil).toBeNull();
    expect(await activerSante(magasin, formulaire({ accord: "oui", taille: "300" }))).toBe(
      "sante-valeur-invalide"
    );
    expect(await activerSante(magasin, formulaire({ accord: "oui", taille: "181" }))).toBe("sante-active");
    expect(lire()?.profil?.tailleCm).toBe(181);
  });

  it("accepte une activation sans taille", async () => {
    const { magasin, lire } = magasinEnMemoire();
    expect(await activerSante(magasin, formulaire({ accord: "oui", taille: "" }))).toBe("sante-active");
    expect(lire()?.profil?.tailleCm).toBeNull();
  });

  it("n'enregistre rien tant que le suivi n'est pas activé", async () => {
    const { magasin, lire } = magasinEnMemoire();
    expect(await ajouterRepas(magasin, formulaire({ kcal: "500" }), AUJOURDHUI)).toBe("sante-pas-active");
    expect(await enregistrerPoids(magasin, formulaire({ poids: "75" }), AUJOURDHUI)).toBe("sante-pas-active");
    expect(await enregistrerPas(magasin, formulaire({ pas: "8000" }), AUJOURDHUI)).toBe("sante-pas-active");
    expect(lire()).toEqual({ profil: null, repas: [], poids: [], pas: [] });
  });

  it("dit quand la base n'est pas à jour", async () => {
    const { magasin } = magasinEnMemoire(null);
    expect(await ajouterRepas(magasin, formulaire({ kcal: "500" }), AUJOURDHUI)).toBe("base-pas-a-jour");
    expect(await activerSante(magasin, formulaire({ accord: "oui" }))).toBe("base-pas-a-jour");
  });

  it("ajoute un repas du jour ou d'hier ; les repas du même jour s'additionnent", async () => {
    const { magasin, lire } = magasinEnMemoire();
    await activerSante(magasin, formulaire({ accord: "oui" }));
    const avecPhoto = formulaire({ kcal: "650", libelle: "  Riz,   poulet  ", source: "photo" });
    expect(await ajouterRepas(magasin, avecPhoto, AUJOURDHUI)).toBe("sante-repas");
    expect(await ajouterRepas(magasin, formulaire({ kcal: "400" }), AUJOURDHUI)).toBe("sante-repas");
    expect(await ajouterRepas(magasin, formulaire({ kcal: "300", jour: HIER }), AUJOURDHUI)).toBe(
      "sante-repas"
    );
    const donnees = lire();
    expect(totalDuJour(donnees?.repas ?? [], AUJOURDHUI)).toBe(1050);
    expect(donnees?.repas[0]).toMatchObject({ libelle: "Riz, poulet", source: "photo", jour: AUJOURDHUI });
    expect(donnees?.repas[1]?.source).toBe("saisie");
  });

  it("refuse un repas sans kcal, hors bornes, ou trop ancien ; coupe un libellé trop long", async () => {
    const { magasin, lire } = magasinEnMemoire();
    await activerSante(magasin, formulaire({ accord: "oui" }));
    expect(await ajouterRepas(magasin, formulaire({}), AUJOURDHUI)).toBe("sante-valeur-invalide");
    expect(await ajouterRepas(magasin, formulaire({ kcal: "6000" }), AUJOURDHUI)).toBe("sante-valeur-invalide");
    expect(await ajouterRepas(magasin, formulaire({ kcal: "300", jour: "2026-12-01" }), AUJOURDHUI)).toBe(
      "sante-hors-fenetre"
    );
    await ajouterRepas(magasin, formulaire({ kcal: "300", libelle: "x".repeat(300) }), AUJOURDHUI);
    expect(lire()?.repas[0]?.libelle).toHaveLength(LIBELLE_MAX);
  });

  it("supprime un repas, et ignore un identifiant invalide", async () => {
    const { magasin, lire } = magasinEnMemoire();
    await activerSante(magasin, formulaire({ accord: "oui" }));
    await ajouterRepas(magasin, formulaire({ kcal: "300" }), AUJOURDHUI);
    const id = lire()?.repas[0]?.id ?? "";
    expect(await supprimerRepas(magasin, formulaire({ id: "pas-un-id" }))).toBe("sante-annule");
    expect(await supprimerRepas(magasin, formulaire({ id }))).toBe("sante-repas-supprime");
    expect(lire()?.repas).toEqual([]);
  });

  it("garde un seul poids et un seul total de pas par jour : le dernier saisi", async () => {
    const { magasin, lire } = magasinEnMemoire();
    await activerSante(magasin, formulaire({ accord: "oui" }));
    await enregistrerPoids(magasin, formulaire({ poids: "75,4" }), AUJOURDHUI);
    expect(await enregistrerPoids(magasin, formulaire({ poids: "75,1" }), AUJOURDHUI)).toBe("sante-poids");
    await enregistrerPas(magasin, formulaire({ pas: "4000" }), AUJOURDHUI);
    expect(await enregistrerPas(magasin, formulaire({ pas: "8432" }), AUJOURDHUI)).toBe("sante-pas");
    expect(lire()?.poids.map((p) => p.poidsKg)).toEqual([75.1]);
    expect(lire()?.pas.map((p) => p.pas)).toEqual([8432]);
  });

  it("refuse un poids ou des pas hors bornes, ou hors de la fenêtre", async () => {
    const { magasin } = magasinEnMemoire();
    await activerSante(magasin, formulaire({ accord: "oui" }));
    expect(await enregistrerPoids(magasin, formulaire({ poids: "12" }), AUJOURDHUI)).toBe("sante-valeur-invalide");
    expect(
      await enregistrerPoids(magasin, formulaire({ poids: "75", jour: ajouterJours(AUJOURDHUI, -31) }), AUJOURDHUI)
    ).toBe("sante-hors-fenetre");
    expect(await enregistrerPas(magasin, formulaire({ pas: "150000" }), AUJOURDHUI)).toBe("sante-valeur-invalide");
    expect(
      await enregistrerPas(magasin, formulaire({ pas: "100", jour: ajouterJours(AUJOURDHUI, -8) }), AUJOURDHUI)
    ).toBe("sante-hors-fenetre");
  });

  it("change la taille, et peut l'effacer", async () => {
    const { magasin, lire } = magasinEnMemoire();
    expect(await changerTaille(magasin, formulaire({ taille: "180" }))).toBe("sante-pas-active");
    await activerSante(magasin, formulaire({ accord: "oui" }));
    expect(await changerTaille(magasin, formulaire({ taille: "180" }))).toBe("sante-taille");
    expect(lire()?.profil?.tailleCm).toBe(180);
    expect(await changerTaille(magasin, formulaire({ taille: "" }))).toBe("sante-taille");
    expect(lire()?.profil?.tailleCm).toBeNull();
  });

  it("efface tout sur demande confirmée, et rien sans confirmation (RGPD)", async () => {
    const { magasin, lire } = magasinEnMemoire();
    await activerSante(magasin, formulaire({ accord: "oui" }));
    await ajouterRepas(magasin, formulaire({ kcal: "300" }), AUJOURDHUI);
    expect(await effacerSante(magasin, formulaire({}))).toBe("sante-annule");
    expect(lire()?.repas).toHaveLength(1);
    expect(await effacerSante(magasin, formulaire({ confirmation: "oui" }))).toBe("sante-efface");
    expect(lire()).toEqual({ profil: null, repas: [], poids: [], pas: [] });
  });
});

describe("qui voit l'onglet Santé", () => {
  it("le joueur, à côté du classement ; jamais le staff", () => {
    expect(ONGLETS_QUETE.indexOf("sante")).toBe(ONGLETS_QUETE.indexOf("classement") + 1);
    expect(ongletsDisponibles(true, false)).toContain("sante");
    expect(ongletsDisponibles(false, false)).not.toContain("sante");
    expect(ongletsDisponibles(false, true)).not.toContain("sante");
  });
});

describe("la base dit la même chose que le code (migration 0015)", () => {
  const sql = readFileSync("supabase/migrations/0015_sante.sql", "utf8");

  it("a les mêmes bornes", () => {
    expect(sql).toContain(`kcal between ${BORNES_SANTE.kcal[0]} and ${BORNES_SANTE.kcal[1]}`);
    expect(sql).toContain(`poids_kg between ${BORNES_SANTE.poids[0]} and ${BORNES_SANTE.poids[1]}`);
    expect(sql).toContain(`pas between ${BORNES_SANTE.pas[0]} and ${BORNES_SANTE.pas[1]}`);
    expect(sql).toContain(`taille_cm between ${BORNES_SANTE.taille[0]} and ${BORNES_SANTE.taille[1]}`);
    expect(sql).toContain(`char_length(libelle) <= ${LIBELLE_MAX}`);
  });

  it("a les mêmes fenêtres de saisie", () => {
    expect(sql).toContain(`jour_paris()) - ${FENETRE_SANTE.repas} and`);
    expect(sql).toContain(`jour_paris()) - ${FENETRE_SANTE.poids} and`);
    expect(sql).toContain(`jour_paris()) - ${FENETRE_SANTE.pas} and`);
  });

  it("ne garde aucune photo", () => {
    expect(sql).not.toMatch(/\b(photo_url|image|bytea|storage\.objects)\b/);
  });

  it("ne donne aucun accès à anon ni au staff : chaque lecture est « user_id = moi »", () => {
    const lectures = sql.match(/for select to authenticated\s+using \(([^;]+)\);/g) ?? [];
    expect(lectures).toHaveLength(4);
    for (const lecture of lectures) expect(lecture).toContain("using (user_id = (select auth.uid()))");
    expect(sql).not.toMatch(/grant [^;]* to anon/);
  });
});

describe("la maquette", () => {
  it("a un joueur fictif activé, avec des repas du jour, des pesées et des pas du jour", () => {
    const demo = fabriquerSanteDemo(AUJOURDHUI);
    expect(demo.profil?.tailleCm).toBe(181);
    expect(totalDuJour(demo.repas, AUJOURDHUI)).toBeGreaterThan(0);
    expect(pasDuJour(demo.pas, AUJOURDHUI)).not.toBeNull();
    expect(courbePoids(demo.poids, 181).length).toBeGreaterThan(1);
    for (const r of demo.repas) expect(r.kcal).toBeLessThanOrEqual(BORNES_SANTE.kcal[1]);
  });
});

describe("un repas envoyé deux fois", () => {
  it("garde l'identifiant du formulaire : le second envoi retombe sur la même ligne", async () => {
    const vus: string[] = [];
    const { magasin } = magasinEnMemoire();
    await activerSante(magasin, formulaire({ accord: "oui" }));
    const enregistrer = magasin.ajouterRepas;
    magasin.ajouterRepas = async (r) => {
      vus.push(r.id);
      await enregistrer(r);
    };
    const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
    await ajouterRepas(magasin, formulaire({ id, kcal: "300" }), AUJOURDHUI);
    await ajouterRepas(magasin, formulaire({ id, kcal: "300" }), AUJOURDHUI);
    expect(vus).toEqual([id, id]);
    await ajouterRepas(magasin, formulaire({ id: "n'importe quoi", kcal: "300" }), AUJOURDHUI);
    expect(vus[2]).not.toBe("n'importe quoi");
  });
});

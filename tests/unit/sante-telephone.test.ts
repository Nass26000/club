import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { fabriquerExempleSante } from "@/lib/donnees/sante";
import { ajouterJours } from "@/lib/quete/jours";
import {
  dureeNuit,
  formaterDuree,
  historiqueEau,
  historiqueSommeil,
  minutesDe,
  totalEauDuJour,
} from "@/lib/sante/calculs";
import type { Estimateur } from "@/lib/sante/estimation";
import { empreinteAccordPhoto } from "@/lib/sante/accord-photo";
import {
  type ControleAccordPhoto,
  type ControleEstimation,
  estimerKcalTelephone,
  noterAccordPhoto,
  type ReservationTelephone,
} from "@/lib/sante/operations";
import * as tel from "@/lib/sante/telephone";
import { QUOTA_ESTIMATIONS } from "@/lib/sante/types";

/** D122 : le suivi Santé du joueur, gardé dans son téléphone. */

const AUJOURDHUI = "2026-12-15";
const MAINTENANT = "2026-12-15T10:00:00.000Z";
let numero = 0;
function id(): string {
  numero += 1;
  return `00000000-0000-4000-8000-${String(numero).padStart(12, "0")}`;
}

function formulaire(champs: Record<string, string>): FormData {
  const f = new FormData();
  for (const [cle, valeur] of Object.entries(champs)) f.set(cle, valeur);
  return f;
}

function active(): tel.SuiviSante {
  return tel.activer(tel.SUIVI_VIDE, formulaire({ accord: "oui", taille: "180" }), "ouvert", AUJOURDHUI).suivi;
}

describe("calculs de l'eau et du sommeil (D122)", () => {
  it("additionne les litres au centilitre près", () => {
    const eau = [0.25, 0.5, 0.25, 0.5, 0.25].map((litres) => ({ id: id(), jour: AUJOURDHUI, litres, creeLe: MAINTENANT }));
    expect(totalEauDuJour(eau, AUJOURDHUI)).toBe(1.75);
    expect(totalEauDuJour(eau, "2026-12-14")).toBe(0);
  });

  it("montre 7 jours, aujourd'hui compris, avec 0 L les jours sans rien", () => {
    const eau = [{ id: id(), jour: ajouterJours(AUJOURDHUI, -2), litres: 0.5, creeLe: MAINTENANT }];
    const semaine = historiqueEau(eau, AUJOURDHUI);
    expect(semaine).toHaveLength(7);
    expect(semaine[0]).toEqual({ jour: AUJOURDHUI, litres: 0 });
    expect(semaine[2]).toEqual({ jour: ajouterJours(AUJOURDHUI, -2), litres: 0.5 });
  });

  it("compte une nuit qui passe minuit, et refuse une heure fausse ou plus de 16 heures", () => {
    expect(minutesDe("23:30")).toBe(1410);
    expect(minutesDe("24:00")).toBeNull();
    expect(minutesDe("7:15")).toBeNull();
    expect(dureeNuit("23:30", "07:15")).toBe(465);
    expect(dureeNuit("01:00", "09:00")).toBe(480);
    expect(dureeNuit("22:00", "22:00")).toBeNull();
    expect(dureeNuit("12:00", "05:00")).toBeNull();
    expect(dureeNuit("13:00", "05:00")).toBe(960);
    expect(formaterDuree(465)).toBe("7 h 45");
    expect(formaterDuree(480)).toBe("8 h 00");
  });

  it("range les nuits par jour du lever, de la plus récente à la plus ancienne", () => {
    const nuits = [{ id: id(), jour: ajouterJours(AUJOURDHUI, -1), coucher: "23:00", lever: "07:00" }];
    const semaine = historiqueSommeil(nuits, AUJOURDHUI);
    expect(semaine).toHaveLength(7);
    expect(semaine[0]?.nuit).toBeNull();
    expect(semaine[1]?.minutes).toBe(480);
  });
});

describe("les opérations du téléphone (D122)", () => {
  it("n'active le suivi qu'avec l'accord coché, à 15 ans et plus", () => {
    const sansAccord = tel.activer(tel.SUIVI_VIDE, formulaire({}), "ouvert", AUJOURDHUI);
    expect(sansAccord.issue).toBe("sante-accord-manquant");
    expect(sansAccord.suivi.profil).toBeNull();
    expect(tel.activer(tel.SUIVI_VIDE, formulaire({ accord: "oui" }), "moins-de-15", AUJOURDHUI).issue).toBe(
      "sante-moins-de-15"
    );
    expect(tel.activer(tel.SUIVI_VIDE, formulaire({ accord: "oui" }), "sans-fiche", AUJOURDHUI).issue).toBe(
      "sante-sans-fiche"
    );
    const ok = tel.activer(tel.SUIVI_VIDE, formulaire({ accord: "oui", taille: "181" }), "ouvert", AUJOURDHUI);
    expect(ok.issue).toBe("sante-active");
    expect(ok.suivi.profil).toEqual({ tailleCm: 181, activeLe: AUJOURDHUI, photoIaLe: null, objectifEauL: 2 });
  });

  it("n'enregistre rien tant que le suivi n'est pas activé", () => {
    expect(tel.ajouterEau(tel.SUIVI_VIDE, 0.5, AUJOURDHUI, id(), MAINTENANT).issue).toBe("sante-pas-active");
    expect(tel.enregistrerNuit(tel.SUIVI_VIDE, formulaire({ coucher: "23:00", lever: "07:00" }), AUJOURDHUI, id()).issue).toBe(
      "sante-pas-active"
    );
    expect(tel.ajouterRepas(tel.SUIVI_VIDE, formulaire({ kcal: "500" }), AUJOURDHUI, id(), MAINTENANT).issue).toBe(
      "sante-pas-active"
    );
  });

  it("ajoute l'eau par 0,25 L ou 0,5 L, au plus 10 L par jour, et retire le dernier verre", () => {
    let suivi = active();
    expect(tel.ajouterEau(suivi, 0.3, AUJOURDHUI, id(), MAINTENANT).issue).toBe("sante-valeur-invalide");
    for (let i = 0; i < 20; i += 1) suivi = tel.ajouterEau(suivi, 0.5, AUJOURDHUI, id(), `2026-12-15T10:${String(i).padStart(2, "0")}:00Z`).suivi;
    expect(totalEauDuJour(suivi.eau, AUJOURDHUI)).toBe(10);
    expect(tel.ajouterEau(suivi, 0.25, AUJOURDHUI, id(), MAINTENANT).issue).toBe("sante-eau-max");
    const retire = tel.retirerDerniereEau(suivi, AUJOURDHUI);
    expect(retire.issue).toBe("sante-eau-retiree");
    expect(totalEauDuJour(retire.suivi.eau, AUJOURDHUI)).toBe(9.5);
    expect(tel.retirerDerniereEau(active(), AUJOURDHUI).issue).toBe("sante-annule");
  });

  it("un double toucher (même identifiant) ne compte qu'une fois", () => {
    const meme = id();
    const une = tel.ajouterEau(active(), 0.5, AUJOURDHUI, meme, MAINTENANT).suivi;
    expect(tel.ajouterEau(une, 0.5, AUJOURDHUI, meme, MAINTENANT).suivi.eau).toHaveLength(1);
    const repas = tel.ajouterRepas(active(), formulaire({ kcal: "500" }), AUJOURDHUI, meme, MAINTENANT).suivi;
    expect(tel.ajouterRepas(repas, formulaire({ kcal: "500" }), AUJOURDHUI, meme, MAINTENANT).suivi.repas).toHaveLength(1);
  });

  it("garde l'objectif d'eau entre 0,5 et 6 L", () => {
    const suivi = active();
    expect(tel.changerObjectifEau(suivi, formulaire({ objectif: "2,5" })).suivi.profil?.objectifEauL).toBe(2.5);
    expect(tel.changerObjectifEau(suivi, formulaire({ objectif: "0,2" })).issue).toBe("sante-valeur-invalide");
    expect(tel.changerObjectifEau(suivi, formulaire({ objectif: "7" })).issue).toBe("sante-valeur-invalide");
  });

  it("note une nuit pour le jour du lever, 6 jours en arrière au plus (les 7 nuits montrées) ; la même nuit est remplacée", () => {
    let suivi = active();
    const nuit = (champs: Record<string, string>) => tel.enregistrerNuit(suivi, formulaire(champs), AUJOURDHUI, id());
    expect(nuit({ coucher: "23:30", lever: "07:15" }).issue).toBe("sante-nuit");
    suivi = nuit({ coucher: "23:30", lever: "07:15" }).suivi;
    suivi = nuit({ coucher: "22:00", lever: "06:00" }).suivi;
    expect(suivi.nuits).toHaveLength(1);
    expect(suivi.nuits[0]).toMatchObject({ jour: AUJOURDHUI, coucher: "22:00", lever: "06:00" });
    expect(nuit({ coucher: "23:00", lever: "07:00", jour: ajouterJours(AUJOURDHUI, -6) }).issue).toBe("sante-nuit");
    expect(nuit({ coucher: "23:00", lever: "07:00", jour: ajouterJours(AUJOURDHUI, -7) }).issue).toBe("sante-hors-fenetre");
    expect(nuit({ coucher: "23:00", lever: "23:00" }).issue).toBe("sante-valeur-invalide");
    expect(nuit({ coucher: "matin", lever: "07:00" }).issue).toBe("sante-valeur-invalide");
  });

  it("garde un poids par jour, et refuse ce qui sort des bornes", () => {
    let suivi = active();
    suivi = tel.enregistrerPoids(suivi, formulaire({ poids: "74,5" }), AUJOURDHUI, id()).suivi;
    suivi = tel.enregistrerPoids(suivi, formulaire({ poids: "74,1" }), AUJOURDHUI, id()).suivi;
    expect(suivi.poids).toHaveLength(1);
    expect(suivi.poids[0]?.poidsKg).toBe(74.1);
    expect(tel.enregistrerPoids(suivi, formulaire({ poids: "12" }), AUJOURDHUI, id()).issue).toBe("sante-valeur-invalide");
  });

  it("garde une mesure du pouls (D137) : un entier de 35 à 200, une marge de 1 à 30, une seule fois par identifiant", () => {
    expect(tel.enregistrerPouls(tel.SUIVI_VIDE, { bpm: 60, marge: 2 }, AUJOURDHUI, id(), MAINTENANT).issue).toBe("sante-pas-active");
    const suivi = active();
    for (const mesure of [
      { bpm: 34, marge: 2 },
      { bpm: 201, marge: 2 },
      { bpm: 60.5, marge: 2 },
      { bpm: 60, marge: 0 },
      { bpm: 60, marge: 31 },
    ]) {
      expect(tel.enregistrerPouls(suivi, mesure, AUJOURDHUI, id(), MAINTENANT).issue).toBe("sante-valeur-invalide");
    }
    const meme = id();
    const une = tel.enregistrerPouls(suivi, { bpm: 58, marge: 3 }, AUJOURDHUI, meme, MAINTENANT);
    expect(une.issue).toBe("sante-pouls");
    expect(une.suivi.pouls).toEqual([{ id: meme, jour: AUJOURDHUI, heure: MAINTENANT, bpm: 58, marge: 3 }]);
    const deux = tel.enregistrerPouls(une.suivi, { bpm: 58, marge: 3 }, AUJOURDHUI, meme, MAINTENANT);
    expect(deux.suivi.pouls).toHaveLength(1);
  });

  it("l'accord photo se donne en cochant et se retire d'un toucher", () => {
    const suivi = active();
    expect(tel.changerAccordPhoto(suivi, formulaire({ photo: "accepter" }), MAINTENANT).issue).toBe("sante-accord-manquant");
    const accepte = tel.changerAccordPhoto(suivi, formulaire({ photo: "accepter", accord: "oui" }), MAINTENANT);
    expect(accepte.suivi.profil?.photoIaLe).toBe(MAINTENANT);
    expect(tel.changerAccordPhoto(accepte.suivi, formulaire({ photo: "retirer" }), MAINTENANT).suivi.profil?.photoIaLe).toBeNull();
  });
});

describe("relire ce que le téléphone garde (D122)", () => {
  const avecDonnees = () => {
    let suivi = active();
    suivi = tel.ajouterEau(suivi, 0.5, AUJOURDHUI, id(), MAINTENANT).suivi;
    suivi = tel.enregistrerNuit(suivi, formulaire({ coucher: "23:00", lever: "07:00" }), AUJOURDHUI, id()).suivi;
    suivi = tel.ajouterRepas(suivi, formulaire({ kcal: "650", libelle: "riz" }), AUJOURDHUI, id(), MAINTENANT).suivi;
    suivi = tel.enregistrerPouls(suivi, { bpm: 62, marge: 3 }, AUJOURDHUI, id(), MAINTENANT).suivi;
    return tel.enregistrerPoids(suivi, formulaire({ poids: "75" }), AUJOURDHUI, id()).suivi;
  };

  it("relit exactement ce qui a été écrit", () => {
    const suivi = avecDonnees();
    expect(tel.analyserSuivi(JSON.stringify(suivi), AUJOURDHUI)).toEqual(suivi);
  });

  it("ne montre rien sans accord, ni d'un texte abîmé", () => {
    expect(tel.analyserSuivi(JSON.stringify({ ...avecDonnees(), profil: null }), AUJOURDHUI)).toBe(tel.SUIVI_VIDE);
    expect(tel.analyserSuivi("{pas du json", AUJOURDHUI)).toBe(tel.SUIVI_VIDE);
    expect(tel.analyserSuivi("[]", AUJOURDHUI)).toBe(tel.SUIVI_VIDE);
    expect(tel.analyserSuivi(null, AUJOURDHUI)).toBe(tel.SUIVI_VIDE);
  });

  it("ignore une ligne abîmée ou hors bornes, sans perdre les autres", () => {
    const suivi = avecDonnees();
    const abime = {
      ...suivi,
      eau: [...suivi.eau, { id: "x", jour: AUJOURDHUI, litres: 0.5, creeLe: MAINTENANT }, { id: id(), jour: AUJOURDHUI, litres: 3, creeLe: MAINTENANT }],
      repas: [...suivi.repas, { id: id(), jour: AUJOURDHUI, libelle: "x", kcal: 99999, source: "saisie", creeLe: MAINTENANT }],
      nuits: [...suivi.nuits, { id: id(), jour: "2026-12-14", coucher: "25:00", lever: "07:00" }],
      poids: [...suivi.poids, { id: id(), jour: "2026-12-14", poidsKg: "lourd" }],
      pouls: [
        ...suivi.pouls,
        { id: id(), jour: AUJOURDHUI, heure: MAINTENANT, bpm: 250, marge: 3 },
        { id: id(), jour: AUJOURDHUI, heure: MAINTENANT, bpm: 70.5, marge: 3 },
        { id: id(), jour: AUJOURDHUI, heure: MAINTENANT, bpm: 70, marge: 0 },
        { id: id(), jour: AUJOURDHUI, bpm: 70, marge: 3 },
      ],
    };
    expect(tel.analyserSuivi(JSON.stringify(abime), AUJOURDHUI)).toEqual(suivi);
  });

  it("efface ce qui a plus de 12 mois (D84), et ce qui vient du futur", () => {
    const suivi = active();
    const vieux = { id: id(), jour: "2025-12-14", litres: 0.5, creeLe: MAINTENANT };
    const limite = { id: id(), jour: "2025-12-15", litres: 0.5, creeLe: MAINTENANT };
    const futur = { id: id(), jour: "2026-12-20", litres: 0.5, creeLe: MAINTENANT };
    const relu = tel.analyserSuivi(JSON.stringify({ ...suivi, eau: [vieux, limite, futur] }), AUJOURDHUI);
    expect(relu.eau).toEqual([limite]);
    const pouls = (jour: string) => ({ id: id(), jour, heure: MAINTENANT, bpm: 60, marge: 2 });
    const [vieuxPouls, limitePouls] = [pouls("2025-12-14"), pouls("2025-12-15")];
    expect(tel.analyserSuivi(JSON.stringify({ ...suivi, pouls: [vieuxPouls, limitePouls] }), AUJOURDHUI).pouls).toEqual([limitePouls]);
    expect(tel.limiteConservation(AUJOURDHUI)).toBe("2025-12-15");
  });
});

describe("le stockage du téléphone (D122)", () => {
  const cases = new Map<string, string>();
  const stockage = {
    get length() {
      return cases.size;
    },
    key: (index: number) => [...cases.keys()][index] ?? null,
    getItem: (cle: string) => cases.get(cle) ?? null,
    setItem: (cle: string, valeur: string) => void cases.set(cle, valeur),
    removeItem: (cle: string) => void cases.delete(cle),
    clear: () => cases.clear(),
  };

  beforeEach(() => {
    cases.clear();
    tel.oublierMemoireSuivis();
    (globalThis as { window?: unknown }).window = { localStorage: stockage, addEventListener: () => undefined };
  });
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
    tel.oublierMemoireSuivis();
  });

  it("une clé par compte et par club : un autre compte du même téléphone ne voit rien", () => {
    const moi = tel.cleSuivi("compte-a", "club-1");
    const autre = tel.cleSuivi("compte-b", "club-1");
    expect(tel.ecrireSuivi(moi, active())).toBe(true);
    expect(cases.has(moi)).toBe(true);
    expect(tel.lireSuivi(autre, AUJOURDHUI)).toBe(tel.SUIVI_VIDE);
    tel.oublierMemoireSuivis();
    expect(tel.lireSuivi(moi, AUJOURDHUI).profil?.tailleCm).toBe(180);
  });

  it("« Tout effacer » ne laisse rien dans le téléphone", () => {
    const cle = tel.cleSuivi("compte-a", "club-1");
    tel.ecrireSuivi(cle, active());
    tel.effacerSuivi(cle);
    expect(cases.size).toBe(0);
    expect(tel.lireSuivi(cle, AUJOURDHUI)).toBe(tel.SUIVI_VIDE);
  });

  it("au départ du club, efface ce compte pour les autres clubs, sans toucher aux autres comptes", () => {
    tel.ecrireSuivi(tel.cleSuivi("compte-a", "club-1"), active());
    tel.ecrireSuivi(tel.cleSuivi("compte-a", "club-2"), active());
    tel.ecrireSuivi(tel.cleSuivi("compte-b", "club-2"), active());
    cases.set("clubxi.entrainement.v1", "{}");
    expect(tel.nettoyerAutresClubs("compte-a", ["club-1"])).toBe(1);
    expect([...cases.keys()].sort()).toEqual(
      ["clubxi.entrainement.v1", tel.cleSuivi("compte-a", "club-1"), tel.cleSuivi("compte-b", "club-2")].sort()
    );
    expect(tel.nettoyerAutresClubs("compte-a", [])).toBe(1);
    expect(cases.has(tel.cleSuivi("compte-a", "club-1"))).toBe(false);
  });

  it("ce qui a plus de 12 mois quitte vraiment le téléphone, dès la lecture", () => {
    const cle = tel.cleSuivi("compte-a", "club-1");
    const vieux = { id: id(), jour: "2025-11-01", litres: 0.5, creeLe: MAINTENANT };
    const recent = { id: id(), jour: AUJOURDHUI, litres: 0.5, creeLe: MAINTENANT };
    cases.set(cle, JSON.stringify({ ...active(), eau: [vieux, recent] }));
    expect(tel.lireSuivi(cle, AUJOURDHUI).eau).toEqual([recent]);
    expect(JSON.parse(cases.get(cle) ?? "{}").eau).toEqual([recent]);
    // Sans accord lisible, la clé entière disparaît.
    const abimee = tel.cleSuivi("compte-a", "club-2");
    cases.set(abimee, "{abîmé");
    expect(tel.lireSuivi(abimee, AUJOURDHUI)).toBe(tel.SUIVI_VIDE);
    expect(cases.has(abimee)).toBe(false);
  });

  it("le ménage des 12 mois passe sur tous les comptes du téléphone, sans toucher au reste", () => {
    const vieux = { id: id(), jour: "2025-11-01", litres: 0.5, creeLe: MAINTENANT };
    const recent = { id: id(), jour: AUJOURDHUI, litres: 0.5, creeLe: MAINTENANT };
    const parti = tel.cleSuivi("compte-parti", "club-1");
    const present = tel.cleSuivi("compte-b", "club-1");
    cases.set(parti, JSON.stringify({ ...active(), eau: [vieux] }));
    cases.set(present, JSON.stringify({ ...active(), eau: [vieux, recent] }));
    cases.set(tel.cleSuivi("compte-c", "club-1"), "pas du json");
    cases.set("clubxi.entrainement.v1", "{pas à moi}");
    expect(tel.purgerTelephone(AUJOURDHUI)).toBe(1);
    expect(JSON.parse(cases.get(parti) ?? "{}").eau).toEqual([]);
    expect(JSON.parse(cases.get(present) ?? "{}").eau).toEqual([recent]);
    expect(cases.has(tel.cleSuivi("compte-c", "club-1"))).toBe(false);
    expect(cases.get("clubxi.entrainement.v1")).toBe("{pas à moi}");
  });

  it("sans stockage (navigation privée), le dit au lieu de faire semblant", () => {
    delete (globalThis as { window?: unknown }).window;
    expect(tel.ecrireSuivi(tel.cleSuivi("compte-a", "club-1"), active())).toBe(false);
  });
});

describe("la semaine d'exemple (D122)", () => {
  it("a des repas, de l'eau, des nuits et des pesées, sans pas, et un profil marqué fictif", () => {
    const exemple = fabriquerExempleSante(AUJOURDHUI);
    expect(exemple.repas.length).toBeGreaterThan(0);
    expect(totalEauDuJour(exemple.eau, AUJOURDHUI)).toBeGreaterThan(0);
    expect(exemple.nuits).toHaveLength(7);
    for (const nuit of exemple.nuits) expect(dureeNuit(nuit.coucher, nuit.lever)).not.toBeNull();
    expect(exemple.poids.length).toBeGreaterThan(1);
    expect("pas" in exemple).toBe(false);
    // Une mesure du pouls ne s'invente pas (D137).
    expect(exemple.pouls).toEqual([]);
    // L'exemple passe la même relecture que les vraies données : il n'est pas « à part ».
    expect(tel.analyserSuivi(JSON.stringify(exemple), AUJOURDHUI).nuits).toHaveLength(7);
  });
});

describe("estimer les kcal d'une photo, suivi dans le téléphone (D84, D122)", () => {
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1]).toString("base64");
  const appels: string[] = [];
  const estimateur: Estimateur = async (image) => {
    appels.push(image);
    return { kcal: 650, libelle: "riz, poulet" };
  };
  function controle(acces: "ouvert" | "moins-de-15" = "ouvert", reponses: ReservationTelephone[] = []): ControleEstimation {
    let restant = QUOTA_ESTIMATIONS;
    return {
      acces: async () => acces,
      reserverEstimation: async () => {
        const forcee = reponses.shift();
        if (forcee !== undefined) return forcee;
        restant -= 1;
        return restant >= 0 ? "ok" : "plafond";
      },
    };
  }

  it("rend les kcal ; n'appelle pas l'IA sans clé, sans JPEG, sans accès, sans la 0029 ni au-delà du plafond", async () => {
    appels.length = 0;
    expect(await estimerKcalTelephone(controle(), JPEG, estimateur)).toEqual({ etat: "estime", kcal: 650, libelle: "riz, poulet" });
    expect(await estimerKcalTelephone(controle(), JPEG, null)).toEqual({ etat: "non-branchee" });
    expect(await estimerKcalTelephone(controle(), "pas une image", estimateur)).toEqual({ etat: "image-invalide" });
    expect(await estimerKcalTelephone(controle("moins-de-15"), JPEG, estimateur)).toEqual({ etat: "ferme" });
    expect(await estimerKcalTelephone(controle("ouvert", ["absent"]), JPEG, estimateur)).toEqual({ etat: "non-branchee" });
    expect(await estimerKcalTelephone(controle("ouvert", ["plafond"]), JPEG, estimateur)).toEqual({ etat: "plafond" });
    expect(appels).toHaveLength(1);
  });

  it("sans accord photo noté dans la base (D123), l'IA n'est pas appelée", async () => {
    appels.length = 0;
    expect(await estimerKcalTelephone(controle("ouvert", ["sans-accord"]), JPEG, estimateur)).toEqual({ etat: "sans-accord" });
    expect(await estimerKcalTelephone(controle("ouvert", ["ferme"]), JPEG, estimateur)).toEqual({ etat: "ferme" });
    expect(appels).toHaveLength(0);
  });

  it("une panne du compteur ou de l'IA : le joueur saisit lui-même", async () => {
    const enPanne: ControleEstimation = { acces: async () => "ouvert", reserverEstimation: async () => Promise.reject(new Error("x")) };
    expect(await estimerKcalTelephone(enPanne, JPEG, estimateur)).toEqual({ etat: "indisponible" });
    expect(await estimerKcalTelephone(controle(), JPEG, async () => null)).toEqual({ etat: "illisible" });
  });
});

describe("la date de l'accord photo, notée dans la base (D123)", () => {
  const LE = "2026-12-15T09:00:00.000Z";
  function controle(acces: "ouvert" | "moins-de-15" = "ouvert", reponse: string | null | "absent" = LE) {
    const notes: boolean[] = [];
    const c: ControleAccordPhoto = {
      acces: async () => acces,
      noter: async (accord) => {
        notes.push(accord);
        return reponse;
      },
    };
    return { c, notes };
  }

  it("donner : la date de la base revient ; refusé sans estimation, sous 15 ans ou sans la 0029", async () => {
    const ok = controle();
    expect(await noterAccordPhoto(ok.c, true, true)).toEqual({ etat: "note", le: LE });
    expect(ok.notes).toEqual([true]);

    const sansCle = controle();
    expect(await noterAccordPhoto(sansCle.c, true, false)).toEqual({ etat: "non-branchee" });
    expect(sansCle.notes).toEqual([]);

    const jeune = controle("moins-de-15");
    expect(await noterAccordPhoto(jeune.c, true, true)).toEqual({ etat: "ferme" });
    expect(jeune.notes).toEqual([]);

    expect(await noterAccordPhoto(controle("ouvert", null).c, true, true)).toEqual({ etat: "ferme" });
    expect(await noterAccordPhoto(controle("ouvert", "absent").c, true, true)).toEqual({ etat: "non-branchee" });
  });

  it("retirer est toujours permis : même sans estimation branchée ni onglet ouvert (RGPD)", async () => {
    const retrait = controle("moins-de-15");
    expect(await noterAccordPhoto(retrait.c, false, false)).toEqual({ etat: "note", le: LE });
    expect(retrait.notes).toEqual([false]);
  });

  it("refuse ce qui n'est pas un oui ou un non, et rend « indisponible » sur une panne", async () => {
    const bizarre = controle();
    expect(await noterAccordPhoto(bizarre.c, "true", true)).toEqual({ etat: "ferme" });
    expect(bizarre.notes).toEqual([]);
    const enPanne: ControleAccordPhoto = { acces: async () => "ouvert", noter: async () => Promise.reject(new Error("x")) };
    expect(await noterAccordPhoto(enPanne, true, true)).toEqual({ etat: "indisponible" });
  });

  it("l'empreinte suit le texte de l'accord : 64 signes, la même à chaque appel", () => {
    expect(empreinteAccordPhoto()).toMatch(/^[0-9a-f]{64}$/u);
    expect(empreinteAccordPhoto()).toBe(empreinteAccordPhoto());
  });

  it("le téléphone oublie un accord que la base ne connaît plus", () => {
    const suivi = tel.changerAccordPhoto(
      tel.activer(tel.SUIVI_VIDE, formulaire({ accord: "oui", taille: "180" }), "ouvert", AUJOURDHUI).suivi,
      formulaire({ photo: "accepter", accord: "oui" }),
      MAINTENANT
    ).suivi;
    expect(suivi.profil?.photoIaLe).toBe(MAINTENANT);
    const oublie = tel.oublierAccordPhoto(suivi);
    expect(oublie.issue).toBe("sante-photo-a-redonner");
    expect(oublie.suivi.profil?.photoIaLe).toBeNull();
    expect(oublie.suivi.repas).toBe(suivi.repas);
  });
});

describe("la 0029 : le compteur et la date de l'accord, rien d'autre (D122, D123)", () => {
  const lire = (chemin: string) => readFileSync(join(process.cwd(), chemin), "utf8");
  const M0029 = lire("supabase/migrations/0029_sante_estimations_telephone.sql");
  const RETOUR = lire("supabase/retours/0029_sante_estimations_telephone.sql");
  const code = M0029.replace(/--.*$/gmu, "");

  it("ne crée aucune table de santé : seulement le compteur et les dates d'accord", () => {
    expect([...code.matchAll(/create table if not exists public\.(\w+)/gu)].map((m) => m[1])).toEqual([
      "sante_estimations",
      "sante_accords_photo",
    ]);
    expect(code).not.toMatch(/sante_(profils|repas|poids|pas|eau|nuits)/u);
    // Les dates d'accord ne vont pas dans le journal du club : le responsable le lit.
    expect(code).not.toMatch(/insert into public\.audit_log/u);
  });

  it("n'ouvre rien à anon, ni la table à personne", () => {
    expect(code).toContain("revoke all on table public.sante_estimations from public, anon, authenticated;");
    expect(code).toContain("revoke all on table public.sante_accords_photo from public, anon, authenticated;");
    expect(code).not.toMatch(/grant [^;]* on table/u);
    expect(code).not.toMatch(/to anon/u);
    for (const [, nom, args] of code.matchAll(/create or replace function public\.(\w+)\(([^)]*)\)/gu)) {
      const types = (args ?? "").split(",").map((a) => a.trim().split(/\s+/u)[1]).join(", ");
      expect(code).toMatch(new RegExp(`revoke all on function public\\.${nom}\\(${types.replace(/,/gu, ",")}\\) from public, anon(, authenticated)?;`, "u"));
    }
  });

  it("est jouée d'un bloc, et son retour enlève ce qu'elle ajoute sans toucher à la 0015", () => {
    expect(code).toMatch(/^begin;$/mu);
    expect(code).toMatch(/^commit;$/mu);
    expect(RETOUR).toContain("drop function if exists public.sante_reserver_estimation_telephone(uuid);");
    expect(RETOUR).toContain("drop function if exists public.sante_noter_accord_photo(uuid, boolean, text);");
    // Les dates d'accord sont des preuves : la table ne part que vide.
    expect(RETOUR).toContain("and not exists (select 1 from public.sante_accords_photo) then");
    expect(RETOUR).toContain("if to_regclass('public.sante_profils') is null then");
  });
});

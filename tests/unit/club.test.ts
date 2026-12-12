import { describe, expect, it } from "vitest";

import { adhesionActive, adhesionEnCours, trierAdhesions } from "@/lib/club/contexte";
import {
  DESTINATION_PAR_DEFAUT,
  destinationDuSupporter,
  destinationSure,
} from "@/lib/club/destination";
import {
  CODES_ERREUR_BASE,
  estCodeErreurBase,
  lireErreurBase,
  tableAbsente,
} from "@/lib/club/erreurs";
import { CATEGORIES, PERIMETRES, ROLES, type Adhesion } from "@/lib/club/types";
import { CLUB_FICTIF, EQUIPES_FICTIVES, saisonProposee } from "@/lib/donnees/fictif";
import {
  formaterHorodatage,
  libelleCategorie,
  libellePerimetre,
  libelleRole,
} from "@/lib/affichage";
import { messageErreurBase } from "@/lib/messages";

function adhesion(partielle: Partial<Adhesion> & { id: string }): Adhesion {
  return {
    clubId: "club-1",
    clubNom: "Club Un",
    userId: "personne-1",
    role: "joueur",
    perimetre: "club",
    equipeId: null,
    equipeNom: null,
    debut: "2026-07-01",
    fin: null,
    creeLe: "2026-07-01T10:00:00+00:00",
    ...partielle,
  };
}

describe("contexte actif (S-03)", () => {
  const joueurClubB = adhesion({ id: "b", clubId: "club-2", clubNom: "Club Deux" });
  const entraineurClubA = adhesion({
    id: "a",
    role: "entraineur",
    perimetre: "equipe",
    equipeId: "eq-1",
    equipeNom: "Seniors R3",
  });
  const toutes = [joueurClubB, entraineurClubA];

  it("prend le club rejoint le plus récemment, même avec un rôle plus bas (PRD S-03)", () => {
    // Entraîneur dans le club A, puis devenu joueur dans le club B : il est dans B, en joueur.
    const entraineurA = adhesion({ id: "a", role: "entraineur", clubId: "A", debut: "2026-07-01" });
    const joueurB = adhesion({ id: "b", role: "joueur", clubId: "B", debut: "2026-10-01" });
    expect(adhesionActive([entraineurA, joueurB])?.id).toBe("b");
    expect(adhesionActive([joueurB, entraineurA])?.id).toBe("b");
  });

  it("dans ce club, prend le rôle le plus élevé (responsable et joueur → responsable)", () => {
    const joueur = adhesion({ id: "j", role: "joueur", debut: "2026-10-01" });
    const responsable = adhesion({ id: "r", role: "responsable", debut: "2026-07-01" });
    expect(adhesionActive([joueur, responsable])?.id).toBe("r");
  });

  it("le même jour, prend le club rejoint en dernier", () => {
    const alpha = adhesion({ id: "alpha", role: "responsable", clubId: "alpha", creeLe: "2026-11-29T10:00:00+00:00" });
    const bravo = adhesion({ id: "bravo", role: "responsable", clubId: "bravo", creeLe: "2026-11-29T10:05:00+00:00" });
    expect(adhesionActive([alpha, bravo])?.id).toBe("bravo");
    expect(adhesionActive([bravo, alpha])?.id).toBe("bravo");
  });

  it("rend null quand la personne n'appartient à aucun club", () => {
    expect(adhesionActive([])).toBeNull();
  });

  it("dans un même club, trie responsable, puis entraîneur, puis joueur", () => {
    const responsable = adhesion({ id: "r", role: "responsable" });
    const joueur = adhesion({ id: "j", role: "joueur" });
    const ordonnees = trierAdhesions([joueur, entraineurClubA, responsable]);
    expect(ordonnees.map((element) => element.role)).toEqual([
      "responsable",
      "entraineur",
      "joueur",
    ]);
  });

  it("garde le même ordre d'une visite à l'autre", () => {
    const unSens = trierAdhesions(toutes).map((element) => element.id);
    const autreSens = trierAdhesions([...toutes].reverse()).map((element) => element.id);
    expect(unSens).toEqual(autreSens);
  });

  it("sait si une adhésion court encore", () => {
    expect(adhesionEnCours(adhesion({ id: "x" }), "2026-11-26")).toBe(true);
    expect(adhesionEnCours(adhesion({ id: "x", fin: "2026-06-30" }), "2026-11-26")).toBe(false);
    expect(adhesionEnCours(adhesion({ id: "x", debut: "2027-01-01" }), "2026-11-26")).toBe(false);
    // Le dernier jour est inclus.
    expect(adhesionEnCours(adhesion({ id: "x", fin: "2026-11-26" }), "2026-11-26")).toBe(true);
  });
});

describe("destination après connexion", () => {
  it("accepte un chemin interne", () => {
    expect(destinationSure("/invitation/abc")).toBe("/invitation/abc");
    expect(destinationSure("/club/parametres")).toBe("/club/parametres");
  });

  it("refuse tout ce qui sort de l'application", () => {
    // Redirection ouverte : chaque forme doit retomber sur l'accueil.
    for (const sortie of [
      "https://exemple.test",
      "//exemple.test",
      "/\\exemple.test",
      "/javascript:alert(1)",
      // Le navigateur efface ces signes : `/\t/exemple.test` devient `//exemple.test`.
      "/\t/exemple.test",
      "/.//exemple.test",
      "/\n/exemple.test",
      "/\r/exemple.test",
      "\t//exemple.test",
      "exemple.test",
      "",
      undefined,
      null,
    ]) {
      expect(destinationSure(sortie), String(sortie)).toBe(DESTINATION_PAR_DEFAUT);
    }
  });
});

describe("valeurs fictives proposées à la création du club", () => {
  it("propose un club et des équipes inventés, jamais un club réel", () => {
    expect(CLUB_FICTIF.nom).toContain("DÉMO");
    expect(CLUB_FICTIF.pays).toBe("France");
    expect(EQUIPES_FICTIVES.seniors).toBe("Seniors R3");
    expect(EQUIPES_FICTIVES.reserve).toBe("Réserve");
  });

  it("propose la saison de football qui contient la date du jour", () => {
    // Novembre : on est dans la saison commencée en juillet.
    expect(saisonProposee("2026-11-26")).toEqual({
      libelle: "Saison 2026-2027",
      debut: "2026-07-01",
      fin: "2027-06-30",
    });
    // Mars : on est encore dans la saison commencée l'été précédent.
    expect(saisonProposee("2027-03-03")).toEqual({
      libelle: "Saison 2026-2027",
      debut: "2026-07-01",
      fin: "2027-06-30",
    });
    // Le 1er juillet ouvre la saison suivante.
    expect(saisonProposee("2027-07-01").libelle).toBe("Saison 2027-2028");
  });

  it("propose toujours des dates dans le bon ordre", () => {
    for (const jour of ["2026-01-01", "2026-06-30", "2026-07-01", "2026-12-31"]) {
      const saison = saisonProposee(jour);
      expect(saison.fin > saison.debut, jour).toBe(true);
    }
  });
});

describe("lecture des erreurs de la base", () => {
  it("reconnaît une table qui n'existe pas encore", () => {
    expect(tableAbsente({ code: "42P01", message: 'relation "public.clubs" does not exist' })).toBe(
      true
    );
    expect(
      tableAbsente({
        code: "PGRST205",
        message: "Could not find the table 'public.clubs' in the schema cache",
      })
    ).toBe(true);
    expect(tableAbsente(null)).toBe(false);
    expect(tableAbsente({ code: "42501", message: "permission denied" })).toBe(false);
  });

  it("traduit les refus de la base en codes internes", () => {
    expect(lireErreurBase({ code: "42P01", message: "does not exist" })).toBe("BASE_PAS_A_JOUR");
    expect(
      lireErreurBase({ code: "P0001", message: "DERNIER_RESPONSABLE", hint: "Nommez un autre" })
    ).toBe("DERNIER_RESPONSABLE");
    expect(lireErreurBase({ code: "54000", message: "TROP_DE_CLUBS" })).toBe("TROP_DE_CLUBS");
    expect(
      lireErreurBase({
        code: "23503",
        message: 'violates foreign key constraint "equipe_saison_du_meme_club"',
      })
    ).toBe("SAISON_AVEC_EQUIPES");
    expect(
      lireErreurBase({
        code: "23503",
        message: 'violates foreign key constraint "adhesion_equipe_du_meme_club"',
      })
    ).toBe("EQUIPE_INTROUVABLE");
    expect(
      lireErreurBase({ code: "42501", message: "new row violates row-level security policy" })
    ).toBe("ACCES_REFUSE");
    expect(lireErreurBase({ message: "fetch failed" })).toBe("PAS_DE_RESEAU");
    expect(lireErreurBase({ code: "XX000", message: "autre chose" })).toBe("INATTENDUE");
    expect(lireErreurBase(null)).toBe("INATTENDUE");
  });

  it("reconnaît un code venu d'une adresse (?erreur=…)", () => {
    expect(estCodeErreurBase("ACCES_REFUSE")).toBe(true);
    expect(estCodeErreurBase("N_IMPORTE_QUOI")).toBe(false);
    expect(estCodeErreurBase(undefined)).toBe(false);
  });

  it("chaque code a une phrase française, et aucune n'est vide", () => {
    // Règle L1 : jamais de code technique affiché à l'écran.
    for (const code of CODES_ERREUR_BASE) {
      const phrase = messageErreurBase(code);
      expect(phrase.length, code).toBeGreaterThan(10);
      expect(phrase, code).not.toContain("_");
    }
  });
});

describe("libellés affichés", () => {
  it("traduit les rôles, les périmètres et les catégories", () => {
    expect(libelleRole("responsable")).toBe("Responsable");
    expect(libelleRole("entraineur")).toBe("Entraîneur");
    expect(libelleCategorie("seniors_r3")).toBe("Seniors R3");
    expect(libelleCategorie("reserve")).toBe("Réserve");
  });

  it("n'affiche jamais un identifiant technique", () => {
    for (const role of ROLES) expect(libelleRole(role)).not.toContain("_");
    for (const perimetre of PERIMETRES) expect(libellePerimetre(perimetre)).not.toContain("_");
    for (const categorie of CATEGORIES) expect(libelleCategorie(categorie)).not.toContain("_");
  });

  it("affiche un horodatage en français, à l'heure de Paris", () => {
    // 14:03 UTC en novembre = 15:03 à Paris.
    const affiche = formaterHorodatage("2026-11-26T14:03:00Z");
    expect(affiche).toContain("26 novembre 2026");
    expect(affiche).toContain("15:03");
  });

  it("laisse passer une date illisible sans planter", () => {
    expect(formaterHorodatage("pas une date")).toBe("pas une date");
  });
});

describe("après la connexion d'un supporter (D92)", () => {
  it("revient dans l'espace supporter ou sur la page Shorts, jamais ailleurs", () => {
    const id = "11111111-0000-0000-0000-000000000001";
    expect(destinationDuSupporter(`/shorts?fil=tous&short=${id}`, "/supporter")).toBe(
      `/shorts?fil=tous&short=${id}`
    );
    expect(destinationDuSupporter("/shorts", "/supporter")).toBe("/shorts");
    expect(destinationDuSupporter(`/supporter/${id}`, "/supporter")).toBe(`/supporter/${id}`);
    expect(destinationDuSupporter("/shortsxyz", "/supporter")).toBe("/supporter");
    expect(destinationDuSupporter("/club/parametres", "/supporter")).toBe("/supporter");
    expect(destinationDuSupporter("//autre-site.fr/shorts", "/supporter")).toBe("/supporter");
    expect(destinationDuSupporter(null, "/supporter/choisir")).toBe("/supporter/choisir");
  });
});

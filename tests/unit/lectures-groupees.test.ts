import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * D120 : les lectures d'un écran partent ensemble. Chaque ÉTAPE (des demandes
 * qui attendent la réponse des précédentes) coûte un aller-retour à la base.
 * Une fausse base répond à toutes les demandes en attente d'un seul coup, et
 * compte les étapes : ce test devient rouge si quelqu'un en remet à la file.
 */

const base = vi.hoisted(() => ({
  lignes: {} as Record<string, unknown>,
  pannes: {} as Record<string, unknown>,
  demandes: [] as string[],
  etapes: 0,
}));

vi.mock("@/lib/supabase/serveur", () => {
  let enAttente: (() => void)[] = [];
  function demander(quoi: string): Promise<{ data: unknown; error: unknown }> {
    base.demandes.push(quoi);
    return new Promise((repondre) => {
      if (enAttente.length === 0) {
        setTimeout(() => {
          const tous = enAttente;
          enAttente = [];
          base.etapes += 1;
          for (const suite of tous) suite();
        }, 0);
      }
      enAttente.push(() =>
        repondre(
          quoi in base.pannes
            ? { data: null, error: base.pannes[quoi] }
            : { data: base.lignes[quoi] ?? [], error: null }
        )
      );
    });
  }
  /** Une requête : on la filtre à volonté, elle part quand on l'attend. */
  function requete(table: string) {
    let une = false;
    const moi: unknown = new Proxy(
      {},
      {
        get(_cible, nom) {
          if (nom === "then") {
            const reponse = demander(table).then(({ data, error }) => ({
              data: une && Array.isArray(data) ? (data[0] ?? null) : data,
              error,
            }));
            return reponse.then.bind(reponse);
          }
          if (nom === "maybeSingle") une = true;
          return () => moi;
        },
      }
    );
    return moi;
  }
  return {
    personneConnectee: async () => ({ id: "moi" }),
    clientServeur: async () => ({
      from: requete,
      rpc: (nom: string, p: Record<string, string>) =>
        demander(nom === "rang_du_joueur" ? `rang:${p.p_atelier}` : nom),
    }),
  };
});

const { lireEspaceJoueur } = await import("@/lib/evolution/depot");
const { lireResultatsDuJoueur } = await import("@/lib/evaluation/fiche");
const { listerMesAdhesions } = await import("@/lib/club/depot");

const PROTOCOLE = {
  id: "p1", club_id: "c", nom: "Sprint 30 m", version: 1, dimension: "Vitesse", materiel: null,
  consignes: null, nb_tentatives: 2, unite: "s", sens: "plus_bas", methode: "saisie", decimales: 2,
  erreur_type: 0.05, erreur_type_mesuree: true, verrouille: true, remplace_par: null, catalogue_code: null,
};
const atelier = (id: string, journee: string) => ({
  id, club_id: "c", journee_id: journee, protocole_id: "p1", evaluateur_id: "coach", groupe: "tous",
});
const essai = (id: string, atelierId: string, valeur: number, valide = true) => ({
  id, atelier_id: atelierId, joueur_id: "j", adversaire_id: null, valeur_brute: valeur,
  horodatage: "2026-12-08T18:00:00Z", valide, motif_invalide: valide ? null : "faux départ", source: "saisie",
});
const journee = (id: string, date: string) => ({
  id, club_id: "c", libelle: id, date, type: "reference", statut: "publiee", lieu: null,
  conditions: null, publiee_le: date,
});

beforeEach(() => {
  base.demandes = [];
  base.etapes = 0;
  base.pannes = {};
  base.lignes = {
    joueurs: [{
      id: "j", club_id: "c", user_id: "moi", prenom: "Karim", nom: "Essai", date_naissance: "2003-04-12",
      postes: ["milieu"], pied_fort: "droit", numero: 8, photo_le: null,
    }],
    joueurs_equipes: [
      { id: "r1", joueur_id: "j", equipe_id: "e1", depuis: "2026-07-01", jusqu: null },
      { id: "r2", joueur_id: "j", equipe_id: "e2", depuis: "2026-07-01", jusqu: "2027-01-01" },
    ],
    equipes: [
      { id: "e1", club_id: "c", saison_id: null, nom: "Seniors R3", categorie: "seniors_r3" },
      { id: "e2", club_id: "c", saison_id: null, nom: "Autre", categorie: "reserve" },
    ],
    protocoles: [PROTOCOLE],
    journees_eval: [journee("j2", "2026-12-08"), journee("j1", "2026-09-08")],
    ateliers: [atelier("a1", "j1"), atelier("a2", "j2")],
    tentatives: [essai("t1", "a1", 4.6), essai("t2", "a2", 4.3), essai("t3", "a2", 4.1, false)],
    "rang:a2": [{ rang: 3, effectif: 22, ex_aequo: false }],
  };
});

describe("l'espace du joueur se lit en trois étapes (D120)", () => {
  it("sa fiche, ce qui en dépend, puis les ateliers et les rangs", async () => {
    const lu = await lireEspaceJoueur("c");
    expect(base.etapes).toBe(3);
    // Ni tout l'effectif, ni le droit de modifier, ni le nom des évaluateurs.
    expect(base.demandes.filter((nom) => nom === "joueurs")).toHaveLength(1);
    expect(base.demandes).not.toContain("modifie_le_joueur");
    expect(base.demandes).not.toContain("profiles");
    expect(base.demandes).toContain("journaliser_acces");

    if (lu.etat !== "pret") throw new Error(lu.etat);
    expect(lu.espace.identite.equipes).toEqual(["Seniors R3"]);
    expect(lu.espace.ficheHref).toBe("/joueurs/j");
    const texte = JSON.stringify(lu.espace.tests);
    expect(texte).toContain('"rang":3');
    expect(texte).toContain("4.3");
  });

  it("un rang n'est demandé que pour un atelier qui a une mesure valide", async () => {
    base.lignes.tentatives = [essai("t1", "a1", 4.6, false), essai("t2", "a2", 4.3)];
    await lireEspaceJoueur("c");
    expect(base.demandes.filter((nom) => nom.startsWith("rang:"))).toEqual(["rang:a2"]);
  });

  it("les tests d'une même journée se rangent par nom, quel que soit l'ordre de la base", async () => {
    base.lignes.protocoles = [PROTOCOLE, { ...PROTOCOLE, id: "p2", nom: "Agilité T-test" }];
    base.lignes.ateliers = [atelier("a1", "j2"), { ...atelier("a2", "j2"), protocole_id: "p2" }];
    const lu = await lireEspaceJoueur("c");
    expect(lu.etat === "pret" && lu.espace.tests.map((test) => test.nom)).toEqual([
      "Agilité T-test", "Sprint 30 m",
    ]);
  });

  it("le centre d'évaluation en panne n'emporte pas l'écran ; la fiche en panne, si", async () => {
    base.pannes = { tentatives: { code: "57014", message: "statement timeout" } };
    const lu = await lireEspaceJoueur("c");
    expect(lu.etat === "pret" && lu.espace.tests).toEqual([]);

    base.pannes = { joueurs: { code: "57014", message: "statement timeout" } };
    await expect(lireEspaceJoueur("c")).rejects.toThrow();
    base.pannes = { joueurs: { code: "PGRST205", message: "schema cache" } };
    expect(await lireEspaceJoueur("c")).toEqual({ etat: "base-pas-a-jour" });
  });

  it("les tests illisibles se disent, au lieu de passer pour « non évalué »", async () => {
    base.pannes = { protocoles: { code: "PGRST205", message: "schema cache" } };
    await expect(lireResultatsDuJoueur("c", "j")).rejects.toThrow("BASE_PAS_A_JOUR");
  });

  it("seulement les rendez-vous de SES équipes, même pour un responsable", async () => {
    const match = (id: string, equipe: string) => ({
      id, club_id: "c", equipe_id: equipe, type: "match", date: "2099-01-01", heure: null, lieu: null,
      objectif: null, bilan: null, adversaire: "Essai", score_pour: null, score_contre: null,
      annule_le: null, domicile: true, competition: null,
    });
    base.lignes.evenements = [match("sien", "e1"), match("autre", "e9")];
    const lu = await lireEspaceJoueur("c");
    expect(lu.etat === "pret" && lu.espace.aVenir.map((ligne) => ligne.id)).toEqual(["sien"]);
  });

  it("sans fiche reliée au compte, on s'arrête là", async () => {
    base.lignes.joueurs = [];
    expect(await lireEspaceJoueur("c")).toEqual({ etat: "sans-fiche" });
    expect(base.demandes).not.toContain("journaliser_acces");
  });
});

describe("mes adhésions se lisent en une étape (tous les écrans)", () => {
  const adhesion = (plus: Record<string, unknown>) => ({
    id: "x", club_id: "c", user_id: "moi", role: "joueur", perimetre: "equipe", equipe_id: "e1",
    debut: "2026-07-01", fin: null, cree_le: "2026-07-01T10:00:00Z", ...plus,
  });

  it("avec le nom du club et de l'équipe, sans celles qui sont finies", async () => {
    base.lignes.adhesions = [adhesion({}), adhesion({ id: "y", fin: "2026-08-01" })];
    base.lignes.clubs = [{ id: "c", nom: "XI Essai", ville: "Villeneuve" }];
    const { adhesions } = await listerMesAdhesions();
    expect(base.etapes).toBe(1);
    expect(adhesions).toHaveLength(1);
    expect(adhesions[0]).toMatchObject({
      clubNom: "XI Essai", clubVille: "Villeneuve", equipeNom: "Seniors R3",
    });
  });

  it("les équipes illisibles ne bloquent que ceux qui en ont une", async () => {
    base.pannes = { equipes: { code: "57014", message: "statement timeout" } };
    base.lignes.adhesions = [adhesion({ role: "responsable", perimetre: "club", equipe_id: null })];
    expect((await listerMesAdhesions()).adhesions).toHaveLength(1);
    base.lignes.adhesions = [adhesion({})];
    await expect(listerMesAdhesions()).rejects.toThrow();
  });

  it("sans adhésion : une liste vide", async () => {
    expect(await listerMesAdhesions()).toEqual({ adhesions: [], basePasAJour: false });
  });
});

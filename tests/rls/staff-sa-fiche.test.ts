import { beforeAll, describe, expect, it } from "vitest";

import {
  avertirEnAttente,
  CONFIGURE,
  creerClub,
  creerCompte,
  equipeDeCategorie,
  fonctionExiste,
  inviter,
  PREFIXE_ESSAI,
  rejoindre,
  type Compte,
} from "./aide";

/**
 * Permissions de la migration 0031 (D128, audit de sécurité du 16 déc. 2026) :
 * un entraîneur qui est AUSSI joueur de son équipe (cumul permis, PRD §2)
 *   · ne lit, n'ajoute ni n'efface aucun événement de comportement sur SA
 *     fiche (D100 : « jamais le joueur ») ;
 *   · ne se note pas lui-même (D67 : notes saisies par le staff) ;
 *   · garde tous ses droits sur les autres joueurs de son équipe ;
 * et le responsable, lui, garde la main sur la fiche de cet entraîneur.
 * En attente tant que la 0031 n'est pas jouée.
 */

const PRET = CONFIGURE && (await fonctionExiste("mes_joueurs_encadres_hors_moi"));

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0031_staff_hors_de_sa_fiche.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

function hier(): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

describe.skipIf(!PRET)("le staff ne touche pas à sa propre fiche (RLS, 0031)", () => {
  let resp: Compte;
  let capitaine: Compte;
  let club: string;
  let ficheCapitaine: string;
  let ficheCoequipier: string;

  async function creerFiche(equipe: string, nom: string): Promise<string> {
    const { data, error } = await resp.client.rpc("creer_joueur", {
      p_club: club,
      p_prenom: "Essai",
      p_nom: nom,
      p_date_naissance: "2000-05-05",
      p_postes: ["milieu"],
      p_pied_fort: "droit",
      p_numero: null,
      p_equipe: equipe,
    });
    if (error !== null || typeof data !== "string")
      throw new Error(`fiche : ${error?.message}`);
    return data;
  }

  function evenement(compte: Compte, joueur: string) {
    return compte.client
      .from("evenements_comportement")
      .insert({
        id: crypto.randomUUID(),
        club_id: club,
        joueur_id: joueur,
        type: "carton_rouge",
        date_fait: hier(),
        description: "Essai de la 0031.",
      })
      .select("id");
  }

  async function evenementsLus(compte: Compte, joueur: string): Promise<string[]> {
    const { data } = await compte.client
      .from("evenements_comportement")
      .select("id")
      .eq("club_id", club)
      .eq("joueur_id", joueur);
    return (data ?? []).map((ligne: { id: string }) => ligne.id);
  }

  function note(compte: Compte, joueur: string) {
    return compte.client
      .from("notes_joueur")
      .insert({
        club_id: club,
        joueur_id: joueur,
        attribut: "rapidite",
        note: 99,
        evalue_le: hier(),
      });
  }

  beforeAll(async () => {
    resp = await creerCompte("p31-resp");
    capitaine = await creerCompte("p31-capitaine");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB SA FICHE`);
    const seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    // Le capitaine est entraîneur adjoint des seniors…
    await rejoindre(capitaine, await inviter(resp, club, "entraineur", seniors));
    // … et joueur des seniors : sa fiche est reliée à son compte.
    ficheCapitaine = await creerFiche(seniors, "Capitaine");
    ficheCoequipier = await creerFiche(seniors, "Coequipier");
    const lien = await resp.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: ficheCapitaine,
      p_compte: capitaine.identifiant,
    });
    if (lien.error !== null) throw new Error(lien.error.message);
  }, 180_000);

  it("l'entraîneur-joueur garde ses droits sur un coéquipier", async () => {
    expect((await evenement(capitaine, ficheCoequipier)).error).toBeNull();
    expect(await evenementsLus(capitaine, ficheCoequipier)).toHaveLength(1);
    expect((await note(capitaine, ficheCoequipier)).error).toBeNull();
  });

  it("sur sa propre fiche : ni lire, ni ajouter, ni effacer un événement, ni se noter", async () => {
    // Le responsable saisit un carton sur la fiche du capitaine.
    const parResp = await evenement(resp, ficheCapitaine);
    expect(parResp.error).toBeNull();
    const id = (parResp.data ?? [])[0]?.id as string;

    // Le capitaine ne le voit pas, ne peut pas l'effacer, ni en ajouter.
    expect(await evenementsLus(capitaine, ficheCapitaine)).toHaveLength(0);
    await capitaine.client.from("evenements_comportement").delete().eq("id", id);
    expect(await evenementsLus(resp, ficheCapitaine)).toContain(id);
    expect((await evenement(capitaine, ficheCapitaine)).error).not.toBeNull();

    // Il ne se met pas 99 lui-même ; le responsable, lui, peut le noter.
    expect((await note(capitaine, ficheCapitaine)).error).not.toBeNull();
    expect((await note(resp, ficheCapitaine)).error).toBeNull();
  });

  it("un responsable qui est aussi joueur : ni ses faits (même au journal), ni l'effacement de ses notes", async () => {
    const president = await creerCompte("p31-president");
    const clubP = await creerClub(president, `${PREFIXE_ESSAI} CLUB PRESIDENT JOUEUR`);
    const seniorsP = await equipeDeCategorie(president, clubP, "seniors_r3");
    const adjoint = await creerCompte("p31-adjoint");
    await rejoindre(adjoint, await inviter(president, clubP, "entraineur", seniorsP));
    const { data: fiche, error } = await president.client.rpc("creer_joueur", {
      p_club: clubP,
      p_prenom: "Essai",
      p_nom: "President",
      p_date_naissance: "1990-05-05",
      p_postes: ["milieu"],
      p_pied_fort: "droit",
      p_numero: null,
      p_equipe: seniorsP,
    });
    if (error !== null || typeof fiche !== "string")
      throw new Error(`fiche : ${error?.message}`);
    const lien = await president.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: fiche,
      p_compte: president.identifiant,
    });
    if (lien.error !== null) throw new Error(lien.error.message);

    // L'entraîneur adjoint saisit un fait et une note sur le président-joueur.
    const fait = await adjoint.client
      .from("evenements_comportement")
      .insert({
        id: crypto.randomUUID(),
        club_id: clubP,
        joueur_id: fiche,
        type: "carton_rouge",
        date_fait: hier(),
        description: "Essai.",
      })
      .select("id");
    expect(fait.error).toBeNull();
    const noteAdjoint = await adjoint.client
      .from("notes_joueur")
      .insert({
        club_id: clubP,
        joueur_id: fiche,
        attribut: "rapidite",
        note: 60,
        evalue_le: hier(),
      })
      .select("id");
    expect(noteAdjoint.error).toBeNull();

    // Le président ne lit pas le fait, ni dans la table, ni au journal.
    const { data: faits } = await president.client
      .from("evenements_comportement")
      .select("id")
      .eq("club_id", clubP);
    expect(faits ?? []).toHaveLength(0);
    const { data: journal } = await president.client
      .from("audit_log")
      .select("id")
      .eq("club_id", clubP)
      .eq("table_cible", "evenements_comportement");
    expect(journal ?? []).toHaveLength(0);

    // Il n'efface pas la note qu'on lui a donnée.
    const idNote = (noteAdjoint.data ?? [])[0]?.id as string;
    await president.client.from("notes_joueur").delete().eq("id", idNote);
    const { data: restante } = await adjoint.client
      .from("notes_joueur")
      .select("id")
      .eq("id", idNote);
    expect(restante ?? []).toHaveLength(1);
  }, 180_000);
});

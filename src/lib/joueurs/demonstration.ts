/**
 * Remplir un club vide avec un effectif FICTIF.
 *
 * Pourquoi cette fonction existe : l'effectif réel du club pilote est encore
 * « À COMPLÉTER » dans `docs/PRD.md`, et un effectif vide ne montre rien. Les
 * joueurs viennent du jeu de démonstration (`src/lib/donnees/demo.ts`), donc
 * noms inventés, adultes, postes et pieds forts cohérents.
 *
 * C'est une aide au développement, assumée : l'écran le dit en orange, et le
 * bouton ne s'affiche que tant que le club n'a aucun joueur.
 */

import { clientServeur } from "@/lib/supabase/serveur";
import { ErreurBase, lireErreurBase } from "@/lib/club/erreurs";
import { fabriquerDonneesDemo } from "@/lib/donnees/demo";

import type { PiedFort, Poste } from "./types";

type EquipeDuClub = { id: string; categorie: string };

/**
 * Insère les joueurs fictifs dans le club et les rattache à l'équipe de même
 * catégorie. Rend le nombre de joueurs créés.
 *
 * Refuse de faire quoi que ce soit si le club a déjà des joueurs : on ne
 * mélange jamais des données inventées à un effectif réel.
 */
export async function remplirEffectifFictif(clubId: string): Promise<number> {
  const supabase = await clientServeur();

  const { count } = await supabase
    .from("joueurs")
    .select("id", { count: "exact", head: true })
    .eq("club_id", clubId);
  if ((count ?? 0) > 0) return 0;

  const { data: equipes, error: erreurEquipes } = await supabase
    .from("equipes")
    .select("id, categorie")
    .eq("club_id", clubId)
    .returns<EquipeDuClub[]>();
  if (erreurEquipes !== null) throw new ErreurBase(lireErreurBase(erreurEquipes));

  const parCategorie = new Map((equipes ?? []).map((equipe) => [equipe.categorie, equipe.id]));
  if (parCategorie.size === 0) throw new ErreurBase("AUCUNE_EQUIPE");

  const demo = fabriquerDonneesDemo();
  const categorieDeLEquipeDemo = new Map(
    demo.equipes.map((equipe) => [equipe.id, equipe.categorie])
  );

  // Des joueurs inventés ne consentent à rien : les dates de consentement
  // restent vides, comme pour une fiche saisie à la main sans rien cocher.
  const lignesAInserer = demo.joueurs.map((joueur) => ({
    club_id: clubId,
    prenom: joueur.prenom,
    nom: joueur.nom,
    date_naissance: joueur.dateNaissance,
    postes: joueur.postes as Poste[],
    pied_fort: joueur.piedFort as PiedFort,
    numero: joueur.numero,
  }));

  /** Quelle catégorie d'équipe pour chaque joueur, par « prénom nom ». */
  const categorieParNom = new Map(
    demo.joueurs.map((joueur) => [
      `${joueur.prenom} ${joueur.nom}`,
      categorieDeLEquipeDemo.get(joueur.equipeId) ?? "seniors_r3",
    ])
  );

  const { data: crees, error } = await supabase
    .from("joueurs")
    .insert(lignesAInserer)
    .select("id, prenom, nom")
    .returns<{ id: string; prenom: string; nom: string }[]>();

  if (error !== null) throw new ErreurBase(lireErreurBase(error));
  const lignes = crees ?? [];

  // On rattache chaque joueur créé à l'équipe de sa catégorie. Les noms sont
  // tirés sans doublon par le générateur de la démonstration.
  const rattachements = lignes
    .map((ligne) => {
      const categorie = categorieParNom.get(`${ligne.prenom} ${ligne.nom}`);
      const equipeId = categorie === undefined ? undefined : parCategorie.get(categorie);
      if (equipeId === undefined) return null;
      return { club_id: clubId, joueur_id: ligne.id, equipe_id: equipeId };
    })
    .filter((lien): lien is NonNullable<typeof lien> => lien !== null);

  if (rattachements.length > 0) {
    const { error: erreurLiens } = await supabase
      .from("joueurs_equipes")
      .insert(rattachements);
    if (erreurLiens !== null) throw new ErreurBase(lireErreurBase(erreurLiens));
  }

  return lignes.length;
}

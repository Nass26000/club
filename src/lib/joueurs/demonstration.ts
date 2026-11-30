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
import { ErreurBase, leverSiErreur } from "@/lib/club/erreurs";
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
  leverSiErreur(erreurEquipes);

  const parCategorie = new Map((equipes ?? []).map((equipe) => [equipe.categorie, equipe.id]));
  if (parCategorie.size === 0) throw new ErreurBase("AUCUNE_EQUIPE");

  const demo = fabriquerDonneesDemo();
  const categorieDemo = new Map(demo.equipes.map((equipe) => [equipe.id, equipe.categorie]));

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

  /** L'équipe du club, de même catégorie, pour chaque joueur, par « prénom nom ». */
  const equipeParNom = new Map(
    demo.joueurs.map((joueur) => [
      `${joueur.prenom} ${joueur.nom}`,
      parCategorie.get(categorieDemo.get(joueur.equipeId) ?? "seniors_r3"),
    ])
  );

  const { data: crees, error } = await supabase
    .from("joueurs")
    .insert(lignesAInserer)
    .select("id, prenom, nom")
    .returns<{ id: string; prenom: string; nom: string }[]>();

  leverSiErreur(error);
  const lignes = crees ?? [];

  // On rattache chaque joueur créé à l'équipe de sa catégorie. Les noms sont
  // tirés sans doublon par le générateur de la démonstration.
  const rattachements = lignes.flatMap((ligne) => {
    const equipeId = equipeParNom.get(`${ligne.prenom} ${ligne.nom}`);
    if (equipeId === undefined) return [];
    return [{ club_id: clubId, joueur_id: ligne.id, equipe_id: equipeId }];
  });

  if (rattachements.length > 0) {
    const { error: erreurLiens } = await supabase
      .from("joueurs_equipes")
      .insert(rattachements);
    leverSiErreur(erreurLiens);
  }

  return lignes.length;
}

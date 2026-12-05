/**
 * Dépôt des événements de comportement (D100, migration 0024) : le seul
 * endroit qui lit et écrit `evenements_comportement`. Tout passe par la
 * session de la personne connectée : la base ne laisse lire et écrire que le
 * staff du joueur (RLS), et rien au-delà de 12 mois.
 */

import { leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

import { estTypeEvenement, type EvenementComportement, type TypeEvenement } from "./types";

type Ligne = {
  id: string;
  joueur_id: string;
  type: string;
  date_fait: string;
  description: string;
  cree_le: string;
};

const COLONNES = "id, joueur_id, type, date_fait, description, cree_le";

function versEvenement(ligne: Ligne): EvenementComportement | null {
  if (!estTypeEvenement(ligne.type)) return null;
  return {
    id: ligne.id,
    joueurId: ligne.joueur_id,
    type: ligne.type,
    date: ligne.date_fait,
    description: ligne.description,
    creeLe: ligne.cree_le,
  };
}

/**
 * Les événements que la personne a le droit de lire dans le club : ceux des
 * joueurs qu'elle encadre (tous pour le responsable). Un joueur n'en lit
 * aucun. `"pas-a-jour"` tant que la 0024 n'est pas jouée.
 */
export async function lireEvenementsComportement(
  clubId: string
): Promise<EvenementComportement[] | "pas-a-jour"> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("evenements_comportement")
    .select(COLONNES)
    .eq("club_id", clubId)
    .order("date_fait", { ascending: false })
    .order("cree_le", { ascending: false })
    .limit(1000);
  if (tableAbsente(error)) return "pas-a-jour";
  leverSiErreur(error);
  return ((data ?? []) as Ligne[])
    .map(versEvenement)
    .filter((evenement): evenement is EvenementComportement => evenement !== null);
}

/** Ajoute un fait. L'identifiant vient de l'écran : renvoyer ne crée pas de doublon. */
export async function ecrireEvenementComportement(entree: {
  id: string;
  clubId: string;
  joueurId: string;
  type: TypeEvenement;
  date: string;
  description: string;
}): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase
    .from("evenements_comportement")
    .upsert(
      {
        id: entree.id,
        club_id: entree.clubId,
        joueur_id: entree.joueurId,
        type: entree.type,
        date_fait: entree.date,
        description: entree.description,
      },
      { onConflict: "id", ignoreDuplicates: true }
    );
  leverSiErreur(error);
}

/**
 * Efface un fait. La base n'efface que ce que la personne a le droit de
 * toucher ; zéro ligne effacée est un refus (D60), pas un succès.
 */
export async function effacerEvenementComportement(id: string): Promise<boolean> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("evenements_comportement")
    .delete()
    .eq("id", id)
    .select("id");
  leverSiErreur(error);
  return (data ?? []).length === 1;
}

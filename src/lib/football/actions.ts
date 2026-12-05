"use server";

/**
 * « Mon équipe » (D94) : retenir ou oublier l'équipe suivie dans Actu football.
 * Un cookie du téléphone, rien dans la base : aucune donnée du club n'est en
 * jeu, donc ni droit à vérifier ni journal. On n'accepte qu'un identifiant
 * entier positif ; « aucune équipe » (valeur vide) efface le cookie ; une équipe
 * absente des classements est ignorée à l'affichage.
 */

import { cookies } from "next/headers";

import { COOKIE_EQUIPE, DUREE_COOKIE, identifiantEquipe } from "@/lib/football/equipe";

export async function choisirEquipeAction(formulaire: FormData): Promise<void> {
  const id = identifiantEquipe(formulaire.get("equipe"));
  const magasin = await cookies();
  if (id === null) {
    magasin.delete(COOKIE_EQUIPE);
  } else {
    magasin.set(COOKIE_EQUIPE, String(id), {
      maxAge: DUREE_COOKIE,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
  }
  // Pas de `revalidatePath` : il viderait aussi le cache des données de
  // football, et chaque choix renverrait 8 demandes au service (limite : 10 par
  // minute). Poser un cookie suffit pour que Next réaffiche la page.
}

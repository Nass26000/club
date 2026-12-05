import { redirect } from "next/navigation";

/**
 * Évaluations : il ne reste que l'onglet « Tests » (D97, Nassim, 5 déc. 2026).
 * La liste des journées d'évaluation n'est plus montrée ; l'ancienne adresse
 * mène aux tests. Les journées déjà saisies restent dans la base, intactes,
 * et leurs mesures dans l'Évolution des joueurs.
 */
export default function PageEvaluations(): never {
  redirect("/evaluations/tests");
}

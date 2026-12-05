import { redirect } from "next/navigation";

/**
 * D97 (Nassim, 5 déc. 2026) : on ne crée plus de journée d'évaluation, l'écran
 * Évaluations ne garde que les tests. L'ancien formulaire (E09) est dans
 * l'historique git (commit 6b7c340) ; le remettre suffit à revenir en arrière.
 */
export default function PageNouvelleJournee(): never {
  redirect("/evaluations/tests");
}

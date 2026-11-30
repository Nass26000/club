import { SqueletteEcran } from "@/components/entrainement/SqueletteEcran";
import { textes } from "@/textes/fr";

/** Affiché dès le toucher, avant la réponse du serveur (D75, « aucune latence »). */
export default function Chargement() {
  return <SqueletteEcran titre={textes.exercices.nouveauTitre} />;
}

import { redirect } from "next/navigation";

/** La racine mène à l'accueil, qui renvoie vers E01 si personne n'est connecté. */
export default function Racine() {
  redirect("/accueil");
}

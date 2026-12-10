"use server";

import { notFound, redirect } from "next/navigation";

import { accesRapideActif } from "@/lib/comptes/demo";

import { modifierJoueur } from "@/lib/donnees/depot";
import { PIEDS, POSTES, type PiedFort, type Poste } from "@/lib/donnees/types";

function lireTexte(formulaire: FormData, champ: string): string {
  const valeur = formulaire.get(champ);
  return typeof valeur === "string" ? valeur.trim() : "";
}

/**
 * Enregistre la fiche d'un joueur (règle « tous les champs modifiables »).
 * Les données vivent en mémoire : elles disparaissent au redémarrage (D21).
 */
export async function enregistrerJoueur(formulaire: FormData): Promise<void> {
  // La démonstration est fermée sans l'interrupteur (D105) : ses actions aussi.
  if (!accesRapideActif()) notFound();
  const joueurId = lireTexte(formulaire, "joueurId");
  if (joueurId === "") return;

  const piedBrut = lireTexte(formulaire, "piedFort");
  const piedFort: PiedFort = (PIEDS as readonly string[]).includes(piedBrut)
    ? (piedBrut as PiedFort)
    : "droit";

  const postes = formulaire
    .getAll("postes")
    .filter((valeur): valeur is string => typeof valeur === "string")
    .filter((valeur): valeur is Poste => (POSTES as readonly string[]).includes(valeur));

  const numero = Number.parseInt(lireTexte(formulaire, "numero"), 10);

  await modifierJoueur(joueurId, {
    prenom: lireTexte(formulaire, "prenom"),
    nom: lireTexte(formulaire, "nom"),
    dateNaissance: lireTexte(formulaire, "dateNaissance"),
    numero: Number.isFinite(numero) && numero > 0 ? numero : 1,
    piedFort,
    postes,
    equipeId: lireTexte(formulaire, "equipeId"),
  });

  redirect(`/demo/joueurs/${joueurId}?enregistre=1`);
}

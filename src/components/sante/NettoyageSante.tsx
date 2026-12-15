"use client";

import { useEffect } from "react";

import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { nettoyerAutresClubs, purgerTelephone } from "@/lib/sante/telephone";

/**
 * Départ du club (D84, D122) : à chaque ouverture de l'application, efface
 * dans ce téléphone le suivi Santé de ce compte pour tout club où il n'est
 * plus joueur. Posé dans la barre de l'application ; n'affiche rien.
 */
export function NettoyageSante({ compte, clubsJoueur }: { compte: string; clubsJoueur: readonly string[] }) {
  const liste = clubsJoueur.join(",");
  useEffect(() => {
    nettoyerAutresClubs(compte, liste === "" ? [] : liste.split(","));
  }, [compte, liste]);
  return null;
}

/**
 * Les 12 mois (D84, D122) : à chaque ouverture de l'application, connecté ou
 * non, tout suivi Santé de ce téléphone perd ce qui a plus de 12 mois.
 */
export function MenageSanteTelephone() {
  useEffect(() => {
    purgerTelephone(aujourdhuiAParis());
  }, []);
  return null;
}

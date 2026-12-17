"use client";

import { useEffect } from "react";

import {
  nettoyerCoursesAutresClubs,
  purgerCoursesTelephone,
} from "@/lib/quete/course/telephone";

/**
 * Les 12 mois des courses gardées dans le téléphone (D131) : à chaque
 * ouverture de l'application, connecté ou non. N'affiche rien.
 */
export function MenageCoursesTelephone() {
  useEffect(() => {
    purgerCoursesTelephone();
  }, []);
  return null;
}

/**
 * Départ du club (D131) : les courses de ce compte pour un club où il n'est
 * plus joueur quittent ce téléphone. N'affiche rien.
 */
export function NettoyageCourses({
  compte,
  clubsJoueur,
}: {
  compte: string;
  clubsJoueur: readonly string[];
}) {
  const liste = clubsJoueur.join(",");
  useEffect(() => {
    nettoyerCoursesAutresClubs(compte, liste === "" ? [] : liste.split(","));
  }, [compte, liste]);
  return null;
}

"use client";

import { Trash2 } from "@/components/Pictos";
import { useState, useSyncExternalStore } from "react";

import {
  abonnerCourses,
  cleCourses,
  effacerCourses,
  lireCourses,
} from "@/lib/quete/course/telephone";
import { textes } from "@/textes/fr";

/**
 * Effacer les courses à pied gardées dans CE téléphone (D131), depuis le
 * profil d'Évolution quand XI Quête est fermé (RGPD, D104). Rien ne
 * s'affiche s'il n'y a aucune course de ce compte et de ce club.
 */
export function EffacerCoursesTelephone({
  compte,
  club,
  libelle,
}: {
  compte: string;
  club: string;
  libelle: string;
}) {
  const cle = cleCourses(compte, club);
  const donnees = useSyncExternalStore(
    abonnerCourses,
    () => lireCourses(cle),
    () => null
  );
  const [efface, setEfface] = useState(false);

  if (efface) {
    return (
      <p role="status" className="mt-3 text-sm text-accent" data-test="effacement-message">
        {textes.acces.effacerFerme.coursesEffacees}
      </p>
    );
  }
  if (donnees === null) return null;
  if (donnees.enCours === null && donnees.enAttente === null && donnees.courses.length === 0)
    return null;
  return (
    <details className="mt-3" data-test="effacer-courses-ferme">
      <summary className="-my-3 cursor-pointer py-3 text-sm text-texte/80 underline underline-offset-4">
        {libelle}
      </summary>
      <p className="mt-2 text-xs text-texte/80">{textes.quete.course.effacerConfirmer}</p>
      <button
        type="button"
        className="bouton-secondaire mt-3 w-full text-erreur"
        onClick={() => {
          effacerCourses(cle);
          setEfface(true);
        }}
        data-test="confirmer-effacer-courses-ferme"
      >
        <Trash2 className="size-4" aria-hidden="true" />
        {textes.quete.course.effacerTout}
      </button>
    </details>
  );
}

/**
 * « Effacer ma quête » (RGPD) : le formulaire du serveur, et les courses de
 * ce téléphone effacées au même moment (elles font partie de la quête).
 */
export function FormulaireEffacerQuete({
  action,
  cle,
  children,
}: {
  action: (formulaire: FormData) => Promise<void>;
  cle: string | null;
  children: React.ReactNode;
}) {
  return (
    <form
      action={action}
      className="mt-3"
      onSubmit={() => {
        if (cle !== null) effacerCourses(cle);
      }}
    >
      {children}
    </form>
  );
}

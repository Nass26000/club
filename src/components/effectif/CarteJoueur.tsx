import type { JoueurEffectif } from "@/lib/effectif/depot";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

import { Portrait } from "../PortraitJoueur";

import { IconeDisponibilite, IconeForme, IconeMoral } from "./Indicateurs";

/**
 * La carte d'un joueur dans la gestion d'équipe (captures 1 et 36) :
 * portrait, note générale saisie par le staff (D67), poste, forme, moral,
 * disponibilité, brassard.
 *
 * Deux formats : « terrain » (compact, posé sur la pelouse) et « bandeau »
 * (rectangle des remplaçants et réservistes).
 */
export function CarteJoueur({
  joueur,
  poste,
  horsPoste,
  capitaine,
  format,
  selectionne,
  cible,
}: {
  joueur: JoueurEffectif;
  /** Le poste affiché : celui de la case sur le terrain, le premier poste sinon. */
  poste: string;
  horsPoste: boolean;
  capitaine: boolean;
  format: "terrain" | "bandeau";
  /** Le joueur qu'on est en train de déplacer. */
  selectionne: boolean;
  /** Une cible possible pendant un remplacement. */
  cible: boolean;
}) {
  const note = joueur.notes.generale?.note ?? null;
  const contour = selectionne
    ? "ring-2 ring-accent"
    : cible
      ? "ring-1 ring-accent/60"
      : "";

  const etiquettePoste = (
    <span
      className={`rounded px-1 text-[10px] font-bold leading-4 ${
        horsPoste ? "bg-incertain text-fond" : "bg-fond/80 text-accent"
      }`}
      title={horsPoste ? textes.module.horsPoste : undefined}
    >
      {poste}
    </span>
  );

  const noteAffichee = (
    <span
      className={`font-titre text-lg font-black italic leading-none ${
        note === null ? "text-secondaire" : "text-texte"
      }`}
      data-test="note-generale-carte"
      aria-label={
        note === null
          ? `${textes.module.noteGenerale} : ${textes.module.nonEvalue}`
          : `${textes.module.noteGenerale} : ${note} ${textes.module.noteSur99}`
      }
    >
      {note === null ? textes.module.noteNonEvaluee : formaterNombre(note)}
    </span>
  );

  if (format === "terrain") {
    return (
      <span className={`carte-terrain-joueur relative flex flex-col items-center rounded-xl ${contour}`}>
        <span className="relative">
          <Portrait
            joueur={{ prenom: joueur.prenom, nom: joueur.nom, numero: null, nationalite: null, photo: joueur.photo }}
            taille="moyen"
          />
          <span className="absolute -left-3 top-0 flex flex-col items-center gap-0.5">
            <IconeMoral niveau={joueur.moral} taille={12} />
            <IconeForme niveau={joueur.forme} taille={12} />
          </span>
          <span className="absolute -right-5 top-1">{noteAffichee}</span>
          {capitaine ? (
            <span
              className="absolute -bottom-0.5 -left-1 flex size-4 items-center justify-center rounded-sm bg-texte text-[10px] font-black text-fond"
              aria-label={textes.module.capitaine}
              data-test="brassard"
            >
              {textes.module.lettreCapitaine}
            </span>
          ) : null}
          {joueur.disponibilite !== null && joueur.disponibilite !== "disponible" ? (
            <span className="absolute -bottom-0.5 -right-1">
              <IconeDisponibilite disponibilite={joueur.disponibilite} taille={14} />
            </span>
          ) : null}
        </span>
        <span className="mt-1 flex max-w-[5.2rem] items-center gap-1 rounded-md border border-secondaire/30 bg-fond/85 px-1 py-0.5">
          {etiquettePoste}
          <span className="truncate text-[11px] font-semibold text-texte" data-test="nom-sur-terrain">
            {joueur.nom}
          </span>
        </span>
      </span>
    );
  }

  return (
    <span
      className={`carte-bandeau-joueur flex h-full w-full items-center gap-2 rounded-xl border border-secondaire/25 bg-carte px-2 py-2 ${contour}`}
    >
      <span className="flex flex-col items-center gap-1">
        <span className="flex items-center gap-0.5">
          <IconeForme niveau={joueur.forme} taille={12} />
          <IconeMoral niveau={joueur.moral} taille={12} />
        </span>
        {etiquettePoste}
      </span>
      <Portrait
        joueur={{ prenom: joueur.prenom, nom: joueur.nom, numero: null, nationalite: null, photo: joueur.photo }}
        taille="moyen"
      />
      <span className="flex min-w-0 flex-1 flex-col items-end">
        {noteAffichee}
        <span className="mt-1 h-0.5 w-full rounded bg-accent/70" aria-hidden />
        <span className="mt-1 flex w-full items-center justify-end gap-1">
          {joueur.disponibilite !== null && joueur.disponibilite !== "disponible" ? (
            <IconeDisponibilite disponibilite={joueur.disponibilite} taille={12} />
          ) : null}
          <span className="truncate text-xs font-semibold text-texte">{joueur.nom}</span>
        </span>
      </span>
    </span>
  );
}

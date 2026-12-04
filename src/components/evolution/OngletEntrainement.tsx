import { ArrowUpRight, CalendarClock, Clock, Goal, MapPin } from "@/components/Pictos";
import Link from "next/link";

import { MarqueEvenement } from "@/components/Icones";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterDate, titreEvenement } from "@/lib/affichage";
import { separerRendezVous } from "@/lib/evolution/calculs";
import type { EspaceJoueur, RendezVousJoueur } from "@/lib/evolution/types";
import { textes } from "@/textes/fr";

/**
 * Onglet « Entraînement » (D78) : les entraînements à venir de son équipe et le
 * prochain match. Pas de vidéo : la « séance du jour » de la maquette devient
 * le prochain entraînement, avec son objectif.
 */
export function OngletEntrainement({
  espace,
  programmeHref,
}: {
  espace: EspaceJoueur;
  programmeHref: string | null;
}) {
  const { entrainements, prochainMatch } = separerRendezVous(espace.aVenir);

  return (
    <div className="space-y-4">
      <section className="panneau" data-test="prochains-entrainements">
        <TitrePanneau icone={CalendarClock}>{textes.evolution.entrainementsTitre}</TitrePanneau>
        <p className="mt-1 text-xs text-secondaire">{textes.evolution.entrainementAide}</p>
        {entrainements.length === 0 ? (
          <p className="mt-3 text-sm text-secondaire" data-test="aucun-entrainement">
            {textes.evolution.aucunEntrainement}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {entrainements.map((rdv, index) => (
              <CarteRendezVous key={rdv.id} rdv={rdv} enAvant={index === 0} />
            ))}
          </ul>
        )}
        {programmeHref === null ? null : (
          <Link href={programmeHref} className="bouton-secondaire mt-4" data-test="voir-programme">
            {textes.evolution.voirProgramme}
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </section>

      <section className="panneau" data-test="prochain-match">
        <TitrePanneau icone={Goal}>
          {textes.evolution.prochainMatchTitre}
        </TitrePanneau>
        {prochainMatch === null ? (
          <p className="mt-3 text-sm text-secondaire">{textes.evolution.aucunMatch}</p>
        ) : (
          <ul className="mt-3">
            <CarteRendezVous rdv={prochainMatch} enAvant />
          </ul>
        )}
      </section>
    </div>
  );
}

function CarteRendezVous({ rdv, enAvant }: { rdv: RendezVousJoueur; enAvant: boolean }) {
  const domicile =
    rdv.domicile === null ? null : rdv.domicile ? textes.evenements.aDomicile : textes.evenements.aLExterieur;
  return (
    <li
      className={`verre flex gap-3 p-3 ${enAvant ? "border-accent/50" : ""}`}
      data-test="rendez-vous"
    >
      <MarqueEvenement type={rdv.type} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-texte">
          {titreEvenement(rdv)}
          {domicile === null ? "" : ` · ${domicile}`}
        </span>
        {rdv.objectif === null ? null : (
          <span className="block text-sm text-texte/85">{rdv.objectif}</span>
        )}
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondaire">
          <span className="inline-flex items-center gap-1 text-accent">
            <Clock className="size-3.5" aria-hidden="true" />
            {formaterDate(rdv.date)}
            {rdv.heure === null ? "" : ` · ${rdv.heure}`}
          </span>
          {rdv.lieu === null ? null : (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden="true" />
              {rdv.lieu}
            </span>
          )}
        </span>
      </span>
    </li>
  );
}

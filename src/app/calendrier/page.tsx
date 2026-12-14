import { CalendarDays, ChevronLeft, ChevronRight, Filtres } from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { EnTeteModule, CadreEcran } from "@/components/EnTeteModule";
import { SectionsStatistiques, avecSectionsStatistiques } from "@/components/SectionsStatistiques";
import { GrilleCalendrier } from "@/components/GrilleCalendrier";
import { MarqueEvenement } from "@/components/Icones";
import { TitrePanneau } from "@/components/TitrePanneau";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { listerEquipes } from "@/lib/club/depot";
import { lireClubActif } from "@/lib/club/session";
import { estIdentifiant } from "@/lib/forme";
import { exigerModule } from "@/lib/modules/acces";
import { listerEvenements } from "@/lib/evenements/depot";
import {
  estMois,
  libelleMois,
  moisAProposer,
  moisDe,
  moisPrecedent,
  moisSuivant,
} from "@/lib/evenements/grille";
import type { Evenement } from "@/lib/evenements/types";
import { formaterDate, titreEvenement } from "@/lib/affichage";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreCalendrier };
export const dynamic = "force-dynamic";

type Parametres = { equipe?: string; erreur?: string; mois?: string };

/**
 * E13 — le calendrier de l'équipe : entraînements et matchs du mois.
 */
export default async function PageCalendrier({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("calendrier", { suite: "/calendrier" });

  const parametres = await searchParams;
  const { clubId, contexte } = await lireClubActif();
  // D98 : pour le staff, ce module est rangé dans « Statistiques du club ».
  const sections = avecSectionsStatistiques(contexte.active?.role);

  if (contexte.basePasAJour) {
    return (
      <Cadre sections={sections}>
        <BasePasAJour />
      </Cadre>
    );
  }
  if (clubId === null) redirect("/accueil");

  // « Toutes les équipes » envoie `equipe=` (vide) : ce n'est pas un identifiant.
  const equipeChoisie = estIdentifiant(parametres.equipe) ? parametres.equipe : undefined;

  // On lit TOUT avant de composer quoi que ce soit : React ne rend pas le JSX
  // tout de suite, donc un `try` qui entoure du JSX n'attrape rien.
  let equipes: Awaited<ReturnType<typeof listerEquipes>> = [];
  let evenements: Evenement[] = [];
  let pasAJour = false;
  let souci: unknown = null;

  try {
    const [equipesLues, lus] = await Promise.all([
      listerEquipes(clubId),
      listerEvenements(clubId, { equipeId: equipeChoisie }),
    ]);
    equipes = equipesLues;
    pasAJour = lus.basePasAJour;
    evenements = lus.evenements;
  } catch (probleme) {
    souci = probleme;
  }

  if (pasAJour) {
    return (
      <Cadre sections={sections}>
        <BasePasAJour />
      </Cadre>
    );
  }
  if (souci !== null) {
    return (
      <Cadre sections={sections}>
        <MessageErreur souci={souci} />
      </Cadre>
    );
  }

  const aujourdhui = aujourdhuiAParis();
  const moisCourant = moisDe(aujourdhui);
  const mois = estMois(parametres.mois) ? parametres.mois : moisCourant;

  const moisProposes = moisAProposer(
    evenements.map((evenement) => evenement.date),
    mois,
    moisCourant
  );
  // Déjà rangés par date puis heure : la base les rend dans cet ordre.
  const duMois = evenements.filter((evenement) => moisDe(evenement.date) === mois);

  /** Garde le filtre d'équipe quand on change de mois. */
  const lienDuMois = (cible: string): string => {
    const parties = new URLSearchParams({ mois: cible });
    if (equipeChoisie !== undefined) parties.set("equipe", equipeChoisie);
    return `/calendrier?${parties.toString()}`;
  };

  return (
    <Cadre sections={sections} mois={mois}>
      <ErreurDeLAdresse code={parametres.erreur} />

      {/* Une seule équipe (D114) : rien à filtrer. */}
      {equipes.length > 1 ? (
        <form className="mb-5 flex items-stretch gap-2 max-[379px]:flex-col" method="get" data-test="filtre-equipe">
          <input type="hidden" name="mois" value={mois} />
          <label className="rangee-reglage min-w-0 flex-1" htmlFor="equipe">
            {textes.evenements.champEquipe}
          <select
            id="equipe"
            name="equipe"
            className="champ"
            defaultValue={parametres.equipe ?? ""}
          >
            <option value="">{textes.effectif.toutes}</option>
            {equipes.map((equipe) => (
              <option key={equipe.id} value={equipe.id}>
                {equipe.nom}
              </option>
            ))}
          </select>
          </label>
          <button type="submit" className="bouton-secondaire">
            <Filtres className="size-5" aria-hidden="true" />
            {textes.effectif.filtrer}
          </button>
        </form>
      ) : null}

      <div className="mb-3 flex items-center justify-between gap-2">
        <Link
          href={lienDuMois(moisPrecedent(mois))}
          className="bouton-fleche size-12"
          data-test="mois-precedent"
          aria-label={textes.evenements.moisPrecedent}
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </Link>
        <span className="inline-block text-xl font-bold tracking-tight text-texte first-letter:uppercase" data-test="mois-affiche">
          {libelleMois(mois)}
        </span>
        <Link
          href={lienDuMois(moisSuivant(mois))}
          className="bouton-fleche size-12"
          data-test="mois-suivant"
          aria-label={textes.evenements.moisSuivant}
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </Link>
      </div>

      <GrilleCalendrier
        mois={mois}
        moisProposes={moisProposes}
        evenements={duMois}
        aujourdhui={aujourdhui}
        lienDuMois={lienDuMois}
      />

      <TitrePanneau icone={CalendarDays} className="mt-8" id="rendez-vous">
        {textes.evenements.titreRendezVous}
      </TitrePanneau>
      {duMois.length === 0 ? (
        <p className="panneau etat-vide mt-3" data-test="aucun-ce-mois">
          {textes.evenements.aucunCeMois}
        </p>
      ) : (
        <ul className="mt-3 space-y-3" data-test="rendez-vous-du-mois">
          {duMois.map((evenement) => (
            <CarteEvenement key={evenement.id} evenement={evenement} />
          ))}
        </ul>
      )}

      {/* Programmer est un geste du staff : un joueur serait renvoyé. */}
      {contexte.active?.role === "joueur" ? null : (
        <Link href="/evenements/nouveau" className="bouton-principal mt-6" data-test="nouvel-evenement">
          {textes.evenements.nouveau}
        </Link>
      )}
    </Cadre>
  );
}

function CarteEvenement({ evenement }: { evenement: Evenement }) {
  const annule = evenement.annuleLe !== null;

  return (
    <li className="carte-rendez-vous" data-type={evenement.type} data-test="evenement">
      <Link href={`/evenements/${evenement.id}`} className="flex items-start gap-3">
        <MarqueEvenement type={evenement.type} />
        <span className="min-w-0">
          <span className="block font-semibold text-texte">
            {titreEvenement(evenement)}
            {annule ? ` · ${textes.evenements.annule}` : ""}
          </span>
          <span className="mt-1 block text-sm text-texte/75">
            {formaterDate(evenement.date)}
            {evenement.heure === null ? "" : ` ${textes.evenements.a} ${evenement.heure}`}
            {evenement.lieu === null ? "" : ` · ${evenement.lieu}`}
          </span>
          <span className="mt-1 block text-xs text-secondaire" data-test="evenement-equipe">
            {evenement.competition === null ? "" : `${evenement.competition} · `}
            {evenement.equipeNom}
            {evenement.type !== "match" || evenement.domicile === null
              ? ""
              : ` · ${evenement.domicile ? textes.evenements.aDomicile : textes.evenements.aLExterieur}`}
          </span>
        </span>
      </Link>
    </li>
  );
}

function Cadre({
  children,
  mois,
  sections,
}: {
  children: React.ReactNode;
  mois?: string;
  sections: boolean;
}) {
  return (
    <CadreEcran>
      {sections ? <SectionsStatistiques actif="calendrier" /> : null}
      <EnTeteModule
        module={textes.evenements.titreCalendrier}
        sousTitre={
          mois === undefined
            ? textes.evenements.sousTitreCalendrier
            : `${textes.evenements.sousTitreCalendrier} · ${libelleMois(mois)}`
        }
      />
      {children}
    </CadreEcran>
  );
}

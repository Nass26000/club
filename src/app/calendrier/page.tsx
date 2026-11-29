import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { EnTeteModule, CadreEcran } from "@/components/EnTeteModule";
import { GrilleCalendrier } from "@/components/GrilleCalendrier";
import { listerEquipes } from "@/lib/club/depot";
import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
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
import { formaterDate } from "@/lib/affichage";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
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
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const parametres = await searchParams;
  const { clubId, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }
  if (clubId === null) redirect("/accueil");

  // On lit TOUT avant de composer quoi que ce soit : React ne rend pas le JSX
  // tout de suite, donc un `try` qui entoure du JSX n'attrape rien.
  let equipes: Awaited<ReturnType<typeof listerEquipes>> = [];
  let evenements: Evenement[] = [];
  let pasAJour = false;
  let souci: unknown = null;

  try {
    equipes = await listerEquipes(clubId);
    const lus = await listerEvenements(clubId, { equipeId: parametres.equipe });
    pasAJour = lus.basePasAJour;
    evenements = lus.evenements;
  } catch (probleme) {
    souci = probleme;
  }

  if (pasAJour) {
    return (
      <Cadre>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }
  if (souci !== null) {
    return (
      <Cadre>
        <p className="message-erreur" data-test="message-erreur">
          {messageErreur(souci)}
        </p>
      </Cadre>
    );
  }

  const aujourdhui = new Date().toISOString().slice(0, 10);
  const moisCourant = moisDe(aujourdhui);
  const mois = estMois(parametres.mois) ? parametres.mois : moisCourant;

  const moisProposes = moisAProposer(
    evenements.map((evenement) => evenement.date),
    mois,
    moisCourant
  );
  const duMois = evenements
    .filter((evenement) => moisDe(evenement.date) === mois)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.heure ?? "").localeCompare(b.heure ?? ""));

  /** Garde le filtre d'équipe quand on change de mois. */
  const lienDuMois = (cible: string): string => {
    const parties = new URLSearchParams({ mois: cible });
    if (parametres.equipe !== undefined && parametres.equipe.length > 0) {
      parties.set("equipe", parametres.equipe);
    }
    return `/calendrier?${parties.toString()}`;
  };

  return (
    <Cadre mois={mois}>
      {estCodeErreurBase(parametres.erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(parametres.erreur)}
        </p>
      ) : null}

      <form className="panneau mb-4" method="get" data-test="filtre-equipe">
        <input type="hidden" name="mois" value={mois} />
        <label className="etiquette" htmlFor="equipe">
          {textes.evenements.champEquipe}
        </label>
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
        <button type="submit" className="bouton-secondaire mt-3 w-full">
          {textes.effectif.filtrer}
        </button>
      </form>

      <div className="mb-3 flex items-center justify-between gap-2">
        <Link
          href={lienDuMois(moisPrecedent(mois))}
          className="bouton-secondaire px-3"
          data-test="mois-precedent"
          aria-label={textes.evenements.moisPrecedent}
        >
          ‹
        </Link>
        <span className="text-sm font-semibold text-texte" data-test="mois-affiche">
          {libelleMois(mois)}
        </span>
        <Link
          href={lienDuMois(moisSuivant(mois))}
          className="bouton-secondaire px-3"
          data-test="mois-suivant"
          aria-label={textes.evenements.moisSuivant}
        >
          ›
        </Link>
      </div>

      <GrilleCalendrier
        mois={mois}
        moisProposes={moisProposes}
        evenements={duMois}
        aujourdhui={aujourdhui}
        lienDuMois={lienDuMois}
      />

      <h2 className="mt-8 text-lg text-texte" id="rendez-vous">
        {textes.evenements.titreRendezVous}
      </h2>
      {duMois.length === 0 ? (
        <p className="panneau mt-3 text-sm text-secondaire" data-test="aucun-ce-mois">
          {textes.evenements.aucunCeMois}
        </p>
      ) : (
        <ul className="mt-3 space-y-3" data-test="rendez-vous-du-mois">
          {duMois.map((evenement) => (
            <CarteEvenement
              key={evenement.id}
              evenement={evenement}
            />
          ))}
        </ul>
      )}

      <Link href="/evenements/nouveau" className="bouton-principal mt-6" data-test="nouvel-evenement">
        {textes.evenements.nouveau}
      </Link>
    </Cadre>
  );
}

function CarteEvenement({ evenement }: { evenement: Evenement }) {
  const annule = evenement.annuleLe !== null;

  return (
    <li className="panneau" data-test="evenement">
      <Link href={`/evenements/${evenement.id}`} className="block">
        <p className="font-semibold text-texte">
          {evenement.type === "match" ? textes.evenements.match : textes.evenements.seance}
          {evenement.adversaire === null
            ? ""
            : ` ${textes.evenements.contre} ${evenement.adversaire}`}
          {annule ? ` · ${textes.evenements.annule}` : ""}
        </p>
        <p className="mt-1 text-sm text-secondaire">
          {formaterDate(evenement.date)}
          {evenement.heure === null ? "" : ` ${textes.evenements.a} ${evenement.heure}`}
          {evenement.lieu === null ? "" : ` · ${evenement.lieu}`}
        </p>
        <p className="mt-1 text-xs text-secondaire">{evenement.equipeNom}</p>
      </Link>

    </li>
  );
}

function Cadre({ children, mois }: { children: React.ReactNode; mois?: string }) {
  return (
    <CadreEcran>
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

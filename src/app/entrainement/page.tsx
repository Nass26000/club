import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { OngletsEntrainement } from "@/components/entrainement/OngletsEntrainement";
import { listerEquipes } from "@/lib/club/depot";
import { lireClubActif } from "@/lib/club/session";
import { listerEvenements } from "@/lib/evenements/depot";
import { separerEntrainements } from "@/lib/evenements/entrainements";
import type { Evenement } from "@/lib/evenements/types";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { formaterDate } from "@/lib/affichage";
import { estStaff as estStaffRole } from "@/lib/exercices/types";
import { messageErreur } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreEntrainement };
export const dynamic = "force-dynamic";

type Parametres = { equipe?: string };

const FORME_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/**
 * Entraînement (D74) : les entraînements d'une équipe, à venir puis passés.
 *
 * Un entraînement est un événement de type `seance` : le même que dans le
 * calendrier, avec son lieu, son objectif, son bilan et son annulation. Ce que
 * chacun voit, c'est la base qui le décide (RLS) : le staff ses équipes, le
 * joueur les siennes. Seul le staff a le bouton « Programmer un entraînement »,
 * et voit le bilan (« visible du staff seulement », comme sur la page E15).
 */
export default async function PageEntrainement({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const parametres = await searchParams;
  const { clubId, contexte } = await lireClubActif();

  const estStaff = estStaffRole(contexte.active?.role);

  if (contexte.basePasAJour) {
    return (
      <Cadre onglets={estStaff}>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }
  if (clubId === null) redirect("/accueil");

  // On lit TOUT avant de composer : un `try` autour du JSX n'attrape rien.
  let equipes: Awaited<ReturnType<typeof listerEquipes>> = [];
  let evenements: Evenement[] = [];
  let pasAJour = false;
  let souci: unknown = null;
  try {
    // Les équipes et les entraînements partent EN MÊME TEMPS : un aller-retour
    // vers la base au lieu de deux à la suite.
    const equipeDemandee =
      parametres.equipe !== undefined && FORME_ID.test(parametres.equipe)
        ? parametres.equipe
        : undefined;
    const [equipesLues, lus] = await Promise.all([
      listerEquipes(clubId),
      listerEvenements(clubId, { equipeId: equipeDemandee }),
    ]);
    equipes = equipesLues;
    // Une équipe inconnue (ou d'un autre club) dans l'adresse : on montre tout,
    // comme si le filtre n'avait pas été choisi.
    const lusValides =
      equipeDemandee !== undefined && !equipes.some((equipe) => equipe.id === equipeDemandee)
        ? await listerEvenements(clubId, {})
        : lus;
    pasAJour = lusValides.basePasAJour;
    evenements = lusValides.evenements;
  } catch (probleme) {
    souci = probleme;
  }

  if (pasAJour) {
    return (
      <Cadre onglets={estStaff}>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }
  if (souci !== null) {
    return (
      <Cadre onglets={estStaff}>
        <p className="message-erreur" data-test="message-erreur">
          {messageErreur(souci)}
        </p>
      </Cadre>
    );
  }

  const { aVenir, passes, passesMasques } = separerEntrainements(
    evenements,
    aujourdhuiAParis()
  );
  const equipeChoisie = equipes.find((equipe) => equipe.id === parametres.equipe) ?? null;
  const sousTitre = `${textes.entrainement.sousTitre} · ${
    equipeChoisie?.nom ??
    (equipes.length === 1 ? equipes[0]!.nom : textes.entrainement.toutesEquipes)
  }`;

  if (equipes.length === 0) {
    return (
      <Cadre sousTitre={sousTitre} onglets={estStaff}>
        <p className="panneau text-sm text-secondaire" data-test="aucune-equipe-entrainement">
          {textes.entrainement.aucuneEquipe}
        </p>
      </Cadre>
    );
  }
  const lienProgrammer = `/evenements/nouveau?type=seance${
    equipeChoisie === null ? "" : `&equipe=${equipeChoisie.id}`
  }`;

  return (
    <Cadre sousTitre={sousTitre} onglets={estStaff}>
      {equipes.length > 1 ? (
        <form className="mb-4 flex gap-2" method="get" data-test="filtre-equipe-entrainement">
          <label className="min-w-0 flex-1">
            <span className="sr-only">{textes.evenements.champEquipe}</span>
            <select name="equipe" className="champ py-2" defaultValue={equipeChoisie?.id ?? ""}>
              <option value="">{textes.effectif.toutes}</option>
              {equipes.map((equipe) => (
                <option key={equipe.id} value={equipe.id}>
                  {equipe.nom}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="bouton-secondaire shrink-0 px-4 py-2">
            {textes.effectif.filtrer}
          </button>
        </form>
      ) : null}

      {estStaff ? (
        <Link
          href={lienProgrammer}
          className="bouton-principal mb-5"
          data-test="programmer-entrainement"
        >
          {textes.entrainement.programmer}
        </Link>
      ) : null}

      <section aria-labelledby="titre-a-venir" data-test="entrainements-a-venir">
        <h2 id="titre-a-venir" className="text-base">
          {textes.entrainement.aVenir}
        </h2>
        {aVenir.length === 0 ? (
          <p className="panneau mt-2 text-sm text-secondaire" data-test="aucun-a-venir">
            {textes.entrainement.aucunAVenir}
            {estStaff ? ` ${textes.entrainement.aucunAVenirStaff}` : ""}
          </p>
        ) : (
          <ul className="mt-2 space-y-3">
            {aVenir.map((evenement) => (
              <CarteEntrainement
                key={evenement.id}
                evenement={evenement}
                passe={false}
                estStaff={estStaff}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6" aria-labelledby="titre-passes" data-test="entrainements-passes">
        <h2 id="titre-passes" className="text-base">
          {textes.entrainement.passes}
        </h2>
        {passes.length === 0 ? (
          <p className="panneau mt-2 text-sm text-secondaire" data-test="aucun-passe">
            {textes.entrainement.aucunPasse}
          </p>
        ) : (
          <ul className="mt-2 space-y-3">
            {passes.map((evenement) => (
              <CarteEntrainement
                key={evenement.id}
                evenement={evenement}
                passe
                estStaff={estStaff}
              />
            ))}
          </ul>
        )}
        {passesMasques > 0 ? (
          <p className="mt-2 text-xs text-secondaire" data-test="passes-masques">
            {textes.entrainement.passesLimites}
          </p>
        ) : null}
      </section>
    </Cadre>
  );
}

function CarteEntrainement({
  evenement,
  passe,
  estStaff,
}: {
  evenement: Evenement;
  passe: boolean;
  estStaff: boolean;
}) {
  const annule = evenement.annuleLe !== null;
  const etat = annule ? { texte: textes.entrainement.annule, classe: "text-incertain" } : null;

  return (
    <li data-test="entrainement">
      <Link
        href={`/evenements/${evenement.id}`}
        className={`panneau block ${annule ? "opacity-70" : ""}`}
      >
        <p className="flex items-baseline justify-between gap-3">
          <span className="font-semibold text-texte" data-test="date-entrainement">
            {formaterDate(evenement.date)}
            {evenement.heure === null ? "" : ` · ${evenement.heure}`}
          </span>
          {etat === null ? null : (
            <span
              className={`shrink-0 text-xs font-semibold ${etat.classe}`}
              data-test="etat-entrainement"
            >
              {etat.texte}
            </span>
          )}
        </p>
        <p className="mt-1 text-sm text-secondaire">
          {evenement.equipeNom}
          {evenement.lieu === null ? "" : ` · ${evenement.lieu}`}
        </p>
        {evenement.objectif === null ? null : (
          <p className="mt-2 line-clamp-2 text-sm text-texte/90">{evenement.objectif}</p>
        )}
        {/* Le bilan : staff seulement, et pour un entraînement passé. */}
        {estStaff && passe && !annule ? (
          evenement.bilan === null ? (
            <p className="mt-2 text-xs text-secondaire" data-test="sans-bilan">
              {textes.entrainement.pasDeBilan}
            </p>
          ) : (
            <p
              className="mt-2 line-clamp-3 border-l-2 border-accent/60 pl-2 text-sm text-texte"
              data-test="bilan-entrainement"
            >
              {evenement.bilan}
            </p>
          )
        ) : null}
      </Link>
    </li>
  );
}

function Cadre({
  children,
  sousTitre,
  onglets = false,
}: {
  children: React.ReactNode;
  sousTitre?: string;
  /** Les onglets Programme | Exercices : staff seulement (D75). */
  onglets?: boolean;
}) {
  return (
    <CadreEcran>
      <EnTeteModule
        module={textes.entrainement.titre}
        sousTitre={sousTitre ?? textes.entrainement.sousTitre}
      />
      {onglets ? <OngletsEntrainement actif="programme" /> : null}
      {children}
    </CadreEcran>
  );
}

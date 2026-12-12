import { CalendarDays, TrendingUp } from "@/components/Pictos";
import Link from "next/link";

import { formaterDate } from "@/lib/affichage";
import { lireAccueilJoueur, type AccueilJoueur } from "@/lib/accueil/depot";
import { BasePasAJour, MessageErreur } from "@/components/MessagesEtat";
import { personneConnectee } from "@/lib/supabase/serveur";
import { lireMesAccords } from "@/lib/supporter/depot";
import { textes } from "@/textes/fr";
import { TitrePanneau } from "@/components/TitrePanneau";

/** E04 — l'accueil du joueur : ses prochains rendez-vous et ses résultats. */
export async function AccueilDuJoueur({
  clubId,
  avecCalendrier = true,
  avecEvolution = true,
}: {
  clubId: string;
  /** Calendrier fermé au joueur (Autorisations, D103) : pas de lien vers l'événement. */
  avecCalendrier?: boolean;
  /** Évolution fermée au joueur : ni son espace, ni sa fiche (« Mes résultats »). */
  avecEvolution?: boolean;
}) {
  let accueil: AccueilJoueur;
  try {
    accueil = await lireAccueilJoueur(clubId);
  } catch (souci) {
    return <MessageErreur souci={souci} className="mt-4" />;
  }

  if (accueil.basePasAJour) return <BasePasAJour className="mt-4" />;

  if (accueil.ficheId === null) {
    return (
      <section className="panneau mt-4" data-test="sans-fiche">
        <p className="text-texte">{textes.accueil.sansFiche}</p>
        <p className="mt-1 text-sm text-secondaire">{textes.accueil.sansFicheAide}</p>
      </section>
    );
  }

  return (
    <>
      <section className="panneau mt-4" data-test="prochain-rendez-vous">
        <TitrePanneau icone={CalendarDays}>
          {textes.accueil.titreProchainRendezVous}
        </TitrePanneau>

        {accueil.prochaine === null ? (
          <p className="mt-2 text-sm text-secondaire" data-test="aucun-rendez-vous">
            {textes.accueil.aucunRendezVous}
          </p>
        ) : (
          <>
            <p className="mt-3 text-lg font-semibold text-accent" data-test="date-prochaine">
              {accueil.prochaine.type === "match"
                ? textes.evenements.match
                : textes.evenements.seance}
              {" · "}
              {formaterDate(accueil.prochaine.date)}
              {accueil.prochaine.heure === null ? "" : ` · ${accueil.prochaine.heure}`}
            </p>
            <p className="mt-1 text-sm text-secondaire">
              {accueil.prochaine.equipeNom}
              {accueil.prochaine.lieu === null ? "" : ` · ${accueil.prochaine.lieu}`}
            </p>
            {avecCalendrier ? (
              <Link
                href={`/evenements/${accueil.prochaine.id}`}
                className="bouton-secondaire mt-4"
                data-test="voir-rendez-vous"
              >
                {textes.accueil.voirRendezVous}
              </Link>
            ) : null}
          </>
        )}

        {accueil.suivantes.length === 0 ? null : (
          <>
            <h3 className="mt-5 text-sm font-semibold text-texte">
              {textes.accueil.titreSuivantes}
            </h3>
            <ul className="mt-2 space-y-1">
              {accueil.suivantes.map((suivante) => (
                <li key={suivante.id} className="text-sm text-secondaire" data-test="suivante">
                  {suivante.type === "match"
                    ? textes.evenements.match
                    : textes.evenements.seance}
                  {" · "}
                  {formaterDate(suivante.date)}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {avecEvolution ? (
        <>
          <Link
            href="/evolution"
            className="panneau mt-4 block"
            data-test="lien-accueil-evolution"
          >
            <span className="flex items-center gap-2 font-semibold text-accent">
              <TrendingUp className="icone-titre size-5" aria-hidden="true" />
              {textes.accueil.lienEvolution}
            </span>
            <span className="mt-1 block text-sm text-secondaire">
              {textes.accueil.lienEvolutionAide}
            </span>
          </Link>

          <Link
            href={`/joueurs/${accueil.ficheId}`}
            className="panneau mt-4 block"
            data-test="lien-mes-resultats"
          >
            <span className="font-semibold text-accent">{textes.accueil.lienMesResultats}</span>
            <span className="mt-1 block text-sm text-secondaire">
              {textes.accueil.lienMesResultatsAide}
            </span>
          </Link>
        </>
      ) : (
        <AccordsEtDonnees clubId={clubId} />
      )}
    </>
  );
}

/**
 * XI Évolution fermé : le seul chemin vers « retirer un accord, effacer mes
 * données » (RGPD, D104). Sans accord donné, rien n'est proposé ici.
 */
async function AccordsEtDonnees({ clubId }: { clubId: string }) {
  const personne = await personneConnectee();
  if (personne === null) return null;
  const accords = await lireMesAccords(clubId, personne.id).catch(() => null);
  if (accords === null || (!accords.nomPublic && !accords.partage)) return null;
  return (
    <Link href="/evolution?onglet=profil" className="panneau mt-4 block" data-test="lien-mes-accords">
      <span className="font-semibold text-accent">{textes.acces.retirerAccords.lien}</span>
      <span className="mt-1 block text-sm text-secondaire">
        {textes.acces.retirerAccords.lienAide}
      </span>
    </Link>
  );
}

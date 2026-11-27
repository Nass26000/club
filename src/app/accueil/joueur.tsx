import Link from "next/link";

import { formaterDate, formaterPourcentage } from "@/lib/affichage";
import { lireAccueilJoueur, type AccueilJoueur } from "@/lib/accueil/depot";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

/**
 * E04 — l'accueil du joueur : son prochain rendez-vous, sa réponse, sa présence.
 *
 * Deux précautions de fond :
 *  - un joueur jamais pointé n'a pas « 0 % de présence », il n'a pas de taux.
 *    Le zéro accuserait à tort ;
 *  - être sous la barre n'est pas une sanction, et l'écran le dit. La barre est
 *    un repère que l'éducateur se fixe, pas une règle que l'application applique.
 */
export async function AccueilDuJoueur({ clubId }: { clubId: string }) {
  let accueil: AccueilJoueur;
  try {
    accueil = await lireAccueilJoueur(clubId);
  } catch {
    return null;
  }

  if (accueil.basePasAJour) {
    return (
      <p className="message-attention mt-4" data-test="base-pas-a-jour">
        {textes.erreurs.basePasAJour}
      </p>
    );
  }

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
        <h2 className="text-base">{textes.accueil.titreProchainRendezVous}</h2>

        {accueil.prochaine === null ? (
          <p className="mt-2 text-sm text-secondaire" data-test="aucune-convocation">
            {textes.accueil.aucuneConvocation}
          </p>
        ) : (
          <>
            <p className="mt-3 text-lg font-semibold text-accent" data-test="date-prochaine">
              {formaterDate(accueil.prochaine.evenement.date)}
              {accueil.prochaine.evenement.heure === null
                ? ""
                : ` · ${accueil.prochaine.evenement.heure}`}
            </p>
            <p className="mt-1 text-sm text-secondaire">
              {accueil.prochaine.evenement.equipeNom}
              {accueil.prochaine.evenement.lieu === null
                ? ""
                : ` · ${accueil.prochaine.evenement.lieu}`}
            </p>

            {accueil.prochaine.reponse === null ? (
              <p className="message-attention mt-3" data-test="sans-reponse">
                {textes.accueil.vousNAvezPasRepondu}
              </p>
            ) : (
              <p className="mt-3 text-sm text-texte" data-test="ma-reponse">
                {textes.accueil.vousAvezRepondu} :{" "}
                {accueil.prochaine.reponse === "oui"
                  ? textes.evenements.reponseOui
                  : textes.evenements.reponseNon}
                {accueil.prochaine.motif === null
                  ? ""
                  : ` · ${textes.motifs[accueil.prochaine.motif]}`}
              </p>
            )}

            <Link href="/calendrier" className="bouton-principal mt-4" data-test="repondre">
              {textes.accueil.repondre}
            </Link>
          </>
        )}

        {accueil.suivantes.length === 0 ? null : (
          <>
            <h3 className="mt-5 text-sm font-semibold text-texte">
              {textes.accueil.titreSuivantes}
            </h3>
            <ul className="mt-2 space-y-1">
              {accueil.suivantes.map((suivante) => (
                <li
                  key={suivante.evenement.id}
                  className="text-sm text-secondaire"
                  data-test="suivante"
                >
                  {formaterDate(suivante.evenement.date)}
                  {suivante.reponse === null ? ` · ${textes.accueil.sansReponse}` : ""}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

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

      <section className="panneau mt-4" data-test="ma-presence">
        <h2 className="text-base">{textes.accueil.titreMaPresence}</h2>

        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-secondaire">{textes.accueil.maSerie}</dt>
            <dd className="tabular-nums text-texte" data-test="ma-serie">
              {formaterNombre(accueil.serie)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-secondaire">{textes.accueil.monTaux}</dt>
            <dd className="tabular-nums text-texte" data-test="mon-taux">
              {formaterPourcentage(accueil.tauxQuatreSemaines)}
            </dd>
          </div>
          {accueil.regle === null ? null : (
            <div className="flex justify-between">
              <dt className="text-secondaire">{textes.accueil.seuilDeLEquipe}</dt>
              <dd className="tabular-nums text-texte" data-test="seuil-equipe">
                {formaterPourcentage(accueil.regle.seuilPct)}
              </dd>
            </div>
          )}
        </dl>

        {accueil.tauxQuatreSemaines === null ? (
          <p className="mt-3 text-xs text-secondaire" data-test="pas-de-taux">
            {textes.accueil.pasDeTaux}
          </p>
        ) : accueil.auDessusDuSeuil === null ? (
          <p className="mt-3 text-xs text-secondaire" data-test="pas-de-seuil">
            {textes.accueil.pasDeSeuil}
          </p>
        ) : accueil.auDessusDuSeuil ? (
          <p className="mt-3 text-xs text-accent" data-test="au-dessus-du-seuil">
            {textes.accueil.auDessusDuSeuil}
          </p>
        ) : (
          <p className="message-attention mt-3" data-test="en-dessous-du-seuil">
            {textes.accueil.enDessousDuSeuil}
          </p>
        )}
      </section>
    </>
  );
}

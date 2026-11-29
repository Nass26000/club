import Link from "next/link";

import { formaterDate } from "@/lib/affichage";
import { lireAccueilStaff, type AccueilStaff } from "@/lib/accueil/depot";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

/**
 * E03 — l'accueil du staff : prochains rendez-vous, réponses qui manquent,
 * et ce qui demande un geste.
 *
 * Tout ce qui est affiché ici correspond à une action possible. Un chiffre sans
 * geste derrière n'y a pas sa place : ce serait un tableau de bord, et un
 * tableau de bord ne dit jamais quoi faire.
 */
export async function AccueilDuStaff({ clubId }: { clubId: string }) {
  let accueil: AccueilStaff;
  try {
    accueil = await lireAccueilStaff(clubId);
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

  const alertes =
    accueil.journeesNonPubliees.length > 0 ||
    accueil.ateliersSansEvaluateur > 0 ||
    accueil.joueursJamaisEvalues > 0;

  return (
    <>
      <section className="panneau mt-4" data-test="prochains-rendez-vous">
        <h2 className="text-base">{textes.accueil.titreProchains}</h2>

        {accueil.prochains.length === 0 ? (
          <p className="mt-2 text-sm text-secondaire" data-test="aucun-prochain">
            {textes.accueil.aucunProchain}
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {accueil.prochains.map((prochain) => (
              <li key={prochain.id} data-test="prochain">
                <Link
                  href={`/evenements/${prochain.id}`}
                  className="block rounded-xl border border-secondaire/20 p-3"
                >
                  <p className="text-sm font-semibold text-texte">
                    {prochain.type === "match" ? textes.evenements.match : textes.evenements.seance}
                    {" · "}
                    {formaterDate(prochain.date)}
                    {prochain.heure === null ? "" : ` · ${prochain.heure}`}
                  </p>
                  <p className="mt-1 text-sm text-secondaire">
                    {prochain.equipeNom}
                    {prochain.adversaire === null
                      ? ""
                      : ` · ${textes.evenements.contre} ${prochain.adversaire}`}
                    {prochain.lieu === null ? "" : ` · ${prochain.lieu}`}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panneau mt-4" data-test="alertes">
        <h2 className="text-base">{textes.accueil.titreAlertes}</h2>

        {alertes ? (
          <ul className="mt-3 space-y-3">
            {accueil.journeesNonPubliees.length === 0 ? null : (
              <li data-test="alerte-journees">
                <Link
                  href="/evaluations"
                  className="block rounded-xl border border-incertain/40 p-3"
                >
                  <p className="text-sm text-incertain">
                    {formaterNombre(accueil.journeesNonPubliees.length)}{" "}
                    {textes.accueil.journeesNonPubliees}
                  </p>
                  <p className="mt-1 text-xs text-secondaire">
                    {textes.accueil.journeesNonPublieesAide}
                  </p>
                </Link>
              </li>
            )}

            {accueil.joueursJamaisEvalues === 0 ? null : (
              <li data-test="alerte-jamais-evalues">
                <Link
                  href="/effectif"
                  className="block rounded-xl border border-incertain/40 p-3"
                >
                  <p className="text-sm text-incertain">
                    {formaterNombre(accueil.joueursJamaisEvalues)}{" "}
                    {textes.accueil.joueursJamaisEvalues}
                  </p>
                  <p className="mt-1 text-xs text-secondaire">
                    {textes.accueil.joueursJamaisEvaluesAide}
                  </p>
                </Link>
              </li>
            )}

            {accueil.ateliersSansEvaluateur === 0 ? null : (
              <li data-test="alerte-ateliers">
                <Link
                  href="/evaluations"
                  className="block rounded-xl border border-incertain/40 p-3"
                >
                  <p className="text-sm text-incertain">
                    {formaterNombre(accueil.ateliersSansEvaluateur)}{" "}
                    {textes.accueil.ateliersSansEvaluateur}
                  </p>
                  <p className="mt-1 text-xs text-secondaire">
                    {textes.accueil.ateliersSansEvaluateurAide}
                  </p>
                </Link>
              </li>
            )}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-secondaire" data-test="aucune-alerte">
            {textes.accueil.aucuneAlerte}
          </p>
        )}
      </section>
    </>
  );
}

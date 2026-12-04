import { CalendarDays, ListChecks } from "@/components/Pictos";
import Link from "next/link";

import { formaterDate } from "@/lib/affichage";
import { lireAccueilStaff, type AccueilStaff } from "@/lib/accueil/depot";
import { MarqueEvenement } from "@/components/Icones";
import { BasePasAJour } from "@/components/MessagesEtat";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";
import { TitrePanneau } from "@/components/TitrePanneau";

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

  if (accueil.basePasAJour) return <BasePasAJour className="mt-4" />;

  // Seules les alertes qui comptent quelque chose s'affichent, dans cet ordre.
  const alertes = [
    {
      test: "alerte-journees",
      lien: "/evaluations",
      nombre: accueil.journeesNonPubliees.length,
      texte: textes.accueil.journeesNonPubliees,
      aide: textes.accueil.journeesNonPublieesAide,
    },
    {
      test: "alerte-jamais-evalues",
      lien: "/effectif",
      nombre: accueil.joueursJamaisEvalues,
      texte: textes.accueil.joueursJamaisEvalues,
      aide: textes.accueil.joueursJamaisEvaluesAide,
    },
    {
      test: "alerte-ateliers",
      lien: "/evaluations",
      nombre: accueil.ateliersSansEvaluateur,
      texte: textes.accueil.ateliersSansEvaluateur,
      aide: textes.accueil.ateliersSansEvaluateurAide,
    },
  ].filter((alerte) => alerte.nombre > 0);

  return (
    <>
      <section className="panneau mt-4" data-test="prochains-rendez-vous">
        <TitrePanneau icone={CalendarDays}>{textes.accueil.titreProchains}</TitrePanneau>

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
                  className="verre flex gap-3 p-3"
                >
                  <MarqueEvenement type={prochain.type} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-texte">
                      {prochain.type === "match"
                        ? textes.evenements.match
                        : textes.evenements.seance}
                      {" · "}
                      {formaterDate(prochain.date)}
                      {prochain.heure === null ? "" : ` · ${prochain.heure}`}
                    </span>
                    <span className="mt-1 block text-sm text-secondaire">
                      {prochain.equipeNom}
                      {prochain.adversaire === null
                        ? ""
                        : ` · ${textes.evenements.contre} ${prochain.adversaire}`}
                      {prochain.lieu === null ? "" : ` · ${prochain.lieu}`}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panneau mt-4" data-test="alertes">
        <TitrePanneau icone={ListChecks}>{textes.accueil.titreAlertes}</TitrePanneau>

        {alertes.length > 0 ? (
          <ul className="mt-3 space-y-3">
            {alertes.map((alerte) => (
              <li key={alerte.test} data-test={alerte.test}>
                <Link
                  href={alerte.lien}
                  className="block rounded-xl border border-incertain/40 p-3"
                >
                  <p className="text-sm text-incertain">
                    {formaterNombre(alerte.nombre)} {alerte.texte}
                  </p>
                  <p className="mt-1 text-xs text-secondaire">{alerte.aide}</p>
                </Link>
              </li>
            ))}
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

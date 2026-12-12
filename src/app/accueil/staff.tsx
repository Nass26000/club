import { CalendarDays, ListChecks } from "@/components/Pictos";

import { formaterDate } from "@/lib/affichage";
import { lireAccueilStaff, type AccueilStaff } from "@/lib/accueil/depot";
import { MarqueEvenement } from "@/components/Icones";
import { LienSiOuvert } from "@/components/LienSiOuvert";
import { BasePasAJour, MessageErreur } from "@/components/MessagesEtat";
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
export async function AccueilDuStaff({
  clubId,
  avecCalendrier = true,
  avecEffectif = true,
}: {
  clubId: string;
  /** Calendrier fermé au staff (Autorisations, D103) : pas de lien vers un événement. */
  avecCalendrier?: boolean;
  /** Effectif fermé au staff : l'alerte reste, sans lien. */
  avecEffectif?: boolean;
}) {
  let accueil: AccueilStaff;
  try {
    accueil = await lireAccueilStaff(clubId);
  } catch (souci) {
    return <MessageErreur souci={souci} className="mt-4" />;
  }

  if (accueil.basePasAJour) return <BasePasAJour className="mt-4" />;

  // Seules les alertes qui comptent quelque chose s'affichent, dans cet ordre.
  // D97 (5 déc. 2026) : plus d'alerte sur les journées d'évaluation ni leurs
  // ateliers, l'écran Évaluations ne montre plus que les tests.
  const alertes = [
    {
      test: "alerte-jamais-evalues",
      lien: "/effectif",
      nombre: accueil.joueursJamaisEvalues,
      texte: textes.accueil.joueursJamaisEvalues,
      aide: textes.accueil.joueursJamaisEvaluesAide,
    },
  ].filter((alerte) => alerte.nombre > 0);

  return (
    <div className="accueil-grille">
      <section className="panneau" data-test="prochains-rendez-vous">
        <TitrePanneau icone={CalendarDays}>{textes.accueil.titreProchains}</TitrePanneau>

        {accueil.prochains.length === 0 ? (
          <p className="mt-2 text-sm text-secondaire" data-test="aucun-prochain">
            {textes.accueil.aucunProchain}
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {accueil.prochains.map((prochain) => (
              <li key={prochain.id} data-test="prochain">
                <LienSiOuvert
                  ouvert={avecCalendrier}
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
                </LienSiOuvert>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panneau" data-test="alertes">
        <TitrePanneau icone={ListChecks}>{textes.accueil.titreAlertes}</TitrePanneau>

        {alertes.length > 0 ? (
          <ul className="mt-3 space-y-3">
            {alertes.map((alerte) => (
              <li key={alerte.test} data-test={alerte.test}>
                <LienSiOuvert
                  ouvert={avecEffectif}
                  href={alerte.lien}
                  className="block rounded-xl border border-incertain/40 p-3"
                >
                  <p className="text-sm text-incertain">
                    {formaterNombre(alerte.nombre)} {alerte.texte}
                  </p>
                  <p className="mt-1 text-xs text-secondaire">{alerte.aide}</p>
                </LienSiOuvert>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-secondaire" data-test="aucune-alerte">
            {textes.accueil.aucuneAlerte}
          </p>
        )}
      </section>
    </div>
  );
}

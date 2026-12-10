import {
  MeteoBrouillard,
  MeteoEclaircies,
  MeteoNeige,
  MeteoNuages,
  MeteoOrage,
  MeteoPluie,
  MeteoSoleil,
  type Icone,
} from "@/components/Pictos";
import type { Condition, ResultatMeteo } from "@/lib/meteo/meteo";
import { textes } from "@/textes/fr";

const DESSINS: Record<Condition, Icone> = {
  soleil: MeteoSoleil,
  eclaircies: MeteoEclaircies,
  nuages: MeteoNuages,
  brouillard: MeteoBrouillard,
  bruine: MeteoPluie,
  pluie: MeteoPluie,
  neige: MeteoNeige,
  orage: MeteoOrage,
};

/** « Auj. », puis « ven. », « sam. »… (heure de Paris). */
function nomDuJour(date: string, rang: number): string {
  if (rang === 0) return textes.meteo.aujourdhui;
  const jour = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`)
  );
  return jour.charAt(0).toUpperCase() + jour.slice(1);
}

function nomLongDuJour(date: string): string {
  return new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`)
  );
}

/**
 * La météo de l'accueil (D109), façon widget Météo de l'iPhone : la ville et la
 * température du moment, puis 3 jours (nom du jour, dessin, max. et min.).
 */
export function MeteoAccueil({ resultat }: { resultat: ResultatMeteo }) {
  const t = textes.meteo;
  if (resultat.etat !== "ok") {
    return (
      <p className="meteo-accueil meteo-absente" data-test="meteo-absente">
        {resultat.etat === "sans-ville" ? t.sansVille : t.indisponible}
      </p>
    );
  }
  const { meteo } = resultat;
  const DessinMaintenant = DESSINS[meteo.maintenant.condition];
  return (
    <section className="meteo-accueil" aria-label={t.titre} data-test="meteo-accueil">
      <div className="meteo-maintenant">
        <div className="min-w-0">
          <p className="meteo-ville">{meteo.ville}</p>
          <p className="meteo-temperature" data-test="meteo-temperature">
            {meteo.maintenant.temperature}
            {t.degres}
          </p>
        </div>
        <div className="meteo-condition">
          <DessinMaintenant className="size-8" weight="fill" aria-hidden="true" />
          <span>{t.conditions[meteo.maintenant.condition]}</span>
        </div>
      </div>
      <ol className="meteo-jours" data-test="meteo-jours">
        {meteo.jours.map((jour, rang) => {
          const Dessin = DESSINS[jour.condition];
          return (
            <li
              key={jour.date}
              className="meteo-jour"
              aria-label={t.resumeJour(
                rang === 0 ? t.aujourdhui : nomLongDuJour(jour.date),
                t.conditions[jour.condition],
                jour.min,
                jour.max
              )}
            >
              <span className="meteo-nom-jour" aria-hidden="true">{nomDuJour(jour.date, rang)}</span>
              <Dessin className="size-6" weight="fill" aria-hidden="true" />
              <span className="meteo-degres" aria-hidden="true">
                <span className="meteo-max">
                  {jour.max}
                  {t.degres}
                </span>
                <span className="meteo-min">
                  {jour.min}
                  {t.degres}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="meteo-source">{t.source}</p>
    </section>
  );
}

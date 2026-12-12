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
  // « ven. » → « Ven » : le point ne sert à rien dans un bandeau serré.
  return jour.charAt(0).toUpperCase() + jour.slice(1).replace(/\.$/u, "");
}

function nomLongDuJour(date: string): string {
  return new Intl.DateTimeFormat("fr-FR", { weekday: "long", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`)
  );
}

/** Le bandeau vide, aux mêmes dimensions : rien ne saute quand la météo arrive. */
export function MeteoEnAttente() {
  return (
    <div className="meteo-accueil" aria-hidden="true">
      <div className="meteo-bandeau squelette" />
      <p className="meteo-source">{textes.meteo.source}</p>
    </div>
  );
}

/**
 * La météo de l'accueil (D109) : un bandeau arrondi, comme une barre de
 * message, où tout se suit : la ville, le temps et la température du moment,
 * puis 3 jours (nom du jour, dessin, max. et min.).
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
      {/* Un bandeau arrondi, tout à la suite : la ville et le moment, puis 3 jours. */}
      <ol className="meteo-bandeau" data-test="meteo-jours">
        <li
          className="meteo-maintenant"
          aria-label={t.resumeMaintenant(meteo.ville, meteo.maintenant.temperature, t.conditions[meteo.maintenant.condition])}
        >
          <span className="meteo-ville" aria-hidden="true">{meteo.ville}</span>
          <DessinMaintenant className="size-3.5" weight="fill" aria-hidden="true" />
          <span className="meteo-temperature" aria-hidden="true" data-test="meteo-temperature">
            {meteo.maintenant.temperature}
            {t.degres}
          </span>
        </li>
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
              <Dessin className="size-3.5" weight="fill" aria-hidden="true" />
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

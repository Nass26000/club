import { Award, Flame, Sparkles } from "@/components/Pictos";

import { KpiInfo } from "@/components/KpiInfo";
import { accorder } from "@/lib/affichage";
import { formaterNombre } from "@/lib/metier";
import type { EtatQuete } from "@/lib/quete/calculs";
import { textes } from "@/textes/fr";

const T = textes.quete;

/**
 * La carte du rang (D79) : la lettre, son titre, le palier, la barre des
 * quêtes validées, la série, l'XP et les titres. Ce sont des COMPTES de jours
 * faits, jamais une note du joueur (aucune note globale, CLAUDE.md).
 */
export function CarteRang({ etat }: { etat: EtatQuete }) {
  const requis = etat.jetonsRequis;
  const pourcentage = requis === null ? 100 : Math.round((etat.jetons / requis) * 100);

  return (
    <section
      className="panneau panneau-phare grid grid-cols-[auto_1fr] gap-x-4 gap-y-3"
      data-test="carte-rang"
    >
      <div
        className="flex size-20 flex-col items-center justify-center rounded-2xl border-2 border-accent bg-fond/60"
        aria-label={`${T.rang} ${etat.rang}`}
      >
        <span
          className="font-titre text-5xl leading-none font-bold tracking-tight text-accent"
          data-test="lettre-rang"
        >
          {etat.rang}
        </span>
      </div>
      <div className="min-w-0 self-center">
        <p className="text-sm text-texte/80">
          {T.rang} {etat.rang}
          <KpiInfo id="quete.rang" /> · {T.palier} {formaterNombre(etat.palier)}
          <KpiInfo id="quete.palier" />
        </p>
        <p
          className="font-titre text-2xl font-bold tracking-tight text-texte"
          data-test="titre-rang"
        >
          {T.titresRangs[etat.rang]}
        </p>
        <p className="text-xs text-secondaire">{T.sensRangs[etat.rang]}</p>
      </div>

      <div className="verre col-span-2 p-3" data-test="barre-palier">
        {requis === null ? (
          <p className="text-sm text-texte">{T.palierMax}</p>
        ) : (
          <>
            <p className="flex items-baseline gap-2">
              <span
                className="font-titre text-2xl font-bold tracking-tight text-accent"
                data-test="jetons"
              >
                {formaterNombre(etat.jetons)}/{formaterNombre(requis)}
              </span>
              <span className="text-xs text-texte/80">{T.jetons}</span>
            </p>
            <div
              className="mt-2 h-2.5 overflow-hidden rounded-full bg-texte/10"
              role="progressbar"
              aria-label={T.jetons}
              aria-valuemin={0}
              aria-valuemax={requis}
              aria-valuenow={etat.jetons}
            >
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: `${pourcentage}%` }}
              />
            </div>
          </>
        )}
      </div>

      <dl className="col-span-2 grid grid-cols-3 gap-2 text-center">
        <div className="verre px-2 py-2.5">
          <dt className="flex items-center justify-center gap-1 text-[0.6875rem] tracking-tight whitespace-nowrap text-texte/75">
            <Flame className="size-3.5 shrink-0 text-incertain" aria-hidden="true" />
            {T.serie}
            <KpiInfo id="quete.serie" />
          </dt>
          <dd className="text-lg font-bold text-texte" data-test="serie">
            {accorder(etat.serie, T.jour, T.jours)}
          </dd>
        </div>
        <div className="verre px-2 py-2.5">
          <dt className="flex items-center justify-center gap-1 text-[0.6875rem] tracking-tight whitespace-nowrap text-texte/75">
            <Sparkles className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
            {T.xpTotale}
            <KpiInfo id="quete.xp" />
          </dt>
          <dd className="text-lg font-bold text-texte tabular-nums" data-test="xp-totale">
            {formaterNombre(etat.xpTotal)}
          </dd>
        </div>
        <div className="verre px-2 py-2.5">
          <dt className="flex items-center justify-center gap-1 text-[0.6875rem] tracking-tight whitespace-nowrap text-texte/75">
            <Award className="size-3.5 shrink-0 text-cyan" aria-hidden="true" />
            {T.titresGagnes}
          </dt>
          <dd className="text-lg font-bold text-texte" data-test="nombre-titres">
            {formaterNombre(etat.titres.length)}
          </dd>
        </div>
      </dl>

      {etat.titres.length === 0 ? null : (
        <ul className="col-span-2 flex flex-wrap gap-2" data-test="titres">
          {etat.titres.map((titre) => (
            <li key={titre} className="pastille-verte text-xs">
              {T.titres[titre]}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

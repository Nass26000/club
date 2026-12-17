"use client";

import { Check, CircleCheckBig, Coureur, InfoIcon, ListChecks } from "@/components/Pictos";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";

import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { KpiInfo } from "@/components/KpiInfo";
import { TitrePanneau } from "@/components/TitrePanneau";
import type { QueteAffichee } from "@/lib/quete/affichage";
import { adresseCourse } from "@/lib/quete/course/adresse";
import {
  abonnerCourses,
  footingReussi,
  lireCourses,
  lireCoursesServeur,
} from "@/lib/quete/course/telephone";
import { XP_DEFIS } from "@/lib/quete/regles";
import { DEFIS_BONUS, type DefiBonus } from "@/lib/quete/types";
import { abonnerVisite, noterVisiteVue, visiteVue, visiteVueServeur } from "@/lib/quete/visite";
import { calculerXp } from "@/lib/quete/xp";
import { textes } from "@/textes/fr";

import { CompteARebours } from "./CompteARebours";
import { VisiteQuete } from "./VisiteQuete";

const T = textes.quete;
const S = textes.quete.systeme;

type Reponses = { sommeil: boolean; jambes: boolean; douleur: boolean; temps: boolean };
const QUESTIONS = ["sommeil", "jambes", "douleur", "temps"] as const;

/** Pour chaque question, la réponse qui allège la quête. */
const REPONSE_QUI_ALLEGE: Reponses = {
  sommeil: false,
  jambes: false,
  douleur: true,
  temps: false,
};

/**
 * La quête du jour, à cocher (D79). Tout se passe dans le téléphone : cocher,
 * répondre à la checklist, choisir un défi n'attend jamais le réseau. Seule la
 * validation part au serveur, avec les numéros cochés.
 *
 * Les réponses à la checklist ne sont JAMAIS envoyées : elles choisissent une
 * des variantes que le serveur a préparées, et rien d'autre (pas de donnée de santé).
 */
export function QueteInteractive({
  variantes,
  palier,
  serieApresValidation,
  action,
  identifiant,
  base,
  cleCourses,
  jour,
}: {
  variantes: Record<string, QueteAffichee>;
  /** Pour annoncer l'XP avant de valider, avec la même formule que le serveur. */
  palier: number;
  serieApresValidation: number;
  action: (formulaire: FormData) => Promise<void>;
  /** Créé par le téléphone (TRD §5) : un second envoi ne crée pas une seconde journée. */
  identifiant: string;
  /** `/quete` ou `/demo/quete` : le bouton « Lancer la course » y mène (D131). */
  base: string;
  /** Les courses du joueur dans son téléphone : un footing réussi se coche seul. */
  cleCourses: string;
  jour: string;
}) {
  const [reponses, setReponses] = useState<Reponses>({
    sommeil: true,
    jambes: true,
    douleur: false,
    temps: true,
  });
  const [faits, setFaits] = useState<ReadonlySet<number>>(new Set());
  // Un footing réussi au GPS aujourd'hui (D131) se coche seul ; le joueur peut le décocher.
  const [decoches, setDecoches] = useState<ReadonlySet<number>>(new Set());
  const courses = useSyncExternalStore(
    abonnerCourses,
    () => lireCourses(cleCourses),
    lireCoursesServeur
  );
  const coche = useCallback(
    (numero: number) =>
      footingReussi(courses, jour, numero) ? !decoches.has(numero) : faits.has(numero),
    [courses, jour, decoches, faits]
  );
  const [defis, setDefis] = useState<ReadonlySet<DefiBonus>>(new Set());
  // La visite guidée (D126) : à la première ouverture, puis par le bouton (i).
  const visiteFaite = useSyncExternalStore(abonnerVisite, visiteVue, visiteVueServeur);
  const [relancee, setRelancee] = useState(false);
  const visiteOuverte = !visiteFaite || relancee;
  const fermerVisite = useCallback(() => {
    noterVisiteVue();
    setRelancee(false);
  }, []);

  const cle = `${reponses.sommeil ? "0" : "1"}${reponses.jambes ? "0" : "1"}${reponses.temps ? "0" : "1"}`;
  const quete = variantes[cle] ?? variantes["000"];
  const lignes = useMemo(() => quete?.blocs.flatMap((bloc) => bloc.lignes) ?? [], [quete]);
  const tousFaits = lignes.length > 0 && lignes.every((ligne) => coche(ligne.numero));
  const xp = calculerXp(
    lignes.reduce((total, ligne) => total + ligne.xp, 0),
    palier,
    serieApresValidation,
    [...defis]
  );

  if (quete === undefined) return null;

  function basculer(numero: number) {
    if (footingReussi(courses, jour, numero)) {
      setDecoches((avant) => {
        const apres = new Set(avant);
        if (apres.has(numero)) apres.delete(numero);
        else apres.add(numero);
        return apres;
      });
      return;
    }
    setFaits((avant) => {
      const apres = new Set(avant);
      if (apres.has(numero)) apres.delete(numero);
      else apres.add(numero);
      return apres;
    });
  }

  function basculerDefi(defi: DefiBonus) {
    setDefis((avant) => {
      const apres = new Set(avant);
      if (apres.has(defi)) apres.delete(defi);
      else apres.add(defi);
      return apres;
    });
  }

  const premiere = lignes[0]?.numero;
  const reste = lignes.filter((ligne) => !coche(ligne.numero)).length;
  const faitsDuJour = lignes.length - reste;

  return (
    <>
      <div
        className="quete-cartes"
        data-visite="cartes"
        role="group"
        aria-label={S.cartes}
        data-test="cartes-quete"
      >
        <div className="quete-carte" data-visite="carte" data-test="carte-jour">
          <Points actif={0} />
          <span className="min-w-0 flex-1">
            <span className="quete-carte-titre">{S.carteJour}</span>
            <span className="quete-carte-sous" data-test="restants">
              {S.restants(reste)} <KpiInfo id="quete.avancement" />
            </span>
          </span>
          <Anneau
            faits={faitsDuJour}
            total={lignes.length}
            libelle={S.avancement(faitsDuJour, lignes.length)}
            repere="anneau"
            dataTest="anneau-jour"
          />
        </div>
        <div className="quete-carte" data-test="carte-bonus">
          <Points actif={1} />
          <span className="min-w-0 flex-1">
            <span className="quete-carte-titre">{S.carteBonus}</span>
            <span className="quete-carte-sous">
              {S.bonusFaits(defis.size)} <KpiInfo id="quete.bonus" />
            </span>
          </span>
          <Anneau
            faits={defis.size}
            total={DEFIS_BONUS.length}
            libelle={S.avancementBonus(defis.size, DEFIS_BONUS.length)}
            dataTest="anneau-bonus"
          />
        </div>
      </div>

      <section className="panneau mt-4" data-test="checklist">
        <TitrePanneau icone={ListChecks}>{T.checklistTitre}</TitrePanneau>
        <p className="mt-1 text-xs text-secondaire">{T.checklistAide}</p>
        <ul className="mt-3 space-y-2">
          {QUESTIONS.map((question) => {
            const allege = reponses[question] === REPONSE_QUI_ALLEGE[question];
            return (
              <li key={question} className="verre p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-texte">{T.checklist[question]}</span>
                  <span className="segments grid shrink-0 grid-cols-2 gap-1 verre p-1">
                    {[true, false].map((valeur) => (
                      <button
                        key={String(valeur)}
                        type="button"
                        className="bouton-reglage min-h-9 px-3 text-xs"
                        aria-pressed={reponses[question] === valeur}
                        data-test={`checklist-${question}-${valeur ? "oui" : "non"}`}
                        onClick={() =>
                          setReponses((avant) => ({ ...avant, [question]: valeur }))
                        }
                      >
                        {valeur ? T.oui : T.non}
                      </button>
                    ))}
                  </span>
                </div>
                {allege ? (
                  <p
                    className="mt-2 text-xs text-incertain"
                    data-test={`allegement-${question}`}
                  >
                    {T.checklistSi[question]}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[0.7rem] text-secondaire">{T.checklistPrive}</p>
      </section>

      <form action={action} className="mt-4 space-y-4" data-test="formulaire-quete">
        <input type="hidden" name="id" value={identifiant} />
        <section className="fenetre-systeme" id="fenetre-jour" data-test="quete-du-jour">
          <div className="fenetre-entete">
            <button
              type="button"
              className="fenetre-info"
              aria-label={S.expliquer}
              data-test="relancer-visite"
              onClick={() => setRelancee(true)}
            >
              <InfoIcon className="size-6" aria-hidden="true" />
            </button>
            <h2 className="fenetre-titre">{S.titreJour}</h2>
          </div>
          <p className="fenetre-sous-titre">{S.sousTitreJour}</p>
          <p className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm text-texte/85">
            <span data-test="dominante">{quete.dominante}</span>
            <span className="pastille-verte text-xs" data-test="duree-quete">
              {quete.duree}
            </span>
          </p>
          {quete.semaineAllegee ? (
            <p className="mt-2 text-center text-xs text-cyan" data-test="semaine-allegee">
              {T.semaineAllegee}
            </p>
          ) : null}
          {quete.reprise ? (
            <p className="mt-2 text-center text-xs text-incertain" data-test="reprise-active">
              {T.repriseActive}
            </p>
          ) : null}

          <h3 className="fenetre-objectifs">{S.objectifs}</h3>
          <p className="mb-3 text-xs text-secondaire" data-test="echauffement">
            {T.echauffement}
          </p>
          <ol className="space-y-3" data-visite="objectifs">
            {quete.blocs.map((bloc, index) => (
              <li key={bloc.cle} data-test={`bloc-${bloc.cle}`}>
                <p className="objectif-bloc">
                  {index + 1} · {bloc.titre}
                </p>
                <ul className="mt-1">
                  {bloc.lignes.map((ligne) => {
                    const fait = coche(ligne.numero);
                    const objectif = ligne.objectif;
                    return (
                      <li key={ligne.numero}>
                        <label
                          className="objectif"
                          data-fait={fait ? "oui" : undefined}
                          data-visite={ligne.numero === premiere ? "objectif" : undefined}
                          data-test="ligne-quete"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="objectif-nom">{ligne.nom}</span>
                            <span className="objectif-detail">
                              {S.numero(ligne.numero)} · {ligne.series}
                            </span>
                          </span>
                          <span className="objectif-volume">[{ligne.volume}]</span>
                          <input
                            type="checkbox"
                            name="exercice"
                            value={ligne.numero}
                            checked={fait}
                            onChange={() => basculer(ligne.numero)}
                            className="case-systeme"
                            aria-label={`${T.coche} : ${ligne.nom}`}
                          />
                        </label>
                        {objectif === undefined ? null : (
                          // Une page entière, pas `<Link>` : la position n'est ouverte
                          // qu'à la page de la course (D131, `next.config.ts`).
                          <a
                            href={adresseCourse(base, ligne.numero, objectif)}
                            className="bouton-secondaire mt-2 min-h-10 text-sm"
                            data-test="lancer-course"
                          >
                            <Coureur className="size-5" aria-hidden="true" />
                            {footingReussi(courses, jour, ligne.numero)
                              ? T.course.faite
                              : T.course.lancer}
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-center text-xs text-secondaire">{T.toutCocher}</p>

          <div className="quete-alerte" data-visite="decompte" data-test="alerte-minuit">
            <p>
              <span className="quete-alerte-mot">{S.attention}</span> {S.attentionRegle}
            </p>
            <CompteARebours libelle={S.decompte} />
            <p className="flex items-center justify-center gap-1 text-xs text-secondaire">
              {S.decompte} <KpiInfo id="quete.decompte" />
            </p>
          </div>
        </section>

        <section className="fenetre-systeme" id="fenetre-bonus" data-test="defis-bonus">
          <div className="fenetre-entete">
            <h2 className="fenetre-titre">{S.titreBonus}</h2>
          </div>
          <p className="fenetre-sous-titre">{S.sousTitreBonus}</p>
          <h3 className="fenetre-objectifs">{S.objectifs}</h3>
          <ul>
            {DEFIS_BONUS.map((defi) => (
              <li key={defi}>
                <label className="objectif" data-fait={defis.has(defi) ? "oui" : undefined}>
                  <span className="min-w-0 flex-1">
                    <span className="objectif-nom">{T.defis[defi].titre}</span>
                    <span className="objectif-detail">{T.defis[defi].detail}</span>
                  </span>
                  <span className="objectif-volume">
                    [+{XP_DEFIS[defi]} {T.xp}]
                  </span>
                  <input
                    type="checkbox"
                    name="defi"
                    value={defi}
                    checked={defis.has(defi)}
                    onChange={() => basculerDefi(defi)}
                    className="case-systeme"
                    aria-label={T.defis[defi].titre}
                    data-test={`defi-${defi}`}
                  />
                </label>
              </li>
            ))}
          </ul>
          <p className="quete-info">
            <span className="quete-info-mot">{S.info}</span> {S.infoBonus}
          </p>
        </section>

        <div className="panneau">
          <p className="flex items-baseline gap-2">
            <span
              className="shrink-0 font-titre text-3xl font-bold tracking-tight whitespace-nowrap text-accent"
              data-test="xp-a-gagner"
            >
              {xp} {T.xp}
            </span>
            <span className="text-xs text-texte/80">{T.xpAGagner}</span>
          </p>
          <div className="mt-3">
            {tousFaits ? (
              <BoutonEnvoi
                libelle={T.valider}
                libelleEnCours={T.validerEnCours}
                dataTest="valider-quete"
              />
            ) : (
              <button
                type="button"
                className="bouton-principal"
                disabled
                data-test="valider-quete"
              >
                <Check className="size-4" aria-hidden="true" />
                {T.validerIncomplet}
              </button>
            )}
          </div>
          {tousFaits ? (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-accent">
              <CircleCheckBig className="size-4" aria-hidden="true" />
              {T.toutCocher}
            </p>
          ) : null}
        </div>
      </form>
      {visiteOuverte ? <VisiteQuete fermer={fermerVisite} /> : null}
    </>
  );
}

/** Les points de la carte : un par carte de quête, celui de la carte allumé. */
function Points({ actif }: { actif: number }) {
  return (
    <span className="quete-points" aria-hidden="true">
      {[0, 1].map((rang) => (
        <span key={rang} data-actif={rang === actif ? "oui" : undefined} />
      ))}
    </span>
  );
}

/** L'anneau : il se remplit au fil des cases cochées et dit « faits / total », jamais un pourcentage. */
function Anneau({
  faits,
  total,
  libelle,
  repere,
  dataTest,
}: {
  faits: number;
  total: number;
  /** Ce que dit le lecteur d'écran. */
  libelle: string;
  repere?: string;
  dataTest: string;
}) {
  const rayon = 26;
  const tour = 2 * Math.PI * rayon;
  const part = total === 0 ? 0 : faits / total;
  return (
    <span
      className="quete-anneau"
      role="img"
      aria-label={libelle}
      data-visite={repere}
      data-test={dataTest}
    >
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r={rayon} className="quete-anneau-fond" />
        <circle
          cx="32"
          cy="32"
          r={rayon}
          className="quete-anneau-plein"
          strokeDasharray={tour}
          strokeDashoffset={tour * (1 - part)}
        />
      </svg>
      <span className="quete-anneau-texte">
        {faits}/{total}
      </span>
    </span>
  );
}

import { Camera, Footprints, HeartPulse, Lock, Scale, Sparkles, Trash2, Utensils } from "@/components/Pictos";
import Link from "next/link";
import { randomUUID } from "node:crypto";

import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { KpiInfo } from "@/components/KpiInfo";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterDate } from "@/lib/affichage";
import { formaterNombre } from "@/lib/metier";
import { ajouterJours } from "@/lib/quete/jours";
import {
  courbePoids,
  dernierPoids,
  historiqueRepas,
  imc,
  pasDuJour,
  totalDuJour,
} from "@/lib/sante/calculs";
import type { IssueSante, ResultatEstimation } from "@/lib/sante/operations";
import { type AccesSante, BORNES_SANTE, type DonneesSante } from "@/lib/sante/types";
import { textes } from "@/textes/fr";

import { CourbePoids } from "./CourbePoids";
import { PhotoRepas } from "./PhotoRepas";

const T = textes.sante;

type Action = (formulaire: FormData) => Promise<void>;

export type ActionsSante = {
  activer: Action;
  taille: Action;
  repas: Action;
  supprimerRepas: Action;
  poids: Action;
  pas: Action;
  effacer: Action;
  /** Donner ou retirer l'accord pour l'estimation par photo (D84). */
  accordPhoto: Action;
  /** Estimer les kcal d'une photo réduite (D84) : rend un résultat, sans rediriger. */
  estimer: (image: string) => Promise<ResultatEstimation>;
};

const ISSUES_EN_ERREUR: readonly string[] = [
  "sante-accord-manquant",
  "sante-pas-active",
  "sante-valeur-invalide",
  "sante-hors-fenetre",
  "sante-moins-de-15",
  "sante-sans-fiche",
];

function messageIssue(issue: string | undefined): { texte: string; erreur: boolean } | null {
  if (issue === undefined || !(issue in T.issues)) return null;
  return { texte: T.issues[issue as keyof typeof T.issues], erreur: ISSUES_EN_ERREUR.includes(issue) };
}

/**
 * L'onglet « Santé » de XI Quête (D83) : la nutrition (photo du repas, kcal,
 * total du jour, historique), le poids avec sa courbe et l'IMC, et le nombre
 * de pas du jour. Des données de santé : à lui seul, après son accord.
 */
export function OngletSante({
  donnees,
  aujourdhui,
  actions,
  base,
  tailleFiche,
  acces,
  estimationBranchee,
  saisirPas,
  issue,
}: {
  donnees: DonneesSante;
  aujourdhui: string;
  actions: ActionsSante;
  base: string;
  /** La taille notée sur la fiche joueur, pour préremplir l'activation. */
  tailleFiche: number | null;
  /** 15 ans ou plus, fiche reliée (D84) ; sinon l'onglet est fermé. */
  acces: AccesSante;
  /** La clé de l'IA est posée : la photo peut donner les kcal (D84). */
  estimationBranchee: boolean;
  /** Le petit formulaire des pas est ouvert. */
  saisirPas: boolean;
  issue: IssueSante | string | undefined;
}) {
  const message = messageIssue(issue);
  return (
    <div className="space-y-4" data-test="onglet-sante">
      {message === null ? null : (
        <p
          className={message.erreur ? "message-erreur" : "message-succes"}
          role={message.erreur ? "alert" : "status"}
          data-test="issue-sante"
        >
          {message.texte}
        </p>
      )}
      <p className="flex items-start gap-1.5 text-[0.7rem] text-secondaire" data-test="sante-privee">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {T.prive}
      </p>

      {acces !== "ouvert" ? (
        <>
          <Ferme acces={acces} />
          {donnees.profil === null ? null : <Effacer action={actions.effacer} />}
        </>
      ) : donnees.profil === null ? (
        <Activation action={actions.activer} tailleFiche={tailleFiche} />
      ) : (
        <>
          <Nutrition
            donnees={donnees}
            aujourdhui={aujourdhui}
            actions={actions}
            estimationBranchee={estimationBranchee}
          />
          <Poids
            donnees={donnees}
            tailleCm={donnees.profil.tailleCm}
            aujourdhui={aujourdhui}
            actions={actions}
            base={base}
            saisirPas={saisirPas}
          />
          <Effacer action={actions.effacer} />
        </>
      )}
    </div>
  );
}

/** L'onglet fermé (D84) : moins de 15 ans, ou fiche joueur pas reliée au compte. */
function Ferme({ acces }: { acces: Exclude<AccesSante, "ouvert"> }) {
  return (
    <section className="panneau" data-test="sante-fermee">
      <TitrePanneau icone={Lock}>{T.ferme.titre}</TitrePanneau>
      <p className="mt-2 text-sm text-texte/85">{T.ferme[acces]}</p>
    </section>
  );
}

/**
 * L'accord pour l'estimation par photo (D84) : la photo part chez Anthropic,
 * hors Union européenne. Un second accord, à part de celui du suivi.
 */
function AccordPhoto({ action }: { action: Action }) {
  const A = T.nutrition.accordPhoto;
  return (
    <div className="verre mt-4 p-3" data-test="accord-photo">
      <p className="flex items-center gap-2 text-sm font-bold text-texte">
        <Sparkles className="size-4 text-accent" aria-hidden="true" />
        {A.titre}
      </p>
      <p className="mt-2 text-xs text-texte/85">{A.texte}</p>
      <p className="mt-2 text-xs text-texte/85">{A.envoi}</p>
      <form action={action} className="mt-3 space-y-3">
        <input type="hidden" name="photo" value="accepter" />
        <label className="flex items-start gap-3 text-xs text-texte">
          <input
            type="checkbox"
            name="accord"
            value="oui"
            required
            className="mt-0.5 size-5 shrink-0 accent-accent"
            data-test="case-accord-photo"
          />
          <span>{A.case}</span>
        </label>
        <BoutonEnvoi libelle={A.bouton} libelleEnCours={T.enCours} dataTest="activer-estimation" />
      </form>
    </div>
  );
}

function Activation({ action, tailleFiche }: { action: Action; tailleFiche: number | null }) {
  const [min, max] = BORNES_SANTE.taille;
  return (
    <section className="panneau" data-test="activer-sante">
      <TitrePanneau icone={HeartPulse}>{T.activer.titre}</TitrePanneau>
      <p className="mt-2 text-sm text-texte/85">{T.activer.texte}</p>
      <form action={action} className="mt-4 space-y-3">
        <div>
          <label className="etiquette" htmlFor="taille-activation">
            {T.activer.taille}
          </label>
          <input
            id="taille-activation"
            name="taille"
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            defaultValue={tailleFiche ?? undefined}
            className="champ"
            data-test="taille-activation"
          />
          <p className="mt-1 text-[0.7rem] text-secondaire">{T.activer.tailleAide}</p>
        </div>
        <label className="verre flex items-start gap-3 p-3 text-sm text-texte">
          <input
            type="checkbox"
            name="accord"
            value="oui"
            required
            className="mt-0.5 size-5 shrink-0 accent-accent"
            data-test="accord-sante"
          />
          <span>{T.activer.accord}</span>
        </label>
        <BoutonEnvoi libelle={T.activer.bouton} libelleEnCours={T.enCours} dataTest="activer" />
      </form>
    </section>
  );
}

function libelleJour(jour: string, aujourdhui: string): string {
  if (jour === aujourdhui) return T.nutrition.aujourdhuiOption;
  if (jour === ajouterJours(aujourdhui, -1)) return T.nutrition.hierOption;
  return formaterDate(jour);
}

function Nutrition({
  donnees,
  aujourdhui,
  actions,
  estimationBranchee,
}: {
  donnees: DonneesSante;
  aujourdhui: string;
  actions: ActionsSante;
  estimationBranchee: boolean;
}) {
  const accordPhoto = donnees.profil?.photoIaLe != null;
  const mode = !estimationBranchee ? "non-branchee" : accordPhoto ? "estimation" : "sans-accord";
  const N = T.nutrition;
  const total = totalDuJour(donnees.repas, aujourdhui);
  const nombre = donnees.repas.filter((repas) => repas.jour === aujourdhui).length;
  const historique = historiqueRepas(donnees.repas).slice(0, 14);

  return (
    <section className="panneau" data-test="nutrition">
      <TitrePanneau icone={Utensils}>{N.titre}</TitrePanneau>

      <div className="verre mt-3 flex items-baseline justify-between gap-3 p-3" data-test="total-du-jour">
        <span className="text-sm text-texte/85">
          {N.aujourdhui}
          <KpiInfo id="sante.kcalJour" />
        </span>
        <span className="text-right">
          <span className="font-titre text-3xl font-bold tracking-tight text-accent tabular-nums" data-test="kcal-du-jour">
            {formaterNombre(total)}
          </span>{" "}
          <span className="text-sm text-texte/70">{N.kcal}</span>
          <span className="block text-[0.7rem] text-secondaire">{N.repasDuJour(nombre)}</span>
        </span>
      </div>

      {mode === "sans-accord" ? <AccordPhoto action={actions.accordPhoto} /> : null}

      <h3 className="mt-5 text-sm font-bold text-texte">{N.ajouterTitre}</h3>
      {/* Un formulaire neuf après chaque repas (la clé change) : photo, champs et identifiant
          repartent de zéro. L'identifiant, créé ici, rend un double envoi inoffensif (TRD §5). */}
      <form
        key={`repas-${donnees.repas.length}`}
        action={actions.repas}
        className="mt-2 space-y-3"
        data-test="formulaire-repas"
      >
        <input type="hidden" name="id" value={randomUUID()} />
        <PhotoRepas estimer={mode === "estimation" ? actions.estimer : null} mode={mode} />
        <div>
          <label className="etiquette" htmlFor="jour-repas">
            {N.jour}
          </label>
          <select id="jour-repas" name="jour" className="champ" defaultValue={aujourdhui} data-test="jour-repas">
            <option value={aujourdhui}>{N.aujourdhuiOption}</option>
            <option value={ajouterJours(aujourdhui, -1)}>{N.hierOption}</option>
          </select>
        </div>
        <BoutonEnvoi libelle={N.ajouter} libelleEnCours={T.enCours} dataTest="ajouter-repas" />
      </form>
      {accordPhoto ? (
        <form action={actions.accordPhoto} className="mt-2 text-right">
          <input type="hidden" name="photo" value="retirer" />
          <button
            type="submit"
            className="text-[0.7rem] text-secondaire underline underline-offset-4"
            data-test="retirer-accord-photo"
          >
            {N.accordPhoto.retirer}
          </button>
        </form>
      ) : null}

      <h3 className="mt-6 text-sm font-bold text-texte">{N.historique}</h3>
      {historique.length === 0 ? (
        <p className="mt-2 text-sm text-secondaire" data-test="historique-vide">
          {N.historiqueVide}
        </p>
      ) : (
        <ol className="mt-2 space-y-2" data-test="historique-repas">
          {historique.map((journee) => (
            <li key={journee.jour} className="verre p-3" data-test="jour-historique">
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold text-texte">{libelleJour(journee.jour, aujourdhui)}</span>
                <span className="text-sm font-bold text-accent tabular-nums" data-test="total-historique">
                  {formaterNombre(journee.total)} {N.kcal}
                </span>
              </p>
              <ul className="mt-2 space-y-1">
                {journee.repas.map((repas) => {
                  const libelle = repas.libelle === "" ? N.sansLibelle : repas.libelle;
                  return (
                    <li key={repas.id} className="flex items-center gap-2 text-xs text-texte/85" data-test="repas">
                      {repas.source === "photo" ? (
                        <Camera className="size-3.5 shrink-0 text-accent" aria-label={N.avecPhoto} />
                      ) : (
                        <span className="size-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span className="min-w-0 flex-1 break-words">{libelle}</span>
                      <span className="tabular-nums">
                        {formaterNombre(repas.kcal)} {N.kcal}
                      </span>
                      <form action={actions.supprimerRepas}>
                        <input type="hidden" name="id" value={repas.id} />
                        <button
                          type="submit"
                          className="-my-2 -mr-2 flex size-11 items-center justify-center rounded-full text-texte/60 hover:text-erreur"
                          aria-label={N.supprimerRepas(libelle)}
                          data-test="supprimer-repas"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </form>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Poids({
  donnees,
  tailleCm,
  aujourdhui,
  actions,
  base,
  saisirPas,
}: {
  donnees: DonneesSante;
  tailleCm: number | null;
  aujourdhui: string;
  actions: ActionsSante;
  base: string;
  saisirPas: boolean;
}) {
  const P = T.poids;
  const dernier = dernierPoids(donnees.poids);
  const imcActuel = dernier === null ? null : imc(dernier.poidsKg, tailleCm);
  const points = courbePoids(donnees.poids, tailleCm);
  const pas = pasDuJour(donnees.pas, aujourdhui);
  const [minPas, maxPas] = BORNES_SANTE.pas;
  const [minTaille, maxTaille] = BORNES_SANTE.taille;
  const lienSante = `${base}?onglet=sante`;

  return (
    <section className="panneau" data-test="poids">
      <TitrePanneau icone={Scale}>{P.titre}</TitrePanneau>

      <div className="mt-3 grid grid-cols-[1fr_6.5rem] items-stretch gap-3">
        <form action={actions.poids} className="flex flex-col justify-end gap-2" data-test="formulaire-poids">
          <label className="etiquette" htmlFor="poids-du-jour">
            {P.monPoids}
          </label>
          <input
            id="poids-du-jour"
            name="poids"
            inputMode="decimal"
            pattern="[0-9]+([,.][0-9])?"
            placeholder={P.exemple}
            required
            className="champ"
            data-test="poids-du-jour"
          />
          <BoutonEnvoi libelle={P.enregistrer} libelleEnCours={T.enCours} dataTest="enregistrer-poids" />
        </form>

        {/* Le petit bouton « Nombre de pas », à côté : le nombre du jour dessus. */}
        <Link
          href={saisirPas ? lienSante : `${lienSante}&saisir=pas`}
          scroll={false}
          className="verre flex flex-col items-center justify-center gap-1 p-2 text-center"
          aria-expanded={saisirPas}
          data-test="bouton-pas"
        >
          <Footprints className="size-5 text-accent" aria-hidden="true" />
          <span className="text-[0.6875rem] leading-tight font-bold text-texte/80 uppercase">{T.pas.titre}</span>
          <span className="font-titre text-xl font-bold tracking-tight text-accent tabular-nums" data-test="pas-du-jour">
            {pas === null ? T.pas.nonSaisi : formaterNombre(pas)}
          </span>
          <span className="text-[0.6875rem] text-secondaire">{T.pas.aujourdhui}</span>
        </Link>
      </div>

      {saisirPas ? (
        <form action={actions.pas} className="verre mt-3 space-y-2 p-3" data-test="saisie-pas">
          <label className="etiquette" htmlFor="pas-saisis">
            {T.pas.saisir}
          </label>
          <input
            id="pas-saisis"
            name="pas"
            type="number"
            inputMode="numeric"
            min={minPas}
            max={maxPas}
            defaultValue={pas ?? undefined}
            required
            className="champ"
            data-test="pas-saisis"
          />
          <p className="text-[0.7rem] text-secondaire">
            {T.pas.aide}
            <KpiInfo id="sante.pas" />
          </p>
          <BoutonEnvoi libelle={T.pas.enregistrer} libelleEnCours={T.enCours} dataTest="enregistrer-pas" />
          <Link href={lienSante} scroll={false} className="-my-3 block py-3 text-center text-xs text-texte/70 underline underline-offset-4">
            {T.pas.fermer}
          </Link>
        </form>
      ) : null}

      {dernier === null ? (
        <p className="mt-4 text-sm text-secondaire" data-test="courbe-vide">
          {P.courbeVide}
        </p>
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-3" data-test="dernier-poids">
            <div className="verre p-3">
              <dt className="text-[0.7rem] text-secondaire">
                {P.dernier}
                <KpiInfo id="sante.poids" />
              </dt>
              <dd className="mt-1 text-lg font-bold text-texte tabular-nums">
                {formaterNombre(dernier.poidsKg, 1)} {P.kg}
              </dd>
            </div>
            <div className="verre p-3">
              <dt className="text-[0.7rem] text-secondaire">
                {P.imc}
                <KpiInfo id="sante.imc" />
              </dt>
              <dd className="mt-1 text-lg font-bold text-accent tabular-nums" data-test="imc-actuel">
                {imcActuel === null ? T.pas.nonSaisi : `${formaterNombre(imcActuel, 1)} ${P.uniteImc}`}
              </dd>
            </div>
          </dl>
          <CourbePoids points={points} />
        </>
      )}
      <p className="mt-2 text-[0.7rem] text-secondaire">{tailleCm === null ? P.sansTaille : P.imcAide}</p>

      <details className="mt-3" open={tailleCm === null}>
        <summary className="-my-3 cursor-pointer py-3 text-xs text-texte/80 underline underline-offset-4" data-test="changer-taille">
          {tailleCm === null ? P.donnerTaille : P.changerTaille(`${formaterNombre(tailleCm)} ${P.cm}`)}
        </summary>
        <form action={actions.taille} className="mt-2 flex items-end gap-2">
          <div className="flex-1">
            <label className="etiquette" htmlFor="taille-sante">
              {P.taille}
            </label>
            <input
              id="taille-sante"
              name="taille"
              type="number"
              inputMode="numeric"
              min={minTaille}
              max={maxTaille}
              defaultValue={tailleCm ?? undefined}
              className="champ"
              data-test="taille-sante"
            />
          </div>
          <BoutonEnvoi libelle={P.enregistrerTaille} libelleEnCours={T.enCours} dataTest="enregistrer-taille" />
        </form>
      </details>
    </section>
  );
}

function Effacer({ action }: { action: Action }) {
  return (
    <section className="panneau" data-test="effacer-sante">
      <details>
        <summary className="-my-3 cursor-pointer py-3 text-sm text-texte/80 underline underline-offset-4">
          {T.effacer.titre}
        </summary>
        <p className="mt-2 text-xs text-texte/80">{T.effacer.aide}</p>
        <form action={action} className="mt-3">
          <input type="hidden" name="confirmation" value="oui" />
          <button type="submit" className="bouton-secondaire w-full text-erreur" data-test="confirmer-effacer-sante">
            <Trash2 className="size-4" aria-hidden="true" />
            {T.effacer.confirmer}
          </button>
        </form>
      </details>
    </section>
  );
}

"use client";

import { Camera, HeartPulse, Lock, Moon, Scale, Smartphone, Sparkles, Trash2, Utensils, Droplet } from "@/components/Pictos";
import { useMemo, useState, useSyncExternalStore } from "react";

import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { KpiInfo } from "@/components/KpiInfo";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterDate } from "@/lib/affichage";
import { fabriquerExempleSante } from "@/lib/donnees/sante";
import { formaterNombre } from "@/lib/metier";
import { ajouterJours } from "@/lib/quete/jours";
import {
  courbePoids,
  dernierPoids,
  formaterDuree,
  historiqueRepas,
  historiqueSommeil,
  imc,
  totalDuJour,
  totalEauDuJour,
} from "@/lib/sante/calculs";
import type { ResultatAccordPhoto, ResultatEstimation } from "@/lib/sante/operations";
import * as tel from "@/lib/sante/telephone";
import { type AccesSante, BORNES_SANTE } from "@/lib/sante/types";
import { textes } from "@/textes/fr";

import { CourbePoids } from "./CourbePoids";
import { Eau, litres } from "./Eau";
import { PhotoRepas } from "./PhotoRepas";
import { Pouls } from "./Pouls";
import { Sommeil } from "./Sommeil";

const T = textes.sante;

type Section = "haut" | "nutrition" | "eau" | "sommeil" | "pouls" | "poids";
type Faire = (operation: (suivi: tel.SuiviSante) => tel.Resultat) => void;
type NoterAccord = (accord: boolean) => Promise<ResultatAccordPhoto>;

const ISSUES_EN_ERREUR: readonly tel.IssueTelephone[] = [
  "sante-accord-manquant",
  "sante-pas-active",
  "sante-valeur-invalide",
  "sante-hors-fenetre",
  "sante-eau-max",
  "sante-moins-de-15",
  "sante-sans-fiche",
  "sante-photo-a-redonner",
  "sante-photo-non-branchee",
  "sante-photo-fermee",
  "sante-photo-indisponible",
];

function Message({ issue, stockageOk }: { issue: tel.IssueTelephone; stockageOk: boolean }) {
  const erreur = ISSUES_EN_ERREUR.includes(issue);
  return (
    <div className="mt-3 space-y-2">
      <p className={erreur ? "message-erreur" : "message-succes"} role={erreur ? "alert" : "status"} data-test="issue-sante">
        {T.issues[issue]}
      </p>
      {stockageOk ? null : (
        <p className="message-attention text-xs" role="alert" data-test="stockage-refuse">
          {T.nutrition.stockagePlein}
        </p>
      )}
    </div>
  );
}

function nouvelId(): string {
  return crypto.randomUUID();
}

/**
 * Le module Santé (D83, D122, D124), page `/sante` : repas (photo, kcal), eau,
 * sommeil, pouls au doigt (D137), poids et IMC. Des données de santé, au joueur seul, après son
 * accord, GARDÉES DANS SON TÉLÉPHONE : rien ne part au serveur, sauf la photo
 * pour l'estimation, avec un second accord, jamais gardée (D84).
 */
export function OngletSante({
  compte,
  club,
  aujourdhui,
  tailleFiche,
  acces,
  estimer,
  noterAccord,
}: {
  /** Le compte et le club : la clé du suivi dans le téléphone. */
  compte: string;
  club: string;
  aujourdhui: string;
  /** La taille notée sur la fiche joueur, pour préremplir l'activation. */
  tailleFiche: number | null;
  /** 15 ans ou plus, fiche reliée (D84) ; sinon l'onglet est fermé. */
  acces: AccesSante;
  /** L'estimation par photo (D84), ou `null` quand elle n'est pas branchée. */
  estimer: ((image: string) => Promise<ResultatEstimation>) | null;
  /** Noter dans la base la date de l'accord photo (D123), ou `null` sans estimation. */
  noterAccord: NoterAccord | null;
}) {
  const cle = tel.cleSuivi(compte, club);
  // Le serveur ne sait rien du téléphone : `null` au premier rendu, puis la lecture.
  const suivi = useSyncExternalStore(
    tel.abonnerSuivi,
    () => tel.lireSuivi(cle, aujourdhui),
    () => null
  );
  const [retour, setRetour] = useState<{ issue: tel.IssueTelephone; section: Section } | null>(null);
  const [stockageOk, setStockageOk] = useState(true);
  const exemple = useMemo(() => fabriquerExempleSante(aujourdhui), [aujourdhui]);

  function pour(section: Section): Faire {
    return (operation) => {
      const actuel = tel.lireSuivi(cle, aujourdhui);
      const resultat = operation(actuel);
      if (resultat.suivi !== actuel) setStockageOk(tel.ecrireSuivi(cle, resultat.suivi));
      setRetour({ issue: resultat.issue, section });
    };
  }
  const message = (section: Section) =>
    retour !== null && retour.section === section ? <Message issue={retour.issue} stockageOk={stockageOk} /> : null;

  const enTete = (
    <div className="space-y-1.5">
      <p className="flex items-start gap-1.5 text-[0.7rem] text-secondaire" data-test="sante-privee">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {T.prive}
      </p>
      <p className="flex items-start gap-1.5 text-[0.7rem] text-secondaire" data-test="sante-telephone">
        <Smartphone className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {T.telephone}
      </p>
    </div>
  );

  if (suivi === null) {
    return (
      <div className="space-y-4" data-test="onglet-sante">
        {enTete}
        <p className="panneau etat-vide text-sm" data-test="sante-chargement">
          {T.chargement}
        </p>
      </div>
    );
  }

  if (acces !== "ouvert") {
    return (
      <div className="space-y-4" data-test="onglet-sante">
        {enTete}
        <section className="panneau" data-test="sante-fermee">
          <TitrePanneau icone={Lock}>{T.ferme.titre}</TitrePanneau>
          <p className="mt-2 text-sm text-texte/85">{T.ferme[acces]}</p>
        </section>
        {suivi.profil === null ? null : (
          <Effacer
            onEffacer={() => {
              retirerAccordEnBase(suivi, noterAccord);
              tel.effacerSuivi(cle);
            }}
          />
        )}
      </div>
    );
  }

  const vide =
    suivi.repas.length + suivi.poids.length + suivi.eau.length + suivi.nuits.length + suivi.pouls.length === 0;
  const maintenant = () => new Date().toISOString();

  return (
    <div className="space-y-4" data-test="onglet-sante">
      {enTete}
      {message("haut")}
      {vide ? <Explication exemple={exemple} aujourdhui={aujourdhui} /> : null}

      {suivi.profil === null ? (
        <Activation
          tailleFiche={tailleFiche}
          faire={pour("haut")}
          activer={(actuel, formulaire) => tel.activer(actuel, formulaire, acces, aujourdhui)}
        />
      ) : (
        <>
          <Nutrition
            suivi={suivi}
            aujourdhui={aujourdhui}
            faire={pour("nutrition")}
            message={message("nutrition")}
            estimer={estimer}
            noterAccord={noterAccord}
            maintenant={maintenant}
          />
          <Eau
            suivi={suivi}
            aujourdhui={aujourdhui}
            faire={pour("eau")}
            message={message("eau")}
            ajouter={(actuel, quantite) => tel.ajouterEau(actuel, quantite, aujourdhui, nouvelId(), maintenant())}
            retirer={(actuel) => tel.retirerDerniereEau(actuel, aujourdhui)}
            objectif={tel.changerObjectifEau}
          />
          <Sommeil
            suivi={suivi}
            aujourdhui={aujourdhui}
            faire={pour("sommeil")}
            message={message("sommeil")}
            enregistrer={(actuel, formulaire) => tel.enregistrerNuit(actuel, formulaire, aujourdhui, nouvelId())}
          />
          <Pouls
            suivi={suivi}
            faire={pour("pouls")}
            message={message("pouls")}
            enregistrer={(actuel, mesure) => tel.enregistrerPouls(actuel, mesure, aujourdhui, nouvelId(), maintenant())}
          />
          <Poids suivi={suivi} aujourdhui={aujourdhui} faire={pour("poids")} message={message("poids")} />
          <Effacer
            onEffacer={() => {
              retirerAccordEnBase(suivi, noterAccord);
              tel.effacerSuivi(cle);
              setRetour({ issue: "sante-efface", section: "haut" });
            }}
          />
        </>
      )}
    </div>
  );
}

/**
 * Le premier passage (D122) : à quoi sert l'onglet, quoi faire, et une semaine
 * d'EXEMPLE, marquée comme telle. Elle n'est jamais écrite dans le téléphone
 * et disparaît dès la première saisie.
 */
function Explication({ exemple, aujourdhui }: { exemple: tel.SuiviSante; aujourdhui: string }) {
  const E = T.explication;
  const X = T.exemple;
  const pesee = dernierPoids(exemple.poids);
  const nuit = historiqueSommeil(exemple.nuits, aujourdhui).find((ligne) => ligne.minutes !== null);
  const tuiles = [
    { id: "sante.kcalJour", icone: Utensils, titre: X.kcal, valeur: `${formaterNombre(totalDuJour(exemple.repas, aujourdhui))} ${T.nutrition.kcal}` },
    { id: "sante.eau", icone: Droplet, titre: X.eau, valeur: T.eau.surObjectif(litres(totalEauDuJour(exemple.eau, aujourdhui)), litres(exemple.profil?.objectifEauL ?? 2)) },
    { id: "sante.sommeil", icone: Moon, titre: X.nuit, valeur: nuit?.minutes == null ? T.nonSaisi : formaterDuree(nuit.minutes) },
    { id: "sante.poids", icone: Scale, titre: X.poids, valeur: pesee === null ? T.nonSaisi : `${formaterNombre(pesee.poidsKg, 1)} ${T.poids.kg}` },
  ] as const;
  return (
    <>
      <section className="panneau" data-test="sante-explication">
        <TitrePanneau icone={HeartPulse}>{E.titre}</TitrePanneau>
        <p className="mt-2 text-sm text-texte/85">{E.pourquoi}</p>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-texte/85">
          {E.quoiFaire.map((etape) => (
            <li key={etape}>{etape}</li>
          ))}
        </ol>
      </section>
      <section className="panneau" data-test="sante-exemple" aria-label={X.titre}>
        <div className="flex items-center justify-between gap-3">
          <TitrePanneau icone={Sparkles}>{X.titre}</TitrePanneau>
          <span className="pastille shrink-0" data-test="badge-exemple">
            {X.badge}
          </span>
        </div>
        <p className="mt-2 text-xs text-secondaire">{E.exemple}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2">
          {tuiles.map((tuile) => (
            <div key={tuile.titre} className="verre p-3">
              <dt className="flex items-center gap-1.5 text-[0.7rem] text-secondaire">
                <tuile.icone className="size-3.5" aria-hidden="true" />
                {tuile.titre}
                <KpiInfo id={tuile.id} />
              </dt>
              <dd className="mt-1 text-sm font-bold text-texte tabular-nums">{tuile.valeur}</dd>
            </div>
          ))}
        </dl>
        <CourbePoids points={courbePoids(exemple.poids, exemple.profil?.tailleCm ?? null)} />
      </section>
    </>
  );
}

function Activation({
  tailleFiche,
  faire,
  activer,
}: {
  tailleFiche: number | null;
  faire: Faire;
  activer: (suivi: tel.SuiviSante, formulaire: FormData) => tel.Resultat;
}) {
  const [min, max] = BORNES_SANTE.taille;
  return (
    <section className="panneau" data-test="activer-sante">
      <TitrePanneau icone={HeartPulse}>{T.activer.titre}</TitrePanneau>
      <p className="mt-2 text-sm text-texte/85">{T.activer.texte}</p>
      <form action={(formulaire) => faire((actuel) => activer(actuel, formulaire))} className="mt-4 space-y-3">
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

/**
 * Tout effacer retire aussi l'accord photo dans la base (D123). Sans attendre :
 * l'effacement du téléphone ne dépend pas du réseau ; sans accord dans le
 * téléphone, aucune photo ne part, et l'accord de la base tombe de lui-même
 * après 12 mois.
 */
function retirerAccordEnBase(suivi: tel.SuiviSante, noterAccord: NoterAccord | null) {
  if (noterAccord === null || suivi.profil?.photoIaLe == null) return;
  void noterAccord(false).catch(() => undefined);
}

/** Le message quand la base n'a pas noté l'accord (D123). */
function issueAccord(etat: Exclude<ResultatAccordPhoto["etat"], "note">): tel.IssueTelephone {
  if (etat === "non-branchee") return "sante-photo-non-branchee";
  if (etat === "ferme") return "sante-photo-fermee";
  return "sante-photo-indisponible";
}

async function noterSansPanne(noterAccord: NoterAccord | null, accord: boolean): Promise<ResultatAccordPhoto> {
  if (noterAccord === null) return { etat: "non-branchee" };
  return noterAccord(accord).catch(() => ({ etat: "indisponible" as const }));
}

/**
 * L'accord pour l'estimation par photo (D84) : la photo part chez Anthropic,
 * hors Union européenne. Un second accord, à part de celui du suivi. La base
 * en note la date d'abord (D123) ; le téléphone ne le garde qu'ensuite.
 */
function AccordPhoto({ faire, noterAccord }: { faire: Faire; noterAccord: NoterAccord | null }) {
  const A = T.nutrition.accordPhoto;
  async function accepter(formulaire: FormData) {
    if (formulaire.get("accord") !== "oui") {
      faire((actuel) => tel.changerAccordPhoto(actuel, formulaire, ""));
      return;
    }
    const resultat = await noterSansPanne(noterAccord, true);
    if (resultat.etat === "note") {
      faire((actuel) => tel.changerAccordPhoto(actuel, formulaire, resultat.le));
    } else {
      faire((actuel) => ({ suivi: actuel, issue: issueAccord(resultat.etat) }));
    }
  }
  return (
    <div className="verre mt-4 p-3" data-test="accord-photo">
      <p className="flex items-center gap-2 text-sm font-bold text-texte">
        <Sparkles className="size-4 text-accent" aria-hidden="true" />
        {A.titre}
      </p>
      <p className="mt-2 text-xs text-texte/85">{A.texte}</p>
      <p className="mt-2 text-xs text-texte/85">{A.envoi}</p>
      <p className="mt-2 text-xs text-texte/85">{A.preuve}</p>
      <form action={accepter} className="mt-3 space-y-3">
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

function libelleJour(jour: string, aujourdhui: string): string {
  if (jour === aujourdhui) return T.nutrition.aujourdhuiOption;
  if (jour === ajouterJours(aujourdhui, -1)) return T.nutrition.hierOption;
  return formaterDate(jour);
}

function Nutrition({
  suivi,
  aujourdhui,
  faire,
  message,
  estimer,
  noterAccord,
  maintenant,
}: {
  suivi: tel.SuiviSante;
  aujourdhui: string;
  faire: Faire;
  message: React.ReactNode;
  estimer: ((image: string) => Promise<ResultatEstimation>) | null;
  noterAccord: NoterAccord | null;
  maintenant: () => string;
}) {
  const accordPhoto = suivi.profil?.photoIaLe != null;
  const mode = estimer === null ? "non-branchee" : accordPhoto ? "estimation" : "sans-accord";
  const N = T.nutrition;
  const total = totalDuJour(suivi.repas, aujourdhui);
  const nombre = suivi.repas.filter((repas) => repas.jour === aujourdhui).length;
  const historique = historiqueRepas(suivi.repas).slice(0, 14);
  // La base ne connaît pas (ou plus) l'accord (D123) : le téléphone l'oublie.
  const estimerAvecAccord =
    estimer === null
      ? null
      : async (image: string) => {
          const resultat = await estimer(image);
          if (resultat.etat === "sans-accord") faire(tel.oublierAccordPhoto);
          return resultat;
        };

  return (
    <section className="panneau" data-test="nutrition">
      <TitrePanneau icone={Utensils}>{N.titre}</TitrePanneau>
      {message}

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

      {mode === "sans-accord" ? <AccordPhoto faire={faire} noterAccord={noterAccord} /> : null}

      <h3 className="mt-5 text-sm font-bold text-texte">{N.ajouterTitre}</h3>
      {/* Un formulaire neuf après chaque repas (la clé change) : photo et champs repartent de zéro. */}
      <form
        key={`repas-${suivi.repas.length}`}
        action={(formulaire) =>
          faire((actuel) => tel.ajouterRepas(actuel, formulaire, aujourdhui, nouvelId(), maintenant()))
        }
        className="mt-2 space-y-3"
        data-test="formulaire-repas"
      >
        <PhotoRepas estimer={mode === "estimation" ? estimerAvecAccord : null} mode={mode} />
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
        <form
          action={async (formulaire) => {
            // Le retrait est noté dans la base d'abord (D123) ; une panne ne
            // change rien, le joueur réessaie (sans réseau, aucune photo ne part).
            const resultat = await noterSansPanne(noterAccord, false);
            if (resultat.etat === "indisponible") {
              faire((actuel) => ({ suivi: actuel, issue: "sante-photo-indisponible" }));
            } else {
              faire((actuel) => tel.changerAccordPhoto(actuel, formulaire, maintenant()));
            }
          }}
          className="mt-2 text-right"
        >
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
                      <button
                        type="button"
                        onClick={() => faire((actuel) => tel.supprimerRepas(actuel, repas.id))}
                        className="-my-2 -mr-2 flex size-11 items-center justify-center rounded-full text-texte/60 hover:text-erreur"
                        aria-label={N.supprimerRepas(libelle)}
                        data-test="supprimer-repas"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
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
  suivi,
  aujourdhui,
  faire,
  message,
}: {
  suivi: tel.SuiviSante;
  aujourdhui: string;
  faire: Faire;
  message: React.ReactNode;
}) {
  const P = T.poids;
  const tailleCm = suivi.profil?.tailleCm ?? null;
  const dernier = dernierPoids(suivi.poids);
  const imcActuel = dernier === null ? null : imc(dernier.poidsKg, tailleCm);
  const points = courbePoids(suivi.poids, tailleCm);
  const [minTaille, maxTaille] = BORNES_SANTE.taille;

  return (
    <section className="panneau" data-test="poids">
      <TitrePanneau icone={Scale}>{P.titre}</TitrePanneau>
      {message}

      <form
        key={`poids-${suivi.poids.length}-${dernier?.id ?? ""}`}
        action={(formulaire) => faire((actuel) => tel.enregistrerPoids(actuel, formulaire, aujourdhui, nouvelId()))}
        className="mt-3 space-y-2"
        data-test="formulaire-poids"
      >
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
        <BoutonEnvoi libelle={P.enregistrer} libelleEnCours={T.enCours} dataTest="enregistrer-poids" secondaire />
      </form>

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
                {imcActuel === null ? T.nonSaisi : `${formaterNombre(imcActuel, 1)} ${P.uniteImc}`}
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
        <form
          action={(formulaire) => faire((actuel) => tel.changerTaille(actuel, formulaire))}
          className="mt-2 flex items-end gap-2"
        >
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
          <BoutonEnvoi libelle={P.enregistrerTaille} libelleEnCours={T.enCours} dataTest="enregistrer-taille" secondaire />
        </form>
      </details>
    </section>
  );
}

function Effacer({ onEffacer }: { onEffacer: () => void }) {
  return (
    <section className="panneau" data-test="effacer-sante">
      <details>
        <summary className="-my-3 cursor-pointer py-3 text-sm text-texte/80 underline underline-offset-4">
          {T.effacer.titre}
        </summary>
        <p className="mt-2 text-xs text-texte/80">{T.effacer.aide}</p>
        <button
          type="button"
          onClick={onEffacer}
          className="bouton-secondaire mt-3 w-full text-erreur"
          data-test="confirmer-effacer-sante"
        >
          <Trash2 className="size-4" aria-hidden="true" />
          {T.effacer.confirmer}
        </button>
      </details>
    </section>
  );
}

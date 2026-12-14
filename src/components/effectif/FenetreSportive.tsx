"use client";

import { Suspense, use, useCallback, useEffect, useRef, useState, useTransition } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { formaterDate } from "@/lib/affichage";
import type { EvenementComportement } from "@/lib/comportement/types";
import { sauverNotes, sauverRole } from "@/lib/effectif/actions";
import type { JoueurEffectif } from "@/lib/effectif/depot";
import { ageCalcule } from "@/lib/effectif/fiche";
import {
  OBJECTIFS,
  QUALITES_CARTE,
  QUALITES_GARDIEN,
  STYLES_JEU,
  type Attribut,
  type Objectif,
  type StyleJeu,
} from "@/lib/effectif/types";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { empilerEchap } from "@/lib/interface/echap";
import { noterOuverture, type ApercuJoueur } from "@/lib/joueurs/apercu";
import { drapeau, nomDuPays } from "@/lib/joueurs/pays";
import { formaterNombre } from "@/lib/metier";
import { messageErreurBase } from "@/lib/messages";
import { textes } from "@/textes/fr";

import { KpiInfo } from "../KpiInfo";
import { Portrait } from "../PortraitJoueur";
import {
  ArrowLeftRight, ChartColumn, ChevronRight, ClipboardList, Shirt, Target, UserRound, X, type Icone,
} from "@/components/Pictos";

import { PanneauEvenements } from "./PanneauEvenements";

import {
  IconeDisponibilite, IconeForme, IconeMoral, ListeMesures, NoteGenerale, Options,
} from "./Indicateurs";

const DUREE = 220;

/**
 * La pop-up sportive (capture 2). Tout ce qu'elle montre vient de la base :
 * notes saisies par le staff (D67), état observé (D69), mesures du centre
 * d'évaluation. Une donnée absente se lit « non renseigné » ou « non évalué »,
 * jamais un zéro.
 *
 * Elle s'ouvre instantanément avec ce que la page connaît déjà ; seules les
 * mesures du centre d'évaluation sont demandées à l'ouverture.
 */
export function FenetreSportive({
  joueur,
  apercu,
  posteAffiche,
  titulaire,
  capitaine,
  modifiable,
  onFermer,
  onRemplacer,
  onCapitaine,
  onFiche,
  evenements = null,
}: {
  joueur: JoueurEffectif;
  /**
   * Les événements de comportement du joueur (D100), pour son staff ; `null` :
   * pas de bouton (un joueur, ou la migration 0024 pas jouée).
   */
  evenements?: readonly EvenementComportement[] | null;
  /** Les mesures du centre d'évaluation, demandées dès le toucher de la carte. */
  apercu: Promise<ApercuJoueur | null>;
  posteAffiche: string | null;
  titulaire: boolean;
  capitaine: boolean;
  modifiable: boolean;
  onFermer: () => void;
  onRemplacer: () => void;
  onCapitaine: (nommer: boolean) => void;
  onFiche: () => void;
}) {
  const [etat, setEtat] = useState<"entree" | "ouvert" | "sortie">("entree");
  const [editionRole, setEditionRole] = useState(false);
  const [voirEvenements, setVoirEvenements] = useState(false);
  const evenementsOuverts = useRef(false);
  useEffect(() => {
    evenementsOuverts.current = voirEvenements;
  }, [voirEvenements]);
  const boutonEvenements = useRef<HTMLButtonElement>(null);

  const fermer = useRef<HTMLButtonElement>(null);
  const enSortie = useRef(false);
  const titreId = `fenetre-sportive-${joueur.id}`;

  const refermer = useCallback(() => {
    if (enSortie.current) return;
    enSortie.current = true;
    setEtat("sortie");
    const reduire = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(onFermer, reduire ? 0 : DUREE);
  }, [onFermer]);

  useEffect(() => {
    void noterOuverture(joueur.id).catch(() => undefined);
    const image = requestAnimationFrame(() => requestAnimationFrame(() => setEtat("ouvert")));
    const precedent = document.activeElement as HTMLElement | null;
    fermer.current?.focus({ preventScroll: true });
    const ecran = document.querySelector<HTMLElement>(".appareil-ecran");
    const avant = { page: document.body.style.overflow, ecran: ecran?.style.overflow ?? "" };
    document.body.style.overflow = "hidden";
    if (ecran !== null) ecran.style.overflow = "hidden";
    // Échap referme d'abord une bulle ⓘ ouverte (couche du dessus, `empilerEchap`),
    // puis le panneau « Événements », puis la carte.
    const retirerEchap = empilerEchap(() => {
      if (evenementsOuverts.current) {
        setVoirEvenements(false);
        boutonEvenements.current?.focus({ preventScroll: true });
        return;
      }
      refermer();
    });
    return () => {
      cancelAnimationFrame(image);
      retirerEchap();
      document.body.style.overflow = avant.page;
      if (ecran !== null) ecran.style.overflow = avant.ecran;
      precedent?.focus({ preventScroll: true });
    };
  }, [joueur.id, refermer]);

  const aujourdhui = aujourdhuiAParis();
  const age = ageCalcule(joueur.dateNaissance, aujourdhui);
  const gardien = joueur.postes[0] === "gardien";
  const pays = joueur.nationalite;

  return (
    <div className="fenetre-joueur" data-etat={etat} data-test="fenetre-joueur">
      <div className="fenetre-joueur-voile" aria-hidden onClick={refermer} data-test="voile-fenetre" />
      <div role="dialog" aria-modal="true" aria-labelledby={titreId} className="fenetre-joueur-panneau fenetre-sportive">
        <div className="fenetre-joueur-contenu">
          {/* En-tête : portrait, note générale, postes, drapeau et nom. */}
          <header className="entete-sportive" data-photo={joueur.photo === null ? "non" : "oui"}>
            <Portrait
              joueur={{ prenom: joueur.prenom, nom: joueur.nom, numero: joueur.numero, nationalite: null, photo: joueur.photo }}
              taille="grand"
            />
            <div className="min-w-0 flex-1 pb-4">
              <p className="flex flex-wrap items-baseline gap-x-2 pr-12">
                <NoteGenerale joueur={joueur} grande />
                <KpiInfo id="effectif.noteGenerale" className="self-center" />
                <span className="text-sm text-texte">
                  {[posteAffiche, ...joueur.postes.map((poste) => textes.postesCourts[poste])]
                    .filter((poste, index, liste): poste is string => poste !== null && liste.indexOf(poste) === index)
                    .join(" • ")}
                </span>
              </p>
              <p className="mt-2 truncate text-sm text-secondaire">{joueur.prenom}</p>
              <h2 id={titreId} className="nom-sportif" data-test="nom-fenetre">
                {pays === null ? null : (
                  <span aria-hidden>
                    {drapeau(pays)}{" "}
                  </span>
                )}
                {joueur.nom}
              </h2>
              <p className={`mt-1 text-xs ${pays === null ? "text-secondaire" : "text-texte"}`} data-test="pays-fenetre">
                {pays === null ? textes.equipe.nationaliteInconnue : nomDuPays(pays)}
              </p>
            </div>
            <button
              ref={fermer}
              type="button"
              className="bouton-fermer absolute right-3 top-1"
              aria-label={textes.module.fermer}
              onClick={refermer}
              data-test="fermer-fenetre"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </header>

          <div className="px-4 pb-4">
            {/* Disponibilité, toujours en tête : c'est la première question du staff. */}
            <p className="my-3 flex min-h-11 items-center gap-2 verre px-3 py-2 text-sm" data-test="disponibilite-fenetre">
              <IconeDisponibilite disponibilite={joueur.disponibilite} />
              <span className="text-secondaire">
                {textes.module.disponibilite}
                <KpiInfo id="effectif.disponibilite" />
              </span>
              <span className="ml-auto text-right font-semibold text-texte">
                {joueur.disponibilite === null ? textes.module.nonRenseigne : textes.disponibilites[joueur.disponibilite]}
                {joueur.reprisePrevue === null ? "" : ` · ${textes.module.reprisePrevue} ${formaterDate(joueur.reprisePrevue)}`}
              </span>
            </p>

            <section className="verre p-3" data-test="infos-joueur">
              <TitreCarte icone={UserRound}>{textes.module.infosJoueur}</TitreCarte>
              {/* Deux colonnes, même sur téléphone : l'état à gauche, les notes à droite. */}
              <div className="colonnes-sportives">
                <dl className="divide-y divide-secondaire/15">
                  <Ligne libelle={textes.module.energie} valeur={pourcent(joueur.energiePct)} />
                  <Ligne libelle={textes.module.condition} valeur={pourcent(joueur.conditionPct)} />
                  <Ligne
                    libelle={textes.module.forme}
                    valeur={joueur.forme === null ? null : textes.niveaux[joueur.forme as 1 | 2 | 3 | 4 | 5]}
                    icone={<IconeForme niveau={joueur.forme} />}
                    info={<KpiInfo id="effectif.forme" />}
                  />
                  <Ligne
                    libelle={textes.module.moral}
                    valeur={joueur.moral === null ? null : textes.niveaux[joueur.moral as 1 | 2 | 3 | 4 | 5]}
                    icone={<IconeMoral niveau={joueur.moral} />}
                    info={<KpiInfo id="effectif.moral" />}
                  />
                  <Ligne libelle={textes.module.pied} valeur={textes.pieds[joueur.piedFort]} />
                  <Ligne
                    libelle={textes.module.acceleration}
                    valeur={joueur.typeAcceleration === null ? null : textes.accelerations[joueur.typeAcceleration]}
                  />
                  <Ligne libelle={textes.module.role} valeur={joueur.roleSportif} test="role-fenetre" />
                  <Ligne
                    libelle={textes.module.objectif}
                    valeur={joueur.objectifTactique === null ? null : textes.objectifs[joueur.objectifTactique]}
                  />
                  <Ligne libelle={textes.module.taille} valeur={joueur.tailleCm === null ? null : `${formaterNombre(joueur.tailleCm)} ${textes.fiche.uniteTaille}`} />
                  <Ligne libelle={textes.module.poids} valeur={joueur.poidsKg === null ? null : `${formaterNombre(joueur.poidsKg)} ${textes.module.kg}`} />
                </dl>
                <dl className="divide-y divide-secondaire/15">
                  <Ligne libelle={textes.module.age} valeur={age === null ? null : `${formaterNombre(age)} ${textes.fiche.ans}`} />
                  {(gardien ? QUALITES_GARDIEN : QUALITES_CARTE).map((attribut) => (
                    <LigneNote key={attribut} attribut={attribut} joueur={joueur} />
                  ))}
                  <LigneEtoiles joueur={joueur} />
                </dl>
              </div>
              {joueur.etatMajLe === null ? null : (
                <p className="mt-2 text-[11px] text-secondaire">
                  {textes.module.observeLe} {formaterDate(joueur.etatMajLe.slice(0, 10))}
                </p>
              )}
              <p className="mt-1 text-[11px] text-secondaire">
                {textes.module.notesAide}
                <KpiInfo id="effectif.noteQualite" />
              </p>
            </section>

            <StylesDeJeu styles={joueur.stylesJeu} />

            {/* D100 : les événements de comportement, au staff du joueur seul. */}
            {evenements === null ? null : (
              <button
                ref={boutonEvenements}
                type="button"
                className="mt-3 flex min-h-12 w-full items-center gap-2 verre px-3 text-sm font-semibold text-texte"
                onClick={() => setVoirEvenements(true)}
                aria-expanded={voirEvenements}
                data-test="bouton-evenements"
              >
                <ClipboardList className="size-5 text-accent" aria-hidden="true" />
                {evenements.length === 0
                  ? textes.comportement.bouton
                  : textes.comportement.boutonAvecNombre(evenements.length)}
                <ChevronRight className="ml-auto size-4" aria-hidden="true" />
              </button>
            )}

            <Suspense fallback={<span className="squelette mt-4 block h-16 rounded-xl" data-test="squelette" />}>
              <Mesures apercu={apercu} />
            </Suspense>

            {editionRole ? (
              <EditionRole joueur={joueur} onFini={() => setEditionRole(false)} />
            ) : null}
          </div>
        </div>

        {evenements === null ? null : (
          <PanneauEvenements
            nom={`${joueur.prenom} ${joueur.nom}`}
            evenements={evenements}
            ouvert={voirEvenements}
            onFermer={() => {
              setVoirEvenements(false);
              boutonEvenements.current?.focus({ preventScroll: true });
            }}
          />
        )}

        {/* Les actions : collées en bas, toujours visibles. */}
        <footer className="grid grid-cols-3 gap-2 border-t border-secondaire/20 bg-carte px-3 pt-3 pb-3">
          <button type="button" className="bouton-secondaire gap-1.5 px-2 py-2 text-xs" onClick={onRemplacer} disabled={!modifiable} data-test="action-remplacer">
            <ArrowLeftRight className="size-5 shrink-0 text-accent" aria-hidden="true" />
            {textes.module.actionRemplacer}
          </button>
          <button type="button" className="bouton-secondaire gap-1.5 px-2 py-2 text-xs" onClick={() => setEditionRole((avant) => !avant)} disabled={!joueur.peutModifier} data-test="action-role">
            <Shirt className="size-5 shrink-0 text-accent" aria-hidden="true" />
            {textes.module.actionRoleNote}
          </button>
          <Link href={`/joueurs/${joueur.id}`} className="bouton-secondaire gap-1.5 px-2 py-2 text-left text-xs" data-test="action-fiche">
            <ChartColumn className="size-5 shrink-0 text-accent" aria-hidden="true" />
            {textes.module.actionFiche}
          </Link>
          <button type="button" className={`bouton-secondaire px-2 py-2 text-xs ${titulaire && modifiable ? "" : "col-span-3"}`} onClick={onFiche} disabled={!joueur.peutModifier} data-test="action-modifier">
            {textes.module.modifier}
          </button>
          {titulaire && modifiable ? (
            <button
              type="button"
              className="bouton-secondaire col-span-2 px-2 py-2 text-xs"
              onClick={() => onCapitaine(!capitaine)}
              data-test="action-capitaine"
            >
              {capitaine ? textes.module.actionRetirerCapitaine : textes.module.actionCapitaine}
            </button>
          ) : null}
        </footer>
      </div>
    </div>
  );
}

/** Le titre d'une partie de la carte : son icône verte, puis le mot. */
function TitreCarte({ icone: Picto, children }: { icone: Icone; children: React.ReactNode }) {
  return (
    <h3 className="mb-2 flex items-center gap-2 border-b border-secondaire/20 pb-2 text-base font-bold text-texte">
      <Picto className="size-5 text-accent" aria-hidden="true" />
      {children}
    </h3>
  );
}

function pourcent(valeur: number | null): string | null {
  return valeur === null ? null : `${formaterNombre(valeur)} %`;
}

function Ligne({
  libelle,
  valeur,
  icone,
  info,
  test,
}: {
  libelle: string;
  valeur: string | null;
  icone?: React.ReactNode;
  /** Le ⓘ de l'indicateur (D106), juste après le libellé. */
  info?: React.ReactNode;
  test?: string;
}) {
  return (
    <div className="ligne-sportive">
      <dt className={`text-secondaire ${info === undefined ? "" : "whitespace-nowrap"}`}>
        {libelle}
        {info}
      </dt>
      <dd className={`flex min-w-0 items-center justify-end gap-1 text-right font-semibold ${valeur === null ? "text-secondaire/70" : "text-texte"}`} data-test={test}>
        {valeur === null ? null : icone}
        {valeur ?? textes.module.nonRenseigne}
      </dd>
    </div>
  );
}

function LigneNote({ attribut, joueur }: { attribut: Attribut; joueur: JoueurEffectif }) {
  const note = joueur.notes[attribut];
  const ecart = note === undefined || note.precedente === null ? 0 : note.note - note.precedente;
  return (
    <div className="ligne-sportive" data-test="ligne-note">
      <dt className="text-secondaire">{textes.attributs[attribut]}</dt>
      <dd className="flex items-baseline gap-1 font-semibold tabular-nums">
        {note === undefined ? (
          <span className="text-secondaire/70">{textes.module.nonEvalue}</span>
        ) : (
          <>
            <span className={note.note >= 80 ? "text-accent" : "text-texte"}>
              {formaterNombre(note.note)}
            </span>
            {ecart === 0 ? null : (
              <span className={`text-xs ${ecart > 0 ? "text-accent" : "text-erreur"}`}>
                {ecart > 0 ? `+${ecart}` : `${ecart}`}
              </span>
            )}
          </>
        )}
      </dd>
    </div>
  );
}

function LigneEtoiles({ joueur }: { joueur: JoueurEffectif }) {
  const note = joueur.notes.gestes_techniques;
  return (
    <div className="ligne-sportive">
      <dt className="whitespace-nowrap text-secondaire">{textes.module.gestesTechniques}</dt>
      <dd className="font-semibold" aria-label={note === undefined ? textes.module.nonEvalue : `${note.note} ${textes.module.etoiles}`}>
        {note === undefined ? (
          <span className="text-secondaire/70">{textes.module.nonEvalue}</span>
        ) : (
          <span className="whitespace-nowrap text-xs tracking-tighter text-accent" aria-hidden>
            {"★".repeat(note.note)}
            <span className="text-secondaire/40">{"★".repeat(5 - note.note)}</span>
          </span>
        )}
      </dd>
    </div>
  );
}

/**
 * Les styles de jeu, en bas de la carte (Nassim, 5 déc. 2026) : écrits en
 * toutes lettres à la place des icônes, comme sur la carte de Kvara mais
 * lisibles sans deviner un dessin.
 */
function StylesDeJeu({ styles }: { styles: readonly StyleJeu[] }) {
  const presents = STYLES_JEU.filter((style) => styles.includes(style));
  return (
    <section className="mt-3 verre p-3" data-test="styles-jeu">
      <TitreCarte icone={Target}>{textes.module.stylesJeu}</TitreCarte>
      {presents.length === 0 ? (
        <p className="text-sm text-secondaire">{textes.module.aucunStyle}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {presents.map((style) => (
            <li
              key={style}
              className="rounded-full border border-accent/60 bg-accent/10 px-3 py-1.5 text-sm font-semibold text-texte"
              data-test="style-ecrit"
            >
              {textes.stylesJeu[style]}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Mesures({ apercu }: { apercu: Promise<ApercuJoueur | null> }) {
  const donnees = use(apercu);
  if (donnees === null) {
    return <p className="mt-4 text-xs text-secondaire">{textes.equipe.indisponible}</p>;
  }
  if (donnees.profil.length === 0) return null;
  return (
    <section className="fenetre-joueur-apparition mt-4" data-test="mesures-fenetre">
      <h3 className="text-sm text-texte">
        {textes.module.mesuresCentre}
        <KpiInfo id="evaluation.mesure" />
      </h3>
      <p className="mt-0.5 text-[11px] text-secondaire">{textes.module.mesuresAide}</p>
      <ListeMesures profil={donnees.profil} />
    </section>
  );
}

function EditionRole({ joueur, onFini }: { joueur: JoueurEffectif; onFini: () => void }) {
  const router = useRouter();
  const [role, setRole] = useState(joueur.roleSportif ?? "");
  const [objectif, setObjectif] = useState<Objectif | "">(joueur.objectifTactique ?? "");
  const [noteGenerale, setNoteGenerale] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  return (
    <form
      className="verre mt-4 space-y-3 p-3"
      onSubmit={(evenement) => {
        evenement.preventDefault();
        const note = noteGenerale.trim() === "" ? null : Number(noteGenerale);
        if (note !== null && (!Number.isInteger(note) || note < 1 || note > 99)) {
          setErreur(textes.erreurs.noteInvalide);
          return;
        }
        demarrer(async () => {
          try {
            const resultat = await sauverRole({ joueurId: joueur.id, role, objectif: objectif === "" ? null : objectif });
            const resultatNote =
              resultat.ok && note !== null
                ? await sauverNotes({ joueurId: joueur.id, evalueLe: aujourdhuiAParis(), notes: [{ attribut: "generale", note }] })
                : { ok: true as const };
            if (resultat.ok && resultatNote.ok) {
              router.refresh();
              onFini();
            } else if (!resultatNote.ok) {
              setErreur(messageErreurBase(resultatNote.code === "SAISIE_INVALIDE" ? "NOTE_INVALIDE" : resultatNote.code));
            } else if (!resultat.ok) {
              setErreur(resultat.code === "SAISIE_INVALIDE" ? textes.erreursChamp.TROP_LONG : messageErreurBase(resultat.code));
            }
          } catch {
            setErreur(textes.module.erreurReseau);
          }
        });
      }}
      data-test="edition-role"
    >
      <div>
        <label className="etiquette" htmlFor={`role-${joueur.id}`}>{textes.module.role}</label>
        <input id={`role-${joueur.id}`} className="champ" value={role} maxLength={40} onChange={(evenement) => setRole(evenement.target.value)} />
        <p className="mt-1 text-xs text-secondaire">{textes.module.roleAide}</p>
      </div>
      <div>
        <label className="etiquette" htmlFor={`objectif-${joueur.id}`}>{textes.module.objectif}</label>
        <select id={`objectif-${joueur.id}`} className="champ" value={objectif} onChange={(evenement) => setObjectif(evenement.target.value as Objectif | "")}>
          <Options valeurs={OBJECTIFS} libelles={textes.objectifs} vide={textes.module.nonRenseigne} />
        </select>
      </div>
      <div>
        <label className="etiquette" htmlFor={`note-generale-${joueur.id}`}>{textes.module.noteGeneraleSaisie}</label>
        <input id={`note-generale-${joueur.id}`} type="number" inputMode="numeric" min={1} max={99} className="champ" value={noteGenerale} onChange={(evenement) => setNoteGenerale(evenement.target.value)} data-test="saisie-note-generale" />
        <p className="mt-1 text-xs text-secondaire">{textes.module.noteGeneraleAide}</p>
      </div>
      {erreur === null ? null : <p className="text-sm text-erreur" role="alert">{erreur}</p>}
      <button type="submit" className="bouton-principal" disabled={enCours} data-test="enregistrer-role">
        {enCours ? textes.module.enregistrement : textes.module.enregistrerRoleNote}
      </button>
    </form>
  );
}

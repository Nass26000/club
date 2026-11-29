"use client";

import { Suspense, use, useCallback, useEffect, useRef, useState, useTransition } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { formaterDate } from "@/lib/affichage";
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
import { noterOuverture, type ApercuJoueur } from "@/lib/joueurs/apercu";
import { drapeau, nomDuPays } from "@/lib/joueurs/pays";
import { formaterMesure, formaterNombre } from "@/lib/metier";
import { messageErreurBase } from "@/lib/messages";
import { textes } from "@/textes/fr";

import { Portrait } from "../PortraitJoueur";

import { IconeDisponibilite, IconeForme, IconeMoral, PictoStyle } from "./Indicateurs";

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
}: {
  joueur: JoueurEffectif;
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
    const surTouche = (evenement: KeyboardEvent) => {
      if (evenement.key === "Escape") refermer();
    };
    document.addEventListener("keydown", surTouche);
    return () => {
      cancelAnimationFrame(image);
      document.removeEventListener("keydown", surTouche);
      document.body.style.overflow = avant.page;
      if (ecran !== null) ecran.style.overflow = avant.ecran;
      precedent?.focus({ preventScroll: true });
    };
  }, [joueur.id, refermer]);

  const aujourdhui = aujourdhuiAParis();
  const age = ageCalcule(joueur.dateNaissance, aujourdhui);
  const gardien = joueur.postes[0] === "gardien";
  const generale = joueur.notes.generale ?? null;
  const pays = joueur.nationalite;

  return (
    <div className="fenetre-joueur" data-etat={etat} data-test="fenetre-joueur">
      <div className="fenetre-joueur-voile" aria-hidden onClick={refermer} data-test="voile-fenetre" />
      <div role="dialog" aria-modal="true" aria-labelledby={titreId} className="fenetre-joueur-panneau fenetre-sportive">
        <div className="flex justify-center pt-2 pb-1" aria-hidden>
          <span className="h-1.5 w-12 rounded-full bg-secondaire/40" />
        </div>

        <div className="fenetre-joueur-contenu">
          {/* En-tête : portrait, note générale, postes, drapeau et nom. */}
          <header className="entete-sportive relative flex items-end gap-3 px-4 pt-2 pb-3">
            <Portrait
              joueur={{ prenom: joueur.prenom, nom: joueur.nom, numero: joueur.numero, nationalite: null, photo: joueur.photo }}
              taille="grand"
            />
            <div className="min-w-0 flex-1 pb-1">
              <p className="flex items-baseline gap-2">
                <span
                  className={`font-titre text-5xl font-black italic leading-none ${generale === null ? "text-secondaire" : "text-accent"}`}
                  data-test="note-generale"
                  aria-label={
                    generale === null
                      ? `${textes.module.noteGenerale} : ${textes.module.nonEvalue}`
                      : `${textes.module.noteGenerale} : ${generale.note} ${textes.module.noteSur99}`
                  }
                >
                  {generale === null ? textes.module.noteNonEvaluee : formaterNombre(generale.note)}
                </span>
                <span className="truncate text-sm text-secondaire">
                  {[posteAffiche, ...joueur.postes.map((poste) => textes.postesCourts[poste])]
                    .filter((poste, index, liste): poste is string => poste !== null && liste.indexOf(poste) === index)
                    .join(" • ")}
                </span>
              </p>
              <p className="mt-1 text-sm text-secondaire">{joueur.prenom}</p>
              <h2 id={titreId} className="flex items-center gap-2 truncate text-xl leading-tight text-texte" data-test="nom-fenetre">
                {pays === null ? null : (
                  <span className="not-italic" aria-hidden>
                    {drapeau(pays)}
                  </span>
                )}
                <span className="truncate">{joueur.nom}</span>
              </h2>
              <p className={`text-xs ${pays === null ? "text-secondaire" : "text-texte"}`} data-test="pays-fenetre">
                {pays === null ? textes.equipe.nationaliteInconnue : nomDuPays(pays)}
              </p>
            </div>
            <button
              ref={fermer}
              type="button"
              className="absolute right-3 top-1 flex size-11 items-center justify-center rounded-full border border-secondaire/40 text-xl text-texte"
              aria-label={textes.module.fermer}
              onClick={refermer}
              data-test="fermer-fenetre"
            >
              <span aria-hidden>×</span>
            </button>
          </header>

          <div className="px-4 pb-4">
            {/* Disponibilité, toujours en tête : c'est la première question du staff. */}
            <p className="mb-3 flex items-center gap-2 rounded-xl border border-secondaire/20 bg-fond px-3 py-2 text-sm" data-test="disponibilite-fenetre">
              <IconeDisponibilite disponibilite={joueur.disponibilite} />
              <span className="text-secondaire">{textes.module.disponibilite}</span>
              <span className="ml-auto font-semibold text-texte">
                {joueur.disponibilite === null ? textes.module.nonRenseigne : textes.disponibilites[joueur.disponibilite]}
                {joueur.reprisePrevue === null ? "" : ` · ${textes.module.reprisePrevue} ${formaterDate(joueur.reprisePrevue)}`}
              </span>
            </p>

            <section className="rounded-2xl border border-secondaire/20 bg-fond/60 p-3" data-test="infos-joueur">
              <h3 className="mb-2 text-sm text-texte">{textes.module.infosJoueur}</h3>
              <div className="grid grid-cols-1 gap-x-4 min-[440px]:grid-cols-2">
                <dl className="divide-y divide-secondaire/15">
                  <Ligne libelle={textes.module.energie} valeur={pourcent(joueur.energiePct)} />
                  <Ligne libelle={textes.module.condition} valeur={pourcent(joueur.conditionPct)} />
                  <Ligne
                    libelle={textes.module.forme}
                    valeur={joueur.forme === null ? null : textes.niveaux[joueur.forme as 1 | 2 | 3 | 4 | 5]}
                    icone={<IconeForme niveau={joueur.forme} />}
                  />
                  <Ligne
                    libelle={textes.module.moral}
                    valeur={joueur.moral === null ? null : textes.niveaux[joueur.moral as 1 | 2 | 3 | 4 | 5]}
                    icone={<IconeMoral niveau={joueur.moral} />}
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
              <p className="mt-1 text-[11px] text-secondaire">{textes.module.notesAide}</p>
            </section>

            <StylesDeJeu styles={joueur.stylesJeu} />

            <Suspense fallback={<span className="squelette mt-4 block h-16 rounded-xl" data-test="squelette" />}>
              <Mesures apercu={apercu} />
            </Suspense>

            {editionRole ? (
              <EditionRole joueur={joueur} onFini={() => setEditionRole(false)} />
            ) : null}
          </div>
        </div>

        {/* Les actions : collées en bas, toujours visibles. */}
        <footer className="grid grid-cols-3 gap-2 border-t border-secondaire/20 bg-carte px-3 pt-3 pb-3">
          <button type="button" className="bouton-secondaire px-2 py-2 text-xs" onClick={onRemplacer} disabled={!modifiable} data-test="action-remplacer">
            {textes.module.actionRemplacer}
          </button>
          <button type="button" className="bouton-secondaire px-2 py-2 text-xs" onClick={() => setEditionRole((avant) => !avant)} disabled={!joueur.peutModifier} data-test="action-role">
            {textes.module.actionRoleNote}
          </button>
          <Link href={`/joueurs/${joueur.id}`} className="bouton-secondaire px-2 py-2 text-center text-xs" data-test="action-fiche">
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

function pourcent(valeur: number | null): string | null {
  return valeur === null ? null : `${formaterNombre(valeur)} %`;
}

function Ligne({
  libelle,
  valeur,
  icone,
  test,
}: {
  libelle: string;
  valeur: string | null;
  icone?: React.ReactNode;
  test?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-1.5 text-sm">
      <dt className="text-secondaire">{libelle}</dt>
      <dd className={`flex items-center gap-1 text-right font-semibold ${valeur === null ? "text-secondaire/70" : "text-texte"}`} data-test={test}>
        {icone}
        {valeur ?? textes.module.nonRenseigne}
      </dd>
    </div>
  );
}

function LigneNote({ attribut, joueur }: { attribut: Attribut; joueur: JoueurEffectif }) {
  const note = joueur.notes[attribut];
  const ecart = note === undefined || note.precedente === null ? 0 : note.note - note.precedente;
  return (
    <div className="flex items-center justify-between gap-2 py-1.5 text-sm" data-test="ligne-note">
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
    <div className="flex items-center justify-between gap-2 py-1.5 text-sm">
      <dt className="text-secondaire">{textes.module.gestesTechniques}</dt>
      <dd className="font-semibold" aria-label={note === undefined ? textes.module.nonEvalue : `${note.note} ${textes.module.etoiles}`}>
        {note === undefined ? (
          <span className="text-secondaire/70">{textes.module.nonEvalue}</span>
        ) : (
          <span className="tracking-tight text-accent" aria-hidden>
            {"★".repeat(note.note)}
            <span className="text-secondaire/40">{"★".repeat(5 - note.note)}</span>
          </span>
        )}
      </dd>
    </div>
  );
}

function StylesDeJeu({ styles }: { styles: readonly StyleJeu[] }) {
  const [choisi, setChoisi] = useState<StyleJeu | null>(styles[0] ?? null);
  return (
    <section className="mt-4" data-test="styles-jeu">
      <h3 className="mb-2 text-sm text-texte">{textes.module.stylesJeu}</h3>
      {styles.length === 0 ? (
        <p className="text-sm text-secondaire">{textes.module.aucunStyle}</p>
      ) : (
        <>
          <ul className="flex flex-wrap gap-2">
            {STYLES_JEU.filter((style) => styles.includes(style)).map((style) => (
              <li key={style}>
                <button
                  type="button"
                  className={`flex size-11 items-center justify-center rounded-lg p-1 ${choisi === style ? "text-accent ring-1 ring-accent" : "text-secondaire"}`}
                  onClick={() => setChoisi(style)}
                  aria-label={textes.stylesJeu[style]}
                  aria-pressed={choisi === style}
                  title={textes.stylesJeu[style]}
                >
                  <PictoStyle style={style} />
                </button>
              </li>
            ))}
          </ul>
          {choisi === null ? null : (
            <p className="mt-1 text-xs text-accent" aria-live="polite" data-test="style-choisi">
              {textes.stylesJeu[choisi]}
            </p>
          )}
        </>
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
      <h3 className="text-sm text-texte">{textes.module.mesuresCentre}</h3>
      <p className="mt-0.5 text-[11px] text-secondaire">{textes.module.mesuresAide}</p>
      <ul className="mt-2 space-y-1.5">
        {donnees.profil.map((ligne) => (
          <li key={ligne.dimension} className="flex items-baseline justify-between gap-3 rounded-lg border border-secondaire/15 px-3 py-1.5 text-sm">
            <span className="truncate text-texte">{ligne.dimension}</span>
            {ligne.mesure === null ? (
              <span className="shrink-0 text-secondaire">{textes.module.nonEvalue}</span>
            ) : (
              <span className="mesure shrink-0 text-sm">
                {formaterMesure(ligne.mesure.valeur, ligne.mesure.unite, ligne.mesure.erreurType, ligne.mesure.decimales)}
              </span>
            )}
          </li>
        ))}
      </ul>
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
      className="mt-4 space-y-3 rounded-2xl border border-accent/40 p-3"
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
          <option value="">{textes.module.nonRenseigne}</option>
          {OBJECTIFS.map((valeur) => (
            <option key={valeur} value={valeur}>{textes.objectifs[valeur]}</option>
          ))}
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

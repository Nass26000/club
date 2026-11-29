"use client";

import { use, Suspense, useCallback, useEffect, useRef, useState } from "react";

import Link from "next/link";

import { accorder, formaterDate, formaterPourcentage } from "@/lib/affichage";
import type { ApercuJoueur } from "@/lib/joueurs/apercu";
import { nomDuPays } from "@/lib/joueurs/pays";
import { formaterMesure, formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

import type { CarteJoueur } from "./GestionEquipe";
import { Portrait } from "./PortraitJoueur";

/** La durée de l'animation, en millisecondes : la même que dans globals.css. */
const DUREE = 220;

/**
 * La fenêtre joueur (capture 2) : photo, nom, drapeau et pays, postes, pied,
 * âge, taille, puis le profil mesuré, la présence et le temps de jeu.
 *
 * Sur un téléphone, elle monte du bas et se referme d'un glissé vers le bas ;
 * sur une tablette, elle s'ouvre au centre. Seuls `transform` et `opacity`
 * s'animent : le téléphone n'a rien à recalculer, l'animation reste fluide.
 *
 * Pas de note : chaque dimension montre sa mesure brute, son unité et sa
 * marge, ou « non évalué » en gris (CLAUDE.md).
 */
export function FenetreJoueur({
  joueur,
  apercu,
  onFermer,
}: {
  joueur: CarteJoueur;
  apercu: Promise<ApercuJoueur | null>;
  onFermer: () => void;
}) {
  const [etat, setEtat] = useState<"entree" | "ouvert" | "sortie">("entree");
  const [glisse, setGlisse] = useState(0);
  const depart = useRef<number | null>(null);
  const fermer = useRef<HTMLButtonElement>(null);
  const titreId = `fenetre-joueur-${joueur.id}`;

  const enSortie = useRef(false);
  const refermer = useCallback(() => {
    if (enSortie.current) return;
    enSortie.current = true;
    setEtat("sortie");
    setGlisse(0);
    window.setTimeout(onFermer, reduireLesAnimations() ? 0 : DUREE);
  }, [onFermer]);

  useEffect(() => {
    // Deux images plus tard, la fenêtre glisse à sa place : le navigateur a
    // d'abord posé la position de départ, sinon il n'y aurait pas d'animation.
    const image = requestAnimationFrame(() => {
      requestAnimationFrame(() => setEtat("ouvert"));
    });

    const precedent = document.activeElement as HTMLElement | null;
    fermer.current?.focus({ preventScroll: true });

    // On bloque le défilement derrière la fenêtre (le vrai téléphone fait
    // défiler la page, l'ordinateur fait défiler l'écran du faux téléphone).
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
  }, [refermer]);

  const pays = joueur.nationalite === null ? null : nomDuPays(joueur.nationalite);

  return (
    <div className="fenetre-joueur" data-etat={etat} data-test="fenetre-joueur">
      <div
        className="fenetre-joueur-voile"
        aria-hidden
        onClick={() => refermer()}
        data-test="voile-fenetre"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titreId}
        className="fenetre-joueur-panneau"
        style={glisse > 0 ? { transform: `translateY(${glisse}px)`, transition: "none" } : undefined}
      >
        {/* La poignée : on la tire vers le bas pour refermer. */}
        <div
          className="flex touch-none justify-center pt-2 pb-1"
          onPointerDown={(evenement) => {
            depart.current = evenement.clientY;
            evenement.currentTarget.setPointerCapture(evenement.pointerId);
          }}
          onPointerMove={(evenement) => {
            if (depart.current !== null) {
              setGlisse(Math.max(0, evenement.clientY - depart.current));
            }
          }}
          onPointerUp={() => {
            const distance = glisse;
            depart.current = null;
            if (distance > 80) refermer();
            else setGlisse(0);
          }}
          onPointerCancel={() => {
            depart.current = null;
            setGlisse(0);
          }}
        >
          <span aria-hidden className="h-1.5 w-12 rounded-full bg-secondaire/40" />
        </div>

        <div className="fenetre-joueur-contenu px-5 pb-6">
          <div className="flex items-start gap-4 pt-2">
            <Portrait joueur={joueur} taille="grand" />

            <div className="min-w-0 flex-1 pt-1">
              <p className="text-sm text-secondaire">{joueur.prenom}</p>
              <h2
                id={titreId}
                className="truncate text-2xl leading-tight text-texte"
                data-test="nom-fenetre"
              >
                {joueur.nom}
              </h2>
              <p
                className={`mt-1 text-sm ${pays === null ? "text-secondaire" : "text-texte"}`}
                data-test="pays-fenetre"
              >
                {pays ?? textes.equipe.nationaliteInconnue}
              </p>
              <ul className="mt-2 flex flex-wrap gap-1">
                {joueur.postes.map((poste) => (
                  <li
                    key={poste}
                    className="rounded-md border border-accent/50 px-2 py-0.5 text-xs font-semibold text-accent"
                  >
                    {textes.postes[poste]}
                  </li>
                ))}
              </ul>
            </div>

            <button
              ref={fermer}
              type="button"
              className="-mr-2 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-full text-2xl text-secondaire"
              aria-label={textes.equipe.fermer}
              onClick={() => refermer()}
              data-test="fermer-fenetre"
            >
              <span aria-hidden>×</span>
            </button>
          </div>

          <dl className="mt-5 grid grid-cols-4 gap-2 text-center">
            <Fait libelle={textes.fiche.numero}>
              {joueur.numero === null ? "—" : formaterNombre(joueur.numero)}
            </Fait>
            <Fait libelle={textes.fiche.age}>
              {formaterNombre(joueur.age)} {textes.fiche.ans}
            </Fait>
            <Fait libelle={textes.fiche.taille}>
              {joueur.tailleCm === null ? "—" : `${formaterNombre(joueur.tailleCm)} ${textes.fiche.uniteTaille}`}
            </Fait>
            <Fait libelle={textes.fiche.piedFort}>{textes.pieds[joueur.piedFort]}</Fait>
          </dl>

          {joueur.equipes.length === 0 ? null : (
            <p className="mt-3 text-center text-xs text-secondaire">
              {joueur.equipes.join(" · ")}
            </p>
          )}

          <Suspense fallback={<Squelette />}>
            <Details apercu={apercu} />
          </Suspense>

          <Link
            href={`/joueurs/${joueur.id}`}
            className="bouton-secondaire mt-5 w-full"
            data-test="lien-fiche-complete"
          >
            {textes.equipe.ficheComplete}
          </Link>
        </div>
      </div>
    </div>
  );
}

function Fait({ libelle, children }: { libelle: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-secondaire/20 bg-fond px-1 py-2">
      <dt className="text-[11px] text-secondaire">{libelle}</dt>
      <dd className="mt-0.5 truncate text-sm font-semibold text-texte">{children}</dd>
    </div>
  );
}

function Details({ apercu }: { apercu: Promise<ApercuJoueur | null> }) {
  const donnees = use(apercu);
  if (donnees === null) {
    return (
      <p className="mt-5 text-sm text-secondaire" data-test="apercu-indisponible">
        {textes.equipe.indisponible}
      </p>
    );
  }

  const { presence, tempsDeJeu } = donnees;

  return (
    <div className="fenetre-joueur-apparition" data-test="apercu-joueur">
      <section className="mt-6" data-test="mesures-fenetre">
        <h3 className="text-sm text-texte">{textes.equipe.titreMesures}</h3>
        <p className="mt-1 text-xs text-secondaire">
          {textes.equipe.aideMesures}
          {donnees.total === 0
            ? null
            : ` · ${accorder(
                donnees.mesurees,
                textes.fiche.dimensionMesuree,
                textes.fiche.dimensionsMesurees
              )} ${textes.equipe.mesureesSur} ${formaterNombre(donnees.total)}`}
        </p>

        {donnees.profil.length === 0 ? (
          <p className="mt-3 rounded-xl border border-secondaire/20 px-3 py-3 text-sm text-secondaire">
            {donnees.profilLisible ? textes.equipe.aucuneDimension : textes.mesure.nonEvalue}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {donnees.profil.map((ligne) => (
              <li
                key={ligne.dimension}
                className="flex items-baseline justify-between gap-3 rounded-xl border border-secondaire/20 px-3 py-2"
                data-test="ligne-dimension"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm text-texte">{ligne.dimension}</span>
                  {ligne.mesure === null ? null : (
                    <span className="block text-xs text-secondaire">
                      {ligne.mesure.testNom} · {formaterDate(ligne.mesure.date)}
                      {ligne.mesure.erreurTypeMesuree
                        ? ""
                        : ` · ${textes.protocoles.erreurTypeEstimee}`}
                    </span>
                  )}
                </span>
                {ligne.mesure === null ? (
                  <span className="shrink-0 text-sm text-secondaire" data-test="dimension-non-evaluee">
                    {textes.rapport.nonEvalue}
                  </span>
                ) : (
                  <span className="mesure shrink-0 text-base" data-test="dimension-mesuree">
                    {formaterMesure(
                      ligne.mesure.valeur,
                      ligne.mesure.unite,
                      ligne.mesure.erreurType,
                      ligne.mesure.decimales
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6" data-test="presence-fenetre">
        <h3 className="text-sm text-texte">{textes.equipe.titrePresence}</h3>
        {presence.seancesConvoque === 0 ? (
          <p className="mt-2 text-sm text-secondaire">{textes.equipe.jamaisPointe}</p>
        ) : (
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            <Fait libelle={textes.equipe.tauxSaison}>
              {formaterPourcentage(presence.tauxSaison)}
            </Fait>
            <Fait libelle={textes.equipe.tauxQuatreSemaines}>
              {formaterPourcentage(presence.tauxQuatreSemaines)}
            </Fait>
            <Fait libelle={textes.equipe.serie}>
              {accorder(presence.serie, textes.equipe.seance, textes.equipe.seances)}
            </Fait>
          </dl>
        )}
      </section>

      <section className="mt-6" data-test="temps-de-jeu-fenetre">
        <h3 className="text-sm text-texte">{textes.equipe.titreTempsDeJeu}</h3>
        {tempsDeJeu === null || tempsDeJeu.matchsJoues === 0 ? (
          <p className="mt-2 text-sm text-secondaire">{textes.equipe.aucunMatchJoue}</p>
        ) : (
          <dl className="mt-3 grid grid-cols-5 gap-1.5 text-center">
            <Fait libelle={textes.equipe.matchsJoues}>{formaterNombre(tempsDeJeu.matchsJoues)}</Fait>
            <Fait libelle={textes.equipe.minutes}>{formaterNombre(tempsDeJeu.minutes)}</Fait>
            <Fait libelle={textes.equipe.buts}>{formaterNombre(tempsDeJeu.buts)}</Fait>
            <Fait libelle={textes.equipe.passes}>{formaterNombre(tempsDeJeu.passesD)}</Fait>
            <Fait libelle={textes.equipe.cartons}>
              <span className="text-incertain">{formaterNombre(tempsDeJeu.cartonsJaunes)}</span>
              {" · "}
              <span className="text-erreur">{formaterNombre(tempsDeJeu.cartonsRouges)}</span>
            </Fait>
          </dl>
        )}
      </section>
    </div>
  );
}

/** Le temps de la réponse : la forme du contenu, sans texte qui clignote. */
function Squelette() {
  return (
    <div className="mt-6 space-y-2" aria-busy="true" aria-label={textes.equipe.chargement} data-test="squelette">
      <span className="squelette block h-4 w-32 rounded" />
      <span className="squelette block h-11 rounded-xl" />
      <span className="squelette block h-11 rounded-xl" />
      <span className="squelette block h-11 rounded-xl" />
    </div>
  );
}

function reduireLesAnimations(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

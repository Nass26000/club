"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import { useRouter } from "next/navigation";

import type { Equipe } from "@/lib/club/types";
import { archiverJoueur, supprimerJoueurDefinitivement } from "@/lib/effectif/actions";
import { remplirDemonstration } from "@/lib/joueurs/actions";
import type { JoueurEffectif } from "@/lib/effectif/depot";
import { ageCalcule } from "@/lib/effectif/fiche";
import { DISPONIBILITES, type Disponibilite, type StatutComposition } from "@/lib/effectif/types";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { POSTES, type Poste } from "@/lib/joueurs/types";
import { formaterNombre } from "@/lib/metier";
import { messageErreurBase } from "@/lib/messages";
import { textes } from "@/textes/fr";

import { Portrait } from "../PortraitJoueur";

import { IconeDisponibilite } from "./Indicateurs";

const PAR_PAGE = [10, 20, 50] as const;

type SousOnglet = "tous" | StatutComposition | "indisponibles";

/** Sans accents ni majuscules : « Éric » se trouve en tapant « eric ». */
function normaliser(texte: string): string {
  return texte.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("fr-FR");
}

/**
 * L'onglet « Liste de l'effectif » (capture 3, à gauche). Tout le club par
 * défaut, toutes équipes confondues, dans les limites de ce que la base laisse
 * voir. Recherche et filtres se combinent, sans aller-retour au serveur : la
 * liste entière est déjà là (un club amateur compte quelques dizaines de
 * joueurs). Pas de note dans cette liste (D67).
 */
export function ListeEffectif({
  joueurs,
  equipes,
  statuts,
  estResponsable,
  refonteDisponible,
  demoPermise,
  onOuvrir,
  onCreer,
}: {
  joueurs: readonly JoueurEffectif[];
  equipes: readonly Equipe[];
  /** Le statut de chaque joueur dans la composition de l'équipe affichée. */
  statuts: ReadonlyMap<string, StatutComposition>;
  estResponsable: boolean;
  refonteDisponible: boolean;
  /** En développement seulement : remplir un club vide de joueurs inventés. Jamais en production. */
  demoPermise: boolean;
  onOuvrir: (joueurId: string) => void;
  /** `null` : la personne ne peut créer aucune fiche, le bouton n'apparaît pas. */
  onCreer: (() => void) | null;
}) {
  const router = useRouter();
  const aujourdhui = aujourdhuiAParis();
  const [recherche, setRecherche] = useState("");
  const [sousOnglet, setSousOnglet] = useState<SousOnglet>("tous");
  const [filtresOuverts, setFiltresOuverts] = useState(false);
  const [equipe, setEquipe] = useState("");
  const [categorie, setCategorie] = useState("");
  const [poste, setPoste] = useState<Poste | "">("");
  const [dispo, setDispo] = useState<Disponibilite | "">("");
  const [ageMin, setAgeMin] = useState("");
  const [ageMax, setAgeMax] = useState("");
  const [archives, setArchives] = useState(false);
  const [parPage, setParPage] = useState<(typeof PAR_PAGE)[number]>(10);
  const [page, setPage] = useState(1);
  const [aSupprimer, setASupprimer] = useState<JoueurEffectif | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, demarrer] = useTransition();

  const filtres = useMemo(() => {
    const terme = normaliser(recherche.trim());
    const min = ageMin === "" ? null : Number(ageMin);
    const max = ageMax === "" ? null : Number(ageMax);
    const categorieDe = new Map(equipes.map((element) => [element.id, element.categorie]));

    return joueurs.filter((joueur) => {
      if (!archives && joueur.archiveLe !== null) return false;
      if (archives && joueur.archiveLe === null) return false;
      if (equipe !== "" && !joueur.equipes.some((element) => element.id === equipe)) return false;
      if (categorie !== "" && !joueur.equipes.some((element) => categorieDe.get(element.id) === categorie)) return false;
      if (poste !== "" && !joueur.postes.includes(poste)) return false;
      if (dispo !== "" && joueur.disponibilite !== dispo) return false;
      const age = ageCalcule(joueur.dateNaissance, aujourdhui);
      if (min !== null && (age === null || age < min)) return false;
      if (max !== null && (age === null || age > max)) return false;
      if (sousOnglet === "indisponibles") {
        if (joueur.disponibilite === null || joueur.disponibilite === "disponible") return false;
      } else if (sousOnglet !== "tous" && statuts.get(joueur.id) !== sousOnglet) {
        return false;
      }
      if (terme.length > 0) {
        const botte = normaliser(
          [
            joueur.prenom,
            joueur.nom,
            joueur.numeroLicence ?? "",
            ...joueur.postes.map((element) => `${textes.postes[element]} ${textes.postesCourts[element]}`),
            ...joueur.equipes.map((element) => element.nom),
          ].join(" ")
        );
        if (!terme.split(/\s+/u).every((mot) => botte.includes(mot))) return false;
      }
      return true;
    });
  }, [joueurs, equipes, recherche, equipe, categorie, poste, dispo, ageMin, ageMax, archives, sousOnglet, statuts, aujourdhui]);

  const pages = Math.max(1, Math.ceil(filtres.length / parPage));
  const pageCourante = Math.min(page, pages);
  const visibles = filtres.slice((pageCourante - 1) * parPage, pageCourante * parPage);
  const filtreActif = equipe !== "" || categorie !== "" || poste !== "" || dispo !== "" || ageMin !== "" || ageMax !== "" || archives;

  function remettreAZero() {
    setEquipe("");
    setCategorie("");
    setPoste("");
    setDispo("");
    setAgeMin("");
    setAgeMax("");
    setArchives(false);
    setPage(1);
  }

  function archiver(joueur: JoueurEffectif) {
    const archiver = joueur.archiveLe === null;
    if (archiver && !window.confirm(textes.module.confirmerArchivage)) return;
    demarrer(async () => {
      try {
        const resultat = await archiverJoueur({ joueurId: joueur.id, archiver });
        if (resultat.ok) router.refresh();
        else setMessage(messageErreurBase(resultat.code === "SAISIE_INVALIDE" ? "INATTENDUE" : resultat.code));
      } catch {
        setMessage(textes.module.erreurReseau);
      }
    });
  }

  const sousOnglets: { id: SousOnglet; libelle: string }[] = [
    { id: "tous", libelle: textes.module.sousTous },
    { id: "titulaire", libelle: textes.module.titulaires },
    { id: "remplacant", libelle: textes.module.remplacants },
    { id: "reserviste", libelle: textes.module.reservistes },
    { id: "indisponibles", libelle: textes.module.sousIndisponibles },
  ];

  return (
    <div data-test="liste-effectif">
      <nav className="-mx-4 mb-3 flex gap-1 overflow-x-auto border-b border-secondaire/20 px-4" aria-label={textes.module.ongletListe}>
        {sousOnglets.map((onglet) => (
          <button
            key={onglet.id}
            type="button"
            className={`shrink-0 border-b-2 px-3 py-2 text-sm font-semibold ${sousOnglet === onglet.id ? "border-accent text-accent" : "border-transparent text-secondaire"}`}
            onClick={() => {
              setSousOnglet(onglet.id);
              setPage(1);
            }}
            aria-pressed={sousOnglet === onglet.id}
            data-test={`sous-onglet-${onglet.id}`}
          >
            {onglet.libelle}
          </button>
        ))}
      </nav>

      <div className="mb-3 flex gap-2">
        <input
          type="search"
          className="champ flex-1"
          placeholder={textes.module.rechercher}
          aria-label={textes.module.rechercher}
          value={recherche}
          onChange={(evenement) => {
            setRecherche(evenement.target.value);
            setPage(1);
          }}
          data-test="recherche"
        />
        <button
          type="button"
          className={`bouton-secondaire shrink-0 px-3 ${filtreActif ? "border-accent text-accent" : ""}`}
          aria-expanded={filtresOuverts}
          onClick={() => setFiltresOuverts((avant) => !avant)}
          data-test="bouton-filtres"
        >
          {textes.module.filtres}
        </button>
      </div>

      {filtresOuverts ? (
        <div className="panneau mb-3 grid grid-cols-2 gap-3 p-3 large:grid-cols-3" data-test="panneau-filtres">
          <Filtre id="f-equipe" libelle={textes.module.filtreEquipe}>
            <select id="f-equipe" className="champ" value={equipe} onChange={(e) => { setEquipe(e.target.value); setPage(1); }} data-test="filtre-equipe">
              <option value="">{textes.module.toutes}</option>
              {equipes.map((element) => <option key={element.id} value={element.id}>{element.nom}</option>)}
            </select>
          </Filtre>
          <Filtre id="f-categorie" libelle={textes.module.filtreCategorie}>
            <select id="f-categorie" className="champ" value={categorie} onChange={(e) => { setCategorie(e.target.value); setPage(1); }}>
              <option value="">{textes.module.toutes}</option>
              {[...new Set(equipes.map((element) => element.categorie))].map((valeur) => (
                <option key={valeur} value={valeur}>{textes.categoriesEquipe[valeur]}</option>
              ))}
            </select>
          </Filtre>
          <Filtre id="f-poste" libelle={textes.module.filtrePoste}>
            <select id="f-poste" className="champ" value={poste} onChange={(e) => { setPoste(e.target.value as Poste | ""); setPage(1); }} data-test="filtre-poste">
              <option value="">{textes.module.tous}</option>
              {POSTES.map((valeur) => <option key={valeur} value={valeur}>{textes.postes[valeur]}</option>)}
            </select>
          </Filtre>
          <Filtre id="f-dispo" libelle={textes.module.filtreDisponibilite}>
            <select id="f-dispo" className="champ" value={dispo} onChange={(e) => { setDispo(e.target.value as Disponibilite | ""); setPage(1); }}>
              <option value="">{textes.module.toutes}</option>
              {DISPONIBILITES.map((valeur) => <option key={valeur} value={valeur}>{textes.disponibilites[valeur]}</option>)}
            </select>
          </Filtre>
          <Filtre id="f-age-min" libelle={textes.module.filtreAgeMin}>
            <input id="f-age-min" type="number" inputMode="numeric" min={0} max={99} className="champ" value={ageMin} onChange={(e) => { setAgeMin(e.target.value); setPage(1); }} />
          </Filtre>
          <Filtre id="f-age-max" libelle={textes.module.filtreAgeMax}>
            <input id="f-age-max" type="number" inputMode="numeric" min={0} max={99} className="champ" value={ageMax} onChange={(e) => { setAgeMax(e.target.value); setPage(1); }} />
          </Filtre>
          <label className="col-span-2 flex min-h-11 items-center gap-2 text-sm large:col-span-3">
            <input type="checkbox" className="size-5 accent-accent" checked={archives} onChange={(e) => { setArchives(e.target.checked); setPage(1); }} data-test="filtre-archives" />
            {textes.module.afficherArchives}
          </label>
          {filtreActif ? (
            <button type="button" className="bouton-secondaire col-span-2 large:col-span-3" onClick={remettreAZero}>
              {textes.module.effacerFiltres}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-texte" data-test="compte">
          {textes.module.effectifDuClub} ({formaterNombre(filtres.length)}{" "}
          {filtres.length <= 1 ? textes.module.joueur : textes.module.joueurs})
        </p>
        {onCreer === null ? null : (
          <button type="button" className="bouton-principal w-auto shrink-0 px-4 py-2 text-sm" onClick={onCreer} data-test="ajouter-joueur">
            {textes.module.ajouter}
          </button>
        )}
      </div>

      {message === null ? null : <p className="message-erreur mb-3" role="alert">{message}</p>}

      {filtres.length === 0 ? (
        <div className="panneau text-sm text-secondaire" data-test={joueurs.length === 0 ? "effectif-vide" : "aucun-joueur"}>
          <p>{joueurs.length === 0 ? textes.module.effectifVide : textes.module.aucunResultat}</p>
          {joueurs.length === 0 && demoPermise ? (
            <form action={remplirDemonstration} className="mt-4">
              <p className="message-attention mb-3 text-xs">{textes.effectif.remplirDemoAide}</p>
              <button type="submit" className="bouton-secondaire w-full" data-test="remplir-demo">
                {textes.effectif.remplirDemo}
              </button>
            </form>
          ) : null}
        </div>
      ) : (
        <ul className="divide-y divide-secondaire/15 overflow-hidden rounded-2xl border border-secondaire/20 bg-carte" data-test="liste-joueurs">
          <li className="hidden grid-cols-[3rem_minmax(0,2fr)_3rem_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] items-center gap-2 px-3 py-2 text-xs text-secondaire large:grid" aria-hidden>
            <span />
            <span>{textes.module.colJoueur}</span>
            <span>{textes.module.colAge}</span>
            <span>{textes.module.colPostes}</span>
            <span>{textes.module.colEquipe}</span>
            <span>{textes.module.colStatut}</span>
            <span>{textes.module.colActions}</span>
          </li>
          {visibles.map((joueur) => {
            const age = ageCalcule(joueur.dateNaissance, aujourdhui);
            return (
              <li key={joueur.id} className={`grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 large:grid-cols-[3rem_minmax(0,2fr)_3rem_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] ${joueur.archiveLe === null ? "" : "opacity-60"}`} data-test="joueur">
                <span className="flex size-9 items-center justify-center rounded-lg border border-accent/60 text-sm font-semibold tabular-nums text-accent">
                  {joueur.numero === null ? "–" : formaterNombre(joueur.numero)}
                </span>
                <button type="button" className="flex min-h-11 min-w-0 items-center gap-2 text-left" onClick={() => onOuvrir(joueur.id)} data-test="ouvrir-joueur" data-joueur={joueur.id}>
                  {/* La boîte fait la taille AFFICHÉE du portrait (réduit) : le nom garde sa place. */}
                  <span className="flex size-11 shrink-0 items-center justify-center">
                    <span className="scale-75">
                    <Portrait joueur={{ prenom: joueur.prenom, nom: joueur.nom, numero: null, nationalite: joueur.nationalite, photo: joueur.photo }} taille="moyen" />
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold uppercase text-texte" data-test="nom-du-joueur">{joueur.nom}</span>
                    <span className="block truncate text-xs text-secondaire">
                      {joueur.prenom}
                      <span className="large:hidden">
                        {age === null ? "" : ` · ${formaterNombre(age)} ${textes.fiche.ans}`}
                        {` · ${joueur.postes.map((element) => textes.postesCourts[element]).join(" ")}`}
                      </span>
                      {joueur.archiveLe === null ? "" : ` · ${textes.module.archive}`}
                    </span>
                  </span>
                </button>
                <span className="hidden text-sm tabular-nums large:block">{age === null ? "–" : formaterNombre(age)}</span>
                <span className="hidden flex-wrap gap-1 large:flex">
                  {joueur.postes.map((element, rang) => (
                    <span key={element} className={`rounded-md border px-1.5 text-xs ${rang === 0 ? "border-accent text-accent" : "border-secondaire/40 text-secondaire"}`}>{textes.postesCourts[element]}</span>
                  ))}
                </span>
                <span className="hidden truncate text-sm text-secondaire large:block">
                  {joueur.equipes.length === 0 ? textes.module.sansEquipe : joueur.equipes.map((element) => element.nom).join(" · ")}
                </span>
                <span className="hidden items-center gap-1.5 text-sm large:flex">
                  <IconeDisponibilite disponibilite={joueur.disponibilite} />
                  <span className={joueur.disponibilite === null ? "text-secondaire" : "text-texte"}>
                    {joueur.disponibilite === null ? textes.module.nonRenseigne : textes.disponibilites[joueur.disponibilite]}
                  </span>
                </span>
                <span className="flex items-center gap-1 max-[379px]:col-span-3 max-[379px]:justify-end" data-test="actions-joueur">
                  <span className="large:hidden"><IconeDisponibilite disponibilite={joueur.disponibilite} /></span>
                  {joueur.peutModifier ? (
                    <>
                      <button type="button" className="bouton-action" onClick={() => onOuvrir(joueur.id)} aria-label={`${textes.module.modifier} ${joueur.prenom} ${joueur.nom}`} data-test="modifier-joueur">
                        <svg viewBox="0 0 16 16" className="size-4" aria-hidden><path d="M11 2.5 13.5 5 6 12.5 3 13l.5-3z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>
                      </button>
                      {refonteDisponible ? (
                        <button type="button" className="bouton-action" disabled={enCours} onClick={() => archiver(joueur)} aria-label={`${joueur.archiveLe === null ? textes.module.archiver : textes.module.restaurer} ${joueur.prenom} ${joueur.nom}`} data-test={joueur.archiveLe === null ? "archiver-joueur" : "restaurer-joueur"}>
                          {joueur.archiveLe === null ? (
                            <svg viewBox="0 0 16 16" className="size-4" aria-hidden><path d="M2 3h12v3H2zM3 6v7h10V6M6.5 9h3" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>
                          ) : (
                            <svg viewBox="0 0 16 16" className="size-4" aria-hidden><path d="M3 8a5 5 0 1 0 1.5-3.5M3 2.5V5h2.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
                          )}
                        </button>
                      ) : null}
                    </>
                  ) : null}
                  {estResponsable ? (
                    <button type="button" className="bouton-action text-erreur" onClick={() => setASupprimer(joueur)} aria-label={`${textes.module.supprimer} ${joueur.prenom} ${joueur.nom}`} data-test="supprimer-joueur">
                      <svg viewBox="0 0 16 16" className="size-4" aria-hidden><path d="M3 4h10M6 4V2.5h4V4M4.5 4l.7 9.5h5.6l.7-9.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>
                    </button>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {filtres.length > PAR_PAGE[0] ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2" data-test="pagination">
          <label className="flex items-center gap-2 text-sm text-secondaire">
            {textes.module.parPage}
            <select className="champ w-auto py-2" value={parPage} onChange={(e) => { setParPage(Number(e.target.value) as (typeof PAR_PAGE)[number]); setPage(1); }}>
              {PAR_PAGE.map((valeur) => <option key={valeur} value={valeur}>{valeur}</option>)}
            </select>
          </label>
          <span className="flex items-center gap-2">
            <button type="button" className="bouton-secondaire px-3 py-2" disabled={pageCourante <= 1} onClick={() => setPage(pageCourante - 1)} aria-label={textes.module.precedente}>‹</button>
            <span className="text-sm tabular-nums" data-test="page-courante">{`${textes.module.page} ${pageCourante} ${textes.module.sur} ${pages}`}</span>
            <button type="button" className="bouton-secondaire px-3 py-2" disabled={pageCourante >= pages} onClick={() => setPage(pageCourante + 1)} aria-label={textes.module.suivante} data-test="page-suivante">›</button>
          </span>
        </div>
      ) : null}

      {aSupprimer === null ? null : (
        <ConfirmationSuppression
          joueur={aSupprimer}
          onAnnuler={() => setASupprimer(null)}
          onFini={(erreur) => {
            setASupprimer(null);
            if (erreur === null) router.refresh();
            else setMessage(erreur);
          }}
        />
      )}
    </div>
  );
}

function Filtre({ id, libelle, children }: { id: string; libelle: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="etiquette" htmlFor={id}>{libelle}</label>
      {children}
    </div>
  );
}

function ConfirmationSuppression({
  joueur,
  onAnnuler,
  onFini,
}: {
  joueur: JoueurEffectif;
  onAnnuler: () => void;
  onFini: (erreur: string | null) => void;
}) {
  const [saisie, setSaisie] = useState("");
  const [enCours, demarrer] = useTransition();
  const champ = useRef<HTMLInputElement>(null);
  const confirme = saisie.trim().toUpperCase() === textes.module.motConfirmation;

  useEffect(() => {
    champ.current?.focus();
    const surTouche = (evenement: KeyboardEvent) => {
      if (evenement.key === "Escape") onAnnuler();
    };
    document.addEventListener("keydown", surTouche);
    return () => document.removeEventListener("keydown", surTouche);
  }, [onAnnuler]);

  return (
    <div className="fenetre-confirmation" role="alertdialog" aria-modal="true" aria-labelledby="titre-suppression" data-test="confirmation-suppression">
      <div className="panneau w-full max-w-sm space-y-3">
        <h2 id="titre-suppression" className="text-base text-erreur">{textes.module.confirmerSuppressionTitre}</h2>
        <p className="text-sm font-semibold text-texte">{`${joueur.prenom} ${joueur.nom}`}</p>
        <p className="text-sm text-secondaire">{textes.module.confirmerSuppressionTexte}</p>
        <label className="etiquette" htmlFor="confirmation-saisie">{textes.module.confirmerSuppressionSaisie}</label>
        <input ref={champ} id="confirmation-saisie" className="champ" autoComplete="off" value={saisie} onChange={(e) => setSaisie(e.target.value)} data-test="saisie-confirmation" />
        <div className="flex gap-2">
          <button type="button" className="bouton-secondaire flex-1" onClick={onAnnuler} disabled={enCours}>{textes.module.annuler}</button>
          <button
            type="button"
            className="flex flex-1 items-center justify-center rounded-xl bg-erreur px-3 py-3 font-semibold text-fond disabled:opacity-40"
            disabled={!confirme || enCours}
            onClick={() =>
              demarrer(async () => {
                try {
                  const resultat = await supprimerJoueurDefinitivement({ joueurId: joueur.id, confirmation: textes.module.motConfirmation });
                  onFini(resultat.ok ? null : messageErreurBase(resultat.code === "SAISIE_INVALIDE" ? "INATTENDUE" : resultat.code));
                } catch {
                  onFini(textes.module.erreurReseau);
                }
              })
            }
            data-test="confirmer-suppression"
          >
            {textes.module.confirmerSuppressionBouton}
          </button>
        </div>
      </div>
    </div>
  );
}

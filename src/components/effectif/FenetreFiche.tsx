"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import type { Equipe } from "@/lib/club/types";
import { accorder, formaterDate, formaterPourcentage } from "@/lib/affichage";
import {
  enleverPhoto,
  envoyerPhoto,
  historiqueNotes,
  sauverFiche,
  sauverNotes,
} from "@/lib/effectif/actions";
import type { JoueurEffectif, NoteHistorique } from "@/lib/effectif/depot";
import { ageCalcule, estMineurA, validerFiche, type ChampFiche, type ErreurChamp } from "@/lib/effectif/fiche";
import {
  ACCELERATIONS,
  ATTRIBUTS,
  bornesNote,
  DISPONIBILITES,
  OBJECTIFS,
  STATUTS_ADMINISTRATIFS,
  STYLES_JEU,
  type Attribut,
} from "@/lib/effectif/types";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { lireApercuJoueur, type ApercuJoueur } from "@/lib/joueurs/apercu";
import { paysParNom } from "@/lib/joueurs/pays";
import { PIEDS, POSTES } from "@/lib/joueurs/types";
import { formaterMesure, formaterNombre } from "@/lib/metier";
import { messageErreurBase } from "@/lib/messages";
import { textes } from "@/textes/fr";

import { reduire } from "../ChoixPhoto";
import { Portrait } from "../PortraitJoueur";

import { PictoStyle } from "./Indicateurs";

const SECTIONS = [
  "identite",
  "sport",
  "sante",
  "statistiques",
  "evaluations",
  "condition",
  "progression",
] as const;
type Section = (typeof SECTIONS)[number];

const LIBELLE_SECTION: Record<Section, string> = {
  identite: textes.module.sectionIdentite,
  sport: textes.module.sectionSport,
  sante: textes.module.sectionSante,
  statistiques: textes.module.sectionStatistiques,
  evaluations: textes.module.sectionEvaluations,
  condition: textes.module.sectionCondition,
  progression: textes.module.sectionProgression,
};

/** Dans quelle section se trouve chaque champ : pour ouvrir la bonne en cas d'erreur. */
const SECTION_DU_CHAMP: Partial<Record<ChampFiche, Section>> = {
  postes: "sport",
  piedFort: "sport",
  roleSportif: "sport",
  objectifTactique: "sport",
  typeAcceleration: "sport",
  stylesJeu: "sport",
  disponibilite: "sante",
  reprisePrevue: "sante",
  forme: "condition",
  moral: "condition",
  conditionPct: "condition",
  energiePct: "condition",
};

type Saisie = Record<string, unknown> & {
  postes: string[];
  stylesJeu: string[];
};

function saisieDe(joueur: JoueurEffectif | null): Saisie {
  return {
    prenom: joueur?.prenom ?? "",
    nom: joueur?.nom ?? "",
    dateNaissance: joueur?.dateNaissance ?? "",
    nationalite: joueur?.nationalite ?? "",
    tailleCm: joueur?.tailleCm ?? "",
    poidsKg: joueur?.poidsKg ?? "",
    numeroLicence: joueur?.numeroLicence ?? "",
    numero: joueur?.numero ?? "",
    dateArrivee: joueur?.dateArrivee ?? "",
    statutAdministratif: joueur?.statutAdministratif ?? "",
    postes: joueur?.postes ?? [],
    piedFort: joueur?.piedFort ?? "droit",
    roleSportif: joueur?.roleSportif ?? "",
    objectifTactique: joueur?.objectifTactique ?? "",
    typeAcceleration: joueur?.typeAcceleration ?? "",
    stylesJeu: joueur?.stylesJeu ?? [],
    disponibilite: joueur?.disponibilite ?? "",
    reprisePrevue: joueur?.reprisePrevue ?? "",
    forme: joueur?.forme ?? "",
    moral: joueur?.moral ?? "",
    conditionPct: joueur?.conditionPct ?? "",
    energiePct: joueur?.energiePct ?? "",
    consentementDonnees: joueur === null ? false : joueur.consentementDonneesLe !== null,
    consentementDonneesLe: joueur?.consentementDonneesLe ?? null,
    representantLegalNom: joueur?.representantLegalNom ?? "",
    representantLegalContact: joueur?.representantLegalContact ?? "",
    consentementRepresentant: joueur === null ? false : joueur.consentementRepresentantLe !== null,
    consentementRepresentantLe: joueur?.consentementRepresentantLe ?? null,
  };
}

/**
 * La fenêtre de création et de modification (capture 3, à droite). Un seul
 * composant : vide pour créer, prérempli pour modifier.
 *
 * - Les sections sont toutes dans la même fenêtre et partagent la même saisie :
 *   passer de « Identité » à « Sport » ne perd rien.
 * - Chaque champ est contrôlé ici ET sur le serveur (`validerFiche`), puis par
 *   la base. L'erreur s'affiche sous le champ, et la section fautive s'ouvre.
 * - Pas de note générale dans cette fenêtre (D67, demande de Nassim) : elle se
 *   saisit dans la pop-up sportive (« Rôle et note »). Les notes des qualités,
 *   elles, se saisissent ici (section Évaluations), avec leur historique.
 * - « Enregistrer » et « Annuler » restent collés en bas, au-dessus du clavier.
 */
export function FenetreFiche({
  joueur,
  equipes,
  equipeParDefaut,
  refonteDisponible,
  onFermer,
}: {
  joueur: JoueurEffectif | null;
  equipes: readonly Equipe[];
  equipeParDefaut: string | null;
  refonteDisponible: boolean;
  onFermer: () => void;
}) {
  const router = useRouter();
  const creation = joueur === null;
  const lectureSeule = joueur !== null && !joueur.peutModifier;
  const aujourdhui = aujourdhuiAParis();

  const initiale = useMemo(() => saisieDe(joueur), [joueur]);
  const [saisie, setSaisie] = useState<Saisie>(initiale);
  // L'équipe par défaut doit être l'une de celles qu'on a le droit de choisir.
  const [equipeId, setEquipeId] = useState(
    equipes.some((equipe) => equipe.id === equipeParDefaut) ? (equipeParDefaut ?? "") : (equipes[0]?.id ?? "")
  );
  // Une création réussie dont la suite (les notes) a échoué : le prochain
  // « Enregistrer » MODIFIE cette fiche au lieu d'en créer une seconde.
  const [idCree, setIdCree] = useState<string | null>(null);
  const [section, setSection] = useState<Section>("identite");
  const [erreurs, setErreurs] = useState<Partial<Record<ChampFiche, ErreurChamp>>>({});
  const [message, setMessage] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);
  const [notes, setNotes] = useState<Partial<Record<Attribut, string>>>({});
  const [dateNotes, setDateNotes] = useState(aujourdhui);
  const [enCours, demarrer] = useTransition();
  const dialogue = useRef<HTMLDialogElement>(null);

  const modifiee =
    JSON.stringify(saisie) !== JSON.stringify(initiale) ||
    Object.values(notes).some((valeur) => valeur !== undefined && valeur !== "");

  // <dialog> natif : focus piégé, Échap, fond inerte, sans bibliothèque.
  useEffect(() => {
    const boite = dialogue.current;
    if (boite === null) return;
    if (!boite.open) boite.showModal();
    return () => boite.close();
  }, []);

  const fermer = useCallback(() => {
    if (modifiee && !lectureSeule && !window.confirm(textes.module.quitterSansEnregistrer)) return;
    onFermer();
  }, [modifiee, lectureSeule, onFermer]);

  function changer(champ: string, valeur: unknown) {
    setSaisie((avant) => ({ ...avant, [champ]: valeur }));
    setErreurs((avant) => {
      if (!(champ in avant)) return avant;
      const suite = { ...avant };
      delete suite[champ as ChampFiche];
      return suite;
    });
  }

  function enregistrer() {
    if (enCours || lectureSeule) return;
    setMessage(null);
    const verification = validerFiche(saisie, aujourdhui);
    const notesASauver = Object.entries(notes)
      .filter(([, valeur]) => valeur !== undefined && valeur !== "")
      .map(([attribut, valeur]) => ({ attribut, note: Number(valeur) }));
    const noteFausse = notesASauver.some(({ attribut, note }) => {
      const { min, max } = bornesNote(attribut as Attribut);
      return !Number.isInteger(note) || note < min || note > max;
    });

    if (!verification.ok || noteFausse) {
      const champs = verification.ok ? {} : verification.erreurs;
      setErreurs(champs);
      const premier = Object.keys(champs)[0] as ChampFiche | undefined;
      setSection(
        noteFausse && premier === undefined
          ? "evaluations"
          : premier === undefined
            ? section
            : (SECTION_DU_CHAMP[premier] ?? "identite")
      );
      setMessage({ type: "erreur", texte: noteFausse ? textes.erreurs.noteInvalide : textes.module.corrigerChamps });
      return;
    }

    demarrer(async () => {
      try {
        const resultat = await sauverFiche({
          joueurId: joueur?.id ?? idCree,
          equipeId: creation && idCree === null ? equipeId : null,
          saisie,
        });
        if (!resultat.ok) {
          if (resultat.champs !== undefined) {
            setErreurs(resultat.champs);
            setMessage({ type: "erreur", texte: textes.module.corrigerChamps });
          } else {
            setMessage({
              type: "erreur",
              texte: resultat.code === "SAISIE_INVALIDE" ? textes.module.corrigerChamps : messageErreurBase(resultat.code),
            });
          }
          return;
        }
        if (creation) setIdCree(resultat.valeur);
        if (notesASauver.length > 0) {
          const resultatNotes = await sauverNotes({ joueurId: resultat.valeur, evalueLe: dateNotes, notes: notesASauver });
          if (!resultatNotes.ok) {
            setMessage({ type: "erreur", texte: messageErreurBase(resultatNotes.code === "SAISIE_INVALIDE" ? "NOTE_INVALIDE" : resultatNotes.code) });
            router.refresh();
            return;
          }
        }
        router.refresh();
        onFermer();
      } catch {
        setMessage({ type: "erreur", texte: textes.module.erreurReseau });
      }
    });
  }

  const age = ageCalcule(String(saisie.dateNaissance), aujourdhui);
  const mineur = estMineurA(String(saisie.dateNaissance), aujourdhui);

  return (
    <dialog
      ref={dialogue}
      className="fenetre-fiche"
      aria-labelledby="titre-fenetre-fiche"
      onCancel={(evenement) => {
        evenement.preventDefault();
        fermer();
      }}
      data-test="fenetre-fiche"
    >
      <form
        className="flex h-full flex-col"
        noValidate
        onSubmit={(evenement) => {
          evenement.preventDefault();
          enregistrer();
        }}
      >
        <header className="flex items-center gap-3 border-b border-secondaire/20 px-4 py-3">
          <h2 id="titre-fenetre-fiche" className="flex-1 truncate text-lg text-texte">
            {creation ? textes.module.titreCreation : textes.module.titreModification}
          </h2>
          <button
            type="button"
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-secondaire/40 text-xl"
            aria-label={textes.module.fermer}
            onClick={fermer}
            data-test="fermer-fiche"
          >
            <span aria-hidden>×</span>
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col large:flex-row">
          {/* Les sections : rangée qui défile sur téléphone, colonne sur tablette. */}
          <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-secondaire/20 px-3 py-2 large:w-44 large:flex-col large:border-b-0 large:border-r" aria-label={textes.module.titreModification}>
            {joueur !== null || creation ? (
              <div className="mb-2 hidden large:block">
                {joueur === null ? (
                  <p className="text-xs text-secondaire">{textes.module.photoApresCreation}</p>
                ) : (
                  <PhotoFiche joueur={joueur} modifiable={!lectureSeule} />
                )}
              </div>
            ) : null}
            {SECTIONS.map((nom) => (
              <button
                key={nom}
                type="button"
                className={`shrink-0 rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                  section === nom ? "bg-accent text-fond" : "text-secondaire"
                }`}
                onClick={() => setSection(nom)}
                aria-current={section === nom ? "true" : undefined}
                data-test={`section-${nom}`}
              >
                {LIBELLE_SECTION[nom]}
              </button>
            ))}
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
            {lectureSeule ? <p className="message-attention mb-3">{textes.module.lectureSeuleFiche}</p> : null}
            {!refonteDisponible ? <p className="message-attention mb-3">{textes.module.migrationAJouer}</p> : null}

            <fieldset disabled={lectureSeule || enCours} className="space-y-4">
              {section === "identite" ? (
                <>
                  <div className="large:hidden">
                    {joueur === null ? (
                      <p className="text-xs text-secondaire">{textes.module.photoApresCreation}</p>
                    ) : (
                      <PhotoFiche joueur={joueur} modifiable={!lectureSeule} />
                    )}
                  </div>
                  <Grille>
                    <Champ nom="nom" libelle={textes.module.nom} obligatoire erreur={erreurs.nom}>
                      <input id="nom" className="champ" value={String(saisie.nom)} maxLength={60} autoComplete="family-name" onChange={(e) => changer("nom", e.target.value)} data-test="champ-nom" />
                    </Champ>
                    <Champ nom="prenom" libelle={textes.module.prenom} obligatoire erreur={erreurs.prenom}>
                      <input id="prenom" className="champ" value={String(saisie.prenom)} maxLength={60} autoComplete="given-name" onChange={(e) => changer("prenom", e.target.value)} data-test="champ-prenom" />
                    </Champ>
                    <Champ nom="dateNaissance" libelle={textes.module.dateNaissance} obligatoire erreur={erreurs.dateNaissance}>
                      <input id="dateNaissance" type="date" className="champ" max={aujourdhui} value={String(saisie.dateNaissance)} onChange={(e) => changer("dateNaissance", e.target.value)} data-test="champ-naissance" />
                    </Champ>
                    <Champ nom="age" libelle={textes.module.ageCalcule}>
                      <input id="age" className="champ text-secondaire" readOnly value={age === null ? "" : `${formaterNombre(age)} ${textes.fiche.ans}`} tabIndex={-1} />
                    </Champ>
                    <Champ nom="nationalite" libelle={textes.module.nationalite} erreur={erreurs.nationalite}>
                      <select id="nationalite" className="champ" value={String(saisie.nationalite)} onChange={(e) => changer("nationalite", e.target.value)} data-test="champ-nationalite">
                        <option value="">{textes.module.nonRenseigne}</option>
                        {paysParNom().map((pays) => (
                          <option key={pays.code} value={pays.code}>{pays.nom}</option>
                        ))}
                      </select>
                    </Champ>
                    <Champ nom="tailleCm" libelle={textes.module.tailleCm} erreur={erreurs.tailleCm}>
                      <input id="tailleCm" type="number" inputMode="numeric" min={120} max={230} className="champ" value={String(saisie.tailleCm)} onChange={(e) => changer("tailleCm", e.target.value)} data-test="champ-taille" />
                    </Champ>
                    <Champ nom="poidsKg" libelle={textes.module.poidsKg} erreur={erreurs.poidsKg}>
                      <input id="poidsKg" type="number" inputMode="numeric" min={35} max={160} className="champ" value={String(saisie.poidsKg)} onChange={(e) => changer("poidsKg", e.target.value)} data-test="champ-poids" />
                    </Champ>
                    <Champ nom="numeroLicence" libelle={textes.module.licence} erreur={erreurs.numeroLicence}>
                      <input id="numeroLicence" className="champ" maxLength={20} autoCapitalize="characters" value={String(saisie.numeroLicence)} onChange={(e) => changer("numeroLicence", e.target.value)} data-test="champ-licence" />
                    </Champ>
                    <Champ nom="numero" libelle={textes.module.numero} erreur={erreurs.numero}>
                      <input id="numero" type="number" inputMode="numeric" min={1} max={99} className="champ" value={String(saisie.numero)} onChange={(e) => changer("numero", e.target.value)} data-test="champ-numero" />
                    </Champ>
                    <Champ nom="dateArrivee" libelle={textes.module.dateArrivee} erreur={erreurs.dateArrivee}>
                      <input id="dateArrivee" type="date" className="champ" max={aujourdhui} value={String(saisie.dateArrivee)} onChange={(e) => changer("dateArrivee", e.target.value)} />
                    </Champ>
                    <Champ nom="statutAdministratif" libelle={textes.module.statutAdministratif} erreur={erreurs.statutAdministratif}>
                      <select id="statutAdministratif" className="champ" value={String(saisie.statutAdministratif)} onChange={(e) => changer("statutAdministratif", e.target.value)}>
                        <option value="">{textes.module.nonRenseigne}</option>
                        {STATUTS_ADMINISTRATIFS.map((statut) => (
                          <option key={statut} value={statut}>{textes.statutsAdministratifs[statut]}</option>
                        ))}
                      </select>
                    </Champ>
                    {creation ? (
                      <Champ nom="equipe" libelle={textes.module.equipePrincipale}>
                        <select id="equipe" className="champ" value={equipeId} onChange={(e) => setEquipeId(e.target.value)} data-test="champ-equipe">
                          {equipes.map((equipe) => (
                            <option key={equipe.id} value={equipe.id}>{equipe.nom}</option>
                          ))}
                        </select>
                      </Champ>
                    ) : (
                      <Champ nom="equipes" libelle={textes.module.equipesActuelles}>
                        <p className="py-2 text-sm text-texte">
                          {joueur.equipes.length === 0 ? textes.module.sansEquipe : joueur.equipes.map((equipe) => equipe.nom).join(" · ")}
                        </p>
                        <p className="text-xs text-secondaire">{textes.module.equipesAide}</p>
                        <Link href={`/joueurs/${joueur.id}`} className="mt-1 inline-flex min-h-11 items-center text-sm text-accent underline" data-test="lien-fiche-complete">
                          {textes.module.ouvrirFicheComplete}
                        </Link>
                      </Champ>
                    )}
                  </Grille>

                  <fieldset className="space-y-2 rounded-xl border border-secondaire/20 p-3">
                    <legend className="px-1 text-sm text-secondaire">{textes.module.consentements}</legend>
                    {mineur ? <p className="message-attention">{textes.module.mineur}</p> : null}
                    <Case libelle={textes.module.consentementDonnees} coche={saisie.consentementDonnees === true} onChange={(valeur) => changer("consentementDonnees", valeur)} />
                    <Grille>
                      <Champ nom="representantLegalNom" libelle={textes.module.representantNom} erreur={erreurs.representantLegalNom}>
                        <input id="representantLegalNom" className="champ" maxLength={120} value={String(saisie.representantLegalNom)} onChange={(e) => changer("representantLegalNom", e.target.value)} />
                      </Champ>
                      <Champ nom="representantLegalContact" libelle={textes.module.representantContact} erreur={erreurs.representantLegalContact}>
                        <input id="representantLegalContact" className="champ" maxLength={180} value={String(saisie.representantLegalContact)} onChange={(e) => changer("representantLegalContact", e.target.value)} />
                      </Champ>
                    </Grille>
                    <Case libelle={textes.module.consentementRepresentant} coche={saisie.consentementRepresentant === true} onChange={(valeur) => changer("consentementRepresentant", valeur)} />
                    {erreurs.consentementRepresentant === undefined ? null : (
                      <p className="text-xs text-erreur">{textes.erreursChamp[erreurs.consentementRepresentant]}</p>
                    )}
                  </fieldset>
                </>
              ) : null}

              {section === "sport" ? (
                <>
                  <fieldset>
                    <legend className="etiquette">
                      {textes.module.postes} <span className="text-erreur">*</span>
                    </legend>
                    <div className="flex flex-wrap gap-2">
                      {POSTES.map((poste) => {
                        const coche = saisie.postes.includes(poste);
                        return (
                          <label key={poste} className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm ${coche ? "border-accent text-texte" : "border-secondaire/30 text-secondaire"}`}>
                            <input
                              type="checkbox"
                              className="size-5 accent-accent"
                              checked={coche}
                              onChange={() =>
                                changer("postes", coche ? saisie.postes.filter((p) => p !== poste) : [...saisie.postes, poste])
                              }
                            />
                            {textes.postes[poste]}
                          </label>
                        );
                      })}
                    </div>
                    <p className="mt-1 text-xs text-secondaire">{textes.module.postesAide}</p>
                    {erreurs.postes === undefined ? null : <p className="mt-1 text-xs text-erreur" role="alert">{textes.erreursChamp[erreurs.postes]}</p>}
                  </fieldset>
                  <Grille>
                    <Champ nom="piedFort" libelle={textes.module.piedFort} obligatoire erreur={erreurs.piedFort}>
                      <select id="piedFort" className="champ" value={String(saisie.piedFort)} onChange={(e) => changer("piedFort", e.target.value)}>
                        {PIEDS.map((pied) => (
                          <option key={pied} value={pied}>{textes.pieds[pied]}</option>
                        ))}
                      </select>
                    </Champ>
                    <Champ nom="roleSportif" libelle={textes.module.roleSportif} erreur={erreurs.roleSportif}>
                      <input id="roleSportif" className="champ" maxLength={40} value={String(saisie.roleSportif)} onChange={(e) => changer("roleSportif", e.target.value)} />
                    </Champ>
                    <Champ nom="objectifTactique" libelle={textes.module.objectifTactique} erreur={erreurs.objectifTactique}>
                      <select id="objectifTactique" className="champ" value={String(saisie.objectifTactique)} onChange={(e) => changer("objectifTactique", e.target.value)}>
                        <option value="">{textes.module.nonRenseigne}</option>
                        {OBJECTIFS.map((objectif) => (
                          <option key={objectif} value={objectif}>{textes.objectifs[objectif]}</option>
                        ))}
                      </select>
                    </Champ>
                    <Champ nom="typeAcceleration" libelle={textes.module.typeAcceleration} erreur={erreurs.typeAcceleration}>
                      <select id="typeAcceleration" className="champ" value={String(saisie.typeAcceleration)} onChange={(e) => changer("typeAcceleration", e.target.value)}>
                        <option value="">{textes.module.nonRenseigne}</option>
                        {ACCELERATIONS.map((acceleration) => (
                          <option key={acceleration} value={acceleration}>{textes.accelerations[acceleration]}</option>
                        ))}
                      </select>
                    </Champ>
                  </Grille>
                  <fieldset>
                    <legend className="etiquette">{textes.module.stylesJeu}</legend>
                    <ul className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
                      {STYLES_JEU.map((style) => {
                        const coche = saisie.stylesJeu.includes(style);
                        return (
                          <li key={style}>
                            <label className={`flex min-h-11 items-center gap-2 rounded-xl border px-2 text-sm ${coche ? "border-accent text-texte" : "border-secondaire/25 text-secondaire"}`}>
                              <input
                                type="checkbox"
                                className="size-5 accent-accent"
                                checked={coche}
                                onChange={() =>
                                  changer("stylesJeu", coche ? saisie.stylesJeu.filter((s) => s !== style) : [...saisie.stylesJeu, style])
                                }
                              />
                              <span className="size-7 shrink-0"><PictoStyle style={style} actif={coche} /></span>
                              {textes.stylesJeu[style]}
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                    {erreurs.stylesJeu === undefined ? null : <p className="mt-1 text-xs text-erreur">{textes.erreursChamp[erreurs.stylesJeu]}</p>}
                  </fieldset>
                </>
              ) : null}

              {section === "sante" ? (
                <>
                  <p className="text-xs text-secondaire">{textes.module.santeAide}</p>
                  <Grille>
                    <Champ nom="disponibilite" libelle={textes.module.disponibilite} erreur={erreurs.disponibilite}>
                      <select id="disponibilite" className="champ" value={String(saisie.disponibilite)} onChange={(e) => changer("disponibilite", e.target.value)} data-test="champ-disponibilite">
                        <option value="">{textes.module.nonRenseigne}</option>
                        {DISPONIBILITES.map((valeur) => (
                          <option key={valeur} value={valeur}>{textes.disponibilites[valeur]}</option>
                        ))}
                      </select>
                    </Champ>
                    <Champ nom="reprisePrevue" libelle={textes.module.reprisePrevue} erreur={erreurs.reprisePrevue}>
                      <input id="reprisePrevue" type="date" className="champ" value={String(saisie.reprisePrevue)} onChange={(e) => changer("reprisePrevue", e.target.value)} />
                    </Champ>
                  </Grille>
                </>
              ) : null}

              {section === "condition" ? (
                <>
                  <p className="text-xs text-secondaire">{textes.module.conditionAide}</p>
                  <Grille>
                    {(["forme", "moral"] as const).map((champ) => (
                      <Champ key={champ} nom={champ} libelle={champ === "forme" ? textes.module.forme : textes.module.moral} erreur={erreurs[champ]}>
                        <select id={champ} className="champ" value={String(saisie[champ])} onChange={(e) => changer(champ, e.target.value)}>
                          <option value="">{textes.module.nonRenseigne}</option>
                          {([5, 4, 3, 2, 1] as const).map((niveau) => (
                            <option key={niveau} value={niveau}>{`${niveau} · ${textes.niveaux[niveau]}`}</option>
                          ))}
                        </select>
                      </Champ>
                    ))}
                    <Champ nom="conditionPct" libelle={textes.module.conditionPct} erreur={erreurs.conditionPct}>
                      <input id="conditionPct" type="number" inputMode="numeric" min={0} max={100} className="champ" value={String(saisie.conditionPct)} onChange={(e) => changer("conditionPct", e.target.value)} />
                    </Champ>
                    <Champ nom="energiePct" libelle={textes.module.energiePct} erreur={erreurs.energiePct}>
                      <input id="energiePct" type="number" inputMode="numeric" min={0} max={100} className="champ" value={String(saisie.energiePct)} onChange={(e) => changer("energiePct", e.target.value)} />
                    </Champ>
                  </Grille>
                  <p className="text-xs text-secondaire">{textes.module.formeAide}</p>
                </>
              ) : null}

              {section === "statistiques" ? <Statistiques joueur={joueur} /> : null}

              {section === "evaluations" ? (
                <Evaluations joueur={joueur} notes={notes} setNotes={setNotes} dateNotes={dateNotes} setDateNotes={setDateNotes} aujourdhui={aujourdhui} />
              ) : null}

              {section === "progression" ? <Progression joueur={joueur} /> : null}
            </fieldset>
          </div>
        </div>

        <footer className="border-t border-secondaire/20 bg-carte px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {message === null ? null : (
            <p className={`mb-2 text-sm ${message.type === "ok" ? "text-accent" : "text-erreur"}`} role="alert" data-test="message-fiche">
              {message.texte}
            </p>
          )}
          <div className="flex gap-2">
            <button type="button" className="bouton-secondaire flex-1" onClick={fermer} data-test="annuler-fiche">
              {textes.module.annuler}
            </button>
            {lectureSeule ? null : (
              <button type="submit" className="bouton-principal flex-1" disabled={enCours} data-test="enregistrer-fiche">
                {enCours ? textes.module.enregistrement : textes.module.enregistrerFiche}
              </button>
            )}
          </div>
        </footer>
      </form>
    </dialog>
  );
}

function Grille({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">{children}</div>;
}

function Champ({
  nom,
  libelle,
  obligatoire = false,
  erreur,
  children,
}: {
  nom: string;
  libelle: string;
  obligatoire?: boolean;
  erreur?: ErreurChamp | undefined;
  children: React.ReactNode;
}) {
  return (
    <div className={erreur === undefined ? "" : "champ-en-erreur"}>
      <label className="etiquette" htmlFor={nom}>
        {libelle}
        {obligatoire ? <span className="text-erreur"> *</span> : null}
      </label>
      {children}
      {erreur === undefined ? null : (
        <p className="mt-1 text-xs text-erreur" role="alert" data-test={`erreur-${nom}`}>
          {textes.erreursChamp[erreur]}
        </p>
      )}
    </div>
  );
}

function Case({ libelle, coche, onChange }: { libelle: string; coche: boolean; onChange: (valeur: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-start gap-3 text-sm text-texte">
      <input type="checkbox" className="mt-1 size-5 shrink-0 accent-accent" checked={coche} onChange={(e) => onChange(e.target.checked)} />
      {libelle}
    </label>
  );
}

function PhotoFiche({ joueur, modifiable }: { joueur: JoueurEffectif; modifiable: boolean }) {
  const router = useRouter();
  const champ = useRef<HTMLInputElement>(null);
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);

  async function envoyer(fichier: File) {
    setErreur(null);
    const image = await reduire(fichier);
    if (image === null) {
      setErreur(textes.fiche.photoIllisible);
      return;
    }
    const donnees = new FormData();
    donnees.set("joueurId", joueur.id);
    donnees.set("photo", image, "photo");
    demarrer(async () => {
      const resultat = await envoyerPhoto(donnees).catch(() => null);
      if (resultat === null) setErreur(textes.module.erreurReseau);
      else if (!resultat.ok) setErreur(resultat.code === "SAISIE_INVALIDE" ? textes.fiche.photoIllisible : messageErreurBase(resultat.code));
      else router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-3 large:flex-col large:items-start" data-test="photo-fiche">
      <Portrait joueur={{ prenom: joueur.prenom, nom: joueur.nom, numero: null, nationalite: joueur.nationalite, photo: joueur.photo }} taille="grand" />
      {modifiable ? (
        <div className="flex flex-col gap-1">
          <input ref={champ} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => {
            const fichier = e.target.files?.[0];
            e.target.value = "";
            if (fichier !== undefined) void envoyer(fichier);
          }} />
          <button type="button" className="bouton-secondaire px-3 py-2 text-xs" disabled={enCours} onClick={() => champ.current?.click()}>
            {enCours ? textes.fiche.photoEnvoi : joueur.photo === null ? textes.fiche.photoChoisir : textes.fiche.photoChanger}
          </button>
          {joueur.photoLe === null ? null : (
            <button type="button" className="bouton-secondaire px-3 py-2 text-xs text-secondaire" disabled={enCours} onClick={() => demarrer(async () => {
              const resultat = await enleverPhoto(joueur.id).catch(() => null);
              if (resultat === null || !resultat.ok) setErreur(resultat === null ? textes.module.erreurReseau : messageErreurBase(resultat.code === "SAISIE_INVALIDE" ? "ACCES_REFUSE" : resultat.code));
              else router.refresh();
            })}>
              {textes.fiche.photoRetirer}
            </button>
          )}
          {erreur === null ? null : <p className="text-xs text-erreur">{erreur}</p>}
        </div>
      ) : null}
    </div>
  );
}

function Statistiques({ joueur }: { joueur: JoueurEffectif | null }) {
  const temps = joueur?.tempsDeJeu ?? null;
  return (
    <section data-test="statistiques-fiche">
      <p className="mb-3 text-xs text-secondaire">{textes.module.statsAide}</p>
      {temps === null || temps.matchsJoues === 0 ? (
        <p className="text-sm text-secondaire">{textes.module.aucunMatch}</p>
      ) : (
        <dl className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-4">
          {(
            [
              [textes.module.matchsJoues, temps.matchsJoues],
              [textes.module.titularisations, temps.matchsTitulaire],
              [textes.module.entrees, temps.matchsJoues - temps.matchsTitulaire],
              [textes.module.minutes, temps.minutes],
              [textes.module.buts, temps.buts],
              [textes.module.passesD, temps.passesD],
              [textes.module.cartonsJaunes, temps.cartonsJaunes],
              [textes.module.cartonsRouges, temps.cartonsRouges],
            ] as const
          ).map(([libelle, valeur]) => (
            <div key={libelle} className="rounded-xl border border-secondaire/20 bg-fond px-2 py-2 text-center">
              <dt className="text-[11px] text-secondaire">{libelle}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-texte">{formaterNombre(valeur)}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-3 text-xs text-secondaire">{textes.module.statsNonCollectees}</p>
    </section>
  );
}

function Evaluations({
  joueur,
  notes,
  setNotes,
  dateNotes,
  setDateNotes,
  aujourdhui,
}: {
  joueur: JoueurEffectif | null;
  notes: Partial<Record<Attribut, string>>;
  setNotes: (suite: Partial<Record<Attribut, string>>) => void;
  dateNotes: string;
  setDateNotes: (date: string) => void;
  aujourdhui: string;
}) {
  const [historique, setHistorique] = useState<NoteHistorique[] | null>(null);
  useEffect(() => {
    if (joueur === null) return;
    let actif = true;
    void historiqueNotes(joueur.id)
      .catch(() => [])
      .then((lignes) => {
        if (actif) setHistorique(lignes);
      });
    return () => {
      actif = false;
    };
  }, [joueur]);

  return (
    <section data-test="evaluations-fiche">
      <p className="mb-3 text-xs text-secondaire">{textes.module.evaluationsAide}</p>
      <div className="mb-3 max-w-xs">
        <label className="etiquette" htmlFor="dateNotes">{textes.module.dateEvaluation}</label>
        <input id="dateNotes" type="date" className="champ" max={aujourdhui} value={dateNotes} onChange={(e) => setDateNotes(e.target.value)} />
      </div>
      <ul className="divide-y divide-secondaire/15 rounded-xl border border-secondaire/20">
        {ATTRIBUTS.filter((attribut) => attribut !== "generale").map((attribut) => {
          const actuelle = joueur?.notes[attribut];
          const { min, max } = bornesNote(attribut);
          return (
            <li key={attribut} className="flex items-center gap-3 px-3 py-2">
              <label htmlFor={`note-${attribut}`} className="flex-1 text-sm text-texte">
                {textes.attributs[attribut]}
                {attribut === "gestes_techniques" ? <span className="text-xs text-secondaire">{` (1–5 ${textes.module.etoiles})`}</span> : null}
              </label>
              <span className="w-16 text-right text-xs text-secondaire">
                {actuelle === undefined ? textes.module.nonEvalue : `${textes.module.noteActuelle} ${actuelle.note}`}
              </span>
              <input
                id={`note-${attribut}`}
                type="number"
                inputMode="numeric"
                min={min}
                max={max}
                placeholder={textes.module.nouvelleNote}
                className="champ w-24 py-2 text-center"
                value={notes[attribut] ?? ""}
                onChange={(e) => setNotes({ ...notes, [attribut]: e.target.value })}
                data-test={`note-${attribut}`}
              />
            </li>
          );
        })}
      </ul>

      {joueur === null ? null : (
        <div className="mt-4">
          <h3 className="mb-2 text-sm text-texte">{textes.module.historique}</h3>
          {historique === null ? (
            <span className="squelette block h-10 rounded-xl" />
          ) : historique.length === 0 ? (
            <p className="text-sm text-secondaire">{textes.module.aucunHistorique}</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {historique.filter((ligne) => ligne.attribut !== "generale").slice(0, 40).map((ligne, index) => (
                <li key={`${ligne.attribut}-${ligne.evalueLe}-${index}`} className="flex justify-between gap-2 border-b border-secondaire/10 py-1">
                  <span className="text-texte">{textes.attributs[ligne.attribut]}</span>
                  <span className="text-secondaire">
                    {formaterNombre(ligne.note)} · {formaterDate(ligne.evalueLe)}
                    {ligne.auteur === null ? "" : ` · ${textes.module.par} ${ligne.auteur}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function Progression({ joueur }: { joueur: JoueurEffectif | null }) {
  const [apercu, setApercu] = useState<ApercuJoueur | null | undefined>(undefined);
  useEffect(() => {
    if (joueur === null) return;
    let actif = true;
    void lireApercuJoueur(joueur.id)
      .catch(() => null)
      .then((resultat) => {
        if (actif) setApercu(resultat);
      });
    return () => {
      actif = false;
    };
  }, [joueur]);

  if (joueur === null) return <p className="text-sm text-secondaire">{textes.module.progressionAide}</p>;
  if (apercu === undefined) return <span className="squelette block h-24 rounded-xl" />;
  if (apercu === null) return <p className="text-sm text-secondaire">{textes.equipe.indisponible}</p>;

  return (
    <section data-test="progression-fiche">
      <p className="mb-3 text-xs text-secondaire">{textes.module.progressionAide}</p>
      <h3 className="text-sm text-texte">{textes.equipe.titrePresence}</h3>
      {apercu.presence.seancesConvoque === 0 ? (
        <p className="mt-1 text-sm text-secondaire">{textes.equipe.jamaisPointe}</p>
      ) : (
        <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-secondaire/20 px-1 py-2">
            <dt className="text-[11px] text-secondaire">{textes.equipe.tauxSaison}</dt>
            <dd className="font-semibold">{formaterPourcentage(apercu.presence.tauxSaison)}</dd>
          </div>
          <div className="rounded-xl border border-secondaire/20 px-1 py-2">
            <dt className="text-[11px] text-secondaire">{textes.equipe.tauxQuatreSemaines}</dt>
            <dd className="font-semibold">{formaterPourcentage(apercu.presence.tauxQuatreSemaines)}</dd>
          </div>
          <div className="rounded-xl border border-secondaire/20 px-1 py-2">
            <dt className="text-[11px] text-secondaire">{textes.equipe.serie}</dt>
            <dd className="font-semibold">{accorder(apercu.presence.serie, textes.equipe.seance, textes.equipe.seances)}</dd>
          </div>
        </dl>
      )}
      <h3 className="mt-4 text-sm text-texte">{textes.module.mesuresCentre}</h3>
      {apercu.profil.length === 0 ? (
        <p className="mt-1 text-sm text-secondaire">{textes.module.nonEvalue}</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {apercu.profil.map((ligne) => (
            <li key={ligne.dimension} className="flex items-baseline justify-between gap-3 rounded-lg border border-secondaire/15 px-3 py-1.5 text-sm">
              <span className="truncate">{ligne.dimension}</span>
              {ligne.mesure === null ? (
                <span className="text-secondaire">{textes.module.nonEvalue}</span>
              ) : (
                <span className="mesure text-sm">{formaterMesure(ligne.mesure.valeur, ligne.mesure.unite, ligne.mesure.erreurType, ligne.mesure.decimales)}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

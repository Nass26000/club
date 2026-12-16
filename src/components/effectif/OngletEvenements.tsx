"use client";

import { useMemo, useRef, useState, useTransition, type FormEvent } from "react";

import { useRouter } from "next/navigation";

import { KpiInfo } from "@/components/KpiInfo";
import { formaterDate } from "@/lib/affichage";
import { ajouterEvenementAction, effacerEvenementAction } from "@/lib/comportement/actions";
import { debutDeLaPeriode, scoreComportemental } from "@/lib/comportement/score";
import {
  LONGUEUR_DESCRIPTION,
  TYPES_EVENEMENT,
  type EvenementComportement,
  type TypeEvenement,
} from "@/lib/comportement/types";
import type { JoueurEffectif } from "@/lib/effectif/depot";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { messageErreurBase } from "@/lib/messages";
import { textes } from "@/textes/fr";

import { MessageRetour, type Retour } from "./Indicateurs";

const T = textes.comportement;

/**
 * L'onglet « Événements » du module Effectif (D100), pour le staff : noter un
 * fait de comportement (absence non prévenue, comportement inadapté, carton),
 * et relire ceux des 12 derniers mois, joueur par joueur, avec leur score.
 * La base ne laisse lire et écrire que le staff du joueur (migration 0024).
 */
export function OngletEvenements({
  joueurs,
  evenements,
}: {
  /** Les joueurs de l'équipe choisie, non archivés. */
  joueurs: readonly JoueurEffectif[];
  evenements: readonly EvenementComportement[] | "pas-a-jour" | "erreur";
}) {
  const router = useRouter();
  const dernierEnvoi = useRef<{ contenu: string; id: string } | null>(null);
  const aujourdhui = aujourdhuiAParis();
  const [joueurId, setJoueurId] = useState("");
  const [type, setType] = useState<TypeEvenement | "">("");
  const [date, setDate] = useState(aujourdhui);
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState<Retour | null>(null);
  const [enCours, demarrer] = useTransition();

  const parJoueur = useMemo(() => {
    const liste = evenements === "pas-a-jour" || evenements === "erreur" ? [] : evenements;
    return joueurs
      .map((joueur) => {
        const siens = liste.filter((evenement) => evenement.joueurId === joueur.id);
        return { joueur, evenements: siens, score: scoreComportemental(siens, aujourdhui) };
      })
      .filter((ligne) => ligne.evenements.length > 0);
  }, [evenements, joueurs, aujourdhui]);

  if (evenements === "pas-a-jour") {
    return (
      <p className="message-attention text-sm" data-test="evenements-pas-a-jour">
        {T.pasAJour}
      </p>
    );
  }
  if (evenements === "erreur") {
    return (
      <p className="message-erreur text-sm" role="alert" data-test="evenements-erreur">
        {T.erreurLecture}
      </p>
    );
  }

  function enregistrer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    setMessage(null);
    // Après une coupure, renvoyer LE MÊME événement garde son identifiant : ses
    // points ne comptent qu'une fois. Changé d'un mot ou d'un joueur, c'en est un
    // autre : sans nouvel identifiant, la base l'ignorerait en silence.
    const contenu = JSON.stringify([joueurId, type, date, description]);
    const id =
      dernierEnvoi.current?.contenu === contenu ? dernierEnvoi.current.id : crypto.randomUUID();
    dernierEnvoi.current = { contenu, id };
    demarrer(async () => {
      const resultat = await ajouterEvenementAction({
        id,
        joueurId,
        type,
        date,
        description,
      }).catch(() => null);
      if (resultat === null) {
        setMessage({ type: "erreur", texte: textes.module.erreurReseau });
      } else if (resultat.ok) {
        setMessage({ type: "ok", texte: T.ajoute });
        dernierEnvoi.current = null;
        setType("");
        setDescription("");
        setDate(aujourdhui);
        router.refresh();
      } else {
        setMessage({ type: "erreur", texte: messageErreurBase(resultat.code) });
      }
    });
  }

  function effacer(id: string) {
    if (!window.confirm(T.confirmerEffacement)) return;
    setMessage(null);
    demarrer(async () => {
      const resultat = await effacerEvenementAction(id).catch(() => null);
      if (resultat === null) setMessage({ type: "erreur", texte: textes.module.erreurReseau });
      else if (resultat.ok) {
        setMessage({ type: "ok", texte: T.efface });
        router.refresh();
      } else setMessage({ type: "erreur", texte: messageErreurBase(resultat.code) });
    });
  }

  const pret = joueurId !== "" && type !== "" && description.trim().length > 0 && !enCours;

  return (
    <div className="space-y-4" data-test="onglet-evenements">
      <p className="text-sm text-secondaire">{T.aide}</p>

      <form onSubmit={enregistrer} className="panneau space-y-3" data-test="formulaire-evenement">
        <h2 className="text-base font-semibold text-texte">{T.ajouterTitre}</h2>
        {joueurs.length === 0 ? (
          <p className="text-sm text-secondaire">{T.aucunJoueur}</p>
        ) : null}
        <label className="block text-sm text-texte">
          {T.champJoueur}
          <select
            className="champ mt-1"
            value={joueurId}
            onChange={(e) => setJoueurId(e.target.value)}
            data-test="evenement-joueur"
          >
            <option value="">{T.choisirJoueur}</option>
            {/* Jamais sur sa propre fiche (D128) : la base le refuse aussi. */}
            {joueurs.filter((joueur) => joueur.estMoi !== true).map((joueur) => (
              <option key={joueur.id} value={joueur.id}>
                {joueur.prenom} {joueur.nom}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm text-texte">
          {T.champType}
          <select
            className="champ mt-1"
            value={type}
            onChange={(e) => setType(e.target.value as TypeEvenement | "")}
            data-test="evenement-type"
          >
            <option value="">—</option>
            {TYPES_EVENEMENT.map((valeur) => (
              <option key={valeur} value={valeur}>
                {T.types[valeur]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm text-texte">
          {T.champDate}
          <input
            type="date"
            className="champ mt-1"
            value={date}
            min={debutDeLaPeriode(aujourdhui)}
            max={aujourdhui}
            onChange={(e) => setDate(e.target.value)}
            data-test="evenement-date"
          />
        </label>
        <label className="block text-sm text-texte">
          {T.champDescription}
          <textarea
            className="champ mt-1 min-h-24"
            value={description}
            maxLength={LONGUEUR_DESCRIPTION}
            onChange={(e) => setDescription(e.target.value)}
            data-test="evenement-description"
          />
          <span className="mt-1 block text-xs text-secondaire">{T.champDescriptionAide}</span>
        </label>
        <MessageRetour message={message} test="message-evenement" />
        <button type="submit" className="bouton-principal" disabled={!pret} data-test="ajouter-evenement">
          {T.ajouter}
        </button>
      </form>

      <section className="panneau" data-test="liste-evenements">
        <h2 className="text-base font-semibold text-texte">
          {T.listeTitre}
          <KpiInfo id="effectif.scoreComportement" />
        </h2>
        {parJoueur.length === 0 ? (
          <p className="mt-2 text-sm text-secondaire" data-test="aucun-evenement">
            {T.aucun}
          </p>
        ) : (
          <ul className="mt-3 space-y-4">
            {parJoueur.map(({ joueur, evenements: siens, score }) => (
              <li key={joueur.id} data-test="evenements-joueur">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-semibold text-texte">
                    {joueur.prenom} {joueur.nom}
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-texte" data-test="score-joueur">
                    {T.scorePoints(score.points)}
                  </span>
                </p>
                <ul className="mt-2 space-y-2">
                  {siens.map((fait) => (
                    <li key={fait.id} className="verre p-3" data-test="evenement">
                      <p className="flex items-start justify-between gap-2 text-sm">
                        <span className="font-semibold text-texte">{T.types[fait.type]}</span>
                        <span className="shrink-0 text-xs text-secondaire">{formaterDate(fait.date)}</span>
                      </p>
                      <p className="mt-1 text-sm whitespace-pre-line text-texte/90">{fait.description}</p>
                      <button
                        type="button"
                        className="mt-2 text-xs text-secondaire underline underline-offset-4"
                        onClick={() => effacer(fait.id)}
                        disabled={enCours}
                        data-test="effacer-evenement"
                      >
                        {T.effacer}
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { useRouter } from "next/navigation";

import { apercuEffacement, supprimerJoueurDefinitivement } from "@/lib/effectif/actions";
import { empilerEchap } from "@/lib/interface/echap";
import { lignesEffacement, type ApercuEffacement } from "@/lib/joueurs/effacement";
import { messageErreurBase } from "@/lib/messages";
import { textes } from "@/textes/fr";

const T = textes.effacement;

/**
 * Effacer un joueur (D112) : la fenêtre dit ce qui part, ce qui reste, et fait
 * taper SUPPRIMER. La même depuis la liste de l'effectif et depuis la fiche.
 */
export function ConfirmationEffacement({
  joueur,
  onAnnuler,
  onFini,
}: {
  joueur: { id: string; prenom: string; nom: string };
  onAnnuler: () => void;
  onFini: (erreur: string | null) => void;
}) {
  const [saisie, setSaisie] = useState("");
  const [apercu, setApercu] = useState<ApercuEffacement | null>(null);
  const [enCours, demarrer] = useTransition();
  const champ = useRef<HTMLInputElement>(null);
  const confirme = saisie.trim().toUpperCase() === textes.module.motConfirmation;

  useEffect(() => {
    champ.current?.focus();
    // Échap par la pile des fenêtres : la confirmation seule se referme.
    return empilerEchap(onAnnuler);
  }, [onAnnuler]);

  useEffect(() => {
    let ouverte = true;
    // Le compte est une aide : s'il manque, la phrase générale suffit.
    apercuEffacement(joueur.id)
      .then((resultat) => {
        if (ouverte && resultat.ok) setApercu(resultat.valeur);
      })
      .catch(() => undefined);
    return () => {
      ouverte = false;
    };
  }, [joueur.id]);

  const lignes = apercu === null ? [] : lignesEffacement(apercu);

  return (
    <div className="fenetre-confirmation" role="alertdialog" aria-modal="true" aria-labelledby="titre-suppression" data-test="confirmation-suppression">
      <div className="panneau w-full max-w-sm space-y-3">
        <h2 id="titre-suppression" className="text-base text-erreur">{T.titre}</h2>
        <p className="text-sm font-semibold text-texte">{`${joueur.prenom} ${joueur.nom}`}</p>
        <p className="text-sm text-secondaire">{T.texte}</p>
        {lignes.length === 0 ? null : (
          <ul className="list-disc space-y-1 pl-5 text-sm text-texte" data-test="apercu-effacement">
            {lignes.map((ligne) => (
              <li key={ligne}>{ligne}</li>
            ))}
          </ul>
        )}
        <p className="text-xs text-secondaire">
          {apercu !== null && apercu.duels > 0 ? `${T.duelsRestent} ` : ""}
          {T.compteReste}
        </p>
        <label className="etiquette" htmlFor="confirmation-saisie">{T.saisie}</label>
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
            {T.bouton}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Le bouton en bas de la fiche du joueur (responsable). */
export function SupprimerFiche({ joueur }: { joueur: { id: string; prenom: string; nom: string } }) {
  const routeur = useRouter();
  const [ouverte, setOuverte] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const fermer = useCallback(() => setOuverte(false), []);

  return (
    <section className="panneau">
      <button
        type="button"
        className="min-h-11 w-full py-2 text-sm text-erreur underline"
        onClick={() => {
          setErreur(null);
          setOuverte(true);
        }}
        data-test="supprimer-fiche"
      >
        {textes.fiche.supprimerFiche}
      </button>
      <p className="mt-1 text-xs text-secondaire">{textes.fiche.supprimerFicheAide}</p>
      {erreur === null ? null : (
        <p className="message-erreur mt-3" role="alert">{erreur}</p>
      )}
      {ouverte ? (
        <ConfirmationEffacement
          joueur={joueur}
          onAnnuler={fermer}
          onFini={(souci) => {
            setOuverte(false);
            if (souci === null) routeur.replace("/effectif?onglet=liste");
            else setErreur(souci);
          }}
        />
      ) : null}
    </section>
  );
}

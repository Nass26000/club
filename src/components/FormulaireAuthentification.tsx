"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import {
  ErreurCompte,
  codeDepuisErreurSupabase,
  verifierSaisie,
  type CodeErreurCompte,
} from "@/lib/comptes/erreurs";
import { messageErreurCompte } from "@/lib/messages";
import { clientNavigateur } from "@/lib/supabase/navigateur";
import { textes } from "@/textes/fr";

type Mode = "connexion" | "inscription";

export function FormulaireAuthentification({
  baseConfiguree,
  destination = "/accueil",
}: {
  baseConfiguree: boolean;
  /** Où aller après la connexion. Sert aux liens d'invitation (S-01). */
  destination?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("connexion");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState<CodeErreurCompte | null>(
    baseConfiguree ? null : "BASE_NON_CONFIGUREE"
  );
  const [enCours, setEnCours] = useState(false);
  const [motDePasseOublieOuvert, setMotDePasseOublieOuvert] = useState(false);

  const inscription = mode === "inscription";

  function changerMode(nouveau: Mode) {
    setMode(nouveau);
    setErreur(baseConfiguree ? null : "BASE_NON_CONFIGUREE");
  }

  async function envoyer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    if (enCours) return;

    const probleme = verifierSaisie({
      email,
      motDePasse,
      ...(inscription ? { nom } : {}),
    });
    if (probleme !== null) {
      setErreur(probleme);
      return;
    }

    setErreur(null);
    setEnCours(true);
    try {
      const supabase = clientNavigateur();

      if (inscription) {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password: motDePasse,
          options: { data: { nom: nom.trim() } },
        });
        if (error !== null) throw error;
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: motDePasse,
        });
        if (error !== null) throw error;
      }

      router.replace(destination);
      router.refresh();
    } catch (probleme) {
      if (probleme instanceof ErreurCompte) {
        setErreur(probleme.code);
      } else {
        setErreur(codeDepuisErreurSupabase(probleme));
      }
      setEnCours(false);
    }
  }

  return (
    <section className="panneau" data-test="formulaire-authentification">
      <div className="mb-5 flex gap-2 rounded-xl border border-secondaire/20 p-1">
        <button
          type="button"
          onClick={() => changerMode("connexion")}
          aria-pressed={!inscription}
          data-test="onglet-connexion"
          className={
            inscription ? "bouton-onglet text-secondaire" : "bouton-onglet bg-accent text-fond"
          }
        >
          {textes.connexion.ongletConnexion}
        </button>
        <button
          type="button"
          onClick={() => changerMode("inscription")}
          aria-pressed={inscription}
          data-test="onglet-inscription"
          className={
            inscription ? "bouton-onglet bg-accent text-fond" : "bouton-onglet text-secondaire"
          }
        >
          {textes.connexion.ongletInscription}
        </button>
      </div>

      <form onSubmit={envoyer} noValidate className="space-y-4">
        {inscription ? (
          <div>
            <label className="etiquette" htmlFor="nom">
              {textes.connexion.champNom}
            </label>
            <input
              id="nom"
              name="nom"
              type="text"
              autoComplete="name"
              className="champ"
              value={nom}
              onChange={(evenement) => setNom(evenement.target.value)}
            />
            <p className="mt-1 text-xs text-secondaire">{textes.connexion.champNomAide}</p>
          </div>
        ) : null}

        <div>
          <label className="etiquette" htmlFor="email">
            {textes.connexion.champEmail}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            className="champ"
            value={email}
            onChange={(evenement) => setEmail(evenement.target.value)}
          />
        </div>

        <div>
          <label className="etiquette" htmlFor="mot-de-passe">
            {textes.connexion.champMotDePasse}
          </label>
          <input
            id="mot-de-passe"
            name="mot-de-passe"
            type="password"
            autoComplete={inscription ? "new-password" : "current-password"}
            className="champ"
            value={motDePasse}
            onChange={(evenement) => setMotDePasse(evenement.target.value)}
          />
          {inscription ? (
            <p className="mt-1 text-xs text-secondaire">
              {textes.connexion.champMotDePasseAide}
            </p>
          ) : null}
        </div>

        {erreur !== null ? (
          <p className="message-erreur" role="alert" data-test="erreur">
            {messageErreurCompte(erreur)}
          </p>
        ) : null}

        <button
          type="submit"
          className="bouton-principal"
          disabled={enCours}
          data-test="envoyer"
        >
          {enCours
            ? textes.connexion.enCours
            : inscription
              ? textes.connexion.boutonInscription
              : textes.connexion.boutonConnexion}
        </button>
      </form>

      {!inscription ? (
        <div className="mt-4 text-center">
          <button
            type="button"
            className="text-sm text-secondaire underline"
            onClick={() => setMotDePasseOublieOuvert((ouvert) => !ouvert)}
            data-test="mot-de-passe-oublie"
          >
            {textes.connexion.motDePasseOublie}
          </button>
          {motDePasseOublieOuvert ? (
            <p className="mt-2 text-xs text-secondaire">
              {textes.connexion.motDePasseOublieBientot}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

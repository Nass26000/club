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
import { Champ } from "@/components/Champ";
import { clientNavigateur } from "@/lib/supabase/navigateur";
import { textes } from "@/textes/fr";

const ONGLETS = [
  ["connexion", textes.connexion.ongletConnexion],
  ["inscription", textes.connexion.ongletInscription],
] as const;

type Mode = (typeof ONGLETS)[number][0];

const AIDE = "mt-1 text-xs text-secondaire";

/** À l'inscription : rejoindre un club (par une invitation) ou être supporter (D102). */
type Profil = "club" | "supporter";

const CHOIX: readonly (readonly [Profil, string, string])[] = [
  ["club", textes.acces.inscription.rejoindreClub, textes.acces.inscription.rejoindreClubAide],
  ["supporter", textes.acces.inscription.supporter, textes.acces.inscription.supporterAide],
];

/**
 * La connexion et l'inscription, pour tout le monde (page unique, D102). À
 * l'inscription, un choix à deux boutons : « Je suis supporter » fait
 * apparaître la case « J'ai 15 ans ou plus », et le compte devient aussitôt
 * supporter (D87).
 */
export function FormulaireAuthentification({
  baseConfiguree,
  destination = "/accueil",
  supporterParDefaut = false,
}: {
  baseConfiguree: boolean;
  /** Où aller après la connexion. Sert aux liens d'invitation (S-01). */
  destination?: string;
  /** « Je suis supporter » choisi d'avance (`espace=supporter`, ou une destination supporter). */
  supporterParDefaut?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("connexion");
  const [profil, setProfil] = useState<Profil>(supporterParDefaut ? "supporter" : "club");
  const espaceSupporter = profil === "supporter";
  const [nom, setNom] = useState("");
  const [quinzeAns, setQuinzeAns] = useState(false);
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

    const probleme = verifierSaisie({ email, motDePasse, ...(inscription ? { nom } : {}) });
    if (probleme !== null) {
      setErreur(probleme);
      return;
    }
    if (inscription && espaceSupporter && !quinzeAns) {
      setErreur("QUINZE_ANS_MANQUANT");
      return;
    }

    setErreur(null);
    setEnCours(true);
    try {
      const supabase = clientNavigateur();
      const identifiants = { email: email.trim(), password: motDePasse };
      const options = { data: { nom: nom.trim() } };
      const { data, error } = inscription
        ? await supabase.auth.signUp({ ...identifiants, options })
        : await supabase.auth.signInWithPassword(identifiants);
      if (error !== null) throw error;
      // Le compte devient supporter tout de suite. Si la session n'est pas encore
      // ouverte (e-mail à confirmer) ou si la base refuse, l'espace supporter
      // reposera la case à la première visite : rien n'est perdu.
      if (inscription && espaceSupporter && data.session !== null) {
        await supabase.rpc("devenir_supporter", { p_quinze_ans: true });
      }

      router.replace(destination);
      router.refresh();
    } catch (probleme) {
      setErreur(
        probleme instanceof ErreurCompte ? probleme.code : codeDepuisErreurSupabase(probleme)
      );
      setEnCours(false);
    }
  }

  return (
    <section className="panneau" data-test="formulaire-authentification">
      <div className="mb-5 flex gap-2 rounded-xl border border-secondaire/20 p-1">
        {ONGLETS.map(([valeur, libelle]) => (
          <button
            key={valeur}
            type="button"
            onClick={() => changerMode(valeur)}
            aria-pressed={mode === valeur}
            data-test={`onglet-${valeur}`}
            className={`bouton-onglet ${
              mode === valeur ? "bg-accent text-fond" : "text-secondaire"
            }`}
          >
            {libelle}
          </button>
        ))}
      </div>

      <form onSubmit={envoyer} noValidate className="space-y-4">
        {inscription ? (
          <fieldset data-test="choix-profil">
            <legend className="mb-2 text-sm text-texte">
              {textes.acces.inscription.question}
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {CHOIX.map(([valeur, libelle]) => (
                <button
                  key={valeur}
                  type="button"
                  onClick={() => {
                    setProfil(valeur);
                    setErreur(baseConfiguree ? null : "BASE_NON_CONFIGUREE");
                  }}
                  aria-pressed={profil === valeur}
                  data-test={`choix-${valeur}`}
                  className={`bouton-onglet ${
                    profil === valeur ? "bg-accent text-fond" : "text-secondaire"
                  }`}
                >
                  {libelle}
                </button>
              ))}
            </div>
            <p className={AIDE}>{CHOIX.find(([valeur]) => valeur === profil)?.[2]}</p>
          </fieldset>
        ) : null}

        {inscription ? (
          <Champ
            id="nom"
            libelle={textes.connexion.champNom}
            aide={
              <p className={AIDE}>
                {espaceSupporter
                  ? textes.supporter.champNomAide
                  : textes.connexion.champNomAide}
              </p>
            }
          >
            <input
              id="nom"
              name="nom"
              type="text"
              autoComplete="name"
              className="champ"
              value={nom}
              onChange={(evenement) => setNom(evenement.target.value)}
            />
          </Champ>
        ) : null}

        <Champ id="email" libelle={textes.connexion.champEmail}>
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
        </Champ>

        <Champ
          id="mot-de-passe"
          libelle={textes.connexion.champMotDePasse}
          aide={
            inscription ? <p className={AIDE}>{textes.connexion.champMotDePasseAide}</p> : null
          }
        >
          <input
            id="mot-de-passe"
            name="mot-de-passe"
            type="password"
            autoComplete={inscription ? "new-password" : "current-password"}
            className="champ"
            value={motDePasse}
            onChange={(evenement) => setMotDePasse(evenement.target.value)}
          />
        </Champ>

        {inscription && espaceSupporter ? (
          <label className="flex items-start gap-3 text-sm text-texte">
            <input
              type="checkbox"
              name="quinze-ans"
              className="mt-1 size-5 accent-accent"
              checked={quinzeAns}
              onChange={(evenement) => setQuinzeAns(evenement.target.checked)}
              data-test="case-quinze-ans"
            />
            <span>
              {textes.supporter.quinzeAns}
              <span className={`block ${AIDE}`}>{textes.supporter.quinzeAnsAide}</span>
            </span>
          </label>
        ) : null}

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

import type { Metadata } from "next";
import Link from "next/link";

import { rejoindre } from "@/lib/club/actions";
import { lireLienInvitation } from "@/lib/club/depot";
import { estErreurBase } from "@/lib/club/erreurs";
import type { EtatLienInvitation, ResultatAdhesion } from "@/lib/club/types";
import { libelleRole } from "@/lib/affichage";
import { messageErreur } from "@/lib/messages";
import { supabaseConfigure } from "@/lib/supabase/config";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreInvitation };
export const dynamic = "force-dynamic";

const ETATS_RESULTAT: readonly ResultatAdhesion[] = [
  "rejoint",
  "deja_membre",
  "inconnue",
  "perimee",
  "utilisee",
  "revoquee",
];

/** Traduit l'état d'un lien en phrase française (règle L1). */
function messageEtat(etat: EtatLienInvitation | ResultatAdhesion): string | null {
  switch (etat) {
    case "inconnue":
      return textes.invitation.etatInconnue;
    case "perimee":
      return textes.invitation.etatPerimee;
    case "utilisee":
      return textes.invitation.etatUtilisee;
    case "revoquee":
      return textes.invitation.etatRevoquee;
    case "deja_membre":
      return textes.invitation.etatDejaMembre;
    case "rejoint":
      return textes.invitation.etatRejoint;
    case "valide":
      return null;
  }
}

/**
 * S-01 — rejoindre un club avec un lien d'invitation.
 *
 * Cette page est ouverte aux visiteurs non connectés : il faut pouvoir lire
 * « vous êtes invité au club X comme entraîneur » avant de créer son compte.
 * La base ne livre pour autant que le nom du club et le rôle proposé, et
 * seulement à qui détient déjà le jeton (fonction `lire_invitation`).
 *
 * Ouvrir cette page ne consomme JAMAIS l'invitation : seul le clic le fait.
 */
export default async function PageInvitation({
  params,
  searchParams,
}: {
  params: Promise<{ jeton: string }>;
  searchParams: Promise<{ etat?: string }>;
}) {
  const { jeton } = await params;
  const { etat: etatRenvoye } = await searchParams;

  // Seul écran du palier ouvert aux visiteurs : il parle à la base sans session.
  // Si les clés manquent, il faut le dire comme les autres écrans, et pas
  // tomber sur « quelque chose n'a pas marché ».
  if (!supabaseConfigure()) {
    return (
      <Cadre>
        <p className="message-attention" data-test="message-invitation">
          {textes.erreurs.baseNonConfiguree}
        </p>
      </Cadre>
    );
  }

  const personne = await personneConnectee();

  let lien;
  try {
    lien = await lireLienInvitation(jeton);
  } catch (souci) {
    return (
      <Cadre>
        <p className={estErreurBase(souci) ? "message-attention" : "message-erreur"}>
          {messageErreur(souci)}
        </p>
      </Cadre>
    );
  }

  // Un retour d'action (« déjà utilisée », par exemple) prime sur l'état lu :
  // c'est ce qui vient de se passer pour cette personne.
  const resultat = ETATS_RESULTAT.find((valeur) => valeur === etatRenvoye);
  const message = messageEtat(resultat ?? lien.etat);

  if (lien.etat !== "valide" || resultat !== undefined) {
    return (
      <Cadre>
        {message === null ? null : (
          <p className="message-attention" data-test="message-invitation">
            {message}
          </p>
        )}
        <Link href="/accueil" className="bouton-secondaire mt-4 w-full">
          {textes.invitation.allerAuClub}
        </Link>
      </Cadre>
    );
  }

  return (
    <Cadre>
      <section className="panneau" data-test="invitation-valide">
        <p className="text-sm text-secondaire">{textes.invitation.inviteA}</p>
        <h2 className="mt-1 text-xl text-texte" data-test="club-invitation">
          {lien.clubNom}
        </h2>
        {lien.role === null ? null : (
          <p className="mt-2 text-texte" data-test="role-invitation">
            {textes.invitation.commeRole} {libelleRole(lien.role)}
            {lien.equipeNom === null ? "" : ` · ${lien.equipeNom}`}
          </p>
        )}

        {personne === null ? (
          <>
            <Link
              href={`/connexion?suite=${encodeURIComponent(`/invitation/${jeton}`)}`}
              className="bouton-principal mt-4"
              data-test="lien-connexion"
            >
              {textes.invitation.boutonConnexion}
            </Link>
            <p className="mt-2 text-xs text-secondaire">
              {textes.invitation.boutonConnexionAide}
            </p>
          </>
        ) : (
          <form action={rejoindre} className="mt-4">
            <input type="hidden" name="jeton" value={jeton} />
            <button type="submit" className="bouton-principal" data-test="bouton-rejoindre">
              {textes.invitation.boutonRejoindre}
            </button>
          </form>
        )}
      </section>
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <header className="mb-6 text-center">
        <h1 className="titre-ecran text-accent">{textes.application.nom}</h1>
        <p className="mt-2 text-sm text-secondaire">{textes.invitation.titre}</p>
      </header>
      {children}
    </main>
  );
}

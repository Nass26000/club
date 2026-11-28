import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { listerEquipes } from "@/lib/club/depot";
import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { creerEvenementEtConvoquer } from "@/lib/presence/actions";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreNouvelEvenement };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string; equipe?: string };

/** E14 — créer une séance ou un match, et convoquer dans la foulée. */
export default async function PageNouvelEvenement({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const parametres = await searchParams;
  const { clubId, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }
  if (clubId === null) redirect("/contexte?erreur=AUCUN_CLUB_ACTIF");

  let equipes;
  try {
    equipes = await listerEquipes(clubId);
  } catch (souci) {
    return (
      <Cadre>
        <p className="message-erreur" data-test="message-erreur">
          {messageErreur(souci)}
        </p>
      </Cadre>
    );
  }

  if (equipes.length === 0) {
    return (
      <Cadre>
        <p className="message-attention" data-test="aucune-equipe">
          {textes.erreurs.aucuneEquipe}
        </p>
      </Cadre>
    );
  }

  return (
    <Cadre>
      {estCodeErreurBase(parametres.erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(parametres.erreur)}
        </p>
      ) : null}

      <form
        action={creerEvenementEtConvoquer}
        className="panneau space-y-4"
        data-test="formulaire-evenement"
      >
        <div>
          <label className="etiquette" htmlFor="type">
            {textes.evenements.champType}
          </label>
          <select id="type" name="type" className="champ" defaultValue="seance" data-test="champ-type">
            <option value="seance">{textes.evenements.seance}</option>
            <option value="match">{textes.evenements.match}</option>
          </select>
        </div>

        <div>
          <label className="etiquette" htmlFor="equipeId">
            {textes.evenements.champEquipe}
          </label>
          <select
            id="equipeId"
            name="equipeId"
            className="champ"
            defaultValue={parametres.equipe ?? equipes[0]?.id ?? ""}
            data-test="champ-equipe"
          >
            {equipes.map((equipe) => (
              <option key={equipe.id} value={equipe.id}>
                {equipe.nom}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label className="etiquette" htmlFor="date">
              {textes.evenements.champDate}
            </label>
            <input
              id="date"
              name="date"
              type="date"
              className="champ"
              required
              data-test="champ-date"
            />
          </div>
          <div className="flex-1">
            <label className="etiquette" htmlFor="heure">
              {textes.evenements.champHeure}
            </label>
            <input id="heure" name="heure" type="time" className="champ" data-test="champ-heure" />
          </div>
        </div>

        <div>
          <label className="etiquette" htmlFor="lieu">
            {textes.evenements.champLieu}
          </label>
          <input id="lieu" name="lieu" className="champ" maxLength={120} data-test="champ-lieu" />
        </div>

        <div>
          <label className="etiquette" htmlFor="adversaire">
            {textes.evenements.champAdversaire}
          </label>
          <input
            id="adversaire"
            name="adversaire"
            className="champ"
            maxLength={80}
            data-test="champ-adversaire"
          />
        </div>

        <div>
          <label className="etiquette" htmlFor="domicile">
            {textes.evenements.champDomicile}
          </label>
          <select id="domicile" name="domicile" className="champ" defaultValue="">
            <option value="">{textes.evenements.lieuNonPrecise}</option>
            <option value="domicile">{textes.evenements.aDomicile}</option>
            <option value="exterieur">{textes.evenements.aLExterieur}</option>
          </select>
          <p className="mt-1 text-xs text-secondaire">{textes.evenements.champDomicileAide}</p>
        </div>

        <div>
          <label className="etiquette" htmlFor="objectif">
            {textes.evenements.champObjectif}
          </label>
          <textarea
            id="objectif"
            name="objectif"
            className="champ"
            rows={3}
            maxLength={500}
            data-test="champ-objectif"
          />
        </div>

        <label className="flex items-start gap-3 text-sm text-texte">
          <input
            type="checkbox"
            name="convoquerToute"
            defaultChecked
            className="mt-1 size-5 shrink-0 accent-accent"
            data-test="convoquer-toute"
          />
          <span>
            <span className="font-semibold">{textes.evenements.convoquer}</span>
            <span className="mt-1 block text-xs text-secondaire">
              {textes.evenements.convoquerAide}
            </span>
          </span>
        </label>

        <button type="submit" className="bouton-principal" data-test="creer-evenement">
          {textes.evenements.creer}
        </button>
      </form>
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/calendrier" className="text-sm text-secondaire underline">
          {textes.evenements.titreCalendrier}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.evenements.nouveau}</h1>
        <p className="mt-1 text-sm text-secondaire">{textes.evenements.sousTitreNouveau}</p>
      </header>
      {children}
    </main>
  );
}

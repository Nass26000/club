import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { libelleMethode, libelleSens } from "@/lib/affichage";
import { enregistrerProtocole } from "@/lib/evaluation/actions";
import { estStaffDuClub, lireProtocole } from "@/lib/evaluation/depot";
import { METHODES, SENS, type Protocole } from "@/lib/evaluation/types";
import { formaterNombre } from "@/lib/metier";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreNouveauProtocole };
export const dynamic = "force-dynamic";

type Parametres = { id?: string; erreur?: string };

/** E08 — créer ou modifier un test. Un test qui a servi n'arrive jamais ici. */
export default async function PageNouveauProtocole({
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

  // Écran d'organisation : la base refuserait de toute façon, mais un joueur
  // n'a rien à faire devant un formulaire qui finira par un refus.
  if (!(await estStaffDuClub(clubId))) redirect("/accueil");

  let existant: Protocole | null = null;
  let souci: unknown = null;

  if (parametres.id !== undefined && parametres.id.length > 0) {
    try {
      existant = await lireProtocole(parametres.id, clubId);
    } catch (probleme) {
      souci = probleme;
    }
  }

  if (souci !== null) {
    return (
      <Cadre>
        <p className="message-erreur" data-test="message-erreur">
          {messageErreur(souci)}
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

      {existant?.verrouille === true ? (
        <p className="message-attention mb-4" data-test="protocole-verrouille">
          {textes.protocoles.verrouilleAide}
        </p>
      ) : null}

      <form action={enregistrerProtocole} className="space-y-4" data-test="formulaire-protocole">
        {existant === null ? null : (
          <input type="hidden" name="protocoleId" value={existant.id} />
        )}

        <div>
          <label className="etiquette" htmlFor="nom">
            {textes.protocoles.champNom}
          </label>
          <input
            id="nom"
            name="nom"
            type="text"
            required
            maxLength={80}
            className="champ"
            defaultValue={existant?.nom ?? ""}
          />
        </div>

        <div>
          <label className="etiquette" htmlFor="dimension">
            {textes.protocoles.champDimension}
          </label>
          <input
            id="dimension"
            name="dimension"
            type="text"
            required
            maxLength={60}
            className="champ"
            defaultValue={existant?.dimension ?? ""}
          />
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label className="etiquette" htmlFor="unite">
              {textes.protocoles.champUnite}
            </label>
            <input
              id="unite"
              name="unite"
              type="text"
              required
              maxLength={10}
              className="champ"
              defaultValue={existant?.unite ?? ""}
            />
          </div>
          <div className="flex-1">
            <label className="etiquette" htmlFor="decimales">
              {textes.protocoles.champDecimales}
            </label>
            <input
              id="decimales"
              name="decimales"
              type="number"
              min="0"
              max="3"
              required
              className="champ"
              defaultValue={existant?.decimales ?? 2}
            />
          </div>
        </div>

        <div>
          <label className="etiquette" htmlFor="sens">
            {textes.protocoles.champSens}
          </label>
          <select id="sens" name="sens" className="champ" defaultValue={existant?.sens ?? "plus_bas"}>
            {SENS.map((sens) => (
              <option key={sens} value={sens}>
                {libelleSens(sens)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="etiquette" htmlFor="methode">
            {textes.protocoles.champMethode}
          </label>
          <select
            id="methode"
            name="methode"
            className="champ"
            defaultValue={existant?.methode ?? "saisie"}
          >
            {METHODES.map((methode) => (
              <option key={methode} value={methode}>
                {libelleMethode(methode)}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-secondaire">{textes.protocoles.methodeVideoAide}</p>
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label className="etiquette" htmlFor="nbTentatives">
              {textes.protocoles.champNbTentatives}
            </label>
            <input
              id="nbTentatives"
              name="nbTentatives"
              type="number"
              min="1"
              max="10"
              required
              className="champ"
              defaultValue={existant?.nbTentatives ?? 1}
            />
          </div>
          <div className="flex-1">
            <label className="etiquette" htmlFor="erreurType">
              {textes.protocoles.champErreurType}
            </label>
            <input
              id="erreurType"
              name="erreurType"
              type="text"
              inputMode="decimal"
              required
              className="champ"
              defaultValue={
                existant === null
                  ? ""
                  : formaterNombre(existant.erreurType, existant.decimales)
              }
            />
          </div>
        </div>

        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            name="erreurTypeMesuree"
            defaultChecked={existant?.erreurTypeMesuree ?? false}
            className="size-5 accent-accent"
          />
          {textes.protocoles.champErreurTypeMesuree}
        </label>
        <p className="text-xs text-incertain">{textes.protocoles.erreurTypeEstimeeAide}</p>

        <div>
          <label className="etiquette" htmlFor="materiel">
            {textes.protocoles.champMateriel}
          </label>
          <textarea
            id="materiel"
            name="materiel"
            rows={2}
            maxLength={500}
            className="champ"
            defaultValue={existant?.materiel ?? ""}
          />
        </div>

        <div>
          <label className="etiquette" htmlFor="consignes">
            {textes.protocoles.champConsignes}
          </label>
          <textarea
            id="consignes"
            name="consignes"
            rows={4}
            maxLength={2000}
            className="champ"
            defaultValue={existant?.consignes ?? ""}
          />
        </div>

        <button type="submit" className="bouton-principal" data-test="enregistrer-protocole">
          {textes.protocoles.enregistrer}
        </button>
      </form>
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/protocoles" className="text-sm text-secondaire underline">
          {textes.protocoles.titre}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.protocoles.nouveau}</h1>
      </header>
      {children}
    </main>
  );
}

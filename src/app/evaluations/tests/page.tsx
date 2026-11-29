import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { OngletsEvaluations } from "@/components/OngletsEvaluations";
import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { formaterNombre } from "@/lib/metier";
import { libelleMethode, libelleSens, libelleVersion } from "@/lib/affichage";
import {
  creerLaVersionSuivante,
  noterErreurTypeMesuree,
  retirerProtocole,
} from "@/lib/evaluation/actions";
import {
  estStaffDuClub,
  listerProtocoles,
  protocolesUtilises,
} from "@/lib/evaluation/depot";
import type { Protocole } from "@/lib/evaluation/types";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreProtocoles };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string; enregistre?: string };

/** Évaluations, onglet « Tests » : les tests du club (EVAL-F02, D74). */
export default async function PageProtocoles({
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
  if (clubId === null) redirect("/accueil");

  // Écran d'organisation : la base refuserait de toute façon, mais un joueur
  // n'a rien à faire devant un formulaire qui finira par un refus.
  if (!(await estStaffDuClub(clubId))) redirect("/accueil");

  let protocoles: Protocole[] = [];
  let utilises = new Set<string>();
  let basePasAJour = false;
  let souci: unknown = null;

  try {
    const lu = await listerProtocoles(clubId);
    protocoles = lu.protocoles;
    basePasAJour = lu.basePasAJour;
    if (!basePasAJour) utilises = await protocolesUtilises(clubId);
  } catch (probleme) {
    souci = probleme;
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
  if (basePasAJour) {
    return (
      <Cadre>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }

  return (
    <Cadre>
      {parametres.enregistre === "1" ? (
        <p className="panneau mb-4 text-sm text-accent" data-test="enregistre">
          {textes.fiche.enregistre}
        </p>
      ) : null}

      {estCodeErreurBase(parametres.erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(parametres.erreur)}
        </p>
      ) : null}

      <Link href="/evaluations/tests/nouveau" className="bouton-principal" data-test="nouveau-protocole">
        {textes.protocoles.nouveau}
      </Link>

      {protocoles.length === 0 ? (
        <p className="panneau mt-4 text-sm text-secondaire" data-test="aucun-protocole">
          {textes.protocoles.aucun}
        </p>
      ) : (
        <ul className="mt-4 space-y-4">
          {protocoles.map((protocole) => {
            /*
             * Ce qui décide, c'est « ce test a-t-il SERVI », pas le drapeau
             * `verrouille` — c'est ce que regarde la base. L'écran branché sur
             * le drapeau n'offrait jamais la version suivante ni l'erreur type
             * mesurée, et offrait à la place « Modifier » et « Supprimer », que
             * la base refusait. Exactement l'inverse de ce qu'il fallait.
             */
            const ferme = protocole.verrouille || utilises.has(protocole.id);
            return (
            <li key={protocole.id} className="panneau" data-test="ligne-protocole">
              <p className="font-semibold text-texte" data-test="nom-protocole">
                {protocole.nom}
              </p>
              <p className="mt-1 text-sm text-secondaire">
                {libelleVersion(protocole.version)} · {protocole.dimension} · {protocole.unite}
              </p>
              <p className="mt-1 text-sm text-secondaire">
                {libelleSens(protocole.sens)} · {libelleMethode(protocole.methode)} ·{" "}
                {formaterNombre(protocole.nbTentatives)} {textes.saisie.tentatives}
              </p>

              <p className="mt-3 text-sm" data-test="erreur-type">
                {protocole.erreurTypeMesuree
                  ? textes.protocoles.erreurTypeMesuree
                  : textes.protocoles.erreurTypeEstimee}
                {" : ± "}
                {formaterNombre(protocole.erreurType, protocole.decimales)} {protocole.unite}
              </p>
              {protocole.erreurTypeMesuree ? null : (
                <p className="mt-1 text-xs text-incertain" data-test="erreur-type-estimee">
                  {textes.protocoles.erreurTypeEstimeeAide}
                </p>
              )}

              {protocole.remplacePar === null ? null : (
                <p className="mt-2 text-xs text-secondaire" data-test="remplace-par">
                  {textes.protocoles.remplacePar}
                </p>
              )}

              {ferme ? (
                <>
                  <p className="message-attention mt-3" data-test="protocole-verrouille">
                    {textes.protocoles.verrouilleAide}
                  </p>

                  {protocole.remplacePar === null ? (
                    <form action={creerLaVersionSuivante} className="mt-3">
                      <input type="hidden" name="protocoleId" value={protocole.id} />
                      <button
                        type="submit"
                        className="bouton-secondaire w-full"
                        data-test="nouvelle-version"
                      >
                        {textes.protocoles.nouvelleVersion}
                      </button>
                    </form>
                  ) : null}

                  {protocole.erreurTypeMesuree ? null : (
                    <form action={noterErreurTypeMesuree} className="mt-4">
                      <input type="hidden" name="protocoleId" value={protocole.id} />
                      <h3 className="text-sm font-semibold text-texte">
                        {textes.protocoles.titreMesurerErreur}
                      </h3>
                      <p className="mt-1 text-xs text-secondaire">
                        {textes.protocoles.mesurerErreurAide}
                      </p>
                      <label className="etiquette mt-2" htmlFor={`erreur-${protocole.id}`}>
                        {textes.protocoles.champErreurType} ({protocole.unite})
                      </label>
                      <input
                        id={`erreur-${protocole.id}`}
                        name="erreurType"
                        type="text"
                        inputMode="decimal"
                        className="champ"
                        defaultValue={formaterNombre(protocole.erreurType, protocole.decimales)}
                      />
                      <button
                        type="submit"
                        className="bouton-secondaire mt-3 w-full"
                        data-test="noter-erreur-type"
                      >
                        {textes.protocoles.mesurerErreur}
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <div className="mt-3 flex gap-3">
                  <Link
                    href={`/evaluations/tests/nouveau?id=${protocole.id}`}
                    className="bouton-secondaire flex-1"
                    data-test="modifier-protocole"
                  >
                    {textes.protocoles.modifier}
                  </Link>
                  <form action={retirerProtocole} className="flex-1">
                    <input type="hidden" name="protocoleId" value={protocole.id} />
                    <button
                      type="submit"
                      className="bouton-secondaire w-full"
                      data-test="supprimer-protocole"
                    >
                      {textes.protocoles.supprimer}
                    </button>
                  </form>
                </div>
              )}
            </li>
            );
          })}
        </ul>
      )}
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/accueil" className="text-sm text-secondaire underline">
          {textes.accueil.titre}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.journees.titre}</h1>
        <p className="mt-1 text-sm text-secondaire">{textes.protocoles.sousTitre}</p>
      </header>
      <OngletsEvaluations actif="tests" />
      {children}
    </main>
  );
}

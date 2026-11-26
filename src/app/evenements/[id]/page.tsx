import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import {
  basculerAnnulation,
  convoquer,
  enregistrerLeBilan,
  enregistrerPointage,
  saisirReponse,
} from "@/lib/presence/actions";
import { lireEvenement, listerConvocations } from "@/lib/presence/depot";
import { MOTIFS } from "@/lib/presence/types";
import { lienWhatsApp, messageDeConvocation } from "@/lib/presence/whatsapp";
import { formaterDate } from "@/lib/affichage";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { formaterNombre } from "@/lib/metier";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreEvenement };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string; pointe?: string };

/** E15 — la séance : qui est convoqué, qui était là, et le bilan. */
export default async function PageEvenement({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Parametres>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const { id } = await params;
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

  // On lit TOUT avant de composer : React ne rend pas le JSX tout de suite,
  // donc un `try` qui entoure du JSX n'attrape rien.
  let evenement: Awaited<ReturnType<typeof lireEvenement>> = null;
  let convocations: Awaited<ReturnType<typeof listerConvocations>> = [];
  let souci: unknown = null;

  try {
    evenement = await lireEvenement(id, clubId);
    if (evenement !== null) convocations = await listerConvocations(id);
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
  if (evenement === null) {
    return (
      <Cadre>
        <p className="panneau text-secondaire" data-test="evenement-introuvable">
          {textes.evenements.aucun}
        </p>
      </Cadre>
    );
  }

  // Le staff pointe ; un joueur lit, et répond depuis le calendrier. On demande
  // le droit À LA BASE plutôt que de le déduire du rôle affiché.
  const supabase = await clientServeur();
  const { data: droit } = await supabase.rpc("encadre_l_equipe", {
    p_equipe: evenement.equipeId,
  });
  const encadre = droit === true;

  const entetes = await headers();
  const hote = entetes.get("x-forwarded-host") ?? entetes.get("host") ?? "";
  const protocole = entetes.get("x-forwarded-proto") ?? "http";
  const origine = hote.length > 0 ? `${protocole}://${hote}` : "";

  const message = messageDeConvocation({
    type: evenement.type,
    equipeNom: evenement.equipeNom,
    date: evenement.date,
    heure: evenement.heure,
    lieu: evenement.lieu,
    adversaire: evenement.adversaire,
    objectif: evenement.objectif,
    lienDeReponse: `${origine}/calendrier`,
  });
  const lienPartage = lienWhatsApp(message);

  const aujourdhui = new Date().toISOString().slice(0, 10);
  const aEuLieu = evenement.date <= aujourdhui;
  const annule = evenement.annuleLe !== null;

  return (
    <Cadre
      titre={`${evenement.type === "match" ? textes.evenements.match : textes.evenements.seance}${
        evenement.adversaire === null
          ? ""
          : ` ${textes.evenements.contre} ${evenement.adversaire}`
      }`}
      sousTitre={`${formaterDate(evenement.date)}${
        evenement.heure === null ? "" : ` ${textes.evenements.a} ${evenement.heure}`
      } · ${evenement.equipeNom}`}
    >
      {parametres.pointe === "1" ? (
        <p className="panneau mb-4 text-sm text-accent" data-test="enregistre">
          {textes.fiche.enregistre}
        </p>
      ) : null}

      {estCodeErreurBase(parametres.erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(parametres.erreur)}
        </p>
      ) : null}

      {annule ? (
        <p className="message-attention mb-4" data-test="evenement-annule">
          {textes.evenements.annule} · {textes.evenements.annuleAide}
        </p>
      ) : null}

      {evenement.lieu === null && evenement.objectif === null ? null : (
        <section className="panneau mb-4">
          {evenement.lieu === null ? null : <p className="text-texte">{evenement.lieu}</p>}
          {evenement.objectif === null ? null : (
            <p className="mt-2 text-sm text-secondaire">{evenement.objectif}</p>
          )}
        </section>
      )}

      {/* ---------------- Convoqués ---------------- */}
      <section className="panneau mb-4" data-test="section-convoques">
        <h2 className="text-base">
          {textes.evenements.convoques} · {formaterNombre(convocations.length)}
        </h2>

        {convocations.length === 0 ? (
          <p className="mt-2 text-sm text-secondaire">{textes.evenements.aucunConvoque}</p>
        ) : (
          <>
            <p className="mt-1 text-xs text-secondaire">{textes.evenements.saisirPourAide}</p>
            <ul className="mt-3 space-y-4 text-sm">
            {convocations.map((convocation) => (
              <li key={convocation.id} data-test="convoque">
                <div className="flex justify-between gap-3">
                  <span className="text-texte">
                    {convocation.numero === null ? "" : `${formaterNombre(convocation.numero)} · `}
                    {convocation.joueurNom}
                  </span>
                  <span className="shrink-0 text-secondaire">
                    {convocation.reponse === "oui"
                      ? textes.evenements.reponseOui
                      : convocation.reponse === "non"
                        ? `${textes.evenements.reponseNon}${
                            convocation.motif === null
                              ? ""
                              : ` · ${textes.motifs[convocation.motif]}`
                          }`
                        : textes.evenements.sansReponse}
                  </span>
                </div>

                {encadre && !annule && convocation.pointeLe === null ? (
                  <form
                    action={saisirReponse}
                    className="mt-2 flex flex-wrap items-end gap-2"
                    data-test="saisir-reponse"
                  >
                    <input type="hidden" name="evenementId" value={evenement.id} />
                    <input type="hidden" name="convocationId" value={convocation.id} />
                    <select
                      name="reponse"
                      className="champ w-auto"
                      defaultValue={convocation.reponse ?? ""}
                      aria-label={textes.evenements.saisirPour}
                    >
                      <option value="">{textes.evenements.sansReponse}</option>
                      <option value="oui">{textes.evenements.jeViens}</option>
                      <option value="non">{textes.evenements.jeNeViensPas}</option>
                    </select>
                    <select
                      name="motif"
                      className="champ w-auto"
                      defaultValue={convocation.motif ?? "autre"}
                      aria-label={textes.evenements.motifDeLAbsence}
                    >
                      {MOTIFS.map((motif) => (
                        <option key={motif} value={motif}>
                          {textes.motifs[motif]}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className="bouton-secondaire">
                      {textes.evenements.saisirPour}
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
            </ul>
          </>
        )}

        {encadre && !annule ? (
          <>
            <form action={convoquer} className="mt-4">
              <input type="hidden" name="evenementId" value={evenement.id} />
              <input type="hidden" name="equipeId" value={evenement.equipeId} />
              <button type="submit" className="bouton-secondaire w-full" data-test="convoquer">
                {textes.evenements.convoquer}
              </button>
            </form>

            <a
              href={lienPartage}
              target="_blank"
              rel="noopener noreferrer"
              className="bouton-principal mt-3"
              data-test="partager-whatsapp"
            >
              {textes.evenements.partagerWhatsApp}
            </a>
            <p className="mt-1 text-xs text-secondaire">{textes.evenements.partagerAide}</p>
          </>
        ) : null}
      </section>

      {/* ---------------- Pointage ---------------- */}
      {encadre && !annule && convocations.length > 0 ? (
        <section className="panneau mb-4" data-test="section-pointage">
          <h2 className="text-base">{textes.evenements.pointage}</h2>
          <p className="mt-1 text-xs text-secondaire">{textes.evenements.sousTitrePointage}</p>
          {aEuLieu ? null : (
            <p className="message-attention mt-3 text-xs" data-test="pointage-pour-plus-tard">
              {textes.evenements.pointagePourPlusTard}
            </p>
          )}

          <form action={enregistrerPointage} className="mt-4 space-y-4">
            <input type="hidden" name="evenementId" value={evenement.id} />
            {convocations.map((convocation) => (
              <div
                key={convocation.id}
                className="rounded-xl border border-secondaire/20 p-3"
                data-test="ligne-pointage"
              >
                <input type="hidden" name="convocationId" value={convocation.id} />
                <p className="text-sm text-texte">
                  {convocation.numero === null ? "" : `${formaterNombre(convocation.numero)} · `}
                  {convocation.joueurNom}
                </p>
                <div className="mt-2">
                  <label className="etiquette" htmlFor={`etat-${convocation.id}`}>
                    {textes.evenements.pointage}
                  </label>
                  <select
                    id={`etat-${convocation.id}`}
                    name={`etat-${convocation.id}`}
                    className="champ"
                    defaultValue={
                      convocation.present === true
                        ? "present"
                        : convocation.present === false
                          ? "absent"
                          : ""
                    }
                  >
                    <option value="">{textes.evenements.sansReponse}</option>
                    <option value="present">{textes.evenements.present}</option>
                    <option value="absent">{textes.evenements.absent}</option>
                  </select>
                </div>
                <div className="mt-2">
                  <label className="etiquette" htmlFor={`retard-${convocation.id}`}>
                    {textes.evenements.retard} ({textes.evenements.minutes})
                  </label>
                  <input
                    id={`retard-${convocation.id}`}
                    name={`retard-${convocation.id}`}
                    type="number"
                    min="0"
                    max="120"
                    className="champ"
                    defaultValue={convocation.retardMin ?? ""}
                  />
                </div>
              </div>
            ))}

            <button type="submit" className="bouton-principal" data-test="enregistrer-pointage">
              {textes.evenements.enregistrerPointage}
            </button>
          </form>
        </section>
      ) : null}

      {encadre && evenement.type === "match" ? (
        <Link
          href={`/evenements/${evenement.id}/feuille`}
          className="panneau mb-4 block"
          data-test="lien-feuille"
        >
          <span className="font-semibold text-accent">{textes.feuille.lien}</span>
          <span className="mt-1 block text-sm text-secondaire">{textes.feuille.sousTitre}</span>
        </Link>
      ) : null}

      {/* ---------------- Bilan ---------------- */}
      {encadre ? (
        <section className="panneau mb-4" data-test="section-bilan">
          <h2 className="text-base">{textes.evenements.bilan}</h2>
          <p className="mt-1 text-xs text-secondaire">{textes.evenements.bilanAide}</p>

          <form action={enregistrerLeBilan} className="mt-3 space-y-3">
            <input type="hidden" name="evenementId" value={evenement.id} />

            {evenement.type === "match" ? (
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="etiquette" htmlFor="scorePour">
                    {textes.evenements.scorePour}
                  </label>
                  <input
                    id="scorePour"
                    name="scorePour"
                    type="number"
                    min="0"
                    max="99"
                    className="champ"
                    defaultValue={evenement.scorePour ?? ""}
                  />
                </div>
                <div className="flex-1">
                  <label className="etiquette" htmlFor="scoreContre">
                    {textes.evenements.scoreContre}
                  </label>
                  <input
                    id="scoreContre"
                    name="scoreContre"
                    type="number"
                    min="0"
                    max="99"
                    className="champ"
                    defaultValue={evenement.scoreContre ?? ""}
                  />
                </div>
              </div>
            ) : null}

            <textarea
              name="bilan"
              className="champ"
              rows={4}
              maxLength={2000}
              defaultValue={evenement.bilan ?? ""}
              data-test="champ-bilan"
            />
            <button type="submit" className="bouton-secondaire w-full" data-test="enregistrer-bilan">
              {textes.evenements.enregistrerBilan}
            </button>
          </form>
        </section>
      ) : null}

      {encadre ? (
        <form action={basculerAnnulation} className="panneau">
          <input type="hidden" name="evenementId" value={evenement.id} />
          <input type="hidden" name="annule" value={annule ? "0" : "1"} />
          <button
            type="submit"
            className={annule ? "bouton-secondaire w-full" : "w-full py-2 text-sm text-erreur underline"}
            data-test="basculer-annulation"
          >
            {annule ? textes.evenements.retablir : textes.evenements.annuler}
          </button>
          <p className="mt-1 text-xs text-secondaire">{textes.evenements.annuleAide}</p>
        </form>
      ) : null}
    </Cadre>
  );
}

function Cadre({
  children,
  titre,
  sousTitre,
}: {
  children: React.ReactNode;
  titre?: string;
  sousTitre?: string;
}) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/calendrier" className="text-sm text-secondaire underline">
          {textes.evenements.titreCalendrier}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent" data-test="titre-evenement">
          {titre ?? textes.evenements.titreCalendrier}
        </h1>
        {sousTitre === undefined ? null : (
          <p className="mt-1 text-sm text-secondaire">{sousTitre}</p>
        )}
      </header>
      {children}
    </main>
  );
}

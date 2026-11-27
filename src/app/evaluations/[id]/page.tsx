import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import {
  formaterDate,
  formaterHorodatage,
  libelleGroupe,
  libelleStatutJournee,
  libelleTypeJournee,
  libelleVersion,
} from "@/lib/affichage";
import {
  ajouterAtelier,
  changerLeStatut,
  enregistrerJournee,
  designerEvaluateur,
  retirerAtelier,
  retirerJournee,
} from "@/lib/evaluation/actions";
import {
  lireJournee,
  listerAteliers,
  listerEntraineurs,
  listerProtocoles,
  listerTentatives,
} from "@/lib/evaluation/depot";
import {
  GROUPES,
  TYPES_JOURNEE,
  groupesSeChevauchent,
  type Atelier,
  type Groupe,
  type Journee,
  type Protocole,
} from "@/lib/evaluation/types";
import { formaterNombre } from "@/lib/metier";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreJournee };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string };

/** E09 — une journée, ses ateliers, et la publication. */
export default async function PageJournee({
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
  const { clubId, estResponsable, contexte } = await lireClubActif();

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

  let journee: Journee | null = null;
  let ateliers: Atelier[] = [];
  let protocoles: Protocole[] = [];
  let entraineurs: { userId: string; nom: string }[] = [];
  let comptes = new Map<string, number>();
  let souci: unknown = null;

  try {
    journee = await lireJournee(id, clubId);
    if (journee !== null) {
      ateliers = await listerAteliers(id);
      protocoles = (await listerProtocoles(clubId)).protocoles;
      entraineurs = await listerEntraineurs(clubId);
      comptes = new Map(
        await Promise.all(
          ateliers.map(
            async (atelier) =>
              [atelier.id, (await listerTentatives(atelier.id)).length] as [string, number]
          )
        )
      );
    }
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
  if (journee === null) {
    return (
      <Cadre>
        <p className="panneau text-sm text-secondaire" data-test="journee-introuvable">
          {textes.journees.introuvable}
        </p>
      </Cadre>
    );
  }

  const publiee = journee.statut === "publiee";
  // Les tests encore ouverts à un nouvel atelier : pour chacun, les groupes
  // déjà pris, afin que l'écran ne propose pas un chevauchement (D-18).
  const prisParProtocole = new Map<string, Groupe[]>();
  for (const atelier of ateliers) {
    const deja = prisParProtocole.get(atelier.protocoleId) ?? [];
    deja.push(atelier.groupe);
    prisParProtocole.set(atelier.protocoleId, deja);
  }
  const groupesLibres = (protocoleId: string): Groupe[] =>
    GROUPES.filter(
      (groupe) => !groupesSeChevauchent(prisParProtocole.get(protocoleId) ?? [], groupe)
    );

  const protocolesOuverts = protocoles.filter(
    (protocole) => protocole.remplacePar === null && groupesLibres(protocole.id).length > 0
  );

  return (
    <Cadre
      sousTitre={`${formaterDate(journee.date)} · ${libelleTypeJournee(journee.type)} · ${libelleStatutJournee(
        journee.statut
      )}`}
    >
      {estCodeErreurBase(parametres.erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(parametres.erreur)}
        </p>
      ) : null}

      <section className="panneau" data-test="entete-journee">
        <h2 className="text-base" data-test="libelle-journee">
          {journee.libelle}
        </h2>
        {journee.lieu === null ? null : (
          <p className="mt-1 text-sm text-secondaire">{journee.lieu}</p>
        )}
        {journee.conditions === null ? null : (
          <p className="mt-1 text-sm text-secondaire">{journee.conditions}</p>
        )}

        {publiee ? (
          <p className="mt-3 text-sm text-accent" data-test="publiee-le">
            {textes.journees.publieeLe}{" "}
            {journee.publieeLe === null ? "" : formaterHorodatage(journee.publieeLe)}
          </p>
        ) : (
          <p className="mt-3 text-sm text-secondaire" data-test="brouillon-aide">
            {textes.journees.brouillonAide}
          </p>
        )}

        <form action={changerLeStatut} className="mt-4">
          <input type="hidden" name="journeeId" value={journee.id} />
          <input type="hidden" name="statut" value={publiee ? "en_cours" : "publiee"} />
          <button
            type="submit"
            className={publiee ? "bouton-secondaire w-full" : "bouton-principal"}
            data-test={publiee ? "depublier" : "publier"}
          >
            {publiee ? textes.journees.depublier : textes.journees.publier}
          </button>
        </form>
        {publiee ? null : (
          <p className="mt-2 text-xs text-secondaire">{textes.journees.publierAide}</p>
        )}

        <Link
          href={`/evaluations/${journee.id}/rapport`}
          className="bouton-secondaire mt-3 w-full"
          data-test="voir-rapport"
        >
          {textes.journees.voirRapport}
        </Link>
      </section>

      {publiee ? null : (
        <details className="panneau mt-4" data-test="modifier-journee">
          <summary className="cursor-pointer text-sm text-accent">
            {textes.journees.modifier}
          </summary>
          <form action={enregistrerJournee} className="mt-4 space-y-3">
            <input type="hidden" name="journeeId" value={journee.id} />

            <div>
              <label className="etiquette" htmlFor="libelle">
                {textes.journees.champLibelle}
              </label>
              <input
                id="libelle"
                name="libelle"
                type="text"
                required
                maxLength={80}
                className="champ"
                defaultValue={journee.libelle}
              />
            </div>

            <div>
              <label className="etiquette" htmlFor="date">
                {textes.journees.champDate}
              </label>
              <input
                id="date"
                name="date"
                type="date"
                required
                className="champ"
                defaultValue={journee.date}
              />
            </div>

            <div>
              <label className="etiquette" htmlFor="type">
                {textes.journees.champType}
              </label>
              <select id="type" name="type" className="champ" defaultValue={journee.type}>
                {TYPES_JOURNEE.map((type) => (
                  <option key={type} value={type}>
                    {libelleTypeJournee(type)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="etiquette" htmlFor="lieu">
                {textes.journees.champLieu}
              </label>
              <input
                id="lieu"
                name="lieu"
                type="text"
                maxLength={120}
                className="champ"
                defaultValue={journee.lieu ?? ""}
              />
            </div>

            <div>
              <label className="etiquette" htmlFor="conditions">
                {textes.journees.champConditions}
              </label>
              <textarea
                id="conditions"
                name="conditions"
                rows={3}
                maxLength={500}
                className="champ"
                defaultValue={journee.conditions ?? ""}
              />
            </div>

            <button
              type="submit"
              className="bouton-secondaire w-full"
              data-test="enregistrer-modification-journee"
            >
              {textes.journees.enregistrer}
            </button>
          </form>
        </details>
      )}

      <h2 className="mt-6 mb-3 text-base">{textes.journees.titreAteliers}</h2>

      {ateliers.length === 0 ? (
        <p className="panneau text-sm text-secondaire" data-test="aucun-atelier">
          {textes.journees.aucunAtelier}
        </p>
      ) : (
        <ul className="space-y-4">
          {ateliers.map((atelier) => (
            <li key={atelier.id} className="panneau" data-test="ligne-atelier">
              <p className="font-semibold text-texte" data-test="nom-atelier">
                {atelier.protocoleNom}
              </p>
              <p className="mt-1 text-sm text-secondaire">
                {libelleVersion(atelier.protocoleVersion)} · {libelleGroupe(atelier.groupe)}
              </p>
              <p className="mt-1 text-sm text-secondaire" data-test="evaluateur-atelier">
                {textes.journees.evaluateurAide} :{" "}
                {atelier.evaluateurId === null
                  ? textes.journees.aucunEvaluateur
                  : atelier.evaluateurNom === null || atelier.evaluateurNom.length === 0
                    ? textes.journees.evaluateurNonCommunique
                    : atelier.evaluateurNom}
              </p>
              <p className="mt-1 text-sm text-secondaire" data-test="compte-mesures">
                {formaterNombre(comptes.get(atelier.id) ?? 0)} {textes.journees.mesures}
              </p>

              {atelier.aMoi ? (
                <Link
                  href={`/ateliers/${atelier.id}`}
                  className="bouton-principal mt-3"
                  data-test="saisir-mesures"
                >
                  {textes.journees.saisir}
                </Link>
              ) : (
                <p className="mt-3 text-xs text-secondaire" data-test="pas-evaluateur">
                  {textes.journees.pasEvaluateur}
                </p>
              )}

              {estResponsable ? (
                <form action={designerEvaluateur} className="mt-4">
                  <input type="hidden" name="journeeId" value={journee.id} />
                  <input type="hidden" name="atelierId" value={atelier.id} />
                  <label className="etiquette" htmlFor={`evaluateur-${atelier.id}`}>
                    {textes.journees.champEvaluateur}
                  </label>
                  <select
                    id={`evaluateur-${atelier.id}`}
                    name="evaluateurId"
                    className="champ"
                    defaultValue={atelier.evaluateurId ?? ""}
                  >
                    <option value="">{textes.journees.aucunEvaluateur}</option>
                    {entraineurs.map((entraineur) => (
                      <option key={entraineur.userId} value={entraineur.userId}>
                        {entraineur.nom}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-secondaire">
                    {entraineurs.length === 0
                      ? textes.journees.aucunEntraineur
                      : textes.journees.nommerEvaluateurAide}
                  </p>
                  <button
                    type="submit"
                    className="bouton-secondaire mt-3 w-full"
                    data-test="nommer-evaluateur"
                  >
                    {textes.journees.nommerEvaluateur}
                  </button>
                </form>
              ) : null}

              {publiee || (comptes.get(atelier.id) ?? 0) > 0 ? null : (
                <form action={retirerAtelier} className="mt-3">
                  <input type="hidden" name="journeeId" value={journee.id} />
                  <input type="hidden" name="atelierId" value={atelier.id} />
                  <button
                    type="submit"
                    className="bouton-secondaire w-full"
                    data-test="retirer-atelier"
                  >
                    {textes.journees.retirerAtelier}
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {publiee ? null : protocoles.length === 0 ? (
        <p className="panneau mt-4 text-sm text-secondaire" data-test="aucun-protocole">
          {textes.journees.aucunProtocole}
        </p>
      ) : protocolesOuverts.length === 0 ? null : (
        <form action={ajouterAtelier} className="panneau mt-4 space-y-3" data-test="formulaire-atelier">
          <input type="hidden" name="journeeId" value={journee.id} />
          <h3 className="text-base">{textes.journees.ajouterAtelier}</h3>

          <div>
            <label className="etiquette" htmlFor="protocoleId">
              {textes.journees.champProtocole}
            </label>
            <select id="protocoleId" name="protocoleId" className="champ" required>
              {protocolesOuverts.map((protocole) => (
                <option key={protocole.id} value={protocole.id}>
                  {protocole.nom} · {libelleVersion(protocole.version)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="etiquette" htmlFor="groupe">
              {textes.journees.champGroupe}
            </label>
            <select id="groupe" name="groupe" className="champ" defaultValue="tous">
              {GROUPES.map((groupe) => (
                <option key={groupe} value={groupe}>
                  {libelleGroupe(groupe)}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-secondaire">
              {textes.erreurs.ateliersQuiSeChevauchent}
            </p>
          </div>

          {estResponsable ? (
            <div>
              <label className="etiquette" htmlFor="evaluateurId">
                {textes.journees.champEvaluateur}
              </label>
              <select id="evaluateurId" name="evaluateurId" className="champ" defaultValue="">
                <option value="">{textes.journees.aucunEvaluateur}</option>
                {entraineurs.map((entraineur) => (
                  <option key={entraineur.userId} value={entraineur.userId}>
                    {entraineur.nom}
                  </option>
                ))}
              </select>
              {entraineurs.length === 0 ? (
                <p className="mt-1 text-xs text-secondaire" data-test="aucun-entraineur">
                  {textes.journees.aucunEntraineur}
                </p>
              ) : null}
            </div>
          ) : null}

          <button type="submit" className="bouton-principal" data-test="ajouter-atelier">
            {textes.journees.ajouterAtelier}
          </button>
        </form>
      )}

      {publiee || ateliers.length > 0 ? null : (
        <form action={retirerJournee} className="mt-6">
          <input type="hidden" name="journeeId" value={journee.id} />
          <button type="submit" className="bouton-secondaire w-full" data-test="supprimer-journee">
            {textes.journees.supprimer}
          </button>
        </form>
      )}
    </Cadre>
  );
}

function Cadre({ children, sousTitre }: { children: React.ReactNode; sousTitre?: string }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/evaluations" className="text-sm text-secondaire underline">
          {textes.journees.titre}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.journees.titre}</h1>
        <p className="mt-1 text-sm text-secondaire">{sousTitre ?? textes.journees.sousTitre}</p>
      </header>
      {children}
    </main>
  );
}

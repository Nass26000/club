import { ClipboardList } from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Champ } from "@/components/Champ";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { CadreEvaluations } from "@/components/OngletsEvaluations";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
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
import { grouperPar } from "@/lib/evaluation/rapport";
import {
  GROUPES,
  groupesSeChevauchent,
  type Atelier,
  type Journee,
  type Protocole,
} from "@/lib/evaluation/types";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

import { ChampsJournee } from "../ChampsJournee";
import { TitrePanneau } from "@/components/TitrePanneau";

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
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("evaluations");

  const { id } = await params;
  const parametres = await searchParams;
  const { clubId, estResponsable, contexte } = await lireClubActif();

  if (contexte.basePasAJour) return <Cadre><BasePasAJour /></Cadre>;
  if (clubId === null) redirect("/accueil");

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

  if (souci !== null) return <Cadre><MessageErreur souci={souci} /></Cadre>;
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
  const prisParProtocole = grouperPar(ateliers, (atelier) => atelier.protocoleId);
  const protocolesOuverts = protocoles.filter((protocole) => {
    const pris = (prisParProtocole.get(protocole.id) ?? []).map((atelier) => atelier.groupe);
    return (
      protocole.remplacePar === null &&
      GROUPES.some((groupe) => !groupesSeChevauchent(pris, groupe))
    );
  });

  const optionsEntraineurs = (
    <>
      <option value="">{textes.journees.aucunEvaluateur}</option>
      {entraineurs.map((entraineur) => (
        <option key={entraineur.userId} value={entraineur.userId}>
          {entraineur.nom}
        </option>
      ))}
    </>
  );

  return (
    <Cadre
      sousTitre={`${formaterDate(journee.date)} · ${libelleTypeJournee(journee.type)} · ${libelleStatutJournee(
        journee.statut
      )}`}
    >
      <ErreurDeLAdresse code={parametres.erreur} />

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
            <ChampsJournee journee={journee} />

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

      <TitrePanneau icone={ClipboardList} className="mt-6 mb-3">{textes.journees.titreAteliers}</TitrePanneau>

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
                    {optionsEntraineurs}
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

          <Champ id="protocoleId" libelle={textes.journees.champProtocole}>
            <select id="protocoleId" name="protocoleId" className="champ" required>
              {protocolesOuverts.map((protocole) => (
                <option key={protocole.id} value={protocole.id}>
                  {protocole.nom} · {libelleVersion(protocole.version)}
                </option>
              ))}
            </select>
          </Champ>

          <Champ
            id="groupe"
            libelle={textes.journees.champGroupe}
            aide={
              <p className="mt-1 text-xs text-secondaire">
                {textes.erreurs.ateliersQuiSeChevauchent}
              </p>
            }
          >
            <select id="groupe" name="groupe" className="champ" defaultValue="tous">
              {GROUPES.map((groupe) => (
                <option key={groupe} value={groupe}>
                  {libelleGroupe(groupe)}
                </option>
              ))}
            </select>
          </Champ>

          {estResponsable ? (
            <Champ
              id="evaluateurId"
              libelle={textes.journees.champEvaluateur}
              aide={
                entraineurs.length === 0 ? (
                  <p className="mt-1 text-xs text-secondaire" data-test="aucun-entraineur">
                    {textes.journees.aucunEntraineur}
                  </p>
                ) : null
              }
            >
              <select id="evaluateurId" name="evaluateurId" className="champ" defaultValue="">
                {optionsEntraineurs}
              </select>
            </Champ>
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
    <CadreEvaluations sousTitre={sousTitre ?? textes.journees.sousTitre}>
      {children}
    </CadreEvaluations>
  );
}

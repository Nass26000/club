import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { FormulaireJoueur } from "@/components/FormulaireJoueur";
import { listerEquipes } from "@/lib/club/depot";
import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { detacher, enregistrerFiche, rattacher, supprimerFiche } from "@/lib/joueurs/actions";
import { journaliserAccesFiche, lireAccesFiche, lireJoueur } from "@/lib/joueurs/depot";
import {
  ageALaDate,
  consentementParentalManquant,
  estMineur,
} from "@/lib/joueurs/types";
import {
  formaterDate,
  formaterHorodatage,
  libellePied,
  libellePostes,
} from "@/lib/affichage";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { formaterNombre } from "@/lib/metier";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreFiche };
export const dynamic = "force-dynamic";

type Parametres = { modifier?: string; enregistre?: string; erreur?: string };

/**
 * E07 — fiche joueur, sur la vraie base.
 *
 * T03 est tenu par la base : si elle ne rend pas la fiche, on affiche « ce
 * joueur n'existe pas ». On ne dit JAMAIS « vous n'avez pas le droit » : ce
 * serait confirmer que la fiche existe.
 *
 * Les résultats, la présence et le temps de jeu arrivent aux paliers 4, 4b
 * et 5. La maquette (`/demo/joueurs/…`) montre à quoi ils ressembleront.
 */
export default async function PageFicheJoueur({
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

  let fiche;
  try {
    fiche = await lireJoueur(id);
  } catch (souci) {
    return (
      <Cadre>
        <p className="message-erreur" data-test="message-erreur">
          {messageErreur(souci)}
        </p>
      </Cadre>
    );
  }

  if (fiche === null) {
    return (
      <Cadre>
        <p className="panneau text-secondaire" data-test="fiche-introuvable">
          {textes.fiche.introuvable}
        </p>
      </Cadre>
    );
  }

  // La base décide elle-même s'il y a lieu d'écrire : rien pour le titulaire,
  // et pas deux fois la même consultation en dix minutes.
  await journaliserAccesFiche(fiche.joueur.id);

  const { joueur, rattachements, peutModifier, numeroEnDoublon } = fiche;
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const enModification = parametres.modifier === "1" && peutModifier;
  const mineur = estMineur(joueur.dateNaissance, aujourdhui);
  const parentalManquant = consentementParentalManquant(joueur, aujourdhui);

  const equipes = await listerEquipes(clubId);
  const dejaRattache = new Set(rattachements.map((lien) => lien.equipeId));
  const equipesDisponibles = equipes.filter((equipe) => !dejaRattache.has(equipe.id));
  const acces = estResponsable ? await lireAccesFiche(joueur.id) : [];

  return (
    <Cadre
      titre={`${joueur.prenom} ${joueur.nom}`}
      sousTitre={
        joueur.numero === null
          ? null
          : `${textes.fiche.numero} ${formaterNombre(joueur.numero)}`
      }
    >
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

      {parentalManquant ? (
        <p className="message-attention mb-4" data-test="consentement-parental-manquant">
          {textes.fiche.consentementParentalManquant}
        </p>
      ) : null}

      {numeroEnDoublon ? (
        <p className="message-attention mb-4" data-test="numero-doublon">
          {textes.effectif.numeroDoublon}
        </p>
      ) : null}

      {enModification ? (
        <form
          action={enregistrerFiche}
          className="panneau mb-4 space-y-4"
          data-test="formulaire-joueur"
        >
          <input type="hidden" name="joueurId" value={joueur.id} />
          <FormulaireJoueur joueur={joueur} equipes={null} aujourdhui={aujourdhui} />

          <div className="flex gap-3">
            <button type="submit" className="bouton-principal" data-test="enregistrer">
              {textes.fiche.enregistrer}
            </button>
            <Link href={`/joueurs/${joueur.id}`} className="bouton-secondaire">
              {textes.fiche.annuler}
            </Link>
          </div>
        </form>
      ) : (
        <section className="panneau mb-4">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-secondaire">{textes.fiche.postes}</dt>
              <dd data-test="postes">{libellePostes(joueur.postes)}</dd>
            </div>
            <div>
              <dt className="text-xs text-secondaire">{textes.fiche.piedFort}</dt>
              <dd>{libellePied(joueur.piedFort)}</dd>
            </div>
            <div>
              <dt className="text-xs text-secondaire">{textes.fiche.age}</dt>
              <dd className="tabular-nums" data-test="age">
                {formaterNombre(ageALaDate(joueur.dateNaissance, aujourdhui))}{" "}
                {textes.fiche.ans}
                {mineur ? ` · ${textes.fiche.joueurMineur}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-secondaire">{textes.fiche.neLe}</dt>
              <dd>{formaterDate(joueur.dateNaissance)}</dd>
            </div>
          </dl>

          {peutModifier ? (
            <Link
              href={`/joueurs/${joueur.id}?modifier=1`}
              className="bouton-secondaire mt-4 w-full"
              data-test="modifier"
            >
              {textes.fiche.modifier}
            </Link>
          ) : null}
        </section>
      )}

      {/* ---------------- Équipes ---------------- */}
      <section className="panneau mb-4" data-test="section-equipes">
        <h2 className="text-base">{textes.fiche.equipes}</h2>

        {rattachements.length === 0 ? (
          <p className="mt-2 text-sm text-secondaire">{textes.fiche.aucuneEquipe}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {rattachements.map((lien) => (
              <li key={lien.id} className="text-sm" data-test="rattachement">
                <span className="text-texte">{lien.equipeNom}</span>
                <span className="text-secondaire">
                  {" · "}
                  {textes.fiche.depuisLe} {formaterDate(lien.depuis)}
                </span>
                {peutModifier ? (
                  <form action={detacher} className="mt-1">
                    <input type="hidden" name="joueurId" value={joueur.id} />
                    <input type="hidden" name="rattachementId" value={lien.id} />
                    <button type="submit" className="py-1 text-xs text-erreur underline">
                      {textes.fiche.detacher}
                    </button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {peutModifier && equipesDisponibles.length > 0 ? (
          <form action={rattacher} className="mt-4 space-y-2 border-t border-secondaire/20 pt-4">
            <input type="hidden" name="joueurId" value={joueur.id} />
            <label className="etiquette" htmlFor="equipeId">
              {textes.fiche.rattacher}
            </label>
            <select id="equipeId" name="equipeId" className="champ" defaultValue="">
              <option value="">{textes.effectif.sansEquipe}</option>
              {equipesDisponibles.map((equipe) => (
                <option key={equipe.id} value={equipe.id}>
                  {equipe.nom}
                </option>
              ))}
            </select>
            <button type="submit" className="bouton-secondaire w-full" data-test="rattacher">
              {textes.parametres.ajouter}
            </button>
          </form>
        ) : null}
      </section>

      {/* ---------------- Consentements ---------------- */}
      <section className="panneau mb-4" data-test="section-consentements">
        <h2 className="text-base">{textes.fiche.titreConsentements}</h2>
        <ul className="mt-3 space-y-2 text-sm">
          <LigneConsentement
            libelle={textes.fiche.consentementDonnees}
            date={joueur.consentementDonneesLe}
          />
          <LigneConsentement
            libelle={textes.fiche.consentementPartage}
            date={joueur.consentementPartageLe}
          />
          {mineur ? (
            <LigneConsentement
              libelle={textes.fiche.consentementRepresentant}
              date={joueur.consentementRepresentantLe}
            />
          ) : null}
        </ul>
      </section>

      {/* ---------------- Résultats ---------------- */}
      <section className="panneau mb-4" data-test="section-resultats">
        <h2 className="text-base">{textes.fiche.titreResultats}</h2>
        <p className="mt-1 text-xs text-secondaire">{textes.fiche.sousTitreResultats}</p>
        <p className="mt-3 text-lg text-secondaire" data-test="non-evalue">
          {textes.mesure.nonEvalue}
        </p>
        <p className="mt-2 text-xs text-secondaire">{textes.fiche.resultatsPlusTard}</p>
      </section>

      {/* ---------------- Journal des accès ---------------- */}
      {estResponsable ? (
        <section className="panneau mb-4" data-test="section-acces">
          <h2 className="text-base">{textes.fiche.titreAcces}</h2>
          <p className="mt-1 text-xs text-secondaire">{textes.fiche.sousTitreAcces}</p>

          {acces.length === 0 ? (
            <p className="mt-3 text-sm text-secondaire">{textes.fiche.aucunAcces}</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm text-secondaire">
              {acces.map((ligne) => (
                <li key={ligne.id} data-test="ligne-acces">
                  <span className="text-texte">
                    {ligne.auteurNom ?? textes.accueil.sansNom}
                  </span>
                  {` · ${formaterHorodatage(ligne.horodatage)}`}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {estResponsable ? (
        <form action={supprimerFiche} className="panneau">
          <input type="hidden" name="joueurId" value={joueur.id} />
          <button
            type="submit"
            className="w-full py-2 text-sm text-erreur underline"
            data-test="supprimer-fiche"
          >
            {textes.fiche.supprimerFiche}
          </button>
          <p className="mt-1 text-xs text-secondaire">{textes.fiche.supprimerFicheAide}</p>
        </form>
      ) : null}
    </Cadre>
  );
}

function LigneConsentement({ libelle, date }: { libelle: string; date: string | null }) {
  return (
    <li className="flex items-start justify-between gap-3">
      <span className="text-texte">{libelle}</span>
      <span className={date === null ? "shrink-0 text-secondaire" : "shrink-0 text-accent"}>
        {date === null
          ? textes.fiche.pasDonne
          : `${textes.fiche.donneLe} ${formaterHorodatage(date)}`}
      </span>
    </li>
  );
}

function Cadre({
  children,
  titre,
  sousTitre,
}: {
  children: React.ReactNode;
  titre?: string;
  sousTitre?: string | null;
}) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <header className="mb-6">
        <Link href="/effectif" className="text-sm text-secondaire underline">
          {textes.fiche.retourEffectif}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent" data-test="nom-joueur">
          {titre ?? textes.effectif.titre}
        </h1>
        {sousTitre === null || sousTitre === undefined ? null : (
          <p className="mt-1 text-sm text-secondaire">{sousTitre}</p>
        )}
      </header>
      {children}
    </main>
  );
}

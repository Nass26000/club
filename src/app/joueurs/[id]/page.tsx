import { Suspense } from "react";

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { FormulaireJoueur } from "@/components/FormulaireJoueur";
import { listerEquipes, listerMembres } from "@/lib/club/depot";
import { estCodeErreurBase, estErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import {
  consentirAuPartage,
  detacher,
  enregistrerFiche,
  lierCompte,
  rattacher,
  supprimerFiche,
} from "@/lib/joueurs/actions";
import {
  adressesPhotos,
  journaliserAccesFiche,
  lireAccesFiche,
  lireJoueur,
} from "@/lib/joueurs/depot";
import { nomDuPays } from "@/lib/joueurs/pays";
import { ChoixPhoto } from "@/components/ChoixPhoto";
import { Portrait } from "@/components/PortraitJoueur";
import { lireTempsDeJeu } from "@/lib/presence/feuille";
import {
  ageALaDate,
  consentementParentalManquant,
  estMineur,
} from "@/lib/joueurs/types";
import {
  formaterDate,
  formaterHorodatage,
  libellePied,
  accorder,
  libellePoste,
  libellePostes,
} from "@/lib/affichage";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { formaterNombre } from "@/lib/metier";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

import { ResultatsEvaluation } from "./resultats";

export const metadata: Metadata = { title: textes.meta.titreFiche };
export const dynamic = "force-dynamic";

type Parametres = { modifier?: string; enregistre?: string; erreur?: string; photo?: string };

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
    fiche = await lireJoueur(id, clubId);
  } catch (souci) {
    // « La base n'est pas à jour » n'est pas une erreur de la personne : elle
    // s'affiche en orange, comme sur les autres écrans du palier.
    const pasAJour = estErreurBase(souci) && souci.code === "BASE_PAS_A_JOUR";
    return (
      <Cadre>
        <p
          className={pasAJour ? "message-attention" : "message-erreur"}
          data-test={pasAJour ? "base-pas-a-jour" : "message-erreur"}
        >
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
  const tempsDeJeu = await lireTempsDeJeu(joueur.id);
  const photo = (await adressesPhotos([joueur])).get(joueur.id) ?? null;

  // Les membres du club à qui proposer de lier la fiche. On n'en propose que
  // des membres : la base refuse tout le reste (D34). Le staff est exclu —
  // on lie une fiche au compte du joueur, pas à celui d'un éducateur.
  const membres = estResponsable ? await listerMembres(clubId) : [];
  const membresALier = membres
    .filter((membre) => membre.role === "joueur" && membre.fin === null)
    .filter(
      (membre, index, liste) =>
        liste.findIndex((autre) => autre.userId === membre.userId) === index
    );
  const nomDuCompte =
    membres.find((membre) => membre.userId === joueur.userId)?.nom ?? null;
  const estLeTitulaire = joueur.userId !== null && joueur.userId === personne.id;

  return (
    <Cadre
      titre={`${joueur.prenom} ${joueur.nom}`}
      sousTitre={[
        joueur.numero === null ? null : `${textes.fiche.numero} ${formaterNombre(joueur.numero)}`,
        libellePostes(joueur.postes),
        rattachements.length === 0
          ? textes.effectif.sansEquipe
          : rattachements.map((lien) => lien.equipeNom).join(" · "),
      ]
        .filter((partie): partie is string => partie !== null && partie.length > 0)
        .join(" · ")}
    >
      {parametres.enregistre === "1" ? (
        <p className="panneau mb-4 text-sm text-accent" data-test="enregistre">
          {textes.fiche.enregistre}
        </p>
      ) : null}

      {parametres.photo === "1" || parametres.photo === "0" ? (
        <p className="panneau mb-4 text-sm text-accent" data-test="photo-enregistree">
          {parametres.photo === "1" ? textes.fiche.photoEnregistree : textes.fiche.photoRetiree}
        </p>
      ) : null}

      <section className="panneau mb-4 flex items-center gap-4" data-test="section-photo">
        <Portrait
          joueur={{
            prenom: joueur.prenom,
            nom: joueur.nom,
            numero: joueur.numero,
            nationalite: joueur.nationalite,
            photo,
          }}
          taille="grand"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-secondaire">{textes.fiche.nationalite}</p>
          <p className="text-sm text-texte" data-test="nationalite">
            {joueur.nationalite === null
              ? textes.fiche.nationaliteAucune
              : nomDuPays(joueur.nationalite)}
          </p>
          {peutModifier ? (
            <ChoixPhoto joueurId={joueur.id} aUnePhoto={joueur.photoLe !== null} />
          ) : null}
        </div>
      </section>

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
            <div>
              <dt className="text-xs text-secondaire">{textes.fiche.taille}</dt>
              <dd className="tabular-nums" data-test="taille">
                {joueur.tailleCm === null
                  ? textes.fiche.tailleNonRenseignee
                  : `${formaterNombre(joueur.tailleCm)} ${textes.fiche.uniteTaille}`}
              </dd>
            </div>
          </dl>

          {/* Les postes en cartes, comme les « rôles familiers » des captures :
              le premier est celui où on l'attend d'abord, et c'est lui qui le
              place sur le terrain. */}
          <div className="mt-4" data-test="cartes-postes">
            <p className="etiquette">{textes.fiche.postesPrincipaux}</p>
            <div className="flex flex-wrap gap-2">
              {joueur.postes.map((poste, rang) => (
                <span
                  key={poste}
                  className={`rounded-xl border px-3 py-2 text-sm ${
                    rang === 0
                      ? "border-accent bg-accent/10 text-texte"
                      : "border-secondaire/30 text-secondaire"
                  }`}
                  data-test="carte-poste"
                >
                  {libellePoste(poste)}
                  {rang === 0 ? ` · ${textes.fiche.postePrincipal}` : ""}
                </span>
              ))}
            </div>
          </div>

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
              <option value="">{textes.fiche.choisirEquipe}</option>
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

      {/* ---------------- Temps de jeu (XI-08) ---------------- */}
      <section className="panneau mb-4" data-test="section-temps-de-jeu">
        <h2 className="text-base">{textes.feuille.titreTempsDeJeu}</h2>
        {tempsDeJeu === null || tempsDeJeu.matchsJoues === 0 ? (
          <p className="mt-2 text-sm text-secondaire" data-test="aucun-match">
            {textes.feuille.aucunMatch}
          </p>
        ) : (
          <dl className="mt-3 grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-secondaire">{textes.feuille.minutesJouees}</dt>
              <dd className="tabular-nums" data-test="minutes-jouees">
                {formaterNombre(tempsDeJeu.minutes)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-secondaire">{textes.feuille.matchsJoues}</dt>
              <dd className="tabular-nums">
                {formaterNombre(tempsDeJeu.matchsJoues)} ·{" "}
                {formaterNombre(tempsDeJeu.matchsTitulaire)} {textes.feuille.commeTitulaire}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-secondaire">{textes.feuille.buts}</dt>
              <dd className="tabular-nums">{formaterNombre(tempsDeJeu.buts)}</dd>
            </div>
            <div>
              <dt className="text-xs text-secondaire">{textes.feuille.passesD}</dt>
              <dd className="tabular-nums">{formaterNombre(tempsDeJeu.passesD)}</dd>
            </div>
            <div>
              <dt className="text-xs text-secondaire">{textes.fiche.cartons}</dt>
              <dd className="tabular-nums">
                {accorder(tempsDeJeu.cartonsJaunes, textes.fiche.jaune, textes.fiche.jaunes)}{" "}
                · {accorder(tempsDeJeu.cartonsRouges, textes.fiche.rouge, textes.fiche.rouges)}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {/* ---------------- Résultats (E12 individuel, XI-02) ---------------- */}
      {/*
        * Les résultats arrivent APRÈS le reste de la fiche.
        *
        * Les lire demande plusieurs allers-retours à la base, l'un après
        * l'autre : les journées, puis les ateliers de chacune, puis les mesures
        * et le rang. Sans ce `Suspense`, l'identité du joueur — son nom, son
        * âge, ses équipes — attendait tout cela avant de s'afficher. Au bord
        * d'un terrain, sur un téléphone en 4G, c'est la différence entre un
        * écran qui répond et un écran qui semble planté.
        */}
      <Suspense
        fallback={
          <section className="panneau mb-4" data-test="resultats-en-cours">
            <h2 className="text-base">{textes.fiche.titreResultats}</h2>
            <p className="mt-2 text-sm text-secondaire">{textes.fiche.chargementResultats}</p>
          </section>
        }
      >
        <ResultatsEvaluation
          clubId={clubId}
          joueurId={joueur.id}
          nomJoueur={`${joueur.prenom} ${joueur.nom}`}
          peutPartager={estLeTitulaire && joueur.consentementPartageLe !== null}
        />
      </Suspense>

      {estLeTitulaire ? (
        <section className="panneau mb-4" data-test="section-mon-consentement">
          <h2 className="text-base">{textes.fiche.monConsentement}</h2>
          <p className="mt-1 text-xs text-secondaire">{textes.fiche.monConsentementAide}</p>
          <p className="mt-3 text-sm" data-test="etat-consentement-partage">
            {joueur.consentementPartageLe === null
              ? textes.fiche.pasDonne
              : `${textes.fiche.donneLe} ${formaterHorodatage(joueur.consentementPartageLe)}`}
          </p>
          <form action={consentirAuPartage} className="mt-3">
            <input type="hidden" name="joueurId" value={joueur.id} />
            <input
              type="hidden"
              name="accepte"
              value={joueur.consentementPartageLe === null ? "1" : "0"}
            />
            <button
              type="submit"
              className={
                joueur.consentementPartageLe === null
                  ? "bouton-principal"
                  : "bouton-secondaire w-full"
              }
              data-test="bouton-consentement-partage"
            >
              {joueur.consentementPartageLe === null
                ? textes.fiche.jAccepteLePartage
                : textes.fiche.jeRetireMonAccord}
            </button>
          </form>
        </section>
      ) : null}

      {/* ---------------- Compte du joueur ---------------- */}
      {estResponsable ? (
        <section className="panneau mb-4" data-test="section-compte">
          <h2 className="text-base">{textes.fiche.titreCompte}</h2>
          <p className="mt-1 text-xs text-secondaire">{textes.fiche.sousTitreCompte}</p>

          {joueur.userId === null ? (
            <p className="mt-3 text-sm text-secondaire" data-test="compte-non-lie">
              {textes.fiche.compteNonLie}
            </p>
          ) : (
            <p className="mt-3 text-sm text-texte" data-test="compte-lie">
              {textes.fiche.compteLie} {nomDuCompte ?? textes.accueil.sansNom}
            </p>
          )}

          {joueur.userId === null ? (
            membresALier.length === 0 ? (
              <p className="mt-3 text-sm text-secondaire">{textes.fiche.aucunMembreALier}</p>
            ) : (
              <form action={lierCompte} className="mt-3 space-y-2">
                <input type="hidden" name="joueurId" value={joueur.id} />
                <label className="etiquette" htmlFor="compteId">
                  {textes.fiche.lierCompte}
                </label>
                <select id="compteId" name="compteId" className="champ" defaultValue="">
                  <option value="">{textes.fiche.compteNonLie}</option>
                  {membresALier.map((membre) => (
                    <option key={membre.userId} value={membre.userId}>
                      {membre.nom ?? textes.accueil.sansNom}
                    </option>
                  ))}
                </select>
                <button type="submit" className="bouton-secondaire w-full" data-test="lier-compte">
                  {textes.fiche.lierCompte}
                </button>
              </form>
            )
          ) : (
            <form action={lierCompte} className="mt-3">
              <input type="hidden" name="joueurId" value={joueur.id} />
              <input type="hidden" name="compteId" value="" />
              <button
                type="submit"
                className="w-full py-2 text-sm text-erreur underline"
                data-test="delier-compte"
              >
                {textes.fiche.delierCompte}
              </button>
            </form>
          )}
        </section>
      ) : null}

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
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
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

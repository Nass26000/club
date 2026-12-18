import { FilAriane } from "@/components/EnTeteModule";
import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { Activity, Eye, ShieldCheck, Timer, UserRound, Users } from "@/components/Pictos";
import { Suspense } from "react";

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { SupprimerFiche } from "@/components/effectif/ConfirmationEffacement";
import { FormulaireJoueur } from "@/components/FormulaireJoueur";
import { KpiInfo } from "@/components/KpiInfo";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { listerEquipes, listerMembres } from "@/lib/club/depot";
import { estErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule, lireAcces } from "@/lib/modules/acces";
import {
  consentirAuPartage,
  detacher,
  enregistrerFiche,
  lierCompte,
  rattacher,
} from "@/lib/joueurs/actions";
import {
  adressesPhotos,
  journaliserAccesFiche,
  lireAccesFiche,
  lireChoixDuJoueur,
  lireJoueur,
} from "@/lib/joueurs/depot";
import { nomDuPays } from "@/lib/joueurs/pays";
import { ChoixPhoto } from "@/components/ChoixPhoto";
import { Portrait } from "@/components/PortraitJoueur";
import { lireTempsDeJeu } from "@/lib/evenements/feuille";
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
import { formaterNombre } from "@/lib/metier";
import { lireAccordDuJoueur } from "@/lib/supporter/depot";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { textes } from "@/textes/fr";
import type { IdIndicateur } from "@/textes/indicateurs";

import { ResultatsEvaluation } from "./resultats";
import { TitrePanneau } from "@/components/TitrePanneau";

export const metadata: Metadata = { title: textes.meta.titreFiche };
export const dynamic = "force-dynamic";

type Parametres = { modifier?: string; enregistre?: string; erreur?: string; photo?: string };

/**
 * E07 — fiche joueur, sur la vraie base.
 *
 * T03 est tenu par la base : si elle ne rend pas la fiche, on affiche « ce
 * joueur n'existe pas ». On ne dit JAMAIS « vous n'avez pas le droit » : ce
 * serait confirmer que la fiche existe.
 */
export default async function PageFicheJoueur({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Parametres>;
}) {
  // La fiche appartient à l'Effectif pour le staff, à l'Évolution pour le
  // joueur (sa propre fiche, « Mes résultats ») : le garde suit l'espace (D104).
  const qui = await lireAcces();
  const espaceJoueur = qui?.espace === "joueur";
  const { personne } = await exigerModule(espaceJoueur ? "evolution" : "effectif");

  const { id } = await params;
  const parametres = await searchParams;
  const { clubId, estResponsable, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <Cadre espaceJoueur={espaceJoueur}>
        <BasePasAJour />
      </Cadre>
    );
  }
  if (clubId === null) redirect("/accueil");

  let fiche;
  try {
    fiche = await lireJoueur(id, clubId);
  } catch (souci) {
    // « La base n'est pas à jour » n'est pas une erreur de la personne : elle
    // s'affiche en orange, comme sur les autres écrans du palier.
    const pasAJour = estErreurBase(souci) && souci.code === "BASE_PAS_A_JOUR";
    return <Cadre espaceJoueur={espaceJoueur}>{pasAJour ? <BasePasAJour /> : <MessageErreur souci={souci} />}</Cadre>;
  }

  if (fiche === null) {
    return (
      <Cadre espaceJoueur={espaceJoueur}>
        <p className="panneau text-secondaire" data-test="fiche-introuvable">
          {textes.fiche.introuvable}
        </p>
      </Cadre>
    );
  }

  const { joueur, rattachements, peutModifier, numeroEnDoublon } = fiche;
  const aujourdhui = aujourdhuiAParis();
  const enModification = parametres.modifier === "1" && peutModifier;
  const mineur = estMineur(joueur.dateNaissance, aujourdhui);
  const parentalManquant = consentementParentalManquant(joueur, aujourdhui);

  // La consultation s'écrit AVANT de relire le journal (elle doit y figurer) ;
  // tout le reste part en même temps.
  const lireConsultations = async () => {
    await journaliserAccesFiche(joueur.id);
    return estResponsable ? lireAccesFiche(joueur.id) : [];
  };
  const [equipes, acces, tempsDeJeu, photos, membres, accordSupporter, choisieLe] = await Promise.all([
    listerEquipes(clubId),
    lireConsultations(),
    lireTempsDeJeu(joueur.id),
    adressesPhotos([joueur]),
    // Les membres du club à qui proposer de lier la fiche. On n'en propose que
    // des membres : la base refuse tout le reste (D34). Le staff est exclu —
    // on lie une fiche au compte du joueur, pas à celui d'un éducateur.
    estResponsable ? listerMembres(clubId) : [],
    // L'accord pour l'espace supporter (D86), en lecture : seul le joueur le donne.
    lireAccordDuJoueur(joueur.id).catch((): string | null | "pas-a-jour" => "pas-a-jour"),
    // « Qui es-tu ? » (D135) : le titulaire a-t-il choisi la fiche lui-même ?
    estResponsable && joueur.userId !== null
      ? lireChoixDuJoueur(joueur.id, joueur.userId).catch(() => null)
      : null,
  ]);
  const photo = photos.get(joueur.id) ?? null;
  const dejaRattache = new Set(rattachements.map((lien) => lien.equipeId));
  const equipesDisponibles = equipes.filter((equipe) => !dejaRattache.has(equipe.id));
  const membresALier = membres
    .filter((membre) => membre.role === "joueur" && (membre.fin === null || membre.fin >= aujourdhui))
    .filter(
      (membre, index, liste) =>
        liste.findIndex((autre) => autre.userId === membre.userId) === index
    );
  const nomDuCompte =
    membres.find((membre) => membre.userId === joueur.userId)?.nom ?? null;
  const estLeTitulaire = joueur.userId !== null && joueur.userId === personne.id;
  const accordDonne = joueur.consentementPartageLe !== null;

  return (
    <Cadre
      espaceJoueur={espaceJoueur}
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
        <p className="message-succes mb-4" data-test="enregistre">
          {textes.fiche.enregistre}
        </p>
      ) : null}

      {parametres.photo === "1" || parametres.photo === "0" ? (
        <p className="message-succes mb-4" data-test="photo-enregistree">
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

      <ErreurDeLAdresse code={parametres.erreur} />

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
          <FormulaireJoueur joueur={joueur} aujourdhui={aujourdhui} />

          <div className="flex gap-3">
            <BoutonEnvoi libelle={textes.fiche.enregistrer} dataTest="enregistrer" />
            <Link href={`/joueurs/${joueur.id}`} className="bouton-secondaire">
              {textes.fiche.annuler}
            </Link>
          </div>
        </form>
      ) : (
        <section className="panneau mb-4">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <Info libelle={textes.fiche.postes} test="postes">
              {libellePostes(joueur.postes)}
            </Info>
            <Info libelle={textes.fiche.piedFort}>{libellePied(joueur.piedFort)}</Info>
            <Info libelle={textes.fiche.age} chiffres test="age">
              {formaterNombre(ageALaDate(joueur.dateNaissance, aujourdhui))}{" "}
              {textes.fiche.ans}
              {mineur ? ` · ${textes.fiche.joueurMineur}` : ""}
            </Info>
            <Info libelle={textes.fiche.neLe}>{formaterDate(joueur.dateNaissance)}</Info>
            <Info libelle={textes.fiche.taille} chiffres test="taille">
              {joueur.tailleCm === null
                ? textes.fiche.tailleNonRenseignee
                : `${formaterNombre(joueur.tailleCm)} ${textes.fiche.uniteTaille}`}
            </Info>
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
                  className={`rounded-full border px-3 py-1.5 text-sm ${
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
        <TitrePanneau icone={Users}>{textes.fiche.equipes}</TitrePanneau>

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
                    <button type="submit" className="-my-2 py-2 text-xs text-erreur underline">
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
        <TitrePanneau icone={ShieldCheck} teinte="turquoise">{textes.fiche.titreConsentements}</TitrePanneau>
        <ul className="mt-3 space-y-2 text-sm">
          <LigneConsentement
            libelle={textes.fiche.consentementDonnees}
            date={joueur.consentementDonneesLe}
          />
          <LigneConsentement
            libelle={textes.fiche.consentementPartage}
            date={joueur.consentementPartageLe}
          />
          {accordSupporter === "pas-a-jour" ? null : (
            <LigneConsentement libelle={textes.supporter.accordLibelleFiche} date={accordSupporter} />
          )}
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
        <TitrePanneau icone={Timer}>{textes.feuille.titreTempsDeJeu}</TitrePanneau>
        {tempsDeJeu === null || tempsDeJeu.matchsJoues === 0 ? (
          <p className="mt-2 text-sm text-secondaire" data-test="aucun-match">
            {textes.feuille.aucunMatch}
          </p>
        ) : (
          <dl className="mt-3 grid grid-cols-2 gap-4 text-sm">
            <Info libelle={textes.feuille.minutesJouees} info="joueur.minutes" chiffres test="minutes-jouees">
              {formaterNombre(tempsDeJeu.minutes)}
            </Info>
            <Info libelle={textes.feuille.matchsJoues} info="joueur.matchs" chiffres>
              {formaterNombre(tempsDeJeu.matchsJoues)} ·{" "}
              {formaterNombre(tempsDeJeu.matchsTitulaire)} {textes.feuille.commeTitulaire}
            </Info>
            <Info libelle={textes.feuille.buts} info="joueur.buts" chiffres>
              {formaterNombre(tempsDeJeu.buts)}
            </Info>
            <Info libelle={textes.feuille.passesD} info="joueur.passes" chiffres>
              {formaterNombre(tempsDeJeu.passesD)}
            </Info>
            <Info libelle={textes.fiche.cartons} info="joueur.cartons" chiffres>
              {accorder(tempsDeJeu.cartonsJaunes, textes.fiche.jaune, textes.fiche.jaunes)}{" "}
              · {accorder(tempsDeJeu.cartonsRouges, textes.fiche.rouge, textes.fiche.rouges)}
            </Info>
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
            <TitrePanneau icone={Activity}>{textes.fiche.titreResultats}</TitrePanneau>
            <p className="mt-2 text-sm text-secondaire">{textes.fiche.chargementResultats}</p>
          </section>
        }
      >
        <ResultatsEvaluation
          clubId={clubId}
          joueurId={joueur.id}
          nomJoueur={`${joueur.prenom} ${joueur.nom}`}
          peutPartager={estLeTitulaire && accordDonne}
        />
      </Suspense>

      {estLeTitulaire ? (
        <section className="panneau mb-4" data-test="section-mon-consentement">
          <TitrePanneau icone={ShieldCheck} teinte="turquoise">{textes.fiche.monConsentement}</TitrePanneau>
          <p className="mt-1 text-xs text-secondaire">{textes.fiche.monConsentementAide}</p>
          <p className="mt-3 text-sm" data-test="etat-consentement-partage">
            {joueur.consentementPartageLe === null
              ? textes.fiche.pasDonne
              : `${textes.fiche.donneLe} ${formaterHorodatage(joueur.consentementPartageLe)}`}
          </p>
          <form action={consentirAuPartage} className="mt-3">
            <input type="hidden" name="joueurId" value={joueur.id} />
            <input type="hidden" name="accepte" value={accordDonne ? "0" : "1"} />
            <button
              type="submit"
              className={accordDonne ? "bouton-secondaire w-full" : "bouton-principal"}
              data-test="bouton-consentement-partage"
            >
              {accordDonne ? textes.fiche.jeRetireMonAccord : textes.fiche.jAccepteLePartage}
            </button>
          </form>
        </section>
      ) : null}

      {/* ---------------- Compte du joueur ---------------- */}
      {estResponsable ? (
        <section className="panneau mb-4" data-test="section-compte">
          <TitrePanneau icone={UserRound}>{textes.fiche.titreCompte}</TitrePanneau>
          <p className="mt-1 text-xs text-secondaire">{textes.fiche.sousTitreCompte}</p>

          {joueur.userId === null ? (
            <p className="mt-3 text-sm text-secondaire" data-test="compte-non-lie">
              {textes.fiche.compteNonLie}
            </p>
          ) : (
            <>
              <p className="mt-3 text-sm text-texte" data-test="compte-lie">
                {textes.fiche.compteLie} {nomDuCompte ?? textes.accueil.sansNom}
              </p>
              {choisieLe === null ? null : (
                <p className="mt-1 text-xs text-secondaire" data-test="fiche-choisie-par-le-joueur">
                  {textes.quiEsTu.choisieParLeJoueur(formaterHorodatage(choisieLe))}
                </p>
              )}
            </>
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
          <TitrePanneau icone={Eye} teinte="turquoise">{textes.fiche.titreAcces}</TitrePanneau>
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
        <SupprimerFiche joueur={{ id: joueur.id, prenom: joueur.prenom, nom: joueur.nom }} />
      ) : null}
    </Cadre>
  );
}

/** Une information de la fiche : son intitulé, puis sa valeur (`chiffres` : alignés). */
function Info({
  libelle,
  info,
  chiffres = false,
  test,
  children,
}: {
  libelle: string;
  /** Le ⓘ de l'indicateur (D106), juste après l'intitulé. */
  info?: IdIndicateur;
  chiffres?: boolean;
  test?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs text-secondaire">
        {libelle}
        {info === undefined ? null : <KpiInfo id={info} />}
      </dt>
      <dd className={chiffres ? "tabular-nums" : undefined} data-test={test}>
        {children}
      </dd>
    </div>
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
  espaceJoueur,
}: {
  children: React.ReactNode;
  titre?: string;
  sousTitre?: string | null;
  /** Le joueur sur sa fiche : le retour mène à son Évolution (l'Effectif lui est fermé). */
  espaceJoueur: boolean;
}) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="entete-module">
        <FilAriane
          retour={
            espaceJoueur
              ? { libelle: textes.menu.evolution, href: "/evolution" }
              : { libelle: textes.fiche.retourEffectif, href: "/effectif" }
          }
          ici={titre ?? textes.effectif.titre}
          test="retour-fiche"
        />
        <h1 className="titre-ecran" data-test="nom-joueur">
          {titre ?? textes.effectif.titre}
        </h1>
        {sousTitre === null || sousTitre === undefined ? null : (
          <p className="sous-titre">{sousTitre}</p>
        )}
      </header>
      {children}
    </main>
  );
}

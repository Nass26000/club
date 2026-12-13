import {
  ArrowLeftRight,
  CalendarDays,
  CalendarClock,
  ExternalLink,
  ListChecks,
  ListOrdered,
  MapPin,
  Newspaper,
  Shield,
  Trophy,
  Users,
  XCircle,
  type Icone,
} from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { CadreEcran, EnTeteModule, type Onglet } from "@/components/EnTeteModule";
import { MessageErreur } from "@/components/MessagesEtat";
import { iconeDuModule } from "@/components/IconeModule";
import { KpiInfo } from "@/components/KpiInfo";
import { CarteMatch } from "@/components/supporter/CarteMatch";
import {
  ALaUne,
  Classements as ClassementsFootball,
  JourneesChampionnats,
} from "@/components/supporter/ActuFootball";
import { RejoindreSupporter, SupporterPasAJour } from "@/components/supporter/Garde";
import { MonEquipe } from "@/components/supporter/MonEquipe";
import {
  ongletSupporterDemande,
  ongletSupporterOuvert,
  ongletsSupporterOuverts,
} from "@/components/supporter/onglets";
import { TableauClassement } from "@/components/TableauClassement";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterDate } from "@/lib/affichage";
import { lireActusLequipe, lireClassements, lireJournees } from "@/lib/football/donnees";
import {
  classementsComplets,
  equipeRetenue,
  equipesConnues,
  lireEquipeChoisie,
} from "@/lib/football/equipe";
import { suivreClubAction } from "@/lib/supporter/actions";
import {
  actusDuClub,
  aVenir,
  extraitAutourDuClub,
  liensFootball,
  lireIdentifiantClub,
  resultats,
} from "@/lib/supporter/calculs";
import { lireAcces } from "@/lib/modules/acces";
import type { OngletSupporter } from "@/lib/modules/registre";
import { lireEspaceSupporter } from "@/lib/supporter/depot";
import { exigerCompteSupporter } from "@/lib/supporter/garde";
import type { ActuClub, ClassementPublic, EspaceSupporter } from "@/lib/supporter/types";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreSupporter };
export const dynamic = "force-dynamic";

const T = textes.supporter;
/** Le nom de chaque onglet (l'ordre et le dessin viennent du registre, D103). */
const LIBELLES_ONGLETS: Record<OngletSupporter, string> = {
  accueil: T.onglets.accueil,
  actus: T.onglets.actus,
  matchs: textes.autorisations.libelles.matchs,
  classement: T.onglets.classement,
  club: T.onglets.club,
};

type Parametres = { onglet?: string; equipe?: string; fil?: string; short?: string };

/**
 * Les parties de l'onglet Actus : Club et Football (D88). Les Shorts (D89) ont
 * quitté Actus pour leur propre page, ouverte par l'icône en haut à droite (D92).
 */
const FILS = ["club", "football"] as const;
type Fil = (typeof FILS)[number];

/**
 * L'espace supporter d'un club (D86, D87), avec un compte supporter. Tout
 * vient des fonctions `supporter_*` de la base : un club non publié répond
 * comme un club inexistant (page 404), sans rien dire de plus.
 */
export default async function PageEspaceSupporter({
  params,
  searchParams,
}: {
  params: Promise<{ club: string }>;
  searchParams: Promise<Parametres>;
}) {
  const clubId = lireIdentifiantClub((await params).club);
  if (clubId === null) notFound();
  const parametres = await searchParams;
  // Un ancien lien vers les Shorts (D89) mène à la page Shorts (D92), onglet
  // de tous les clubs publiés : le club de ce lien l'est forcément.
  if (parametres.fil === "shorts") {
    const shortDuLien = lireIdentifiantClub(parametres.short ?? null);
    redirect(
      shortDuLien === null ? "/shorts?fil=tous" : `/shorts?fil=tous&short=${shortDuLien}`
    );
  }
  const suite = `/supporter/${clubId}`;
  const { suivi } = await exigerCompteSupporter(suite);
  if (suivi === "pas-a-jour") return <SupporterPasAJour />;
  if (suivi === "non") return <RejoindreSupporter suite={suite} />;
  // Un ancien lien (`?onglet=resultats` ou `calendrier`) ouvre Matchs ; un
  // onglet fermé par le responsable (Autorisations, D103) : page introuvable.
  const acces = await lireAcces();
  const onglet = ongletSupporterDemande(parametres.onglet);
  if (!ongletSupporterOuvert(onglet, acces, clubId)) notFound();
  const fil: Fil = (FILS as readonly string[]).includes(parametres.fil ?? "")
    ? (parametres.fil as Fil)
    : "club";

  let espace: EspaceSupporter | null | "pas-a-jour";
  try {
    espace = await lireEspaceSupporter(clubId);
  } catch (souci) {
    return (
      <CadreEcran>
        <EnTeteModule
          module={T.titre}
          retour={{ libelle: T.choisirTitre, href: "/supporter/choisir" }}
        />
        <MessageErreur souci={souci} />
      </CadreEcran>
    );
  }
  if (espace === "pas-a-jour") {
    return (
      <CadreEcran>
        <EnTeteModule
          module={T.titre}
          retour={{ libelle: T.choisirTitre, href: "/supporter/choisir" }}
        />
        <p className="message-attention text-sm" data-test="supporter-pas-a-jour">
          {T.pasAJour}
        </p>
      </CadreEcran>
    );
  }
  if (espace === null) notFound();

  const base = `/supporter/${clubId}`;
  const ouverts = ongletsSupporterOuverts(acces, clubId);
  const onglets: Onglet[] = ouverts.map(({ onglet: cle, definition }) => ({
    libelle: LIBELLES_ONGLETS[cle],
    href: `${base}?onglet=${cle}`,
    actif: cle === onglet,
    icone: iconeDuModule(definition.icone),
  }));
  const avecMatchs = ouverts.some((ouvert) => ouvert.onglet === "matchs");
  const avecClassement = ouverts.some((ouvert) => ouvert.onglet === "classement");
  const aujourdhui = aujourdhuiAParis();

  return (
    <CadreEcran>
      <EnTeteModule
        module={espace.club.nom}
        sousTitre={T.titre}
        retour={{ libelle: T.choisirTitre, href: "/supporter/choisir" }}
        onglets={onglets}
      />
      <MonClub nom={espace.club.nom} clubId={clubId} suivi={suivi.clubId === clubId} />
      {onglet === "accueil" ? (
        <Accueil
          espace={espace}
          aujourdhui={aujourdhui}
          base={base}
          avecMatchs={avecMatchs}
          avecClassement={avecClassement}
        />
      ) : null}
      {onglet === "actus" ? (
        <Actus espace={espace} aujourdhui={aujourdhui} base={base} fil={fil} />
      ) : null}
      {onglet === "matchs" ? <Matchs espace={espace} aujourdhui={aujourdhui} /> : null}
      {onglet === "classement" ? (
        <Classements espace={espace} equipeId={parametres.equipe} base={base} />
      ) : null}
      {onglet === "club" ? <Club espace={espace} /> : null}
    </CadreEcran>
  );
}

/**
 * La carte « Mon club » de la maquette : le club suivi, et le bouton pour en
 * changer. Sur le lien d'un autre club, elle propose de le suivre.
 */
function MonClub({ nom, clubId, suivi }: { nom: string; clubId: string; suivi: boolean }) {
  if (!suivi) {
    return (
      <form
        action={suivreClubAction}
        className="verre mb-4 flex items-center justify-between gap-3 p-3"
        data-test="autre-club"
      >
        <input type="hidden" name="clubId" value={clubId} />
        <span className="text-sm text-secondaire">{T.tuSuisAutreClub}</span>
        <button
          type="submit"
          className="bouton-principal w-auto shrink-0 px-3 text-sm"
          data-test="suivre-club"
        >
          {T.suivre}
        </button>
      </form>
    );
  }
  return (
    <div
      className="verre mb-4 flex items-center justify-between gap-3 p-3"
      data-test="mon-club"
    >
      <span className="flex min-w-0 items-center gap-3">
        <Shield className="size-6 shrink-0 text-accent" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-xs text-secondaire">{T.monClub}</span>
          <span className="block truncate font-semibold text-texte">{nom}</span>
        </span>
      </span>
      <Link
        href="/supporter/choisir"
        className="bouton-secondaire w-auto shrink-0 px-3 text-sm"
        data-test="changer-de-club"
      >
        <ArrowLeftRight className="size-4" aria-hidden="true" />
        {T.changer}
      </Link>
    </div>
  );
}

const ICONES_ACTU: Record<ActuClub["genre"], Icone> = {
  prochain: CalendarClock,
  resultat: ListChecks,
  annule: XCircle,
  classement: Trophy,
};

const LIBELLES_FILS: Record<Fil, string> = {
  club: T.filClub,
  football: T.filFootball,
};

/**
 * L'onglet Actus, en deux parties :
 *   · Actu club (D88) : tirée toute seule des matchs et du classement, personne ne l'écrit ;
 *   · Actu football (D93) : actus de L'Équipe, classements et journées, liens officiels.
 * Les Shorts ont leur page (D92), par l'icône en haut à droite.
 */
function Actus({
  espace,
  aujourdhui,
  base,
  fil,
}: {
  espace: EspaceSupporter;
  aujourdhui: string;
  base: string;
  fil: Fil;
}) {
  return (
    <>
      <nav
        className="mb-4 flex flex-wrap gap-2"
        aria-label={T.onglets.actus}
        data-test="fils-actus"
      >
        {FILS.map((cle) => (
          <Link
            key={cle}
            href={`${base}?onglet=actus&fil=${cle}`}
            className="puce-filtre"
            aria-current={cle === fil ? "true" : undefined}
            data-test={`fil-${cle}`}
          >
            {LIBELLES_FILS[cle]}
          </Link>
        ))}
      </nav>
      {fil === "club" ? <ActuDuClub espace={espace} aujourdhui={aujourdhui} /> : null}
      {fil === "football" ? (
        // Neuf lectures sur d'autres sites : l'onglet s'ouvre sans les attendre.
        <Suspense fallback={<FootballEnAttente />}>
          <ActuFootball espace={espace} />
        </Suspense>
      ) : null}
    </>
  );
}

function ActuDuClub({ espace, aujourdhui }: { espace: EspaceSupporter; aujourdhui: string }) {
  const actus = actusDuClub(espace, aujourdhui);
  if (actus.length === 0 && espace.actus.length === 0) {
    return (
      <p className="panneau etat-vide" data-test="aucune-actu">
        {T.aucuneActu}
      </p>
    );
  }
  return (
    <>
      {/* Les actus écrites par le staff (D96), avant celles qui se font toutes seules. */}
      {espace.actus.length === 0 ? null : (
        <ul className="mb-3 space-y-3" data-test="actus-ecrites">
          {espace.actus.map((actu) => (
            <li key={actu.id} className="panneau flex gap-3" data-test="actu-ecrite">
              <Newspaper className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs text-secondaire">
                  {textes.actus.duClub} · {formaterDate(aujourdhuiAParis(new Date(actu.publieLe)))}
                </p>
                <h2 className="mt-1 text-base font-semibold text-texte">{actu.titre}</h2>
                <p className="mt-1 whitespace-pre-line text-sm text-texte/90">{actu.texte}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {actus.length === 0 ? null : (
        <p className="mb-3 text-xs text-secondaire">{T.actuClubAide}</p>
      )}
      <ul className="space-y-3" data-test="actus-club">
        {actus.map((actu) => {
          const Icone = ICONES_ACTU[actu.genre];
          return (
            <li key={actu.cle} className="panneau flex gap-3" data-test="actu-club">
              <Icone className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs text-secondaire">
                  {actu.equipe} · {formaterDate(actu.date)}
                </p>
                <h2 className="mt-1 text-base font-semibold text-texte">{actu.titre}</h2>
                {actu.detail === null ? null : (
                  <p className="mt-1 text-sm text-texte/90">{actu.detail}</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function FootballEnAttente() {
  return (
    <div className="space-y-4" aria-busy="true" data-test="football-en-attente">
      <p className="sr-only">{textes.application.chargement}</p>
      <div className="squelette h-40 rounded-2xl" />
      <div className="squelette h-40 rounded-2xl" />
      <div className="squelette h-40 rounded-2xl" />
    </div>
  );
}

/**
 * Actu football (D93) : À la une (flux officiel de L'Équipe), les classements
 * et les journées des grands championnats (football-data.org), puis les liens
 * des sites officiels du football amateur (D88). Les trois sources sont lues
 * en même temps ; une source muette n'efface que sa partie.
 */
async function ActuFootball({ espace }: { espace: EspaceSupporter }) {
  const [articles, classements, matchs, choix] = await Promise.all([
    lireActusLequipe(),
    lireClassements(),
    lireJournees(new Date()),
    lireEquipeChoisie(),
  ]);
  const equipes = equipesConnues(classements);
  return (
    <div className="space-y-4">
      <ALaUne articles={articles} />
      <ClassementsFootball classements={classements} />
      <JourneesChampionnats
        journees={matchs?.journees ?? null}
        enTete={
          <MonEquipe
            equipe={equipeRetenue(choix, equipes)}
            equipes={equipes}
            matchs={matchs?.matchs ?? null}
            choix={choix}
            classementsComplets={classementsComplets(classements)}
          />
        }
      />
      <section className="panneau" aria-labelledby="titre-sites-officiels">
        <TitrePanneau icone={ExternalLink} className="mb-3" id="titre-sites-officiels">
          {textes.football.sitesOfficiels}
        </TitrePanneau>
        <p className="mb-3 text-xs text-secondaire">{T.footballAide}</p>
        <ul className="space-y-3" data-test="actus-football">
          {liensFootball(espace.club).map((lien) => (
            <li key={lien.cle}>
              <a
                href={lien.url}
                target="_blank"
                rel="noopener noreferrer"
                className="verre flex items-center justify-between gap-3 p-3"
                data-test="lien-officiel"
              >
                <span className="min-w-0">
                  <span className="block font-semibold text-texte">{lien.libelle}</span>
                  <span className="block truncate text-xs text-secondaire">
                    {lien.url.replace(/^https:\/\//u, "").replace(/\/$/u, "")}
                  </span>
                </span>
                <ExternalLink
                  className="size-5 shrink-0 text-accent"
                  aria-label={T.ouvrirSite}
                />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/**
 * L'onglet Accueil (toujours ouvert) : le dernier match, le prochain, et le
 * classement autour du club. Ce qui vient d'un onglet fermé par le
 * responsable (Matchs, Classement) n'y paraît pas non plus.
 */
function Accueil({
  espace,
  aujourdhui,
  base,
  avecMatchs,
  avecClassement,
}: {
  espace: EspaceSupporter;
  aujourdhui: string;
  base: string;
  avecMatchs: boolean;
  avecClassement: boolean;
}) {
  const dernier = resultats(espace.matchs)[0];
  const prochain = aVenir(espace.matchs, aujourdhui)[0];
  const classement = avecClassement ? espace.classements[0] : undefined;
  return (
    <div className="space-y-4">
      {avecMatchs ? (
        <>
          <section className="panneau" data-test="dernier-match">
            <TitrePanneau icone={ListChecks} teinte="violette">{T.dernierMatch}</TitrePanneau>
            <div className="mt-3">
              {dernier === undefined ? (
                <p className="text-sm text-secondaire">{T.aucunMatchJoue}</p>
              ) : (
                <CarteMatch
                  match={dernier}
                  nomClub={espace.club.nom}
                  buteurs={espace.buteurs}
                />
              )}
            </div>
          </section>
          <section className="panneau" data-test="prochain-match">
            <TitrePanneau icone={CalendarDays} teinte="violette">{T.prochainMatch}</TitrePanneau>
            <div className="mt-3">
              {prochain === undefined ? (
                <p className="text-sm text-secondaire">{T.aucunMatchAVenir}</p>
              ) : (
                <CarteMatch
                  match={prochain}
                  nomClub={espace.club.nom}
                  buteurs={espace.buteurs}
                />
              )}
            </div>
          </section>
        </>
      ) : null}
      {classement === undefined ? null : (
        <section className="panneau" data-test="extrait-classement">
          <TitrePanneau icone={ListOrdered}>
            {T.classementAutour} <KpiInfo id="classement.tableau" />
          </TitrePanneau>
          <EnTeteClassement classement={classement} />
          <div className="mt-3">
            <TableauClassement lignes={extraitAutourDuClub(classement.lignes)} />
          </div>
          <Link href={`${base}?onglet=classement`} className="bouton-secondaire mt-3 w-full">
            {T.voirClassement}
          </Link>
        </section>
      )}
    </div>
  );
}

/**
 * L'onglet Matchs : les anciens onglets Résultats et Calendrier, l'un sous
 * l'autre (10 déc. 2026). Les résultats d'abord (le plus récent en tête),
 * puis les matchs à venir (le plus proche en tête). Rien n'est perdu : ce
 * sont les deux mêmes listes.
 */
function Matchs({ espace, aujourdhui }: { espace: EspaceSupporter; aujourdhui: string }) {
  return (
    <div className="space-y-4" data-test="onglet-matchs">
      <div data-test="matchs-resultats">
        <TitrePanneau icone={ListChecks} teinte="violette" className="mb-3 px-1">
          {T.onglets.resultats}
        </TitrePanneau>
        <ListeMatchs
          espace={espace}
          matchs={resultats(espace.matchs)}
          vide={T.aucunMatchJoue}
        />
      </div>
      <div data-test="matchs-a-venir">
        <TitrePanneau icone={CalendarDays} teinte="violette" className="mb-3 px-1">
          {T.onglets.calendrier}
        </TitrePanneau>
        <ListeMatchs
          espace={espace}
          matchs={aVenir(espace.matchs, aujourdhui)}
          vide={T.aucunMatchAVenir}
        />
      </div>
    </div>
  );
}

function ListeMatchs({
  espace,
  matchs,
  vide,
}: {
  espace: EspaceSupporter;
  matchs: EspaceSupporter["matchs"];
  vide: string;
}) {
  return (
    <section className="panneau">
      {matchs.length === 0 ? (
        <p className="text-sm text-secondaire" data-test="liste-vide">
          {vide}
        </p>
      ) : (
        <ul className="space-y-2">
          {matchs.map((match) => (
            <li key={match.id}>
              <CarteMatch match={match} nomClub={espace.club.nom} buteurs={espace.buteurs} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EnTeteClassement({ classement }: { classement: ClassementPublic }) {
  return (
    <p className="mt-1 text-xs text-secondaire" data-test="classement-journee">
      {classement.equipe} · {classement.competition} ·{" "}
      {textes.classement.apresJournee(classement.journee)} ·{" "}
      {textes.classement.releveLe(formaterDate(classement.arreteLe))}
    </p>
  );
}

function Classements({
  espace,
  equipeId,
  base,
}: {
  espace: EspaceSupporter;
  equipeId?: string;
  base: string;
}) {
  const choisi =
    espace.classements.find((classement) => classement.equipeId === equipeId) ??
    espace.classements[0];
  if (choisi === undefined) {
    return (
      <p className="panneau etat-vide" data-test="classement-vide">
        {T.pasDeClassement}
      </p>
    );
  }
  return (
    <>
      {espace.classements.length > 1 ? (
        <nav className="mb-4 flex flex-wrap gap-2" data-test="choix-equipe">
          {espace.classements.map((classement) => (
            <Link
              key={classement.equipeId}
              href={`${base}?onglet=classement&equipe=${classement.equipeId}`}
              className="puce-filtre"
              aria-current={classement.equipeId === choisi.equipeId ? "true" : undefined}
            >
              {classement.equipe}
            </Link>
          ))}
        </nav>
      ) : null}
      <section className="panneau" data-test="classement-supporter">
        <TitrePanneau icone={ListOrdered}>
          {choisi.competition} <KpiInfo id="classement.tableau" />
        </TitrePanneau>
        <EnTeteClassement classement={choisi} />
        <div className="mt-3">
          <TableauClassement lignes={choisi.lignes} />
        </div>
        <p className="mt-3 text-[0.7rem] text-secondaire">{T.sourceClassement}</p>
      </section>
    </>
  );
}

function Club({ espace }: { espace: EspaceSupporter }) {
  const { club, joueurs } = espace;
  const equipes = new Map(joueurs.map((joueur) => [joueur.equipeId, joueur.equipe]));
  const details = [
    [T.ligue, club.ligue],
    [T.district, club.district],
    [T.couleurs, club.couleurs],
    [T.nombreEquipes, club.nombreEquipes === null ? null : String(club.nombreEquipes)],
  ] as const;
  return (
    <div className="space-y-4">
      <section className="panneau" data-test="fiche-publique">
        <TitrePanneau icone={Shield}>{T.ficheTitre}</TitrePanneau>
        <dl className="mt-3 space-y-1.5 text-sm">
          {club.ville === "" ? null : <p className="text-texte">{club.ville}</p>}
          {details.map(([libelle, valeur]) =>
            valeur === null ? null : (
              <div key={libelle} className="flex justify-between gap-3">
                <dt className="text-secondaire">{libelle}</dt>
                <dd className="text-right text-texte">{valeur}</dd>
              </div>
            )
          )}
        </dl>
      </section>
      {club.stades.length === 0 ? null : (
        <section className="panneau" data-test="stades-publics">
          <TitrePanneau icone={MapPin}>{T.stades}</TitrePanneau>
          <ul className="mt-3 space-y-2 text-sm">
            {club.stades.map((stade) => (
              <li key={`${stade.nom}-${stade.adresse}`}>
                <span className="block font-semibold text-texte">{stade.nom}</span>
                {stade.adresse === "" ? null : (
                  <span className="block text-xs text-secondaire">{stade.adresse}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="panneau" data-test="effectif-public">
        <TitrePanneau icone={Users}>{T.effectifTitre}</TitrePanneau>
        <p className="mt-1 text-xs text-secondaire">{T.effectifAide}</p>
        {joueurs.length === 0 ? (
          <p className="mt-3 text-sm text-secondaire">{T.effectifVide}</p>
        ) : (
          [...new Set(joueurs.map((joueur) => joueur.equipeId))].map((equipeId) => (
            <div key={equipeId} className="mt-3">
              <h3 className="text-xs font-semibold text-accent">
                {equipes.get(equipeId) ?? ""}
              </h3>
              <ul className="mt-1 space-y-1 text-sm">
                {joueurs
                  .filter((joueur) => joueur.equipeId === equipeId)
                  .map((joueur) => (
                    <li
                      key={`${joueur.prenom}-${joueur.nom}-${joueur.numero ?? ""}`}
                      className="flex justify-between gap-3"
                      data-test="joueur-public"
                    >
                      <span className="text-texte">
                        {joueur.prenom} {joueur.nom}
                      </span>
                      <span className="text-xs text-secondaire">
                        {[
                          joueur.numero === null ? null : T.numero(joueur.numero),
                          joueur.postes
                            .map(
                              (poste) =>
                                textes.postes[poste as keyof typeof textes.postes] ?? poste
                            )
                            .join(", "),
                        ]
                          .filter((partie) => partie !== null && partie !== "")
                          .join(" · ")}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

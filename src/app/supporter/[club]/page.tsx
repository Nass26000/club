import {
  ArrowLeftRight,
  CalendarDays,
  CalendarClock,
  ExternalLink,
  House,
  ListChecks,
  ListOrdered,
  MapPin,
  Newspaper,
  Shield,
  Trophy,
  Users,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CadreEcran, EnTeteModule, type Onglet } from "@/components/EnTeteModule";
import { MessageErreur } from "@/components/MessagesEtat";
import { FilShorts } from "@/components/shorts/FilShorts";
import { CarteMatch } from "@/components/supporter/CarteMatch";
import { RejoindreSupporter, SupporterPasAJour } from "@/components/supporter/Garde";
import { TableauClassement } from "@/components/TableauClassement";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterDate } from "@/lib/affichage";
import { lireShortsSupporter } from "@/lib/shorts/depot";
import { shortDemande } from "@/lib/shorts/regles";
import type { ShortSupporter } from "@/lib/shorts/types";
import { suivreClubAction } from "@/lib/supporter/actions";
import {
  actusDuClub,
  aVenir,
  extraitAutourDuClub,
  liensFootball,
  lireIdentifiantClub,
  resultats,
} from "@/lib/supporter/calculs";
import { lireEspaceSupporter } from "@/lib/supporter/depot";
import { exigerCompteSupporter } from "@/lib/supporter/garde";
import type { ActuClub, ClassementPublic, EspaceSupporter } from "@/lib/supporter/types";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreSupporter };
export const dynamic = "force-dynamic";

const T = textes.supporter;
const ONGLETS = ["accueil", "actus", "resultats", "calendrier", "classement", "club"] as const;
type OngletSupporter = (typeof ONGLETS)[number];
const ICONES = {
  accueil: House,
  actus: Newspaper,
  resultats: ListChecks,
  calendrier: CalendarDays,
  classement: ListOrdered,
  club: Shield,
};

type Parametres = { onglet?: string; equipe?: string; fil?: string; short?: string };

/** Les parties de l'onglet Actus : Club et Football (D88), Shorts (D89). */
const FILS = ["club", "football", "shorts"] as const;
type Fil = (typeof FILS)[number];

function aujourdhuiAParis(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
}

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
  // Un lien partagé vers un Short (D89) garde son Short à travers la connexion.
  const shortDuLien = lireIdentifiantClub(parametres.short ?? null);
  const suite =
    shortDuLien === null
      ? `/supporter/${clubId}`
      : `/supporter/${clubId}?onglet=actus&fil=shorts&short=${shortDuLien}`;
  const { suivi } = await exigerCompteSupporter(suite);
  if (suivi === "pas-a-jour") return <SupporterPasAJour />;
  if (suivi === "non") return <RejoindreSupporter suite={suite} />;
  const onglet: OngletSupporter = (ONGLETS as readonly string[]).includes(
    parametres.onglet ?? ""
  )
    ? (parametres.onglet as OngletSupporter)
    : "accueil";
  const fil: Fil = (FILS as readonly string[]).includes(parametres.fil ?? "")
    ? (parametres.fil as Fil)
    : "club";

  let espace: EspaceSupporter | null | "pas-a-jour";
  let shorts: ShortSupporter[] | "pas-a-jour" = [];
  try {
    espace = await lireEspaceSupporter(clubId);
    if (espace !== null && espace !== "pas-a-jour" && onglet === "actus" && fil === "shorts") {
      shorts = await lireShortsSupporter(clubId);
    }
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
  const onglets: Onglet[] = ONGLETS.map((cle) => ({
    libelle: T.onglets[cle],
    href: `${base}?onglet=${cle}`,
    actif: cle === onglet,
    icone: ICONES[cle],
  }));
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
        <Accueil espace={espace} aujourdhui={aujourdhui} base={base} />
      ) : null}
      {onglet === "actus" ? (
        <Actus
          espace={espace}
          aujourdhui={aujourdhui}
          base={base}
          fil={fil}
          shorts={shorts}
          demande={parametres.short}
        />
      ) : null}
      {onglet === "resultats" ? (
        <ListeMatchs
          espace={espace}
          matchs={resultats(espace.matchs)}
          vide={T.aucunMatchJoue}
        />
      ) : null}
      {onglet === "calendrier" ? (
        <ListeMatchs
          espace={espace}
          matchs={aVenir(espace.matchs, aujourdhui)}
          vide={T.aucunMatchAVenir}
        />
      ) : null}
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

const ICONES_ACTU: Record<ActuClub["genre"], LucideIcon> = {
  prochain: CalendarClock,
  resultat: ListChecks,
  annule: XCircle,
  classement: Trophy,
};

const LIBELLES_FILS: Record<Fil, string> = {
  club: T.filClub,
  football: T.filFootball,
  shorts: T.filShorts,
};

/**
 * L'onglet Actus, en trois parties :
 *   · Actu club (D88) : tirée toute seule des matchs et du classement, personne ne l'écrit ;
 *   · Actu football (D88) : des liens vers les sites officiels, sans rien recopier ;
 *   · Shorts (D89) : les vidéos du club, avec J'aime et Partager seulement.
 */
function Actus({
  espace,
  aujourdhui,
  base,
  fil,
  shorts,
  demande,
}: {
  espace: EspaceSupporter;
  aujourdhui: string;
  base: string;
  fil: Fil;
  shorts: ShortSupporter[] | "pas-a-jour";
  demande: string | undefined;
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
      {fil === "football" ? <ActuFootball espace={espace} /> : null}
      {fil === "shorts" ? (
        <Shorts
          espace={espace}
          shorts={shorts}
          demande={demande}
          retour={`${base}?onglet=actus`}
        />
      ) : null}
    </>
  );
}

function ActuDuClub({ espace, aujourdhui }: { espace: EspaceSupporter; aujourdhui: string }) {
  const actus = actusDuClub(espace, aujourdhui);
  if (actus.length === 0) {
    return (
      <p className="panneau text-sm text-secondaire" data-test="aucune-actu">
        {T.aucuneActu}
      </p>
    );
  }
  return (
    <>
      <p className="mb-3 text-xs text-secondaire">{T.actuClubAide}</p>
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

function Shorts({
  espace,
  shorts,
  demande,
  retour,
}: {
  espace: EspaceSupporter;
  shorts: ShortSupporter[] | "pas-a-jour";
  demande: string | undefined;
  retour: string;
}) {
  if (shorts === "pas-a-jour" || shorts.length === 0) {
    return (
      <p className="panneau text-sm text-secondaire" data-test="aucun-short">
        {T.aucunShort}
      </p>
    );
  }
  return (
    <FilShorts
      shorts={shorts}
      clubId={espace.club.id}
      clubNom={espace.club.nom}
      demande={shortDemande(shorts, demande)}
      retour={retour}
    />
  );
}

function ActuFootball({ espace }: { espace: EspaceSupporter }) {
  return (
    <>
      <p className="mb-3 text-xs text-secondaire">{T.footballAide}</p>
      <ul className="space-y-3" data-test="actus-football">
        {liensFootball(espace.club).map((lien) => (
          <li key={lien.cle}>
            <a
              href={lien.url}
              target="_blank"
              rel="noopener noreferrer"
              className="panneau flex items-center justify-between gap-3"
              data-test="lien-officiel"
            >
              <span className="min-w-0">
                <span className="block font-semibold text-texte">{lien.libelle}</span>
                <span className="block truncate text-xs text-secondaire">
                  {lien.url.replace(/^https:\/\//u, "").replace(/\/$/u, "")}
                </span>
              </span>
              <ExternalLink className="size-5 shrink-0 text-accent" aria-label={T.ouvrirSite} />
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

function Accueil({
  espace,
  aujourdhui,
  base,
}: {
  espace: EspaceSupporter;
  aujourdhui: string;
  base: string;
}) {
  const dernier = resultats(espace.matchs)[0];
  const prochain = aVenir(espace.matchs, aujourdhui)[0];
  const classement = espace.classements[0];
  return (
    <div className="space-y-4">
      <section className="panneau" data-test="dernier-match">
        <TitrePanneau icone={ListChecks}>{T.dernierMatch}</TitrePanneau>
        <div className="mt-3">
          {dernier === undefined ? (
            <p className="text-sm text-secondaire">{T.aucunMatchJoue}</p>
          ) : (
            <CarteMatch match={dernier} nomClub={espace.club.nom} buteurs={espace.buteurs} />
          )}
        </div>
      </section>
      <section className="panneau" data-test="prochain-match">
        <TitrePanneau icone={CalendarDays}>{T.prochainMatch}</TitrePanneau>
        <div className="mt-3">
          {prochain === undefined ? (
            <p className="text-sm text-secondaire">{T.aucunMatchAVenir}</p>
          ) : (
            <CarteMatch match={prochain} nomClub={espace.club.nom} buteurs={espace.buteurs} />
          )}
        </div>
      </section>
      {classement === undefined ? null : (
        <section className="panneau" data-test="extrait-classement">
          <TitrePanneau icone={ListOrdered}>{T.classementAutour}</TitrePanneau>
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
      <p className="panneau text-sm text-secondaire" data-test="classement-vide">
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
        <TitrePanneau icone={ListOrdered}>{choisi.competition}</TitrePanneau>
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

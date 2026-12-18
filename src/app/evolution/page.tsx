import { Eye } from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { AccordSupporter } from "@/components/evolution/AccordSupporter";
import {
  EffacerModulesFermes,
  type Effacements,
} from "@/components/evolution/EffacerModulesFermes";
import { RetirerAccords } from "@/components/evolution/RetirerAccords";
import {
  EspaceJoueurVue,
  ONGLETS_EVOLUTION,
  type OngletEvolution,
} from "@/components/evolution/EspaceJoueurVue";
import { BasePasAJour, MessageErreur } from "@/components/MessagesEtat";
import { lireClubActif } from "@/lib/club/session";
import { effacementsOuverts, exigerConnexion, pageOuverteParId } from "@/lib/modules/acces";
import { lireEspaceJoueur, type LectureEspace } from "@/lib/evolution/depot";
import { dansLaListe } from "@/lib/forme";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { allerChoisirSaFicheSiPossible } from "@/lib/joueurs/qui-es-tu";
import { lireQuete } from "@/lib/quete/depot";
import { lireMesAccords, lireMonAccord, type AccordNomPublic } from "@/lib/supporter/depot";
import { accesRapideActif } from "@/lib/comptes/demo";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreEvolution };
export const dynamic = "force-dynamic";

type Parametres = {
  onglet?: string;
  test?: string;
  erreur?: string;
  accord?: string;
  /** Le retour d'un effacement depuis le profil (module fermé, RGPD). */
  effacement?: string;
};

const estOnglet = dansLaListe(ONGLETS_EVOLUTION);

/**
 * « XI Évolution » (D78) : l'espace du joueur connecté, sur la vraie base.
 *
 * L'adresse ne prend AUCUN identifiant de joueur : la page part de la fiche
 * reliée au compte connecté, et la base (RLS) ne rend que ce qu'il a le droit
 * de lire — ses mesures publiées, les événements de ses équipes.
 */
export default async function PageEvolution({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104),
  // sauf pour effacer ses données d'un module fermé ou retirer un accord
  // (RGPD, D84, D104) : le profil reste alors joignable, réduit à ces panneaux.
  // L'espace se lit pendant que le garde vérifie (D120) : si le module est fermé,
  // ce qui a été lu est jeté, rien ne part vers l'écran.
  const avance = lireEnAvance();
  const acces = await exigerConnexion("/evolution");
  const { personne } = acces;
  const fermes = effacementsOuverts(acces);
  const evolutionOuverte = pageOuverteParId(acces, "evolution");
  if (!evolutionOuverte && acces.qui !== "joueur") notFound();

  const parametres = await searchParams;
  const { clubId, contexte } = await lireClubActif();
  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <BasePasAJour />
      </Cadre>
    );
  }
  if (clubId === null) redirect("/accueil");

  const effacements = await lireEffacements(clubId, fermes);
  if (!evolutionOuverte) {
    const rienAEffacer =
      !effacements.quete &&
      !effacements.classement &&
      !effacements.sante &&
      !effacements.courses;
    const accords = await lireMesAccords(clubId, personne.id).catch(() => null);
    const aRetirer = accords !== null && (accords.nomPublic || accords.partage);
    const vientDeRetirer = parametres.accord === "1" || parametres.erreur !== undefined;
    if (rienAEffacer && parametres.effacement === undefined && !aRetirer && !vientDeRetirer)
      notFound();
    return (
      <Cadre>
        <EffacerModulesFermes
          effacements={effacements}
          effacement={parametres.effacement}
          santeTelephone={{ compte: personne.id, club: clubId, aujourdhui: aujourdhuiAParis() }}
          coursesTelephone={{ compte: personne.id, club: clubId }}
        />
        {accords === null || (!aRetirer && !vientDeRetirer) ? null : (
          <RetirerAccords
            accords={accords}
            erreur={parametres.erreur}
            enregistre={parametres.accord === "1"}
          />
        )}
      </Cadre>
    );
  }

  // On lit TOUT avant de composer : un `try` autour du JSX n'attrape rien.
  // L'accord pour l'espace supporter (D86), sous le profil. Sans la 0017, ou
  // si la lecture échoue, on n'affiche rien : le reste de la page vit sa vie.
  const onglet: OngletEvolution = estOnglet(parametres.onglet) ? parametres.onglet : "profil";
  const [lu, accordLu] = await Promise.all([
    avance,
    onglet === "profil"
      ? lireMonAccord(clubId, personne.id, aujourdhuiAParis()).catch(() => null)
      : null,
  ]);
  if ("souci" in lu) {
    return (
      <Cadre>
        <MessageErreur souci={lu.souci} />
      </Cadre>
    );
  }
  const { lecture } = lu;
  const accord: AccordNomPublic | null = accordLu === "pas-a-jour" ? null : accordLu;

  if (lecture.etat === "base-pas-a-jour") {
    return (
      <Cadre>
        <BasePasAJour />
      </Cadre>
    );
  }
  if (lecture.etat === "sans-fiche") {
    // « Qui es-tu ? » (D135) : choisir sa fiche d'abord, s'il y en a de libres.
    if (clubId !== null && acces.qui === "joueur") await allerChoisirSaFicheSiPossible(clubId);
    return (
      <Cadre>
        <section className="panneau" data-test="evolution-sans-fiche">
          <p className="text-texte">{textes.evolution.sansFiche}</p>
          <p className="mt-1 text-sm text-secondaire">{textes.evolution.sansFicheAide}</p>
        </section>
        <LienExemple />
      </Cadre>
    );
  }

  const vide = lecture.espace.tests.length === 0;

  return (
    <Cadre>
      <EspaceJoueurVue
        espace={lecture.espace}
        onglet={onglet}
        testChoisi={parametres.test}
        base="/evolution"
        programmeHref="/entrainement"
      />
      {onglet === "profil" ? (
        <EffacerModulesFermes
          effacements={effacements}
          effacement={parametres.effacement}
          santeTelephone={{ compte: personne.id, club: clubId, aujourdhui: aujourdhuiAParis() }}
          coursesTelephone={{ compte: personne.id, club: clubId }}
        />
      ) : null}
      {accord === null ? null : (
        <AccordSupporter
          accord={accord}
          {...(parametres.erreur === undefined ? {} : { erreur: parametres.erreur })}
          enregistre={parametres.accord === "1"}
        />
      )}
      {vide ? <LienExemple /> : null}
    </Cadre>
  );
}

type EspaceLu = { lecture: LectureEspace } | { souci: unknown };

/** L'espace du joueur, sans jamais échouer : l'erreur est rendue, la page l'affiche. */
async function lireEnAvance(): Promise<EspaceLu> {
  try {
    const { clubId } = await lireClubActif();
    // Sans club, la page renvoie à l'accueil avant d'ouvrir cette réponse.
    if (clubId === null) return { lecture: { etat: "sans-fiche" } };
    return { lecture: await lireEspaceJoueur(clubId) };
  } catch (souci) {
    return { souci };
  }
}

/**
 * Ce qu'il reste à effacer dans les modules fermés à ce joueur : seulement
 * s'il y a des données (rien à proposer sinon). Une lecture qui échoue
 * propose quand même l'effacement : il ne fait de mal à personne.
 */
async function lireEffacements(
  clubId: string,
  fermes: { quete: boolean; sante: boolean }
): Promise<Effacements> {
  const effacements: Effacements = {
    quete: false,
    classement: false,
    sante: false,
    courses: false,
  };
  if (fermes.quete) {
    try {
      const lu = await lireQuete(clubId);
      if (lu.etat === "pret") {
        const { profil, journees, tests } = lu.donnees;
        effacements.quete = profil !== null || journees.length > 0 || tests.length > 0;
        effacements.classement = profil?.visibleClassement === true;
      }
    } catch {
      effacements.quete = true;
    }
  }
  // Le suivi Santé vit dans le téléphone (D122) : le serveur ne le voit pas.
  // Module fermé : le panneau propose l'effacement, et le téléphone ne montre
  // le bouton que s'il garde un suivi pour ce compte et ce club.
  effacements.sante = fermes.sante;
  // Les courses à pied aussi (D131) : XI Quête fermé, le téléphone dit s'il en garde.
  effacements.courses = fermes.quete;
  return effacements;
}

/** Tant qu'il n'y a rien à montrer, un exemple rempli de données fictives (D19). */
function LienExemple() {
  // `/demo` est fermé sans l'interrupteur (D105) : le lien disparaît avec lui.
  if (!accesRapideActif()) return null;
  return (
    <Link
      href="/demo/evolution"
      className="panneau mt-4 flex items-start gap-3"
      data-test="voir-exemple"
    >
      <Eye className="icone-titre mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <span>
        <span className="block font-semibold text-accent">{textes.evolution.voirExemple}</span>
        <span className="mt-1 block text-sm text-secondaire">
          {textes.evolution.voirExempleAide}
        </span>
      </span>
    </Link>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <CadreEcran>
      <EnTeteModule module={textes.evolution.module} sousTitre={textes.evolution.sousTitre} />
      {children}
    </CadreEcran>
  );
}

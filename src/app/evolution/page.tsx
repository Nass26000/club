import { Eye } from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { AccordSupporter } from "@/components/evolution/AccordSupporter";
import {
  EspaceJoueurVue,
  ONGLETS_EVOLUTION,
  type OngletEvolution,
} from "@/components/evolution/EspaceJoueurVue";
import { BasePasAJour, MessageErreur } from "@/components/MessagesEtat";
import { lireClubActif } from "@/lib/club/session";
import { lireEspaceJoueur, type LectureEspace } from "@/lib/evolution/depot";
import { dansLaListe } from "@/lib/forme";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { personneConnectee } from "@/lib/supabase/serveur";
import { lireMonAccord, type AccordNomPublic } from "@/lib/supporter/depot";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreEvolution };
export const dynamic = "force-dynamic";

type Parametres = { onglet?: string; test?: string; erreur?: string; accord?: string };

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
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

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

  // On lit TOUT avant de composer : un `try` autour du JSX n'attrape rien.
  let lecture: LectureEspace;
  try {
    lecture = await lireEspaceJoueur(clubId);
  } catch (souci) {
    return (
      <Cadre>
        <MessageErreur souci={souci} />
      </Cadre>
    );
  }

  if (lecture.etat === "base-pas-a-jour") {
    return (
      <Cadre>
        <BasePasAJour />
      </Cadre>
    );
  }
  if (lecture.etat === "sans-fiche") {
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

  const onglet: OngletEvolution = estOnglet(parametres.onglet) ? parametres.onglet : "profil";
  const vide = lecture.espace.tests.length === 0;

  // L'accord pour l'espace supporter (D86), sous le profil. Sans la 0017, ou
  // si la lecture échoue, on n'affiche rien : le reste de la page vit sa vie.
  let accord: AccordNomPublic | null = null;
  if (onglet === "profil") {
    try {
      const lu = await lireMonAccord(clubId, personne.id, aujourdhuiAParis());
      if (lu !== "pas-a-jour") accord = lu;
    } catch {
      accord = null;
    }
  }

  return (
    <Cadre>
      <EspaceJoueurVue
        espace={lecture.espace}
        onglet={onglet}
        rubrique="statistiques"
        testChoisi={parametres.test}
        base="/evolution"
        programmeHref="/entrainement"
      />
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

/** Tant qu'il n'y a rien à montrer, un exemple rempli de données fictives (D19). */
function LienExemple() {
  return (
    <Link href="/demo/evolution" className="panneau mt-4 flex items-start gap-3" data-test="voir-exemple">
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

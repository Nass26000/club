import { Eye } from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BasePasAJour, MessageErreur } from "@/components/MessagesEtat";
import { ongletAffiche, ongletsDisponibles, type ParametresQuete, QueteVue } from "@/components/quete/QueteVue";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule, moduleOuvertParId } from "@/lib/modules/acces";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import {
  annulerUneJournee,
  changerMaVisibilite,
  commencerLaQuete,
  effacerMaQueteAction,
  poserUnRepos,
  refaireLeTest,
  validerLaQuete,
} from "@/lib/quete/actions";
import { type LectureClassement, lireClassement, lireQuete, type LectureQuete } from "@/lib/quete/depot";
import { estimerMesKcalTelephone, noterMonAccordPhoto } from "@/lib/sante/actions";
import { accesSante } from "@/lib/sante/calculs";
import { maFiche } from "@/lib/sante/depot";
import { estimationBranchee } from "@/lib/sante/estimation";
import type { AccesSante } from "@/lib/sante/types";
import { accesRapideActif } from "@/lib/comptes/demo";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreQuete };
export const dynamic = "force-dynamic";

/**
 * XI Quête (D79) sur la vraie base.
 * - Le JOUEUR y suit sa quête : ses lignes sont à lui seul (RLS, migration 0013).
 * - Son onglet Santé (D83, D122) : repas, eau, sommeil, poids, à lui seul,
 *   gardés dans SON téléphone : la page ne lit que son âge et sa taille (fiche).
 * - Le STAFF y voit le classement (des totaux, jamais une journée, D80), les
 *   exercices et le guide : la page ne lit pas les tables de quête pour lui, et
 *   la base ne lui rendrait rien.
 */
export default async function PageQuete({
  searchParams,
}: {
  searchParams: Promise<ParametresQuete>;
}) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  const acces = await exigerModule("quete", { suite: "/quete" });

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

  const estJoueur = contexte.active?.role === "joueur";
  // L'onglet Santé est un module à part (D83, D104) : fermé par le
  // responsable, son adresse aussi est fermée.
  const santeOuverte = moduleOuvertParId(acces, "sante");
  if (estJoueur && parametres.onglet === "sante" && !santeOuverte) notFound();
  // Le classement n'est lu que si son onglet est affiché (D80).
  const lireLeClassement = async (): Promise<LectureClassement | null> =>
    ongletAffiche(parametres.onglet, ongletsDisponibles(estJoueur, false)) === "classement"
      ? lireClassement(clubId, parametres.equipe, estJoueur)
      : null;

  if (!estJoueur) {
    let classementStaff: LectureClassement | null;
    try {
      classementStaff = await lireLeClassement();
    } catch (souci) {
      return (
        <Cadre>
          <MessageErreur souci={souci} />
        </Cadre>
      );
    }
    return <QueteVue base="/quete" parametres={parametres} joueur={null} classement={classementStaff} />;
  }

  // On lit TOUT avant de composer : un `try` autour du JSX n'attrape rien.
  let lecture: LectureQuete;
  let classement: LectureClassement | null = null;
  let sante: {
    tailleFiche: number | null;
    acces: AccesSante;
  } | null = null;
  try {
    lecture = await lireQuete(clubId);
    if (lecture.etat === "pret") classement = await lireLeClassement();
    // Le suivi santé n'est lu que si son onglet est affiché (D83).
    if (
      lecture.etat === "pret" &&
      ongletAffiche(parametres.onglet, ongletsDisponibles(true, false, santeOuverte)) === "sante"
    ) {
      const fiche = await maFiche(clubId);
      sante = {
        tailleFiche: fiche?.tailleCm ?? null,
        acces: accesSante(fiche, aujourdhuiAParis()),
      };
    }
  } catch (souci) {
    return (
      <Cadre>
        <MessageErreur souci={souci} />
      </Cadre>
    );
  }
  if (lecture.etat === "base-pas-a-jour") {
    // Sans la migration 0013, le joueur voit déjà les exercices et le guide.
    return (
      <QueteVue
        base="/quete"
        parametres={{ ...parametres, onglet: parametres.onglet ?? "exercices" }}
        joueur={null}
        attente
        avant={
          <>
            <BasePasAJour />
            <LienExemple />
          </>
        }
      />
    );
  }

  return (
    <QueteVue
      base="/quete"
      parametres={parametres}
      classement={classement}
      santeOuverte={santeOuverte}
      sante={
        sante === null
          ? null
          : {
              ...sante,
              compte: acces.personne.id,
              club: clubId,
              estimer: estimationBranchee() ? estimerMesKcalTelephone : null,
              // Toujours : un retrait doit être noté même si l'estimation est débranchée (D123).
              noterAccord: noterMonAccordPhoto,
            }
      }
      avant={lecture.donnees.profil === null ? <LienExemple /> : null}
      joueur={{
        donnees: lecture.donnees,
        aujourdhui: aujourdhuiAParis(),
        actions: {
          valider: validerLaQuete,
          repos: poserUnRepos,
          annuler: annulerUneJournee,
          commencer: commencerLaQuete,
          refaireTest: refaireLeTest,
          effacer: effacerMaQueteAction,
          visibilite: changerMaVisibilite,
        },
      }}
    />
  );
}

/** Un exemple rempli de données fictives (D19), tant que le joueur n'a pas commencé. */
function LienExemple() {
  // `/demo` est fermé sans l'interrupteur (D105) : le lien disparaît avec lui.
  if (!accesRapideActif()) return null;
  return (
    <Link href="/demo/quete" className="panneau mb-4 flex items-start gap-3" data-test="voir-exemple-quete">
      <Eye className="icone-titre mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <span>
        <span className="block font-semibold text-accent">{textes.quete.voirExemple}</span>
        <span className="mt-1 block text-sm text-secondaire">{textes.quete.voirExempleAide}</span>
      </span>
    </Link>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <CadreEcran>
      <EnTeteModule module={textes.quete.module} sousTitre={textes.quete.sousTitre} />
      {children}
    </CadreEcran>
  );
}

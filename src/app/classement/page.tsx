import { CalendarDays, ListOrdered, PencilLine } from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { SectionsStatistiques, avecSectionsStatistiques } from "@/components/SectionsStatistiques";
import { KpiInfo } from "@/components/KpiInfo";
import { LienSiOuvert } from "@/components/LienSiOuvert";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { TableauClassement } from "@/components/TableauClassement";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterDate, titreEvenement } from "@/lib/affichage";
import { actualiserClassement } from "@/lib/classement/actions";
import { lireClassement, lireReglagesFff, type ReglagesFff } from "@/lib/classement/depot";
import type { Classement } from "@/lib/classement/types";
import { listerEquipes } from "@/lib/club/depot";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule, pageOuverteParId } from "@/lib/modules/acces";
import type { Equipe } from "@/lib/club/types";
import { listerEvenements } from "@/lib/evenements/depot";
import type { Evenement } from "@/lib/evenements/types";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { estimationBranchee } from "@/lib/sante/estimation";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreClassement };
export const dynamic = "force-dynamic";

const T = textes.classement;

type Parametres = { equipe?: string; erreur?: string; enregistre?: string; actualise?: string; journee?: string };

/** Le message du bouton « Actualiser depuis la FFF » (D125), d'après l'adresse. */
function messageActualisation(code: string | undefined, journee: string | undefined): { texte: string; succes: boolean } | null {
  const A = T.actualisation;
  switch (code) {
    case "ok": {
      const numero = Number(journee);
      return { texte: T.actualise(Number.isInteger(numero) ? numero : 0), succes: true };
    }
    case "refuse":
      return { texte: A.refuse, succes: false };
    case "echec":
      return { texte: A.echec, succes: false };
    case "illisible":
      return { texte: A.illisible, succes: false };
    case "incoherent":
      return { texte: A.incoherent, succes: false };
    case "equipes":
      return { texte: A.equipes, succes: false };
    case "recule":
      return { texte: A.recule, succes: false };
    case "club":
      return { texte: A.club, succes: false };
    case "trop-tot":
      return { texte: A.tropTot, succes: false };
    case "plafond":
      return { texte: A.plafond, succes: false };
    case "non-valide":
      return { texte: A.nonValide, succes: false };
    case "sans-source":
      return { texte: A.sansSource, succes: false };
    case "sans-cle":
      return { texte: A.sansCle, succes: false };
    case "refuse-droit":
      return { texte: A.refuseDroit, succes: false };
    case "pas-a-jour":
      return { texte: A.pasAJour, succes: false };
    default:
      return null;
  }
}

/**
 * Le classement de la poule de chaque équipe (D85), visible de tout le club.
 * Recopié de la FFF par le responsable, qui seul peut le mettre à jour.
 */
export default async function PageClassement({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  const acces = await exigerModule("classement", { suite: "/classement" });
  // Un match s'ouvre dans le Calendrier : fermé, la ligne reste sans lien (D104).
  const avecCalendrier = pageOuverteParId(acces, "calendrier");

  const parametres = await searchParams;
  const { clubId, estResponsable, contexte } = await lireClubActif();
  // D98 : pour le staff, ce module est rangé dans « Statistiques du club ».
  const sections = avecSectionsStatistiques(contexte.active?.role);

  if (contexte.basePasAJour) {
    return (
      <Cadre sections={sections}>
        <BasePasAJour />
      </Cadre>
    );
  }
  if (clubId === null) redirect("/accueil");

  let equipes: Equipe[] = [];
  let classement: Classement | null | "pas-a-jour" = null;
  // Le réglage du bouton « Actualiser » (D125) : l'origine du relevé se lit par tout le club.
  let reglages: ReglagesFff | null | "pas-a-jour" = null;
  let matchs: Evenement[] = [];
  let souci: unknown = null;
  let equipe: Equipe | undefined;

  try {
    equipes = await listerEquipes(clubId);
    equipe = equipes.find((candidate) => candidate.id === parametres.equipe) ?? equipes[0];
    if (equipe !== undefined) {
      const [classementLu, lus, reglagesLus] = await Promise.all([
        lireClassement(clubId, equipe.id),
        listerEvenements(clubId, { equipeId: equipe.id, depuis: aujourdhuiAParis() }),
        lireReglagesFff(clubId, equipe.id),
      ]);
      classement = classementLu;
      reglages = reglagesLus;
      matchs = lus.evenements
        .filter((evenement) => evenement.type === "match" && evenement.annuleLe === null)
        .slice(0, 3);
    }
  } catch (probleme) {
    souci = probleme;
  }

  if (souci !== null) {
    return (
      <Cadre sections={sections}>
        <MessageErreur souci={souci} />
      </Cadre>
    );
  }
  if (equipe === undefined) {
    return (
      <Cadre sections={sections}>
        <p className="panneau etat-vide" data-test="aucune-equipe">
          {T.aucuneEquipe}
        </p>
      </Cadre>
    );
  }

  return (
    <Cadre sections={sections}>
      <ErreurDeLAdresse code={parametres.erreur} />
      {(() => {
        const message = messageActualisation(parametres.actualise, parametres.journee);
        return message === null ? null : (
          <p
            className={`${message.succes ? "message-succes" : "message-attention"} mb-4 text-sm`}
            role="status"
            data-test={message.succes ? "classement-actualise" : "classement-non-actualise"}
          >
            {message.texte}
          </p>
        );
      })()}
      {parametres.enregistre === "1" ? (
        <p className="message-succes mb-4 text-sm" role="status" data-test="classement-enregistre">
          {T.enregistre}
        </p>
      ) : null}

      {equipes.length > 1 ? (
        <nav className="mb-4 flex flex-wrap gap-2" data-test="choix-equipe">
          {equipes.map((choix) => (
            <Link
              key={choix.id}
              href={`/classement?equipe=${choix.id}`}
              className="puce-filtre"
              aria-current={choix.id === equipe.id ? "true" : undefined}
            >
              {choix.nom}
            </Link>
          ))}
        </nav>
      ) : null}

      <section className="panneau mb-4" data-test="section-classement">
        {classement === "pas-a-jour" ? (
          <p className="message-attention text-sm" data-test="classement-pas-a-jour">
            {T.pasAJour}
          </p>
        ) : classement === null ? (
          <>
            <TitrePanneau icone={ListOrdered}>{equipe.nom}</TitrePanneau>
            <p className="mt-3 text-sm text-secondaire" data-test="classement-vide">
              {T.pasEncore}
              {estResponsable ? ` ${T.pasEncoreResponsable}` : ""}
            </p>
          </>
        ) : (
          <>
            <TitrePanneau icone={ListOrdered}>
              {classement.competition} <KpiInfo id="classement.tableau" />
            </TitrePanneau>
            <p className="mt-1 text-xs text-secondaire" data-test="classement-journee">
              {equipe.nom} · {T.apresJournee(classement.journee)} ·{" "}
              {T.releveLe(formaterDate(classement.arreteLe))}
            </p>
            <div className="mt-3">
              <TableauClassement lignes={classement.lignes} />
            </div>
            <p className="mt-3 text-[0.7rem] text-secondaire" data-test="classement-source">
              {reglages !== null && reglages !== "pas-a-jour" && reglages.releveAuto ? T.sourceAuto : T.source}
            </p>
          </>
        )}
        {estResponsable && classement !== null && classement !== "pas-a-jour" && reglages !== null && reglages !== "pas-a-jour" ? (
          reglages.source === null ? (
            <p className="mt-4 text-xs text-secondaire" data-test="actualiser-sans-source">
              {T.actualiserSansSource}
            </p>
          ) : !estimationBranchee() ? (
            <p className="mt-4 text-xs text-secondaire" data-test="actualiser-sans-cle">
              {T.actualiserSansCle}
            </p>
          ) : (
            <form action={actualiserClassement} className="mt-4" data-test="formulaire-actualiser">
              <input type="hidden" name="equipeId" value={equipe.id} />
              <BoutonEnvoi
                libelle={T.actualiser}
                libelleEnCours={T.actualisationEnCours}
                dataTest="actualiser-classement"
              />
              <p className="mt-2 text-center text-[0.7rem] text-secondaire">{T.actualiserAide}</p>
            </form>
          )
        ) : null}
        {estResponsable && classement !== "pas-a-jour" ? (
          <Link
            href={`/classement/modifier?equipe=${equipe.id}`}
            className="bouton-secondaire mt-4 w-full"
            data-test="mettre-a-jour-classement"
          >
            <PencilLine className="size-4" aria-hidden="true" />
            {T.mettreAJour}
          </Link>
        ) : null}
      </section>

      <section className="panneau" data-test="prochains-matchs">
        <TitrePanneau icone={CalendarDays} teinte="violette">{T.prochainsMatchs}</TitrePanneau>
        {matchs.length === 0 ? (
          <p className="mt-3 text-sm text-secondaire">{T.aucunMatchAVenir}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {matchs.map((match) => (
              <li key={match.id}>
                <LienSiOuvert
                  ouvert={avecCalendrier}
                  href={`/evenements/${match.id}`}
                  className="block"
                  data-test="prochain-match"
                >
                  <span className="block text-sm font-semibold text-texte">{titreEvenement(match)}</span>
                  <span className="block text-xs text-secondaire">
                    {formaterDate(match.date)}
                    {match.heure === null ? "" : ` ${textes.evenements.a} ${match.heure}`}
                    {match.domicile === null
                      ? ""
                      : ` · ${match.domicile ? textes.evenements.aDomicile : textes.evenements.aLExterieur}`}
                    {match.competition === null ? "" : ` · ${match.competition}`}
                  </span>
                </LienSiOuvert>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Cadre>
  );
}

function Cadre({ children, sections }: { children: React.ReactNode; sections: boolean }) {
  return (
    <CadreEcran>
      {sections ? <SectionsStatistiques actif="classement" /> : null}
      <EnTeteModule module={T.titre} sousTitre={T.sousTitre} />
      {children}
    </CadreEcran>
  );
}

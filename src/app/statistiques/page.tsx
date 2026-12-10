import { Trophy } from "@/components/Pictos";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { SectionsStatistiques, avecSectionsStatistiques } from "@/components/SectionsStatistiques";
import { KpiInfo } from "@/components/KpiInfo";
import { BasePasAJour, MessageErreur } from "@/components/MessagesEtat";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import {
  CLASSEMENTS,
  classer,
  estClassement,
  totalClub,
  valeurClassee,
  type Classement,
} from "@/lib/statistiques/classement";
import { lireBilanClub, listerStatistiques, type LigneStat } from "@/lib/statistiques/depot";
import { accorder } from "@/lib/affichage";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";
import type { IdIndicateur } from "@/textes/indicateurs";
import { TitrePanneau } from "@/components/TitrePanneau";

export const metadata: Metadata = { title: textes.meta.titreStatistiques };
export const dynamic = "force-dynamic";

type Parametres = { classement?: string };

const S = textes.statistiques;
const CARTONS = S.ongletCartons.toLowerCase();

/**
 * Par classement : son onglet, son message à vide, son unité (`un` but, `des`
 * buts) et le ⓘ qui l'explique (D106).
 */
type Affichage = { onglet: string; vide: string; un: string; des: string; info: IdIndicateur };
const AFFICHAGE: Record<Classement, Affichage> = {
  buteurs: {
    onglet: S.ongletButeurs, vide: S.aucunButeur, un: S.but, des: S.buts, info: "stats.buteurs",
  },
  passes: {
    onglet: S.ongletPasses, vide: S.aucunPasseur, un: S.passe, des: S.passes, info: "stats.passeurs",
  },
  minutes: {
    onglet: S.ongletMinutes, vide: S.aucuneMinute, un: S.minute, des: S.minutes,
    info: "stats.tempsDeJeu",
  },
  cartons: {
    onglet: S.ongletCartons, vide: S.aucunCarton, un: CARTONS, des: CARTONS, info: "stats.cartons",
  },
};

/**
 * Statistiques du club : buteurs, passeurs, temps de jeu, cartons, et le bilan.
 *
 * Tout vient de la feuille de match, déjà remplie depuis le palier 4b et que
 * rien ne relisait. Aucune note, aucun total qui mélangerait des buts et des
 * passes : des faits comptés, rangés par ordre.
 */
export default async function PageStatistiques({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("statistiques", { suite: "/statistiques" });

  const parametres = await searchParams;
  const classement: Classement = estClassement(parametres.classement)
    ? parametres.classement
    : "buteurs";

  const { clubId, contexte } = await lireClubActif();
  // D98 : pour le staff, ce module est rangé dans « Statistiques du club ».
  const sections = avecSectionsStatistiques(contexte.active?.role);

  if (contexte.basePasAJour) {
    return (
      <Cadre sections={sections} classement={classement}>
        <BasePasAJour />
      </Cadre>
    );
  }
  if (clubId === null) redirect("/accueil");

  let lignes: LigneStat[] = [];
  let bilan: Awaited<ReturnType<typeof lireBilanClub>>["bilan"] | null = null;
  let basePasAJour = false;
  let souci: unknown = null;

  try {
    const lues = await listerStatistiques(clubId);
    lignes = lues.lignes;
    basePasAJour = lues.basePasAJour;
    if (!basePasAJour) {
      const lu = await lireBilanClub(clubId);
      bilan = lu.bilan;
      basePasAJour = lu.basePasAJour;
    }
  } catch (probleme) {
    souci = probleme;
  }

  if (souci !== null) {
    return (
      <Cadre sections={sections} classement={classement}>
        <MessageErreur souci={souci} />
      </Cadre>
    );
  }
  if (basePasAJour) {
    return (
      <Cadre sections={sections} classement={classement}>
        <BasePasAJour />
      </Cadre>
    );
  }

  const classees = classer(lignes, classement);
  const total = totalClub(lignes, classement);

  return (
    <Cadre sections={sections} classement={classement}>
      {bilan === null || bilan.joues === 0 ? (
        <p className="panneau text-sm text-secondaire" data-test="aucun-match">
          {textes.statistiques.aucunMatch}
        </p>
      ) : (
        <section className="panneau" data-test="bilan-club">
          <TitrePanneau icone={Trophy}>{textes.statistiques.titreBilan}</TitrePanneau>

          <dl className="mt-3 grid grid-cols-4 gap-y-3 text-center">
            <Chiffre libelle={textes.statistiques.joues} info="stats.joues" valeur={bilan.joues} />
            <Chiffre libelle={textes.statistiques.gagnes} info="stats.gagnes" valeur={bilan.gagnes} accent />
            <Chiffre libelle={textes.statistiques.nuls} info="stats.nuls" valeur={bilan.nuls} />
            <Chiffre libelle={textes.statistiques.perdus} info="stats.perdus" valeur={bilan.perdus} />
            <Chiffre libelle={textes.statistiques.butsPour} info="stats.butsPour" valeur={bilan.butsPour} />
            <Chiffre libelle={textes.statistiques.butsContre} info="stats.butsContre" valeur={bilan.butsContre} />
            <Chiffre libelle={textes.statistiques.difference} info="stats.difference" valeur={bilan.difference} />
            <Chiffre libelle={textes.statistiques.points} info="stats.points" valeur={bilan.points} accent />
          </dl>

          <p className="mt-4 text-sm text-secondaire" data-test="clean-sheets">
            {accorder(
              bilan.sansEncaisser,
              textes.statistiques.sansEncaisserUn,
              textes.statistiques.sansEncaisser
            )}{" "}
            ·{" "}
            {accorder(
              bilan.sansMarquer,
              textes.statistiques.sansMarquerUn,
              textes.statistiques.sansMarquer
            )}
            <KpiInfo id="stats.seriesSans" />
          </p>
          <p className="mt-2 text-xs text-secondaire">{textes.statistiques.bilanAide}</p>
        </section>
      )}

      {classees.length === 0 ? (
        <p className="panneau mt-4 text-sm text-secondaire" data-test="aucune-ligne">
          {AFFICHAGE[classement].vide}
        </p>
      ) : (
        <>
          <ul className="mt-4 space-y-3">
            {classees.map((ligne, rang) => (
              <li key={ligne.joueurId} className="panneau" data-test="ligne-statistique">
                <div className="flex items-center gap-3">
                  <span
                    className="w-6 shrink-0 text-right text-sm text-secondaire"
                    data-test="rang"
                  >
                    {formaterNombre(rang + 1)}
                  </span>

                  <Link href={`/joueurs/${ligne.joueurId}`} className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-texte" data-test="nom-joueur">
                      {ligne.numero === null ? "" : `${formaterNombre(ligne.numero)} · `}
                      {ligne.nom}
                    </p>
                    <p className="truncate text-xs text-secondaire">
                      {ligne.equipeNom ?? textes.effectif.sansEquipe} ·{" "}
                      {accorder(
                        ligne.matchs,
                        textes.statistiques.match,
                        textes.statistiques.matchs
                      )}
                    </p>
                  </Link>

                  <span className="mesure shrink-0 text-2xl" data-test="valeur">
                    {formaterNombre(valeurClassee(ligne, classement))}
                  </span>
                  {/* Un ⓘ par écran (D106) : sur la première ligne, hors du lien. */}
                  {rang === 0 ? (
                    <KpiInfo id={AFFICHAGE[classement].info} className="-ml-2" />
                  ) : null}
                </div>

                {classement === "cartons" ? (
                  <p className="mt-2 text-xs text-secondaire" data-test="detail-cartons">
                    {formaterNombre(ligne.cartonsJaunes)} {textes.statistiques.jaunes} ·{" "}
                    {formaterNombre(ligne.cartonsRouges)} {textes.statistiques.rouges}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>

          <section className="panneau mt-4" data-test="total-vu">
            <p className="text-sm text-secondaire">
              {textes.statistiques.totalVu}
              <KpiInfo id="stats.totalVu" /> :{" "}
              {accorder(total, AFFICHAGE[classement].un, AFFICHAGE[classement].des)}
            </p>
            <p className="mt-1 text-xs text-secondaire">{textes.statistiques.totalVuAide}</p>
            {classement === "cartons" ? null : (
              <p className="mt-1 text-xs text-secondaire">
                {textes.statistiques.exAequoAide}
              </p>
            )}
          </section>
        </>
      )}
    </Cadre>
  );
}

function Chiffre({
  libelle,
  info,
  valeur,
  accent = false,
}: {
  libelle: string;
  /** Le ⓘ de l'indicateur (D106), juste après son nom. */
  info: IdIndicateur;
  valeur: number;
  accent?: boolean;
}) {
  return (
    <div>
      <dd
        className={`text-xl tabular-nums ${accent ? "text-accent" : "text-texte"}`}
        data-test="chiffre-bilan"
      >
        {formaterNombre(valeur)}
      </dd>
      <dt className="mt-1 text-xs text-secondaire">
        {libelle}
        <KpiInfo id={info} />
      </dt>
    </div>
  );
}

function Cadre({
  children,
  classement,
  sections,
}: {
  children: React.ReactNode;
  classement: Classement;
  sections: boolean;
}) {
  return (
    <CadreEcran>
      {sections ? <SectionsStatistiques actif="statistiques" /> : null}
      <EnTeteModule
        module={textes.statistiques.titre}
        sousTitre={textes.statistiques.sousTitre}
        onglets={CLASSEMENTS.map((cle) => ({
          libelle: AFFICHAGE[cle].onglet,
          href: `/statistiques?classement=${cle}`,
          actif: cle === classement,
        }))}
      />
      {children}
    </CadreEcran>
  );
}

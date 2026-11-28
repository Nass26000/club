import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { lireClubActif } from "@/lib/club/session";
import {
  classer,
  estClassement,
  totalClub,
  valeurClassee,
  type Classement,
} from "@/lib/statistiques/classement";
import { lireBilanClub, listerStatistiques, type LigneStat } from "@/lib/statistiques/depot";
import { accorder } from "@/lib/affichage";
import { formaterNombre } from "@/lib/metier";
import { messageErreur } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreStatistiques };
export const dynamic = "force-dynamic";

type Parametres = { classement?: string };

const ONGLETS: { cle: Classement; libelle: string }[] = [
  { cle: "buteurs", libelle: textes.statistiques.ongletButeurs },
  { cle: "passes", libelle: textes.statistiques.ongletPasses },
  { cle: "minutes", libelle: textes.statistiques.ongletMinutes },
  { cle: "cartons", libelle: textes.statistiques.ongletCartons },
];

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
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const parametres = await searchParams;
  const classement: Classement = estClassement(parametres.classement)
    ? parametres.classement
    : "buteurs";

  const { clubId, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <Cadre classement={classement}>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }
  if (clubId === null) redirect("/contexte?erreur=AUCUN_CLUB_ACTIF");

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
      <Cadre classement={classement}>
        <p className="message-erreur" data-test="message-erreur">
          {messageErreur(souci)}
        </p>
      </Cadre>
    );
  }
  if (basePasAJour) {
    return (
      <Cadre classement={classement}>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }

  const classees = classer(lignes, classement);
  const total = totalClub(lignes, classement);

  return (
    <Cadre classement={classement}>
      {bilan === null || bilan.joues === 0 ? (
        <p className="panneau text-sm text-secondaire" data-test="aucun-match">
          {textes.statistiques.aucunMatch}
        </p>
      ) : (
        <section className="panneau" data-test="bilan-club">
          <h2 className="text-base">{textes.statistiques.titreBilan}</h2>

          <dl className="mt-3 grid grid-cols-4 gap-y-3 text-center">
            <Chiffre libelle={textes.statistiques.joues} valeur={bilan.joues} />
            <Chiffre libelle={textes.statistiques.gagnes} valeur={bilan.gagnes} accent />
            <Chiffre libelle={textes.statistiques.nuls} valeur={bilan.nuls} />
            <Chiffre libelle={textes.statistiques.perdus} valeur={bilan.perdus} />
            <Chiffre libelle={textes.statistiques.butsPour} valeur={bilan.butsPour} />
            <Chiffre libelle={textes.statistiques.butsContre} valeur={bilan.butsContre} />
            <Chiffre libelle={textes.statistiques.difference} valeur={bilan.difference} />
            <Chiffre libelle={textes.statistiques.points} valeur={bilan.points} accent />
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
          </p>
          <p className="mt-2 text-xs text-secondaire">{textes.statistiques.bilanAide}</p>
        </section>
      )}

      {classees.length === 0 ? (
        <p className="panneau mt-4 text-sm text-secondaire" data-test="aucune-ligne">
          {messageVide(classement)}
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
              {textes.statistiques.totalVu} : {accorder(total, uniteDe(classement, true), uniteDe(classement))}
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
  valeur,
  accent = false,
}: {
  libelle: string;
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
      <dt className="mt-1 text-xs text-secondaire">{libelle}</dt>
    </div>
  );
}

function messageVide(classement: Classement): string {
  switch (classement) {
    case "buteurs":
      return textes.statistiques.aucunButeur;
    case "passes":
      return textes.statistiques.aucunPasseur;
    case "minutes":
      return textes.statistiques.aucuneMinute;
    case "cartons":
      return textes.statistiques.aucunCarton;
  }
}

function uniteDe(classement: Classement, singulier = false): string {
  switch (classement) {
    case "buteurs":
      return singulier ? textes.statistiques.but : textes.statistiques.buts;
    case "passes":
      return singulier ? textes.statistiques.passe : textes.statistiques.passes;
    case "minutes":
      return singulier ? textes.statistiques.minute : textes.statistiques.minutes;
    case "cartons":
      return textes.statistiques.ongletCartons.toLowerCase();
  }
}

function Cadre({
  children,
  classement,
}: {
  children: React.ReactNode;
  classement: Classement;
}) {
  return (
    <CadreEcran>
      <EnTeteModule
        module={textes.statistiques.titre}
        sousTitre={textes.statistiques.sousTitre}
        onglets={ONGLETS.map((onglet) => ({
          libelle: onglet.libelle,
          href: `/statistiques?classement=${onglet.cle}`,
          actif: onglet.cle === classement,
        }))}
      />
      {children}
    </CadreEcran>
  );
}

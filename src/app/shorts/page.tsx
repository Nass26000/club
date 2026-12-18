import type { Metadata } from "next";
import Link from "next/link";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BasePasAJour, MessageErreur } from "@/components/MessagesEtat";
import { FilShorts } from "@/components/shorts/FilShorts";
import { RejoindreSupporter } from "@/components/supporter/Garde";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import { lireShortsDeMonClub, lireShortsDeTous, peutVoirLesShorts } from "@/lib/shorts/depot";
import { assemblerFil, shortDemande } from "@/lib/shorts/regles";
import type { ShortVisible } from "@/lib/shorts/types";
import { lireIdentifiantClub } from "@/lib/supporter/calculs";
import { lireMonSuivi } from "@/lib/supporter/depot";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titrePageShorts };
export const dynamic = "force-dynamic";

const P = textes.pageShorts;

/**
 * La page Shorts (D92), ouverte par l'icône en haut à droite de tous les
 * écrans : UN SEUL FIL (D138), où défilent les Shorts de mon club (pour un
 * supporter, le club qu'il suit) et ceux des autres clubs publiés, du plus
 * récent au plus ancien. Le « + » du responsable publie une vidéo. Ce qui
 * protège, c'est la base (0021, 0035) : cette page ne fait qu'assembler.
 */
export default async function PageShorts({
  searchParams,
}: {
  // `fil` : les anciens liens (deux onglets, avant D138) le portent encore ; il est ignoré.
  searchParams: Promise<{ fil?: string; short?: string }>;
}) {
  const parametres = await searchParams;
  const shortDuLien = lireIdentifiantClub(parametres.short ?? null);
  const ici = shortDuLien === null ? "/shorts" : `/shorts?short=${shortDuLien}`;
  // Un lien partagé arrive souvent chez quelqu'un sans compte : la connexion,
  // côté supporter (D102). Module fermé par le responsable : 404 (D104).
  await exigerModule("shorts", { suite: ici, espace: "supporter" });

  const { clubId, estResponsable, contexte } = await lireClubActif();
  if (contexte.basePasAJour) {
    return (
      <CadreEcran>
        <EnTeteModule module={P.titre} />
        <BasePasAJour className="mt-4" />
      </CadreEcran>
    );
  }

  // Mon club : celui où je suis membre ; sinon, celui que je suis en supporter.
  let monClub = clubId;
  let retour = "/accueil";
  if (clubId === null) {
    const suivi = await lireMonSuivi();
    if (suivi === "non") return <RejoindreSupporter suite={ici} />;
    if (suivi !== "pas-a-jour") {
      monClub = suivi.clubId;
      retour = suivi.clubId === null ? "/supporter/choisir" : `/supporter/${suivi.clubId}`;
    }
  }

  let shorts: ShortVisible[] | "pas-a-jour";
  // Les autres clubs sont fermés aux joueurs de moins de 15 ans (D92).
  let reserve = false;
  try {
    const [deMonClub, deTous] = await Promise.all([
      monClub === null ? Promise.resolve([] as ShortVisible[]) : lireShortsDeMonClub(monClub),
      lireShortsDeTous(),
    ]);
    if (deMonClub === "pas-a-jour" || deTous === "pas-a-jour") shorts = "pas-a-jour";
    else {
      shorts = assemblerFil(deMonClub, deTous);
      reserve = shorts.length === 0 && monClub !== null && !(await peutVoirLesShorts());
    }
  } catch (souci) {
    return (
      <CadreEcran>
        <EnTeteModule module={P.titre} />
        <MessageErreur souci={souci} />
      </CadreEcran>
    );
  }
  if (shorts === "pas-a-jour") {
    return (
      <CadreEcran>
        <EnTeteModule module={P.titre} />
        <p className="message-attention text-sm" data-test="shorts-pas-a-jour">
          {P.pasAJour}
        </p>
      </CadreEcran>
    );
  }

  const demande = shortDemande(shorts, parametres.short);

  const peutPublier = clubId !== null && estResponsable;
  return (
    <FilShorts
      shorts={shorts}
      demande={demande}
      retour={retour}
      peutPublier={peutPublier}
      vide={
        <Vide sansClub={monClub === null} peutPublier={peutPublier} reserve={reserve} />
      }
    />
  );
}

function Vide({
  sansClub,
  peutPublier,
  reserve,
}: {
  sansClub: boolean;
  peutPublier: boolean;
  reserve: boolean;
}) {
  if (peutPublier) return <p>{P.aucunClubResponsable}</p>;
  if (reserve) return <p data-test="shorts-reserve">{P.reserveQuinzeAns}</p>;
  if (sansClub) {
    return (
      <>
        <p>{P.sansClub}</p>
        <Link href="/supporter/choisir" className="bouton-principal w-auto px-5">
          {P.choisirClub}
        </Link>
      </>
    );
  }
  return <p>{P.aucun}</p>;
}

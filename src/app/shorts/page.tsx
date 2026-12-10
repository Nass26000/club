import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BasePasAJour, MessageErreur } from "@/components/MessagesEtat";
import { FilShorts } from "@/components/shorts/FilShorts";
import { RejoindreSupporter } from "@/components/supporter/Garde";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import { lireShortsDeMonClub, lireShortsDeTous, peutVoirLesShorts } from "@/lib/shorts/depot";
import { ailleursPourLeLien, filDemande, shortDemande } from "@/lib/shorts/regles";
import type { ShortVisible } from "@/lib/shorts/types";
import { lireIdentifiantClub } from "@/lib/supporter/calculs";
import { lireMonSuivi } from "@/lib/supporter/depot";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titrePageShorts };
export const dynamic = "force-dynamic";

const P = textes.pageShorts;

/**
 * La page Shorts (D92), ouverte par l'icône en haut à droite de tous les
 * écrans. Deux onglets :
 *   · « Club » : les Shorts de mon club (pour un supporter, le club qu'il suit) ;
 *   · « Shorts » : ceux de tous les clubs qui ont publié leur espace supporter.
 * Le « + » du responsable publie une vidéo. Ce qui protège, c'est la base
 * (0021) : cette page ne fait que choisir quoi demander.
 */
export default async function PageShorts({
  searchParams,
}: {
  searchParams: Promise<{ fil?: string; short?: string }>;
}) {
  const parametres = await searchParams;
  const fil = filDemande(parametres.fil);
  const shortDuLien = lireIdentifiantClub(parametres.short ?? null);
  const ici = shortDuLien === null ? `/shorts?fil=${fil}` : `/shorts?fil=${fil}&short=${shortDuLien}`;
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
  // L'onglet de tous les clubs est fermé aux joueurs de moins de 15 ans (D92).
  let ferme = false;
  try {
    if (fil === "tous") {
      shorts = await lireShortsDeTous();
      ferme = shorts !== "pas-a-jour" && shorts.length === 0 && !(await peutVoirLesShorts());
    } else {
      shorts = monClub === null ? [] : await lireShortsDeMonClub(monClub);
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
  const ailleurs = ailleursPourLeLien(fil, parametres.short, demande !== null);
  if (ailleurs !== null) redirect(ailleurs);

  const peutPublier = clubId !== null && estResponsable;
  return (
    <FilShorts
      // Changer d'onglet repart de la première vidéo.
      key={fil}
      shorts={shorts}
      fil={fil}
      demande={demande}
      retour={retour}
      peutPublier={peutPublier}
      vide={
        <Vide fil={fil} sansClub={monClub === null} peutPublier={peutPublier} ferme={ferme} />
      }
    />
  );
}

function Vide({
  fil,
  sansClub,
  peutPublier,
  ferme,
}: {
  fil: "club" | "tous";
  sansClub: boolean;
  peutPublier: boolean;
  ferme: boolean;
}) {
  if (fil === "tous") {
    return <p data-test={ferme ? "shorts-reserve" : undefined}>{ferme ? P.reserveQuinzeAns : P.aucunTous}</p>;
  }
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
  return <p>{peutPublier ? P.aucunClubResponsable : P.aucunClub}</p>;
}

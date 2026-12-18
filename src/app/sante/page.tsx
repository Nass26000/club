import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BasePasAJour, MessageErreur } from "@/components/MessagesEtat";
import { OngletSante } from "@/components/sante/OngletSante";
import { lireClubActif } from "@/lib/club/session";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { allerChoisirSaFicheSiPossible } from "@/lib/joueurs/qui-es-tu";
import { exigerModule } from "@/lib/modules/acces";
import { estimerMesKcalTelephone, noterMonAccordPhoto } from "@/lib/sante/actions";
import { accesSante } from "@/lib/sante/calculs";
import { maFiche } from "@/lib/sante/depot";
import { estimationBranchee } from "@/lib/sante/estimation";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreSante };
export const dynamic = "force-dynamic";

/**
 * Le module Santé (D83, D122, D124), au joueur seul : repas, eau, sommeil,
 * poids, gardés dans SON téléphone. La page ne lit que sa fiche (âge, D84, et
 * taille) ; le staff, responsable compris, n'a ni l'entrée ni la page (404).
 */
export default async function PageSante() {
  // Non connecté : la connexion ; hors de l'espace joueur ou fermé : 404 (D104).
  const acces = await exigerModule("sante", { suite: "/sante" });

  const { clubId, contexte } = await lireClubActif();
  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <BasePasAJour />
      </Cadre>
    );
  }
  if (clubId === null) redirect("/accueil");
  // Deuxième garde : même si le rôle n'a pas pu être lu, la Santé n'est
  // jamais montrée à un compte qui n'est pas joueur de ce club (D83). Et, pour
  // un module de santé, une fermeture illisible vaut fermeture (relecture D124).
  if (contexte.active?.role !== "joueur") notFound();
  if (acces.mode === "inconnu" || acces.lectureIncomplete) notFound();

  const aujourdhui = aujourdhuiAParis();
  let fiche: Awaited<ReturnType<typeof maFiche>>;
  try {
    fiche = await maFiche(clubId);
  } catch (souci) {
    return (
      <Cadre>
        <MessageErreur souci={souci} />
      </Cadre>
    );
  }

  // « Qui es-tu ? » (D135) : sans fiche, choisir la sienne d'abord.
  if (fiche === null) await allerChoisirSaFicheSiPossible(clubId);

  return (
    <Cadre>
      <OngletSante
        compte={acces.personne.id}
        club={clubId}
        aujourdhui={aujourdhui}
        tailleFiche={fiche?.tailleCm ?? null}
        acces={accesSante(fiche, aujourdhui)}
        estimer={estimationBranchee() ? estimerMesKcalTelephone : null}
        // Toujours : un retrait doit être noté même si l'estimation est débranchée (D123).
        noterAccord={noterMonAccordPhoto}
      />
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <CadreEcran>
      <EnTeteModule module={textes.sante.module} sousTitre={textes.sante.sousTitre} />
      {children}
    </CadreEcran>
  );
}

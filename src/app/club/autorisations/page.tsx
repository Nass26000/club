import type { Metadata } from "next";

import {
  GrilleAutorisations,
  type LigneGrille,
} from "@/components/autorisations/GrilleAutorisations";
import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { MessageErreur } from "@/components/MessagesEtat";
import { exigerModule } from "@/lib/modules/acces";
import { lireFermetures } from "@/lib/modules/depot";
import { cleFermeture, COLONNES, etatCase, modulesDeLaGrille } from "@/lib/modules/registre";
import { textes } from "@/textes/fr";

const A = textes.autorisations;

export const metadata: Metadata = { title: `${A.titre} · ${textes.application.nom}` };
// Les cases dépendent du club et de la session : jamais de version en cache.
export const dynamic = "force-dynamic";

/**
 * Autorisations (D103, D104) : un onglet de Réglages, au responsable seul.
 * Une ligne par module du registre, trois colonnes (Staff, Joueur,
 * Supporter) ; chaque case s'enregistre seule. Les cases grisées portent un
 * cadenas et leur raison. Le responsable, lui, voit toujours tous les modules.
 *
 * Le garde renvoie une page introuvable à qui n'est pas le responsable
 * (`exigerModule("autorisations")`) ; la base revérifie chaque geste (RLS de
 * la migration 0025).
 */
export default async function PageAutorisations() {
  const acces = await exigerModule("autorisations", { suite: "/club/autorisations" });

  const lignes: LigneGrille[] = modulesDeLaGrille().map((definition) => ({
    id: definition.id,
    libelle: definition.libelle,
    icone: definition.icone,
    cases: COLONNES.map((colonne) => ({
      colonne,
      etat: etatCase(definition, colonne),
      raison: definition.raisonVerrou?.[colonne] ?? null,
    })),
  }));

  let fermetures: Awaited<ReturnType<typeof lireFermetures>> = "base-pas-a-jour";
  let souci: unknown = null;
  if (acces.clubId !== null) {
    try {
      fermetures = await lireFermetures(acces.clubId);
    } catch (erreur) {
      souci = erreur;
    }
  }

  const entete = (
    <EnTeteModule
      module={A.titre}
      sousTitre={A.intro}
      retour={{ libelle: textes.parametres.titre, href: "/club/parametres" }}
    />
  );

  if (souci !== null) {
    return (
      <CadreEcran>
        {entete}
        <MessageErreur souci={souci} />
      </CadreEcran>
    );
  }

  const pasAJour = fermetures === "base-pas-a-jour";
  const cles =
    fermetures === "base-pas-a-jour"
      ? []
      : fermetures.map((ligne) => cleFermeture(ligne.module, ligne.role));
  return (
    <CadreEcran>
      {entete}
      {pasAJour ? (
        <p className="message-attention mb-4 text-sm" data-test="autorisations-pas-a-jour">
          {A.pasAJour}
        </p>
      ) : null}
      <GrilleAutorisations
        lignes={lignes}
        fermes={cles}
        lectureSeule={pasAJour}
      />
    </CadreEcran>
  );
}

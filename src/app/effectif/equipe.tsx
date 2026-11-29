import Link from "next/link";

import { GestionEquipe, type CarteJoueur } from "@/components/GestionEquipe";
import type { Equipe } from "@/lib/club/types";
import { formaterDate } from "@/lib/affichage";
import { aujourdhuiAParis, matchDeReference, repartir } from "@/lib/joueurs/composition";
import { adressesPhotos, listerJoueurs } from "@/lib/joueurs/depot";
import { ageALaDate, type ResumeJoueur } from "@/lib/joueurs/types";
import { listerConvocations, listerEvenements } from "@/lib/presence/depot";
import { lireFeuille } from "@/lib/presence/feuille";
import { textes } from "@/textes/fr";

/**
 * E06 — onglet « Gestion d'équipe » (captures 1 et 36, D66).
 *
 * Tout se lit en parallèle et une seule fois, côté serveur : la page arrive
 * complète, photos comprises (une seule demande d'adresses pour toute
 * l'équipe). La fenêtre joueur s'ouvre ensuite sans rien attendre.
 */
export async function OngletGestionEquipe({
  clubId,
  equipes,
  equipeDemandee,
}: {
  clubId: string;
  equipes: readonly Equipe[];
  equipeDemandee: string | undefined;
}) {
  if (equipes.length === 0) {
    return (
      <p className="panneau text-sm text-secondaire" data-test="aucune-equipe">
        {textes.equipe.aucuneEquipe}
      </p>
    );
  }

  const equipe = equipes.find((element) => element.id === equipeDemandee) ?? equipes[0]!;
  const aujourdhui = aujourdhuiAParis();

  const [effectif, calendrier] = await Promise.all([
    listerJoueurs(clubId, { equipeId: equipe.id }),
    listerEvenements(clubId, { equipeId: equipe.id }).catch(() => ({
      evenements: [],
      basePasAJour: true,
    })),
  ]);

  const match = matchDeReference(calendrier.evenements, aujourdhui);
  const [feuille, convocations, photos] = await Promise.all([
    match === null ? [] : lireFeuille(match.id).catch(() => []),
    match === null ? [] : listerConvocations(match.id).catch(() => []),
    adressesPhotos(effectif.joueurs.map((element) => element.joueur)),
  ]);

  const cartes = effectif.joueurs.map((element) => enCarte(element, photos, aujourdhui));
  const { titulaires, remplacants, reservistes } = repartir(cartes, feuille, convocations);
  const compositionSaisie = titulaires.length > 0;

  return (
    <>
      {equipes.length > 1 ? (
        <nav className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4" aria-label={textes.equipe.choixEquipe} data-test="choix-equipe">
          {equipes.map((element) =>
            element.id === equipe.id ? (
              <span
                key={element.id}
                className="shrink-0 rounded-full border border-accent px-4 py-2 text-sm font-semibold text-accent"
                aria-current="true"
              >
                {element.nom}
              </span>
            ) : (
              <Link
                key={element.id}
                href={`/effectif?equipe=${element.id}`}
                className="shrink-0 rounded-full border border-secondaire/30 px-4 py-2 text-sm text-secondaire"
                scroll={false}
              >
                {element.nom}
              </Link>
            )
          )}
        </nav>
      ) : null}

      {match === null ? (
        <p className="panneau mb-4 text-sm text-secondaire" data-test="aucun-match">
          {textes.equipe.aucunMatch}
        </p>
      ) : (
        <section className="panneau mb-4 p-4" data-test="match-retenu">
          <p className="text-xs text-secondaire">
            {match.date >= aujourdhui ? textes.equipe.prochainMatch : textes.equipe.dernierMatch}
            {" · "}
            {formaterDate(match.date)}
            {match.domicile === null
              ? ""
              : ` · ${match.domicile ? textes.equipe.domicile : textes.equipe.exterieur}`}
          </p>
          <p className="mt-1 font-semibold text-texte">
            {equipe.nom}
            {match.adversaire === null ? "" : ` ${textes.equipe.contre} ${match.adversaire}`}
          </p>
          {compositionSaisie ? null : (
            <>
              <p className="mt-2 text-sm text-incertain" data-test="aucune-composition">
                {textes.equipe.aucuneComposition}
              </p>
              <Link
                href={`/evenements/${match.id}/feuille`}
                className="bouton-secondaire mt-3 w-full"
                data-test="saisir-composition"
              >
                {textes.equipe.saisirComposition}
              </Link>
            </>
          )}
        </section>
      )}

      {cartes.length === 0 ? null : (
        <p className="mb-3 text-xs text-secondaire">{textes.equipe.appuyerPourVoir}</p>
      )}

      <GestionEquipe
        titulaires={titulaires}
        remplacants={remplacants}
        reservistes={reservistes}
        avecTerrain={compositionSaisie}
      />
    </>
  );
}

function enCarte(
  { joueur, equipes }: ResumeJoueur,
  photos: Map<string, string>,
  aujourdhui: string
): CarteJoueur {
  return {
    id: joueur.id,
    prenom: joueur.prenom,
    nom: joueur.nom,
    numero: joueur.numero,
    postes: joueur.postes,
    piedFort: joueur.piedFort,
    age: ageALaDate(joueur.dateNaissance, aujourdhui),
    tailleCm: joueur.tailleCm,
    nationalite: joueur.nationalite,
    photo: photos.get(joueur.id) ?? null,
    equipes: equipes.map((element) => element.nom),
  };
}

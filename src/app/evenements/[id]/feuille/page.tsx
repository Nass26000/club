import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { VueTerrain } from "@/components/VueTerrain";
import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { enregistrerLaFeuille } from "@/lib/evenements/actions";
import { listerJoueurs } from "@/lib/joueurs/depot";
import { lireEvenement } from "@/lib/evenements/depot";
import {
  lireFeuille,
  minutesJouees,
  totalFeuille,
  type LigneFeuille,
} from "@/lib/evenements/feuille";
import { formaterDate } from "@/lib/affichage";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { formaterNombre } from "@/lib/metier";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreFeuille };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string; enregistre?: string };

/** E18 — la feuille de match (XI-08). Réservée au staff de l'équipe. */
export default async function PageFeuille({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Parametres>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const { id } = await params;
  const parametres = await searchParams;
  const { clubId, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }
  if (clubId === null) redirect("/accueil");

  let evenement: Awaited<ReturnType<typeof lireEvenement>> = null;
  let effectif: Awaited<ReturnType<typeof listerJoueurs>>["joueurs"] = [];
  let feuille: LigneFeuille[] = [];
  let postesParJoueur = new Map<string, string[]>();
  let souci: unknown = null;

  try {
    evenement = await lireEvenement(id, clubId);
    if (evenement !== null) {
      feuille = await lireFeuille(id);
      // Les joueurs, pour proposer ceux de l'équipe et placer la composition.
      effectif = (await listerJoueurs(clubId)).joueurs;
      postesParJoueur = new Map(
        effectif.map(({ joueur }) => [joueur.id, [...joueur.postes]])
      );
    }
  } catch (probleme) {
    souci = probleme;
  }

  if (souci !== null) {
    return (
      <Cadre>
        <p className="message-erreur" data-test="message-erreur">
          {messageErreur(souci)}
        </p>
      </Cadre>
    );
  }
  if (evenement === null) {
    return (
      <Cadre>
        <p className="panneau text-secondaire" data-test="evenement-introuvable">
          {textes.evenements.aucun}
        </p>
      </Cadre>
    );
  }
  if (evenement.type !== "match") {
    return (
      <Cadre>
        <p className="message-attention" data-test="pas-un-match">
          {textes.feuille.pasUnMatch}
        </p>
      </Cadre>
    );
  }

  const supabase = await clientServeur();
  const { data: droit } = await supabase.rpc("encadre_l_equipe", {
    p_equipe: evenement.equipeId,
  });
  if (droit !== true) redirect(`/evenements/${id}`);

  // Une ligne par joueur de l'équipe, plus ceux déjà portés sur la feuille et
  // qui n'y sont plus rattachés ; déjà remplie quand elle existe. La base ne
  // laisse de toute façon écrire que des joueurs de l'équipe du match.
  const parJoueur = new Map(feuille.map((ligne) => [ligne.joueurId, ligne]));
  const deLEquipe = effectif
    .filter(({ equipes }) => equipes.some((equipe) => equipe.id === evenement.equipeId))
    .map(({ joueur }) => ({ joueurId: joueur.id, joueurNom: `${joueur.prenom} ${joueur.nom}`, numero: joueur.numero }));
  const dejaPortes = feuille
    .filter((ligne) => !deLEquipe.some((joueur) => joueur.joueurId === ligne.joueurId))
    .map((ligne) => ({ joueurId: ligne.joueurId, joueurNom: ligne.joueurNom, numero: ligne.numero }));
  const lignes = [...deLEquipe, ...dejaPortes].map((joueur) => {
    const existante = parJoueur.get(joueur.joueurId);
    return {
      ...joueur,
      titulaire: existante?.titulaire ?? false,
      minuteEntree: existante?.minuteEntree ?? null,
      minuteSortie: existante?.minuteSortie ?? null,
      buts: existante?.buts ?? 0,
      passesD: existante?.passesD ?? 0,
      cartonsJaunes: existante?.cartonsJaunes ?? 0,
      cartonRouge: existante?.cartonRouge ?? false,
    };
  });

  const total = totalFeuille(
    lignes.map((ligne) => ({ ...ligne, id: ligne.joueurId }))
  );

  return (
    <Cadre
      sousTitre={`${formaterDate(evenement.date)}${
        evenement.adversaire === null
          ? ""
          : ` · ${textes.evenements.contre} ${evenement.adversaire}`
      }`}
    >
      {parametres.enregistre === "1" ? (
        <p className="panneau mb-4 text-sm text-accent" data-test="enregistre">
          {textes.fiche.enregistre}
        </p>
      ) : null}

      {estCodeErreurBase(parametres.erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(parametres.erreur)}
        </p>
      ) : null}

      {total.tropDeTitulaires ? (
        <p className="message-attention mb-4" data-test="trop-de-titulaires">
          {textes.feuille.tropDeTitulaires}
        </p>
      ) : null}

      {lignes.length === 0 ? null : (
        <section className="mb-6" data-test="composition">
          <h2 className="mb-3 text-base">{textes.terrain.titulaires}</h2>
          {lignes.some((ligne) => ligne.titulaire) ? (
            <VueTerrain
              joueurs={lignes
                .filter((ligne) => ligne.titulaire)
                .map((ligne) => ({
                  id: ligne.joueurId,
                  nom: ligne.joueurNom,
                  numero: ligne.numero,
                  postes: postesParJoueur.get(ligne.joueurId) ?? [],
                  detail:
                    ligne.minuteEntree === null
                      ? undefined
                      : `${formaterNombre(
                          minutesJouees(ligne.minuteEntree, ligne.minuteSortie)
                        )} ${textes.feuille.minute}`,
                }))}
              lien={(joueurId) => `/joueurs/${joueurId}`}
            />
          ) : (
            <p className="panneau text-sm text-secondaire" data-test="aucun-titulaire">
              {textes.terrain.aucunTitulaire}
            </p>
          )}
        </section>
      )}

      {lignes.length === 0 ? (
        <p className="panneau text-sm text-secondaire" data-test="aucun-joueur-equipe">
          {textes.feuille.aucunJoueurEquipe}
        </p>
      ) : (
        <form action={enregistrerLaFeuille} className="space-y-4" data-test="formulaire-feuille">
          <input type="hidden" name="evenementId" value={evenement.id} />

          {lignes.map((ligne) => (
            <section key={ligne.joueurId} className="panneau" data-test="ligne-feuille">
              <input type="hidden" name="joueurId" value={ligne.joueurId} />
              <p className="font-semibold text-texte">
                {ligne.numero === null ? "" : `${formaterNombre(ligne.numero)} · `}
                {ligne.joueurNom}
              </p>

              <label className="mt-3 flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  name={`titulaire-${ligne.joueurId}`}
                  defaultChecked={ligne.titulaire}
                  className="size-5 accent-accent"
                />
                {textes.feuille.titulaire}
              </label>

              <div className="mt-3 flex gap-3">
                <div className="flex-1">
                  <label className="etiquette" htmlFor={`entree-${ligne.joueurId}`}>
                    {textes.feuille.entree} ({textes.feuille.minute})
                  </label>
                  <input
                    id={`entree-${ligne.joueurId}`}
                    name={`entree-${ligne.joueurId}`}
                    type="number"
                    min="0"
                    max="120"
                    className="champ"
                    defaultValue={ligne.minuteEntree ?? ""}
                  />
                </div>
                <div className="flex-1">
                  <label className="etiquette" htmlFor={`sortie-${ligne.joueurId}`}>
                    {textes.feuille.sortie} ({textes.feuille.minute})
                  </label>
                  <input
                    id={`sortie-${ligne.joueurId}`}
                    name={`sortie-${ligne.joueurId}`}
                    type="number"
                    min="0"
                    max="120"
                    className="champ"
                    defaultValue={ligne.minuteSortie ?? ""}
                  />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-3">
                <div>
                  <label className="etiquette" htmlFor={`buts-${ligne.joueurId}`}>
                    {textes.feuille.buts}
                  </label>
                  <input
                    id={`buts-${ligne.joueurId}`}
                    name={`buts-${ligne.joueurId}`}
                    type="number"
                    min="0"
                    max="20"
                    className="champ"
                    defaultValue={ligne.buts}
                  />
                </div>
                <div>
                  <label className="etiquette" htmlFor={`passes-${ligne.joueurId}`}>
                    {textes.feuille.passesD}
                  </label>
                  <input
                    id={`passes-${ligne.joueurId}`}
                    name={`passes-${ligne.joueurId}`}
                    type="number"
                    min="0"
                    max="20"
                    className="champ"
                    defaultValue={ligne.passesD}
                  />
                </div>
                <div>
                  <label className="etiquette" htmlFor={`jaunes-${ligne.joueurId}`}>
                    {textes.feuille.jaunes}
                  </label>
                  <input
                    id={`jaunes-${ligne.joueurId}`}
                    name={`jaunes-${ligne.joueurId}`}
                    type="number"
                    min="0"
                    max="2"
                    className="champ"
                    defaultValue={ligne.cartonsJaunes}
                  />
                </div>
              </div>

              <label className="mt-3 flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  name={`rouge-${ligne.joueurId}`}
                  defaultChecked={ligne.cartonRouge}
                  className="size-5 accent-erreur"
                />
                {textes.feuille.rouge}
              </label>

              {ligne.minuteEntree === null ? (
                <p className="mt-2 text-xs text-secondaire">{textes.feuille.pasEntre}</p>
              ) : null}
            </section>
          ))}

          <p className="text-xs text-secondaire">{textes.feuille.sortieVideAide}</p>

          <section className="panneau" data-test="total-feuille">
            <h2 className="text-base">{textes.feuille.total}</h2>
            <p className="mt-2 text-sm text-secondaire">
              {formaterNombre(total.titulaires)} {textes.feuille.titulaires} ·{" "}
              {formaterNombre(total.entres)} {textes.feuille.entres} ·{" "}
              {formaterNombre(total.buts)} {textes.feuille.buts}
            </p>
          </section>

          <button type="submit" className="bouton-principal" data-test="enregistrer-feuille">
            {textes.feuille.enregistrer}
          </button>
        </form>
      )}
    </Cadre>
  );
}

function Cadre({ children, sousTitre }: { children: React.ReactNode; sousTitre?: string }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/calendrier" className="text-sm text-secondaire underline">
          {textes.evenements.titreCalendrier}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.feuille.titre}</h1>
        <p className="mt-1 text-sm text-secondaire">{sousTitre ?? textes.feuille.sousTitre}</p>
      </header>
      {children}
    </main>
  );
}

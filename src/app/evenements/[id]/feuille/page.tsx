import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { Shirt, Sigma } from "@/components/Pictos";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Champ } from "@/components/Champ";
import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { VueTerrain } from "@/components/VueTerrain";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import { enregistrerLaFeuille } from "@/lib/evenements/actions";
import { adressesPhotos, listerJoueurs } from "@/lib/joueurs/depot";
import { lireEvenement } from "@/lib/evenements/depot";
import {
  lireFeuille,
  minutesJouees,
  totalFeuille,
  type LigneFeuille,
} from "@/lib/evenements/feuille";
import { formaterDate } from "@/lib/affichage";
import { formaterNombre } from "@/lib/metier";
import { clientServeur } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";
import { TitrePanneau } from "@/components/TitrePanneau";

export const metadata: Metadata = { title: textes.meta.titreFeuille };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string; enregistre?: string; sansEntree?: string; };

/** E18 — la feuille de match (XI-08). Réservée au staff de l'équipe. */
export default async function PageFeuille({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Parametres>;
}) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("calendrier");

  const { id } = await params;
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

  let evenement: Awaited<ReturnType<typeof lireEvenement>> = null;
  let effectif: Awaited<ReturnType<typeof listerJoueurs>>["joueurs"] = [];
  let feuille: LigneFeuille[] = [];
  let photos = new Map<string, string>();
  let souci: unknown = null;

  try {
    evenement = await lireEvenement(id, clubId);
    if (evenement !== null) {
      // Les joueurs, pour proposer ceux de l'équipe et placer la composition.
      const [feuilleLue, joueursLus] = await Promise.all([lireFeuille(id), listerJoueurs(clubId)]);
      feuille = feuilleLue;
      effectif = joueursLus.joueurs;
      // Les photos des seuls titulaires : ce sont eux qu'on voit sur le terrain.
      const titulaires = new Set(feuille.filter((ligne) => ligne.titulaire).map((ligne) => ligne.joueurId));
      photos = await adressesPhotos(
        effectif.map(({ joueur }) => joueur).filter((joueur) => titulaires.has(joueur.id))
      );
    }
  } catch (probleme) {
    souci = probleme;
  }

  if (souci !== null) {
    return (
      <Cadre>
        <MessageErreur souci={souci} />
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
  const fiches = new Map(effectif.map(({ joueur }) => [joueur.id, joueur]));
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

  const sansEntree = new Set((parametres.sansEntree ?? "").split(","));
  const nomsSansEntree = lignes
    .filter((ligne) => sansEntree.has(ligne.joueurId))
    .map((ligne) => ligne.joueurNom);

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
        <p className="message-succes mb-4" data-test="enregistre">
          {textes.fiche.enregistre}
        </p>
      ) : null}

      {nomsSansEntree.length === 0 ? null : (
        <p className="message-attention mb-4" role="alert" data-test="stats-sans-entree">
          {textes.feuille.statsSansEntree} {nomsSansEntree.join(", ")}.
        </p>
      )}

      <ErreurDeLAdresse code={parametres.erreur} />

      {total.tropDeTitulaires ? (
        <p className="message-attention mb-4" data-test="trop-de-titulaires">
          {textes.feuille.tropDeTitulaires}
        </p>
      ) : null}

      {lignes.length === 0 ? null : (
        <section className="mb-6" data-test="composition">
          <TitrePanneau icone={Shirt} teinte="violette" className="mb-3">{textes.terrain.titulaires}</TitrePanneau>
          {lignes.some((ligne) => ligne.titulaire) ? (
            <VueTerrain
              joueurs={lignes
                .filter((ligne) => ligne.titulaire)
                .map((ligne) => ({
                  id: ligne.joueurId,
                  // Un joueur parti du club n'a plus que le nom porté sur la feuille.
                  prenom: fiches.get(ligne.joueurId)?.prenom ?? "",
                  nom: fiches.get(ligne.joueurId)?.nom ?? ligne.joueurNom,
                  photo: photos.get(ligne.joueurId) ?? null,
                  numero: ligne.numero,
                  postes: fiches.get(ligne.joueurId)?.postes ?? [],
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
            <p className="panneau etat-vide" data-test="aucun-titulaire">
              {textes.terrain.aucunTitulaire}
            </p>
          )}
        </section>
      )}

      {lignes.length === 0 ? (
        <p className="panneau etat-vide" data-test="aucun-joueur-equipe">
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
                <Champ id={`buts-${ligne.joueurId}`} libelle={textes.feuille.buts}>
                  <input
                    id={`buts-${ligne.joueurId}`}
                    name={`buts-${ligne.joueurId}`}
                    type="number"
                    min="0"
                    max="20"
                    className="champ"
                    defaultValue={ligne.buts}
                  />
                </Champ>
                <Champ id={`passes-${ligne.joueurId}`} libelle={textes.feuille.passesD}>
                  <input
                    id={`passes-${ligne.joueurId}`}
                    name={`passes-${ligne.joueurId}`}
                    type="number"
                    min="0"
                    max="20"
                    className="champ"
                    defaultValue={ligne.passesD}
                  />
                </Champ>
                <Champ id={`jaunes-${ligne.joueurId}`} libelle={textes.feuille.jaunes}>
                  <input
                    id={`jaunes-${ligne.joueurId}`}
                    name={`jaunes-${ligne.joueurId}`}
                    type="number"
                    min="0"
                    max="2"
                    className="champ"
                    defaultValue={ligne.cartonsJaunes}
                  />
                </Champ>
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
            <TitrePanneau icone={Sigma}>{textes.feuille.total}</TitrePanneau>
            <p className="mt-2 text-sm text-secondaire">
              {formaterNombre(total.titulaires)} {textes.feuille.titulaires} ·{" "}
              {formaterNombre(total.entres)} {textes.feuille.entres} ·{" "}
              {formaterNombre(total.buts)} {textes.feuille.buts}
            </p>
          </section>

          <BoutonEnvoi libelle={textes.feuille.enregistrer} dataTest="enregistrer-feuille" />
        </form>
      )}
    </Cadre>
  );
}

function Cadre({ children, sousTitre }: { children: React.ReactNode; sousTitre?: string }) {
  return (
    <CadreEcran>
      <EnTeteModule
        module={textes.feuille.titre}
        sousTitre={sousTitre ?? textes.feuille.sousTitre}
        retour={{ libelle: textes.evenements.titreCalendrier, href: "/calendrier" }}
      />
      {children}
    </CadreEcran>
  );
}

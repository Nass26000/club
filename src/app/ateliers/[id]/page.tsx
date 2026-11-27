import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import {
  formaterHorodatage,
  libelleGroupe,
  libelleMethode,
  libelleSens,
  libelleSource,
  libelleVersion,
} from "@/lib/affichage";
import { corrigerLaMesure, enregistrerLaMesure, retirerMesure } from "@/lib/evaluation/actions";
import {
  journaliserAccesVideo,
  lireAtelier,
  listerJoueursDeLAtelier,
  listerTentatives,
  listerVideos,
  type JoueurMesurable,
} from "@/lib/evaluation/depot";
import {
  joueurDansLeGroupe,
  SOURCES_PROPOSEES,
  type Atelier,
  type Tentative,
  type VideoMesure,
} from "@/lib/evaluation/types";
import { formaterMesure, formaterNombre } from "@/lib/metier";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreSaisie };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string; enregistre?: string };

/**
 * E10 — la saisie terrain, et E11 — le duel.
 *
 * Réservée à l'évaluateur de l'atelier : c'est la base qui le dit
 * (`tient_l_atelier`), l'écran ne fait que lui éviter un refus sec.
 */
export default async function PageSaisie({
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
  if (clubId === null) redirect("/contexte?erreur=AUCUN_CLUB_ACTIF");

  let atelier: Atelier | null = null;
  let joueurs: JoueurMesurable[] = [];
  let tentatives: Tentative[] = [];
  let videos = new Map<string, VideoMesure>();
  let souci: unknown = null;

  try {
    atelier = await lireAtelier(id);
    if (atelier !== null) {
      joueurs = (await listerJoueursDeLAtelier(clubId)).filter((joueur) =>
        joueurDansLeGroupe(joueur.postes, atelier === null ? "tous" : atelier.groupe)
      );
      tentatives = await listerTentatives(id);
      videos = await listerVideos(id);

      // CLAUDE.md : « accès aux fiches, aux vidéos et modifications sensibles :
      // journalisés ». L'écran montre la cadence et les images de chaque vidéo,
      // c'est donc bien un accès. La base ne journalise pas deux fois en dix
      // minutes, ni l'accès d'un joueur à sa propre mesure.
      for (const video of videos.values()) {
        await journaliserAccesVideo(video.id);
      }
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
  if (atelier === null) {
    return (
      <Cadre>
        <p className="panneau text-sm text-secondaire" data-test="atelier-introuvable">
          {textes.saisie.atelierIntrouvable}
        </p>
      </Cadre>
    );
  }

  // Le droit de saisir est vérifié par la base, pas par l'affichage. On le lui
  // demande quand même, pour ne pas montrer un formulaire qui sera refusé.
  const supabase = await clientServeur();
  const { data: tientLAtelier } = await supabase.rpc("tient_l_atelier", { p_atelier: id });
  if (tientLAtelier !== true) {
    return (
      <Cadre
        sousTitre={`${atelier.protocoleNom} · ${libelleGroupe(atelier.groupe)}`}
      >
        <p className="message-attention" data-test="pas-evaluateur">
          {textes.journees.pasEvaluateur}
        </p>
      </Cadre>
    );
  }

  const parJoueur = new Map<string, Tentative[]>();
  for (const tentative of tentatives) {
    const deja = parJoueur.get(tentative.joueurId) ?? [];
    deja.push(tentative);
    parJoueur.set(tentative.joueurId, deja);
  }

  const videoAttendue = atelier.methode === "video";

  return (
    <Cadre sousTitre={`${atelier.protocoleNom} · ${libelleGroupe(atelier.groupe)}`}>
      {parametres.enregistre === "1" ? (
        <p className="panneau mb-4 text-sm text-accent" data-test="enregistre">
          {textes.saisie.enregistre}
        </p>
      ) : null}

      {estCodeErreurBase(parametres.erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(parametres.erreur)}
        </p>
      ) : null}

      <section className="panneau" data-test="entete-atelier">
        <p className="text-sm text-secondaire">
          {libelleVersion(atelier.protocoleVersion)} · {libelleSens(atelier.sens)} ·{" "}
          {libelleMethode(atelier.methode)}
        </p>
        <p className="mt-1 text-sm text-secondaire" data-test="erreur-type-atelier">
          {atelier.erreurTypeMesuree
            ? textes.protocoles.erreurTypeMesuree
            : textes.protocoles.erreurTypeEstimee}
          {" : ± "}
          {formaterNombre(atelier.erreurType, atelier.decimales)} {atelier.unite}
        </p>
        {atelier.erreurTypeMesuree ? null : (
          <p className="mt-1 text-xs text-incertain" data-test="erreur-type-estimee">
            {textes.protocoles.erreurTypeEstimeeAide}
          </p>
        )}
        {videoAttendue ? (
          <>
            <p className="mt-3 text-xs text-secondaire">{textes.saisie.videoAide}</p>
            <Link href="/labo/video" className="bouton-secondaire mt-3 w-full" data-test="vers-labo">
              {textes.saisie.labo}
            </Link>
          </>
        ) : null}
      </section>

      {joueurs.length === 0 ? (
        <p className="panneau mt-4 text-sm text-secondaire" data-test="aucun-joueur">
          {textes.saisie.aucunJoueur}
        </p>
      ) : (
        <ul className="mt-4 space-y-4">
          {joueurs.map((joueur) => {
            const siennes = parJoueur.get(joueur.id) ?? [];
            const reste = atelier === null ? 0 : atelier.nbTentatives - siennes.length;

            return (
              <li key={joueur.id} className="panneau" data-test="ligne-joueur">
                <p className="font-semibold text-texte" data-test="nom-joueur">
                  {joueur.numero === null ? "" : `${formaterNombre(joueur.numero)} · `}
                  {joueur.nom}
                </p>
                <p className="mt-1 text-xs text-secondaire">
                  {formaterNombre(siennes.length)} / {formaterNombre(atelier.nbTentatives)}{" "}
                  {textes.saisie.tentatives}
                </p>

                {siennes.length === 0 ? null : (
                  <ul className="mt-3 space-y-3">
                    {siennes.map((tentative) => {
                      const video = videos.get(tentative.id);
                      return (
                        <li
                          key={tentative.id}
                          className="rounded-xl border border-secondaire/20 p-3"
                          data-test="ligne-mesure"
                        >
                          <p className="mesure text-xl" data-test="valeur-mesure">
                            {formaterMesure(
                              tentative.valeurBrute,
                              atelier.unite,
                              atelier.erreurType,
                              atelier.decimales
                            )}
                          </p>
                          <p className="mt-1 text-xs text-secondaire">
                            {libelleSource(tentative.source)} ·{" "}
                            {formaterHorodatage(tentative.horodatage)}
                          </p>
                          {tentative.valide ? null : (
                            <p className="mt-1 text-xs text-incertain" data-test="mesure-ecartee">
                              {textes.saisie.ecartee}
                              {tentative.motifInvalide === null
                                ? ""
                                : ` : ${tentative.motifInvalide}`}
                            </p>
                          )}
                          {video === undefined ? null : (
                            <p className="mt-1 text-xs text-secondaire" data-test="video-mesure">
                              {formaterNombre(video.fpsReel)} {textes.labo.uniteCadence} ·{" "}
                              {formaterNombre(video.imageDepart)} →{" "}
                              {formaterNombre(video.imageArrivee)}
                            </p>
                          )}

                          <form action={corrigerLaMesure} className="mt-3 space-y-2">
                            <input type="hidden" name="atelierId" value={atelier.id} />
                            <input type="hidden" name="tentativeId" value={tentative.id} />
                            <input
                              name="valeur"
                              type="text"
                              inputMode="decimal"
                              className="champ"
                              defaultValue={formaterNombre(
                                tentative.valeurBrute,
                                atelier.decimales
                              )}
                              aria-label={textes.saisie.champValeur}
                            />
                            <label className="flex items-center gap-3 text-sm">
                              <input
                                type="checkbox"
                                name="ecartee"
                                defaultChecked={!tentative.valide}
                                className="size-5 accent-incertain"
                              />
                              {textes.saisie.champTentativeEcartee}
                            </label>
                            <input
                              name="motif"
                              type="text"
                              maxLength={200}
                              className="champ"
                              defaultValue={tentative.motifInvalide ?? ""}
                              aria-label={textes.saisie.champMotif}
                            />
                            <div className="flex gap-2">
                              <button
                                type="submit"
                                className="bouton-secondaire flex-1"
                                data-test="corriger-mesure"
                              >
                                {textes.saisie.corriger}
                              </button>
                            </div>
                          </form>

                          <form action={retirerMesure} className="mt-2">
                            <input type="hidden" name="atelierId" value={atelier.id} />
                            <input type="hidden" name="tentativeId" value={tentative.id} />
                            <button
                              type="submit"
                              className="bouton-secondaire w-full"
                              data-test="retirer-mesure"
                            >
                              {textes.saisie.retirer}
                            </button>
                          </form>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {reste <= 0 ? (
                  <p className="mt-3 text-xs text-secondaire" data-test="joueur-complet">
                    {textes.saisie.dejaMesure}
                  </p>
                ) : (
                  <form
                    action={enregistrerLaMesure}
                    className="mt-4 space-y-3"
                    data-test="formulaire-mesure"
                  >
                    <input type="hidden" name="atelierId" value={atelier.id} />
                    <input type="hidden" name="joueurId" value={joueur.id} />

                    <div>
                      <label className="etiquette" htmlFor={`valeur-${joueur.id}`}>
                        {textes.saisie.champValeur} ({atelier.unite})
                      </label>
                      <input
                        id={`valeur-${joueur.id}`}
                        name="valeur"
                        type="text"
                        inputMode="decimal"
                        required
                        className="champ"
                      />
                    </div>

                    <div>
                      <label className="etiquette" htmlFor={`source-${joueur.id}`}>
                        {textes.saisie.champSource}
                      </label>
                      <select
                        id={`source-${joueur.id}`}
                        name="source"
                        className="champ"
                        defaultValue={videoAttendue ? "video_telephone" : "saisie"}
                      >
                        {SOURCES_PROPOSEES.map((source) => (
                          <option key={source} value={source}>
                            {libelleSource(source)}
                          </option>
                        ))}
                      </select>
                    </div>

                    {videoAttendue ? (
                      <fieldset className="space-y-3 rounded-xl border border-secondaire/20 p-3">
                        <legend className="px-1 text-sm text-secondaire">
                          {textes.saisie.titreVideo}
                        </legend>
                        <div>
                          <label className="etiquette" htmlFor={`chemin-${joueur.id}`}>
                            {textes.saisie.champChemin}
                          </label>
                          <input
                            id={`chemin-${joueur.id}`}
                            name="chemin"
                            type="text"
                            maxLength={400}
                            className="champ"
                            defaultValue={`club/${clubId}/`}
                          />
                        </div>
                        <div>
                          <label className="etiquette" htmlFor={`fps-${joueur.id}`}>
                            {textes.saisie.champCadence}
                          </label>
                          <input
                            id={`fps-${joueur.id}`}
                            name="fps"
                            type="text"
                            inputMode="decimal"
                            className="champ"
                          />
                        </div>
                        <div className="flex gap-3">
                          <div className="flex-1">
                            <label className="etiquette" htmlFor={`depart-${joueur.id}`}>
                              {textes.saisie.champImageDepart}
                            </label>
                            <input
                              id={`depart-${joueur.id}`}
                              name="imageDepart"
                              type="number"
                              min="0"
                              className="champ"
                            />
                          </div>
                          <div className="flex-1">
                            <label className="etiquette" htmlFor={`arrivee-${joueur.id}`}>
                              {textes.saisie.champImageArrivee}
                            </label>
                            <input
                              id={`arrivee-${joueur.id}`}
                              name="imageArrivee"
                              type="number"
                              min="0"
                              className="champ"
                            />
                          </div>
                        </div>
                      </fieldset>
                    ) : null}

                    <fieldset className="space-y-3 rounded-xl border border-secondaire/20 p-3">
                      <legend className="px-1 text-sm text-secondaire">
                        {textes.saisie.titreDuel}
                      </legend>
                      <p className="text-xs text-secondaire">{textes.saisie.duelAide}</p>
                      <div>
                        <label className="etiquette" htmlFor={`adversaire-${joueur.id}`}>
                          {textes.saisie.champAdversaire}
                        </label>
                        <select
                          id={`adversaire-${joueur.id}`}
                          name="adversaireId"
                          className="champ"
                          defaultValue=""
                        >
                          <option value="">{textes.saisie.aucunAdversaire}</option>
                          {joueurs
                            .filter((autre) => autre.id !== joueur.id)
                            .map((autre) => (
                              <option key={autre.id} value={autre.id}>
                                {autre.nom}
                              </option>
                            ))}
                        </select>
                      </div>
                      <div>
                        <label className="etiquette" htmlFor={`valeur-adv-${joueur.id}`}>
                          {textes.saisie.champValeurAdversaire} ({atelier.unite})
                        </label>
                        <input
                          id={`valeur-adv-${joueur.id}`}
                          name="valeurAdversaire"
                          type="text"
                          inputMode="decimal"
                          className="champ"
                        />
                      </div>
                      {videoAttendue ? (
                        <>
                          <div>
                            <label className="etiquette" htmlFor={`chemin-adv-${joueur.id}`}>
                              {textes.saisie.champChemin}
                            </label>
                            <input
                              id={`chemin-adv-${joueur.id}`}
                              name="cheminAdversaire"
                              type="text"
                              maxLength={400}
                              className="champ"
                              defaultValue={`club/${clubId}/`}
                            />
                          </div>
                          <div>
                            <label className="etiquette" htmlFor={`fps-adv-${joueur.id}`}>
                              {textes.saisie.champCadence}
                            </label>
                            <input
                              id={`fps-adv-${joueur.id}`}
                              name="fpsAdversaire"
                              type="text"
                              inputMode="decimal"
                              className="champ"
                            />
                          </div>
                          <div className="flex gap-3">
                            <div className="flex-1">
                              <label className="etiquette" htmlFor={`depart-adv-${joueur.id}`}>
                                {textes.saisie.champImageDepart}
                              </label>
                              <input
                                id={`depart-adv-${joueur.id}`}
                                name="imageDepartAdversaire"
                                type="number"
                                min="0"
                                className="champ"
                              />
                            </div>
                            <div className="flex-1">
                              <label className="etiquette" htmlFor={`arrivee-adv-${joueur.id}`}>
                                {textes.saisie.champImageArrivee}
                              </label>
                              <input
                                id={`arrivee-adv-${joueur.id}`}
                                name="imageArriveeAdversaire"
                                type="number"
                                min="0"
                                className="champ"
                              />
                            </div>
                          </div>
                        </>
                      ) : null}
                    </fieldset>

                    <label className="flex items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        name="ecartee"
                        className="size-5 accent-incertain"
                      />
                      {textes.saisie.champTentativeEcartee}
                    </label>
                    <div>
                      <label className="etiquette" htmlFor={`motif-${joueur.id}`}>
                        {textes.saisie.champMotif}
                      </label>
                      <input
                        id={`motif-${joueur.id}`}
                        name="motif"
                        type="text"
                        maxLength={200}
                        className="champ"
                      />
                    </div>

                    <button type="submit" className="bouton-principal" data-test="enregistrer-mesure">
                      {textes.saisie.enregistrer}
                    </button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Cadre>
  );
}

function Cadre({ children, sousTitre }: { children: React.ReactNode; sousTitre?: string }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/evaluations" className="text-sm text-secondaire underline">
          {textes.journees.titre}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.saisie.titre}</h1>
        <p className="mt-1 text-sm text-secondaire">{sousTitre ?? textes.saisie.sousTitre}</p>
      </header>
      {children}
    </main>
  );
}

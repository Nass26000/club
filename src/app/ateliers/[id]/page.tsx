import { randomUUID } from "node:crypto";

import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Champ } from "@/components/Champ";
import { KpiInfo } from "@/components/KpiInfo";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { CadreEvaluations } from "@/components/OngletsEvaluations";
import { leverSiErreur } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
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
import { grouperPar, mesureDeLAtelier } from "@/lib/evaluation/rapport";
import {
  joueurDansLeGroupe,
  SOURCES_PROPOSEES,
  type Atelier,
  type Tentative,
  type VideoMesure,
} from "@/lib/evaluation/types";
import { formaterNombre } from "@/lib/metier";
import { clientServeur } from "@/lib/supabase/serveur";
import { MarquageVideo } from "@/components/MarquageVideo";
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
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("evaluations");

  const { id } = await params;
  const parametres = await searchParams;
  const { clubId, contexte } = await lireClubActif();

  if (contexte.basePasAJour) return <Cadre><BasePasAJour /></Cadre>;
  if (clubId === null) redirect("/accueil");

  let atelier: Atelier | null = null;
  let joueurs: JoueurMesurable[] = [];
  let tentatives: Tentative[] = [];
  let videos = new Map<string, VideoMesure>();
  let tientLAtelier = false;
  let souci: unknown = null;

  try {
    // Tout en même temps : au bord du terrain, l'écran se recharge à chaque mesure.
    const supabase = await clientServeur();
    const [atelierLu, tous, tentativesLues, droit] = await Promise.all([
      lireAtelier(id),
      listerJoueursDeLAtelier(clubId),
      listerTentatives(id),
      // Le droit de saisir est vérifié par la base, pas par l'affichage. On le lui
      // demande quand même, pour ne pas montrer un formulaire qui sera refusé.
      supabase.rpc("tient_l_atelier", { p_atelier: id }),
    ]);
    leverSiErreur(droit.error);
    tientLAtelier = droit.data === true;
    atelier = atelierLu;
    if (atelier !== null) {
      const groupe = atelier.groupe;
      joueurs = tous.filter((joueur) => joueurDansLeGroupe(joueur.postes, groupe));
      tentatives = tentativesLues;
      videos = await listerVideos(tentatives);

      // CLAUDE.md : « accès aux fiches, aux vidéos et modifications sensibles :
      // journalisés ». L'écran montre la cadence et les images de chaque vidéo,
      // c'est donc bien un accès. La base ne journalise pas deux fois en dix
      // minutes, ni l'accès d'un joueur à sa propre mesure.
      await Promise.all([...videos.values()].map((video) => journaliserAccesVideo(video.id)));
    }
  } catch (probleme) {
    souci = probleme;
  }

  if (souci !== null) return <Cadre><MessageErreur souci={souci} /></Cadre>;
  if (atelier === null) {
    return (
      <Cadre>
        <p className="panneau text-sm text-secondaire" data-test="atelier-introuvable">
          {textes.saisie.atelierIntrouvable}
        </p>
      </Cadre>
    );
  }

  const sousTitre = `${atelier.protocoleNom} · ${libelleGroupe(atelier.groupe)}`;
  if (!tientLAtelier) {
    return (
      <Cadre sousTitre={sousTitre}>
        <p className="message-attention" data-test="pas-evaluateur">
          {textes.journees.pasEvaluateur}
        </p>
      </Cadre>
    );
  }

  const parJoueur = grouperPar(tentatives, (tentative) => tentative.joueurId);

  const videoAttendue = atelier.methode === "video";

  return (
    <Cadre sousTitre={sousTitre}>
      {parametres.enregistre === "1" ? (
        <p className="panneau mb-4 text-sm text-accent" data-test="enregistre">
          {textes.saisie.enregistre}
        </p>
      ) : null}

      <ErreurDeLAdresse code={parametres.erreur} />

      <section className="panneau" data-test="entete-atelier">
        <p className="text-sm text-secondaire">
          {libelleVersion(atelier.protocoleVersion)} · {libelleSens(atelier.sens)} ·{" "}
          {libelleMethode(atelier.methode)}
        </p>
        <p className="mt-1 text-sm text-secondaire" data-test="erreur-type-atelier">
          {atelier.erreurTypeMesuree
            ? textes.protocoles.erreurTypeMesuree
            : textes.protocoles.erreurTypeEstimee}
          <KpiInfo id="evaluation.erreurType" />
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
                            {mesureDeLAtelier(tentative.valeurBrute, atelier)}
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
                    {/* Posés ici : renvoyer le même formulaire n'enregistre pas deux fois. */}
                    <input type="hidden" name="mesureId" value={randomUUID()} />
                    <input type="hidden" name="mesureIdAdversaire" value={randomUUID()} />

                    {videoAttendue ? (
                      <>
                        <p className="text-xs text-secondaire">
                          {textes.saisie.mesureDepuisVideo}
                        </p>
                        {/* La source ne se choisit pas : ce test SE MESURE en vidéo,
                            et la base refuse le chronométrage à la main (XI-03). */}
                        <input type="hidden" name="source" value="video_telephone" />
                        <MarquageVideo prefixe="" unite={atelier.unite} clubId={clubId} />
                      </>
                    ) : (
                      <>
                        <Champ
                          id={`valeur-${joueur.id}`}
                          libelle={`${textes.saisie.champValeur} (${atelier.unite})`}
                        >
                          <input
                            id={`valeur-${joueur.id}`}
                            name="valeur"
                            type="text"
                            inputMode="decimal"
                            required
                            className="champ"
                          />
                        </Champ>
                        <Champ id={`source-${joueur.id}`} libelle={textes.saisie.champSource}>
                          <select
                            id={`source-${joueur.id}`}
                            name="source"
                            className="champ"
                            defaultValue="saisie"
                          >
                            {SOURCES_PROPOSEES.map((source) => (
                              <option key={source} value={source}>
                                {libelleSource(source)}
                              </option>
                            ))}
                          </select>
                        </Champ>
                      </>
                    )}

                    <fieldset className="space-y-3 rounded-xl border border-secondaire/20 p-3">
                      <legend className="px-1 text-sm text-secondaire">
                        {textes.saisie.titreDuel}
                      </legend>
                      <p className="text-xs text-secondaire">{textes.saisie.duelAide}</p>
                      <Champ
                        id={`adversaire-${joueur.id}`}
                        libelle={textes.saisie.champAdversaire}
                      >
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
                      </Champ>
                      {videoAttendue ? (
                        <MarquageVideo
                          prefixe="Adversaire"
                          unite={atelier.unite}
                          clubId={clubId}
                        />
                      ) : (
                        <Champ
                          id={`valeur-adv-${joueur.id}`}
                          libelle={`${textes.saisie.champValeurAdversaire} (${atelier.unite})`}
                        >
                          <input
                            id={`valeur-adv-${joueur.id}`}
                            name="valeurAdversaire"
                            type="text"
                            inputMode="decimal"
                            className="champ"
                          />
                        </Champ>
                      )}
                    </fieldset>

                    <label className="flex items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        name="ecartee"
                        className="size-5 accent-incertain"
                      />
                      {textes.saisie.champTentativeEcartee}
                    </label>
                    <Champ id={`motif-${joueur.id}`} libelle={textes.saisie.champMotif}>
                      <input
                        id={`motif-${joueur.id}`}
                        name="motif"
                        type="text"
                        maxLength={200}
                        className="champ"
                      />
                    </Champ>

                    <BoutonEnvoi libelle={textes.saisie.enregistrer} dataTest="enregistrer-mesure" />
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
    <CadreEvaluations
      titre={textes.saisie.titre}
      sousTitre={sousTitre ?? textes.saisie.sousTitre}
    >
      {children}
    </CadreEvaluations>
  );
}

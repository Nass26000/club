import { Activity } from "@/components/Pictos";
import { BoutonCopier } from "@/components/BoutonCopier";
import { KpiInfo } from "@/components/KpiInfo";
import { accorder, formaterDate, libelleGroupe, libelleVersion } from "@/lib/affichage";
import { carteEnTexte, lignesDeLaCarte } from "@/lib/evaluation/carte";
import { listerDimensionsDuClub } from "@/lib/evaluation/depot";
import { lireResultatsDuJoueur, type ResultatJoueur } from "@/lib/evaluation/fiche";
import { couverture, profilParDimension, type LigneProfil } from "@/lib/evaluation/profil";
import { formaterMesure, formaterNombre, type LectureProgression } from "@/lib/metier";
import { textes } from "@/textes/fr";
import { TitrePanneau } from "@/components/TitrePanneau";

/** La couleur et le mot de chaque lecture de progression (2 × l'erreur type). */
const PROGRESSION: Record<LectureProgression, { classe: string; texte: string }> = {
  progres: { classe: "text-accent", texte: textes.rapport.progres },
  recul: { classe: "text-erreur", texte: textes.rapport.recul },
  incertain: { classe: "text-incertain", texte: textes.rapport.incertain },
};

/**
 * E12 individuel — les résultats d'un joueur sur sa fiche, et XI-02 — sa carte.
 *
 * Ce bloc ne décide de rien : ce qu'il affiche est ce que la base a laissé
 * passer. Un joueur n'y voit que ses mesures, et seulement une fois la journée
 * publiée.
 */
export async function ResultatsEvaluation({
  clubId,
  joueurId,
  nomJoueur,
  peutPartager,
}: {
  clubId: string;
  joueurId: string;
  nomJoueur: string;
  /**
   * La carte n'appartient qu'au joueur, et seulement s'il y a consenti.
   *
   * La matrice du PRD §2 est nette : « Partager sa carte de résultats :
   * Responsable = Non · Entraîneur = Non · Joueur = la sienne, s'il y
   * consent. » Un éducateur qui ouvre la fiche voit donc les résultats —
   * c'est son métier — mais pas le bouton qui met la carte dans un message.
   */
  peutPartager: boolean;
}) {
  let resultats: ResultatJoueur[] = [];
  let dimensions: string[] = [];
  let lisible = true;

  try {
    resultats = await lireResultatsDuJoueur(clubId, joueurId);
    dimensions = await listerDimensionsDuClub(clubId);
  } catch {
    // La migration du centre d'évaluation n'est pas jouée, ou la base refuse :
    // la fiche reste lisible, et l'état « non évalué » est juste de toute façon.
    lisible = false;
  }

  const mesures = resultats.filter((resultat) => Number.isFinite(resultat.valeur));
  const lignesCarte = lignesDeLaCarte(resultats);
  const profil = profilParDimension(dimensions, resultats);
  const vues = couverture(profil);
  // Un ⓘ par notion sur l'écran (D106) : posé sur le premier résultat qui la
  // montre, pas répété sur chaque test de la liste.
  const premiereMesure = resultats.findIndex((resultat) => Number.isFinite(resultat.valeur));
  const premierRang = resultats.findIndex((resultat) => resultat.rang !== null);
  const premiereLecture = resultats.findIndex((resultat) => resultat.progression !== null);

  return (
    <section className="panneau mb-4" data-test="section-resultats">
      <TitrePanneau icone={Activity}>{textes.fiche.titreResultats}</TitrePanneau>
      <p className="mt-1 text-xs text-secondaire">{textes.fiche.sousTitreResultats}</p>

      {profil.length === 0 ? null : (
        <section className="mt-4" data-test="profil-mesure">
          <h3 className="text-sm font-semibold text-texte">
            {textes.fiche.titreProfil}
            <KpiInfo id="evaluation.mesure" />
          </h3>
          <p className="mt-1 text-xs text-secondaire">
            {textes.fiche.profilAide} ·{" "}
            {accorder(
              vues.mesurees,
              textes.fiche.dimensionMesuree,
              textes.fiche.dimensionsMesurees
            )}{" "}
            {textes.fiche.mesureesSur} {formaterNombre(vues.total)}
          </p>

          <ul className="mt-3 space-y-2">
            {profil.map((ligne) => (
              <LigneDimension key={ligne.dimension} ligne={ligne} />
            ))}
          </ul>
        </section>
      )}

      {mesures.length === 0 ? (
        <>
          <p className="mt-3 text-lg text-secondaire" data-test="non-evalue">
            {textes.rapport.nonEvalue}
          </p>
          <p className="mt-1 text-xs text-secondaire">
            {lisible ? textes.rapport.nonEvalueAide : textes.erreurs.basePasAJour}
          </p>
        </>
      ) : (
        <ul className="mt-3 space-y-4">
          {resultats.map((resultat, index) => (
            <li
              key={`${resultat.journee.id}-${resultat.atelier.id}`}
              className="rounded-xl border border-secondaire/20 p-3"
              data-test="resultat-joueur"
            >
              <p className="text-sm font-semibold text-texte" data-test="nom-test">
                {resultat.atelier.protocoleNom}
              </p>
              <p className="mt-1 text-xs text-secondaire">
                {libelleVersion(resultat.atelier.protocoleVersion)} ·{" "}
                {libelleGroupe(resultat.atelier.groupe)} · {formaterDate(resultat.journee.date)}
              </p>

              {Number.isFinite(resultat.valeur) ? (
                <p className="mesure mt-2" data-test="valeur-mesure">
                  {formaterMesure(
                    resultat.valeur,
                    resultat.atelier.unite,
                    resultat.atelier.erreurType,
                    resultat.atelier.decimales
                  )}
                  {index === premiereMesure ? <KpiInfo id="evaluation.erreurType" /> : null}
                </p>
              ) : (
                <p className="mt-2 text-sm text-incertain" data-test="toutes-ecartees">
                  {textes.saisie.ecartee}
                </p>
              )}

              {resultat.atelier.erreurTypeMesuree ? null : (
                <p className="mt-1 text-xs text-incertain" data-test="erreur-type-estimee">
                  {textes.protocoles.erreurTypeEstimee}
                </p>
              )}

              {resultat.rang === null ? (
                <p className="mt-2 text-xs text-secondaire" data-test="rang-indisponible">
                  {textes.rapport.rangIndisponible}
                </p>
              ) : (
                <p className="mt-2 text-sm text-secondaire" data-test="rang">
                  {textes.rapport.rang}
                  {index === premierRang ? <KpiInfo id="evaluation.rang" /> : null}{" "}
                  {formaterNombre(resultat.rang.rang)}{" "}
                  {textes.rapport.sur} {formaterNombre(resultat.rang.effectif)}
                  {resultat.rang.exAequo ? ` · ${textes.rapport.exAequo}` : ""}
                </p>
              )}

              {resultat.progression === null ? (
                <p className="mt-2 text-xs text-secondaire" data-test="pas-de-progression">
                  {resultat.dateComparaison === null
                    ? textes.rapport.premiereMesure
                    : textes.protocoles.erreurTypeEstimeeAide}
                </p>
              ) : (
                <p
                  className={`mt-2 text-sm ${PROGRESSION[resultat.progression].classe}`}
                  data-test="progression"
                >
                  {PROGRESSION[resultat.progression].texte}
                  {index === premiereLecture ? <KpiInfo id="evaluation.lecture" /> : null}
                  {resultat.ecart === null
                    ? ""
                    : ` · ${formaterNombre(resultat.ecart, resultat.atelier.decimales)} ${
                        resultat.atelier.unite
                      }`}
                </p>
              )}
              {resultat.progression === "incertain" ? (
                <p className="mt-1 text-xs text-secondaire">{textes.rapport.incertainAide}</p>
              ) : null}

              {resultat.tentativesEcartees === 0 ? null : (
                <p className="mt-2 text-xs text-secondaire" data-test="tentatives-ecartees">
                  {formaterNombre(resultat.tentativesEcartees)} · {textes.saisie.ecartee}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {lignesCarte.length === 0 || !peutPartager ? null : (
        <div className="mt-5" data-test="carte-joueur">
          <h3 className="text-sm font-semibold text-texte">{textes.rapport.carte}</h3>
          <p className="mt-1 text-xs text-secondaire">{textes.rapport.carteAide}</p>
          <ul className="mt-2 space-y-1">
            {lignesCarte.map((ligne) => (
              <li key={ligne.intitule} className="text-sm text-texte" data-test="ligne-carte">
                {ligne.intitule} : {ligne.mesure}
              </li>
            ))}
          </ul>
          <BoutonCopier
            texteACopier={carteEnTexte(nomJoueur, lignesCarte)}
            libelle={textes.rapport.partager}
          />
        </div>
      )}
    </section>
  );
}

/**
 * Une dimension du profil : la mesure la plus récente, ou « non évalué ».
 *
 * Pas de barre de progression, pas de jauge : il faudrait une échelle, donc
 * un maximum, donc une note. On écrit la mesure, son unité et sa marge — et
 * quand il n'y a rien, on l'écrit aussi, en gris.
 */
function LigneDimension({ ligne }: { ligne: LigneProfil }) {
  return (
    <li
      className="flex items-baseline justify-between gap-3 rounded-xl border border-secondaire/20 px-3 py-2"
      data-test="ligne-dimension"
    >
      <span className="min-w-0">
        <span className="block truncate text-sm text-texte" data-test="nom-dimension">
          {ligne.dimension}
        </span>
        {/* La sous-ligne passe à la ligne plutôt que d'être coupée :
            « 24 févri… » ne renseigne personne. */}
        {ligne.mesure === null ? null : (
          <span className="block text-xs text-secondaire">
            {ligne.mesure.testNom} · {formaterDate(ligne.mesure.date)}
            {ligne.mesure.erreurTypeMesuree
              ? ""
              : ` · ${textes.protocoles.erreurTypeEstimee}`}
          </span>
        )}
      </span>

      {ligne.mesure === null ? (
        <span className="shrink-0 text-sm text-secondaire" data-test="dimension-non-evaluee">
          {textes.rapport.nonEvalue}
        </span>
      ) : (
        <span className="mesure shrink-0 text-lg" data-test="dimension-mesuree">
          {formaterMesure(
            ligne.mesure.valeur,
            ligne.mesure.unite,
            ligne.mesure.erreurType,
            ligne.mesure.decimales
          )}
        </span>
      )}
    </li>
  );
}

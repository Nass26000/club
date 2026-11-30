import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BoutonEnvoi } from "@/components/entrainement/BoutonEnvoi";
import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { estStaff } from "@/lib/exercices/types";
import { creerUnExercice } from "@/lib/exercices/actions";
import { BORNES_EXERCICE, CATEGORIES, INTENSITES } from "@/lib/exercices/types";
import { messageErreurBase } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreNouvelExercice };
export const dynamic = "force-dynamic";

const T = textes.exercices;

/** Créer un exercice (D75) : il ira dans « Mes exercices ». Staff seulement. */
export default async function PageNouvelExercice({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string }>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const { clubId, contexte } = await lireClubActif();
  if (clubId === null) redirect("/accueil");
  if (!estStaff(contexte.active?.role)) redirect("/entrainement");
  const { erreur } = await searchParams;

  return (
    <CadreEcran>
      <EnTeteModule
        module={T.nouveauTitre}
        sousTitre={T.nouveauSousTitre}
        retour={{ libelle: T.retourExercices, href: "/entrainement/exercices" }}
      />

      {estCodeErreurBase(erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(erreur)}
        </p>
      ) : null}

      <form
        action={creerUnExercice}
        className="panneau space-y-4"
        data-test="formulaire-exercice"
      >
        <div>
          <label className="etiquette" htmlFor="titre">
            {T.champTitre}
          </label>
          <input
            id="titre"
            name="titre"
            className="champ"
            required
            maxLength={BORNES_EXERCICE.titre}
            data-test="champ-titre"
          />
        </div>

        <div>
          <label className="etiquette" htmlFor="categorie">
            {T.champCategorie}
          </label>
          <select
            id="categorie"
            name="categorie"
            className="champ"
            defaultValue="tactique"
            data-test="champ-categorie"
          >
            {CATEGORIES.map((categorie) => (
              <option key={categorie} value={categorie}>
                {T.categories[categorie]}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="etiquette" htmlFor="dureeMin">
              {T.champDuree}
            </label>
            <input
              id="dureeMin"
              name="dureeMin"
              type="number"
              inputMode="numeric"
              className="champ px-3"
              required
              min={BORNES_EXERCICE.dureeMin}
              max={BORNES_EXERCICE.dureeMax}
              defaultValue={15}
              data-test="champ-duree"
            />
          </div>
          <div>
            <label className="etiquette" htmlFor="joueursMin">
              {T.champJoueursMin}
            </label>
            <input
              id="joueursMin"
              name="joueursMin"
              type="number"
              inputMode="numeric"
              className="champ px-3"
              required
              min={BORNES_EXERCICE.joueursMin}
              max={BORNES_EXERCICE.joueursMax}
              defaultValue={8}
              data-test="champ-joueurs-min"
            />
          </div>
          <div>
            <label className="etiquette" htmlFor="joueursMax">
              {T.champJoueursMax}
            </label>
            <input
              id="joueursMax"
              name="joueursMax"
              type="number"
              inputMode="numeric"
              className="champ px-3"
              required
              min={BORNES_EXERCICE.joueursMin}
              max={BORNES_EXERCICE.joueursMax}
              defaultValue={20}
              data-test="champ-joueurs-max"
            />
          </div>
        </div>

        <fieldset>
          <legend className="etiquette">{T.champIntensite}</legend>
          <div className="grid grid-cols-3 gap-2">
            {INTENSITES.map((niveau) => (
              <label key={niveau} className="bouton-reglage cursor-pointer">
                <input
                  type="radio"
                  name="intensite"
                  value={niveau}
                  defaultChecked={niveau === "moyenne"}
                  className="sr-only"
                  data-test={`champ-intensite-${niveau}`}
                />
                {T.intensites[niveau]}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label className="etiquette" htmlFor="objectif">
            {T.champObjectif} <span className="text-xs">({T.facultatif})</span>
          </label>
          <input
            id="objectif"
            name="objectif"
            className="champ"
            maxLength={BORNES_EXERCICE.objectif}
            data-test="champ-objectif"
          />
        </div>

        <div>
          <label className="etiquette" htmlFor="deroulement">
            {T.champDeroulement}
          </label>
          <textarea
            id="deroulement"
            name="deroulement"
            className="champ"
            rows={5}
            required
            maxLength={BORNES_EXERCICE.deroulement}
            data-test="champ-deroulement"
          />
        </div>

        <div>
          <label className="etiquette" htmlFor="consignes">
            {T.champConsignes} <span className="text-xs">({T.facultatif})</span>
          </label>
          <textarea
            id="consignes"
            name="consignes"
            className="champ"
            rows={3}
            maxLength={BORNES_EXERCICE.consignes}
            data-test="champ-consignes"
          />
        </div>

        <div>
          <label className="etiquette" htmlFor="materiel">
            {T.champMateriel} <span className="text-xs">({T.facultatif})</span>
          </label>
          <input
            id="materiel"
            name="materiel"
            className="champ"
            maxLength={BORNES_EXERCICE.materiel}
            data-test="champ-materiel"
          />
        </div>

        <BoutonEnvoi
          libelle={T.enregistrer}
          libelleEnCours={T.enregistrement}
          dataTest="enregistrer-exercice"
        />
      </form>
    </CadreEcran>
  );
}

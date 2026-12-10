import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Champ } from "@/components/Champ";
import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { ErreurDeLAdresse } from "@/components/MessagesEtat";
import { BoutonEnvoi } from "@/components/entrainement/BoutonEnvoi";
import { estStaff } from "@/lib/club/roles";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import { creerUnExercice } from "@/lib/exercices/actions";
import { BORNES_EXERCICE, CATEGORIES, INTENSITES } from "@/lib/exercices/types";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreNouvelExercice };
export const dynamic = "force-dynamic";

const T = textes.exercices;

/** « (facultatif) », en petit, après l'étiquette d'un champ qu'on peut laisser vide. */
function Facultatif({ libelle }: { libelle: string }) {
  return (
    <>
      {libelle} <span className="text-xs">({T.facultatif})</span>
    </>
  );
}

/** Créer un exercice (D75) : il ira dans « Mes exercices ». Staff seulement. */
export default async function PageNouvelExercice({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string }>;
}) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("entrainement", { suite: "/entrainement/exercices/nouveau" });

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

      <ErreurDeLAdresse code={erreur} />

      <form
        action={creerUnExercice}
        className="panneau space-y-4"
        data-test="formulaire-exercice"
      >
        <Champ id="titre" libelle={T.champTitre}>
          <input
            id="titre"
            name="titre"
            className="champ"
            required
            maxLength={BORNES_EXERCICE.titre}
            data-test="champ-titre"
          />
        </Champ>

        <Champ id="categorie" libelle={T.champCategorie}>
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
        </Champ>

        <div className="grid grid-cols-3 gap-3">
          <Champ id="dureeMin" libelle={T.champDuree}>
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
          </Champ>
          <Champ id="joueursMin" libelle={T.champJoueursMin}>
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
          </Champ>
          <Champ id="joueursMax" libelle={T.champJoueursMax}>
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
          </Champ>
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

        <Champ id="objectif" libelle={<Facultatif libelle={T.champObjectif} />}>
          <input
            id="objectif"
            name="objectif"
            className="champ"
            maxLength={BORNES_EXERCICE.objectif}
            data-test="champ-objectif"
          />
        </Champ>

        <Champ id="deroulement" libelle={T.champDeroulement}>
          <textarea
            id="deroulement"
            name="deroulement"
            className="champ"
            rows={5}
            required
            maxLength={BORNES_EXERCICE.deroulement}
            data-test="champ-deroulement"
          />
        </Champ>

        <Champ id="consignes" libelle={<Facultatif libelle={T.champConsignes} />}>
          <textarea
            id="consignes"
            name="consignes"
            className="champ"
            rows={3}
            maxLength={BORNES_EXERCICE.consignes}
            data-test="champ-consignes"
          />
        </Champ>

        <Champ id="materiel" libelle={<Facultatif libelle={T.champMateriel} />}>
          <input
            id="materiel"
            name="materiel"
            className="champ"
            maxLength={BORNES_EXERCICE.materiel}
            data-test="champ-materiel"
          />
        </Champ>

        <BoutonEnvoi
          libelle={T.enregistrer}
          libelleEnCours={T.enregistrement}
          dataTest="enregistrer-exercice"
        />
      </form>
    </CadreEcran>
  );
}

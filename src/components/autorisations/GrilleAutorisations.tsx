"use client";

import { startTransition, useOptimistic, useState } from "react";

import { BulleInfo } from "@/components/BulleInfo";
import { IconeModule } from "@/components/IconeModule";
import { Lock } from "@/components/Pictos";
import { basculerModule } from "@/lib/modules/actions";
import {
  cleFermeture,
  COLONNES,
  type CleIconeModule,
  type Colonne,
  type EtatCase,
} from "@/lib/modules/registre";
import { textes } from "@/textes/fr";

const A = textes.autorisations;

/** Une ligne de la grille : un module du registre, et l'état de ses trois cases. */
export type LigneGrille = {
  id: string;
  libelle: string;
  icone: CleIconeModule;
  cases: { colonne: Colonne; etat: EtatCase; raison: string | null }[];
};

type Geste = { cle: string; ouvert: boolean };

/**
 * La grille Autorisations (D103, D104). Chaque case modifiable est une case à
 * cocher de 44 px qui s'enregistre seule : elle change tout de suite à
 * l'écran (`useOptimistic`), puis `basculerModule` l'écrit ; en cas de refus,
 * elle revient d'elle-même à son état et un message le dit (zone `aria-live`).
 * La page se recharge après un succès (l'action revalide), et les cases
 * viennent alors de la base.
 *
 * `fermes` : les cases décochées (`cleFermeture(module, colonne)`).
 * `lectureSeule` : la migration 0025 n'est pas jouée, rien ne s'enregistre.
 */
export function GrilleAutorisations({
  lignes,
  fermes,
  lectureSeule,
}: {
  lignes: readonly LigneGrille[];
  fermes: readonly string[];
  lectureSeule: boolean;
}) {
  const [affichees, appliquer] = useOptimistic(
    new Set(fermes) as ReadonlySet<string>,
    (actuelles: ReadonlySet<string>, geste: Geste) => {
      const suivantes = new Set(actuelles);
      if (geste.ouvert) suivantes.delete(geste.cle);
      else suivantes.add(geste.cle);
      return suivantes;
    }
  );
  const [statut, setStatut] = useState<{ texte: string; erreur: boolean } | null>(null);

  function basculer(module: string, colonne: Colonne, ouvert: boolean) {
    const cle = cleFermeture(module, colonne);
    setStatut(null);
    startTransition(async () => {
      appliquer({ cle, ouvert });
      let reponse: Awaited<ReturnType<typeof basculerModule>>;
      try {
        reponse = await basculerModule(module, colonne, ouvert);
      } catch {
        reponse = { ok: false, message: A.erreur };
      }
      // Après un `await`, une mise à jour doit être remise dans une transition.
      startTransition(() =>
        setStatut(
          reponse.ok
            ? { texte: A.enregistre, erreur: false }
            : { texte: reponse.message, erreur: true }
        )
      );
    });
  }

  return (
    <section className="panneau px-3 py-4" data-test="grille-autorisations">
      <p
        className="mb-3 flex items-center gap-2 px-1 text-sm text-texte/85"
        data-test="note-responsable"
      >
        <Lock className="size-4 shrink-0 text-accent" aria-hidden="true" />
        {A.noteResponsable}
      </p>

      <table className="grille-autorisations w-full table-fixed border-collapse text-sm">
        <caption className="sr-only">{A.titre}</caption>
        <thead>
          <tr>
            <th
              scope="col"
              className="px-1 pb-2 text-left text-xs font-semibold text-secondaire"
            >
              {A.colonneModule}
            </th>
            {COLONNES.map((colonne) => (
              <th
                key={colonne}
                scope="col"
                className="w-14 pb-2 text-center text-[0.7rem] font-semibold text-secondaire"
              >
                {A.colonnes[colonne]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => (
            <tr
              key={ligne.id}
              className="border-t border-texte/10"
              data-test={`ligne-${ligne.id}`}
            >
              <th scope="row" className="px-1 py-1.5 text-left font-normal">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="tuile-titre size-7 max-[379px]:hidden" aria-hidden="true">
                    <IconeModule cle={ligne.icone} className="size-4" weight="fill" />
                  </span>
                  <span className="min-w-0 text-texte">{ligne.libelle}</span>
                </span>
              </th>
              {ligne.cases.map((laCase) => (
                <td key={laCase.colonne} className="text-center">
                  <Case
                    ligne={ligne}
                    colonne={laCase.colonne}
                    etat={laCase.etat}
                    raison={laCase.raison}
                    ouvert={!affichees.has(cleFermeture(ligne.id, laCase.colonne))}
                    lectureSeule={lectureSeule}
                    surChangement={(ouvert) => basculer(ligne.id, laCase.colonne, ouvert)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-4 space-y-1 px-1 text-xs text-secondaire">
        {COLONNES.map((colonne) => (
          <div key={colonne} className="flex gap-1.5">
            <dt className="font-semibold text-texte/85">{A.colonnes[colonne]}</dt>
            <dd>{A.colonnesAide[colonne]}</dd>
          </div>
        ))}
      </dl>

      <p
        role="status"
        aria-live="polite"
        className={`mt-3 min-h-5 px-1 text-sm ${statut?.erreur === true ? "text-erreur" : "text-accent"}`}
        data-test="autorisations-statut"
      >
        {statut?.texte ?? ""}
      </p>
    </section>
  );
}

/**
 * Une case de la grille :
 *  - modifiable : une case à cocher (zone de 44 px), cochée = module ouvert ;
 *  - `toujours` / `jamais` : grisée, avec un cadenas qui donne la raison ;
 *  - sans objet (le module n'existe pas dans cet espace) : un tiret.
 */
function Case({
  ligne,
  colonne,
  etat,
  raison,
  ouvert,
  lectureSeule,
  surChangement,
}: {
  ligne: LigneGrille;
  colonne: Colonne;
  etat: EtatCase;
  raison: string | null;
  ouvert: boolean;
  lectureSeule: boolean;
  surChangement: (ouvert: boolean) => void;
}) {
  const nom = `${ligne.libelle} ${A.pour} ${A.colonnes[colonne]}`;
  const repere = `case-${ligne.id}-${colonne}`;

  if (etat === "sans-objet") {
    return (
      <span className="text-secondaire" data-test={repere} data-etat="sans-objet">
        <span aria-hidden="true">—</span>
        <span className="sr-only">{`${nom} : ${A.sansObjet}`}</span>
      </span>
    );
  }

  if (etat === "toujours" || etat === "jamais") {
    const coche = etat === "toujours";
    return (
      <span className="inline-flex items-center justify-center gap-0.5">
        <input
          type="checkbox"
          className="case-autorisation"
          checked={coche}
          disabled
          readOnly
          aria-label={`${nom} : ${coche ? A.ouvert : A.ferme}`}
          data-test={repere}
          data-etat={etat}
        />
        <BulleInfo
          titre={nom}
          etiquette={`${nom} : ${raison ?? ""}`}
          icone={Lock}
          test={`cadenas-${ligne.id}-${colonne}`}
        >
          {raison ?? ""}
        </BulleInfo>
      </span>
    );
  }

  return (
    <label className="case-autorisation-zone" data-etat={ouvert ? "ouvert" : "ferme"}>
      <input
        type="checkbox"
        className="case-autorisation"
        checked={ouvert}
        disabled={lectureSeule}
        onChange={(evenement) => surChangement(evenement.currentTarget.checked)}
        aria-label={nom}
        data-test={repere}
        data-etat="modifiable"
      />
    </label>
  );
}

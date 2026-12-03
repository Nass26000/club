import { difference, formaterDifference } from "@/lib/classement/calculs";
import type { LigneClassement } from "@/lib/classement/types";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

const C = textes.classement.colonnes;

/** Les colonnes chiffrées, dans l'ordre de la FFF. */
const CHIFFRES = [
  { cle: "points", titre: C.points },
  { cle: "joues", titre: C.joues },
  { cle: "gagnes", titre: C.gagnes },
  { cle: "nuls", titre: C.nuls },
  { cle: "perdus", titre: C.perdus },
  { cle: "butsPour", titre: C.butsPour },
  { cle: "butsContre", titre: C.butsContre },
] as const;

/**
 * Le tableau du classement (D85). La ligne du club est en vert. Sur un écran
 * étroit, le tableau défile de côté ; la place et le nom restent lisibles.
 */
export function TableauClassement({ lignes }: { lignes: readonly LigneClassement[] }) {
  return (
    <div className="-mx-1 overflow-x-auto" data-test="tableau-classement">
      <table className="w-full min-w-[30rem] border-separate border-spacing-y-1 text-xs">
        <thead>
          <tr className="text-secondaire">
            <th scope="col" className="px-1 py-1 text-left font-medium">
              <abbr title={C.place.long} className="no-underline">
                {C.place.court}
              </abbr>
            </th>
            <th scope="col" className="px-1 py-1 text-left font-medium">
              {C.equipe.court}
            </th>
            {CHIFFRES.map((colonne) => (
              <th key={colonne.cle} scope="col" className="px-1 py-1 text-right font-medium">
                <abbr title={colonne.titre.long} className="no-underline">
                  {colonne.titre.court}
                </abbr>
              </th>
            ))}
            <th scope="col" className="px-1 py-1 text-right font-medium">
              <abbr title={C.difference.long} className="no-underline">
                {C.difference.court}
              </abbr>
            </th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => (
            <tr
              key={`${ligne.place}-${ligne.equipe}`}
              className={
                ligne.estNous
                  ? "bg-accent/15 font-semibold text-texte"
                  : "text-texte/90"
              }
              data-test={ligne.estNous ? "ligne-nous" : "ligne-classement"}
            >
              <td className="rounded-l-lg px-1 py-2 tabular-nums">{formaterNombre(ligne.place)}</td>
              <td className="max-w-[9rem] truncate px-1 py-2">
                {ligne.equipe}
                {ligne.estNous ? <span className="sr-only"> · {textes.classement.nous}</span> : null}
              </td>
              {CHIFFRES.map((colonne) => (
                <td
                  key={colonne.cle}
                  className={`px-1 py-2 text-right tabular-nums${colonne.cle === "points" ? " font-bold text-accent" : ""}`}
                >
                  {formaterNombre(ligne[colonne.cle])}
                </td>
              ))}
              <td className="rounded-r-lg px-1 py-2 text-right tabular-nums">
                {formaterDifference(difference(ligne))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

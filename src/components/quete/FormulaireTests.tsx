import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { BORNES_TESTS } from "@/lib/quete/regles";
import { TESTS_ENTREE } from "@/lib/quete/types";
import { textes } from "@/textes/fr";

const T = textes.quete;

/** Les six tests d'entrée (§08) : une valeur chacun, bornée comme la base (0013). */
export function FormulaireTests({
  action,
  identifiant,
  libelle,
  dataTest,
}: {
  action: (formulaire: FormData) => Promise<void>;
  identifiant: string;
  libelle: string;
  dataTest: string;
}) {
  return (
    <form action={action} className="mt-4 space-y-3" data-test="formulaire-tests">
      <input type="hidden" name="id" value={identifiant} />
      <input type="hidden" name="mode" value="test" />
      {TESTS_ENTREE.map((test) => {
        const [min, max] = BORNES_TESTS[test];
        return (
          <label key={test} className="verre block p-3">
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-semibold text-texte">{T.tests[test]}</span>
              <span className="text-xs text-secondaire">{T.unitesTests[test]}</span>
            </span>
            <span className="mt-1 block text-xs text-texte/75">{T.protocolesTests[test]}</span>
            <input
              type="number"
              name={test}
              inputMode="numeric"
              min={min}
              max={max}
              step={1}
              required
              className="champ mt-2"
              data-test={`test-${test}`}
            />
          </label>
        );
      })}
      <BoutonEnvoi
        libelle={libelle}
        libelleEnCours={T.departCalculEnCours}
        dataTest={dataTest}
      />
    </form>
  );
}

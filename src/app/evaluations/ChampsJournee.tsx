import { Champ } from "@/components/Champ";
import { libelleTypeJournee } from "@/lib/affichage";
import { TYPES_JOURNEE, type Journee } from "@/lib/evaluation/types";
import { textes } from "@/textes/fr";

/**
 * Les champs d'une journée d'évaluation (E09), communs à la création et à la
 * modification. Sans journée, ils sont vides et le type proposé est « retest ».
 */
export function ChampsJournee({ journee }: { journee?: Journee }) {
  return (
    <>
      <Champ id="libelle" libelle={textes.journees.champLibelle}>
        <input
          id="libelle"
          name="libelle"
          type="text"
          required
          maxLength={80}
          className="champ"
          defaultValue={journee?.libelle}
        />
      </Champ>

      <Champ id="date" libelle={textes.journees.champDate}>
        <input
          id="date"
          name="date"
          type="date"
          required
          className="champ"
          defaultValue={journee?.date}
        />
      </Champ>

      <Champ id="type" libelle={textes.journees.champType}>
        <select id="type" name="type" className="champ" defaultValue={journee?.type ?? "retest"}>
          {TYPES_JOURNEE.map((type) => (
            <option key={type} value={type}>
              {libelleTypeJournee(type)}
            </option>
          ))}
        </select>
      </Champ>

      <Champ id="lieu" libelle={textes.journees.champLieu}>
        <input
          id="lieu"
          name="lieu"
          type="text"
          maxLength={120}
          className="champ"
          defaultValue={journee?.lieu ?? ""}
        />
      </Champ>

      <Champ id="conditions" libelle={textes.journees.champConditions}>
        <textarea
          id="conditions"
          name="conditions"
          rows={3}
          maxLength={500}
          className="champ"
          defaultValue={journee?.conditions ?? ""}
        />
      </Champ>
    </>
  );
}

import type { TestSuivi } from "@/lib/evolution/types";
import { formaterMesure, formaterNombre, type LectureProgression } from "@/lib/metier";
import { textes } from "@/textes/fr";

/** La couleur et le mot de chaque lecture (2 × l'erreur type), comme sur la fiche. */
export const LECTURE: Record<LectureProgression, { classe: string; texte: string }> = {
  progres: { classe: "text-accent", texte: textes.rapport.progres },
  recul: { classe: "text-erreur", texte: textes.rapport.recul },
  incertain: { classe: "text-incertain", texte: textes.rapport.incertain },
};

/** « 1er », « 3e ». */
export function ordinal(rang: number): string {
  return rang === 1 ? textes.evolution.rangPremier : `${formaterNombre(rang)}${textes.evolution.rangSuffixe}`;
}

/** « 3e sur 24 », « 9e sur 24 · ex aequo ». */
export function libelleRang(rang: NonNullable<TestSuivi["rang"]>): string {
  const base = `${ordinal(rang.rang)} ${textes.evolution.sur} ${formaterNombre(rang.effectif)}`;
  return rang.exAequo ? `${base} · ${textes.evolution.exAequo}` : base;
}

/** La dernière mesure d'un test, avec unité et marge. */
export function derniereMesure(test: TestSuivi): string {
  const derniere = test.mesures.at(-1);
  if (derniere === undefined) return textes.rapport.nonEvalue;
  return formaterMesure(derniere.valeur, test.unite, test.erreurType, test.decimales);
}

/** La lecture de la dernière mesure : « Progrès · −0,12 s », ou rien de déclaré. */
export function Lecture({
  lecture,
  ecart,
  test,
  premiere,
}: {
  lecture: LectureProgression | null;
  ecart: number | null;
  test: Pick<TestSuivi, "unite" | "decimales" | "erreurTypeMesuree">;
  premiere: boolean;
}) {
  if (lecture === null) {
    return (
      <span className="text-xs text-secondaire" data-test="lecture-absente">
        {premiere || test.erreurTypeMesuree
          ? textes.evolution.premiereMesure
          : textes.evolution.sansLecture}
      </span>
    );
  }
  const signe = ecart !== null && ecart > 0 ? "+" : "";
  return (
    <span className={`text-sm font-semibold ${LECTURE[lecture].classe}`} data-test="lecture">
      {LECTURE[lecture].texte}
      {ecart === null
        ? ""
        : ` · ${signe}${formaterNombre(ecart, test.decimales)} ${test.unite}`}
    </span>
  );
}

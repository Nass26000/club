/**
 * L'estimation des kcal d'un repas à partir de sa photo (D84, réponse de
 * Nassim à la question 27 : « oui, on branche »).
 *
 * La photo, réduite et ré-encodée dans le téléphone (donc sans ses données de
 * position), passe par le serveur de l'application, part chez Anthropic (hors
 * Union européenne), et n'est JAMAIS GARDÉE PAR L'APPLICATION : ni dans la base,
 * ni dans le stockage, ni dans un journal (Anthropic la traite selon ses propres
 * conditions, à citer dans la notice de confidentialité). Seul le résultat revient : un total de kcal et
 * un court libellé, que le joueur corrige avant d'enregistrer son repas.
 *
 * La clé (`ANTHROPIC_API_KEY`) est dans `.env.local`, jamais dans le code.
 * Sans clé, l'estimation n'est pas proposée et la saisie à la main reste.
 */

import Anthropic from "@anthropic-ai/sdk";

import { BORNES_SANTE, LIBELLE_MAX } from "./types";

/** Ce que l'IA rend, relu et borné. */
export type EstimationBrute = { kcal: number; libelle: string };

/** L'appel à l'IA, remplaçable dans les tests (aucun appel réseau en test). */
export type Estimateur = (jpegBase64: string) => Promise<EstimationBrute | null>;

/** Une photo de 1 024 px en JPEG pèse 100 à 400 ko : au-delà, on refuse. */
export const TAILLE_MAX_BASE64 = 900_000;

/** Le modèle d'Anthropic employé, et l'effort demandé (faible : une estimation rapide). */
export const MODELE_ESTIMATION = "claude-opus-5-5";

/** L'estimation est-elle branchée sur ce serveur (clé présente) ? */
export function estimationBranchee(): boolean {
  return (process.env.ANTHROPIC_API_KEY ?? "").trim() !== "";
}

/**
 * Dans la MAQUETTE, jamais en production : elle est ouverte sans connexion,
 * son état est partagé entre visiteurs (l'accord de l'un vaudrait pour
 * l'autre) et son compteur, en mémoire, ne borne pas le coût sur plusieurs
 * serveurs. Elle sert à essayer en local, comme le remplissage d'essai.
 */
export function estimationDansLaMaquette(): boolean {
  return estimationBranchee() && process.env.NODE_ENV !== "production";
}

/**
 * La photo reçue du téléphone : une chaîne base64, pas trop lourde, qui est
 * bien un JPEG (il commence par les octets FF D8 FF). `null` sinon.
 */
export function lireImageJpeg(brut: unknown): string | null {
  if (typeof brut !== "string") return null;
  if (brut.length === 0 || brut.length > TAILLE_MAX_BASE64) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(brut)) return null;
  const debut = Buffer.from(brut.slice(0, 8), "base64");
  return debut[0] === 0xff && debut[1] === 0xd8 && debut[2] === 0xff ? brut : null;
}

/**
 * La réponse de l'IA, relue : jamais crue sur parole. Une photo sans repas
 * (`lisible: false`), des kcal hors bornes ou une réponse mal formée donnent
 * `null`.
 */
export function lireReponse(texte: string): EstimationBrute | null {
  let valeur: unknown;
  try {
    valeur = JSON.parse(texte);
  } catch {
    return null;
  }
  if (typeof valeur !== "object" || valeur === null) return null;
  const { lisible, kcal, libelle } = valeur as Record<string, unknown>;
  if (lisible !== true || typeof kcal !== "number" || !Number.isFinite(kcal)) return null;
  const [min, max] = BORNES_SANTE.kcal;
  const arrondi = Math.round(kcal);
  if (arrondi <= min || arrondi > max) return null;
  const texteLibelle = typeof libelle === "string" ? libelle.trim().replace(/\s+/g, " ").slice(0, LIBELLE_MAX) : "";
  return { kcal: arrondi, libelle: texteLibelle };
}

const CONSIGNE = [
  "Tu estimes l'énergie d'un repas à partir d'une photo, pour le suivi personnel d'un footballeur amateur.",
  "Repère les aliments visibles et leurs quantités approximatives, puis estime le total des kilocalories de ce qui est servi.",
  "Si la photo ne montre pas de nourriture, ou si elle est trop floue ou trop sombre pour estimer, réponds lisible = false et kcal = 0.",
  "Le libellé : les aliments principaux, en français, 60 caractères au plus, sans phrase (ex. : « riz, poulet, haricots verts »).",
  "Ne déduis rien sur la personne : seulement le repas.",
].join("\n");

const FORMAT = {
  type: "json_schema" as const,
  schema: {
    type: "object",
    properties: {
      lisible: { type: "boolean" },
      libelle: { type: "string" },
      kcal: { type: "integer" },
    },
    required: ["lisible", "libelle", "kcal"],
    additionalProperties: false,
  },
};

/**
 * L'appel réel à Anthropic. Une seule tentative de plus en cas de coupure,
 * 30 secondes au plus : le joueur attend devant son téléphone.
 */
export const estimateurAnthropic: Estimateur = async (jpegBase64) => {
  const client = new Anthropic({ timeout: 30_000, maxRetries: 1 });
  const reponse = await client.messages.create({
    model: MODELE_ESTIMATION,
    max_tokens: 4000,
    system: CONSIGNE,
    output_config: { effort: "low", format: FORMAT },
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: jpegBase64 } },
          { type: "text", text: "Estime les kcal de ce repas." },
        ],
      },
    ],
  });
  if (reponse.stop_reason !== "end_turn") return null;
  const bloc = reponse.content.find((element) => element.type === "text");
  return bloc === undefined ? null : lireReponse(bloc.text);
};

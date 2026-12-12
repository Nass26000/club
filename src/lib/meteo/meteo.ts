/**
 * La météo de l'accueil (D109, demandée par Nassim) : la température du
 * moment et les prévisions sur 3 jours à la ville du club, comme l'app Météo
 * de l'iPhone.
 *
 * Source : Open-Meteo (service européen, sans clé). Les demandes partent du
 * serveur et ne contiennent que le nom de la ville du club, puis ses
 * coordonnées : aucune donnée d'une personne, aucune adresse IP de joueur.
 * Réponses gardées en cache (1 h pour les prévisions, 7 jours pour la ville).
 *
 * Rien ici n'est une mesure d'un joueur ni un score : c'est le temps qu'il fait.
 */

import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { ajouterJours } from "@/lib/quete/jours";

export type Condition =
  | "soleil"
  | "eclaircies"
  | "nuages"
  | "brouillard"
  | "bruine"
  | "pluie"
  | "neige"
  | "orage";

export type JourMeteo = {
  /** AAAA-MM-JJ, heure de Paris. */
  date: string;
  condition: Condition;
  min: number;
  max: number;
};

export type Meteo = {
  ville: string;
  maintenant: { temperature: number; condition: Condition };
  jours: JourMeteo[];
};

export type ResultatMeteo =
  | { etat: "ok"; meteo: Meteo }
  | { etat: "sans-ville" }
  | { etat: "indisponible" };

/** Les codes météo de l'OMM (WMO), regroupés comme sur l'iPhone. */
export function conditionDuCode(code: number): Condition {
  if (code === 0) return "soleil";
  if (code === 1 || code === 2) return "eclaircies";
  if (code === 3) return "nuages";
  if (code === 45 || code === 48) return "brouillard";
  if (code >= 51 && code <= 57) return "bruine";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "pluie";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "neige";
  if (code >= 95 && code <= 99) return "orage";
  return "nuages";
}

type ReponsePrevisions = {
  current?: { temperature_2m?: number; weather_code?: number };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
  };
};

/** Lit la réponse d'Open-Meteo ; `null` si elle est incomplète. Températures arrondies au degré. */
export function meteoDepuisReponse(ville: string, reponse: ReponsePrevisions): Meteo | null {
  const actuel = reponse.current;
  const jours = reponse.daily;
  if (
    actuel?.temperature_2m === undefined ||
    actuel.weather_code === undefined ||
    jours?.time === undefined ||
    jours.weather_code === undefined ||
    jours.temperature_2m_max === undefined ||
    jours.temperature_2m_min === undefined
  ) {
    return null;
  }
  const liste: JourMeteo[] = [];
  for (let i = 0; i < Math.min(3, jours.time.length); i += 1) {
    const code = jours.weather_code[i];
    const max = jours.temperature_2m_max[i];
    const min = jours.temperature_2m_min[i];
    const date = jours.time[i];
    if (code === undefined || max === undefined || min === undefined || date === undefined) return null;
    liste.push({ date, condition: conditionDuCode(code), min: Math.round(min), max: Math.round(max) });
  }
  if (liste.length < 3) return null;
  return {
    ville,
    maintenant: {
      temperature: Math.round(actuel.temperature_2m),
      condition: conditionDuCode(actuel.weather_code),
    },
    jours: liste,
  };
}

const DELAI_MS = 4000;

async function lireJson(adresse: string, secondes: number): Promise<unknown> {
  const reponse = await fetch(adresse, {
    next: { revalidate: secondes },
    signal: AbortSignal.timeout(DELAI_MS),
  });
  if (!reponse.ok) throw new Error(`Open-Meteo ${reponse.status}`);
  return reponse.json();
}

/** La météo de la ville du club. Ne lève jamais : en cas de souci, « indisponible ». */
export async function meteoDeLaVille(villeBrute: string | null | undefined): Promise<ResultatMeteo> {
  const ville = (villeBrute ?? "").trim();
  if (ville === "") return { etat: "sans-ville" };
  try {
    const lieu = (await lireJson(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(ville)}&count=1&language=fr&format=json`,
      7 * 24 * 3600
    )) as { results?: { latitude: number; longitude: number; name: string }[] };
    const trouve = lieu.results?.[0];
    if (trouve === undefined) return { etat: "indisponible" };
    const aujourdhui = aujourdhuiAParis();
    const previsions = (await lireJson(
      `https://api.open-meteo.com/v1/forecast?latitude=${trouve.latitude}&longitude=${trouve.longitude}` +
        "&current=temperature_2m,weather_code" +
        "&daily=weather_code,temperature_2m_max,temperature_2m_min" +
        // Les dates dans l'adresse : elle change chaque jour, et le cache ne peut
        // pas resservir les prévisions d'hier sous « Aujourd'hui ».
        `&timezone=Europe%2FParis&start_date=${aujourdhui}&end_date=${ajouterJours(aujourdhui, 2)}`,
      3600
    )) as ReponsePrevisions;
    const meteo = meteoDepuisReponse(trouve.name, previsions);
    return meteo === null ? { etat: "indisponible" } : { etat: "ok", meteo };
  } catch {
    return { etat: "indisponible" };
  }
}

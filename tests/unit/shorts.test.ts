import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  DUREE_MAX_S,
  extensionDuType,
  lienDuShort,
  POIDS_MAX,
  shortDemande,
  typeDeLaVideo,
  verifierVideo,
} from "@/lib/shorts/regles";

/** Les Shorts du club (D89) : les règles d'envoi et le lien de partage. */

const CLUB = "aaaaaaaa-0000-0000-0000-000000000000";
const SHORT = "11111111-0000-0000-0000-000000000001";

describe("le format d'une vidéo", () => {
  it("accepte MP4, MOV et WebM, rien d'autre", () => {
    expect(typeDeLaVideo("video/mp4", "a.mp4")).toBe("video/mp4");
    expect(typeDeLaVideo("video/quicktime", "IMG_0001.MOV")).toBe("video/quicktime");
    expect(typeDeLaVideo("video/webm", "a.webm")).toBe("video/webm");
    expect(typeDeLaVideo("video/x-msvideo", "a.avi")).toBeNull();
    expect(typeDeLaVideo("image/png", "a.mp4")).toBeNull();
  });

  it("devine le type par l'extension quand le téléphone ne le donne pas", () => {
    expect(typeDeLaVideo("", "IMG_0001.MOV")).toBe("video/quicktime");
    expect(typeDeLaVideo("", "but.m4v")).toBe("video/mp4");
    expect(typeDeLaVideo("", "sans-extension")).toBeNull();
    expect(typeDeLaVideo("", "piege.constructor")).toBeNull();
  });

  it("donne l'extension du fichier déposé", () => {
    expect(extensionDuType("video/quicktime")).toBe("mov");
    expect(extensionDuType("video/avi")).toBeNull();
  });
});

describe("les limites d'un Short", () => {
  const bonne = { type: "video/mp4", poids: 1_000_000, duree: 30 };
  it("accepte une vidéo de 60 s et 50 Mo au plus", () => {
    expect(verifierVideo(bonne)).toBeNull();
    expect(verifierVideo({ ...bonne, duree: DUREE_MAX_S, poids: POIDS_MAX })).toBeNull();
  });
  it("refuse trop long, trop lourd, vide ou d'un autre format", () => {
    expect(verifierVideo({ ...bonne, duree: 60.5 })).toBe("SHORT_TROP_LONG");
    expect(verifierVideo({ ...bonne, duree: 0 })).toBe("SHORT_TROP_LONG");
    expect(verifierVideo({ ...bonne, duree: Number.NaN })).toBe("SHORT_TROP_LONG");
    expect(verifierVideo({ ...bonne, poids: POIDS_MAX + 1 })).toBe("SHORT_TROP_LOURD");
    expect(verifierVideo({ ...bonne, poids: 0 })).toBe("SHORT_TROP_LOURD");
    expect(verifierVideo({ ...bonne, type: null })).toBe("SHORT_FORMAT");
    expect(verifierVideo({ ...bonne, type: "video/avi" })).toBe("SHORT_FORMAT");
  });
});

describe("le lien du bouton Partager", () => {
  it("ramène dans l'application, sur ce Short, sans autre donnée", () => {
    expect(lienDuShort("https://clubxi.fr", CLUB, SHORT)).toBe(
      `https://clubxi.fr/supporter/${CLUB}?onglet=actus&fil=shorts&short=${SHORT}`
    );
  });
  it("refuse un identifiant mal formé", () => {
    expect(lienDuShort("https://clubxi.fr", "x", SHORT)).toBeNull();
    expect(lienDuShort("https://clubxi.fr", CLUB, "../../autre")).toBeNull();
  });
  it("montre d'abord le Short du lien, s'il est dans la liste", () => {
    const liste = [{ id: SHORT }];
    expect(shortDemande(liste, SHORT)).toBe(SHORT);
    expect(shortDemande(liste, SHORT.toUpperCase())).toBe(SHORT);
    expect(shortDemande(liste, "22222222-0000-0000-0000-000000000002")).toBeNull();
    expect(shortDemande(liste, undefined)).toBeNull();
  });
});

describe("la migration 0020 (garde-fous écrits)", () => {
  const code = readFileSync(
    join(process.cwd(), "supabase/migrations/0020_shorts_du_club.sql"),
    "utf8"
  )
    .split("\n")
    .filter((ligne) => !ligne.trimStart().startsWith("--"))
    .join("\n");

  it("n'ouvre rien à anon, et n'écrit les tables que par les fonctions", () => {
    expect(code).not.toMatch(/\bto\s+(public|anon)\b/iu);
    expect(code).not.toMatch(/grant\s+(insert|update|delete|all)/iu);
    expect(code).toMatch(/revoke all on table public\.shorts_jaime from public, anon, authenticated;/u);
  });

  it("ne détruit rien d'existant", () => {
    expect(code).not.toMatch(/\bdrop (table|function|column)\b|\btruncate\b/iu);
    expect(code).not.toMatch(/\balter table public\.(?!shorts\b|shorts_jaime\b)/u);
  });

  it("garde le stockage privé, limité à 50 Mo et aux trois formats", () => {
    expect(code).toMatch(/'shorts-club', 'shorts-club', false, 52428800/u);
    expect(code).toMatch(/array\['video\/mp4', 'video\/quicktime', 'video\/webm'\]/u);
  });

  it("ne laisse lire aux supporters que la version vérifiée du fichier", () => {
    expect(code).toMatch(/public\.peut_lire_short\(name, version\)/u);
    expect(code).toMatch(/s\.fichier_version = p_version/u);
    expect(code).toMatch(/is distinct from v_short\.type_mime/u);
  });

  it("vérifie la forme d'un nom de fichier avant toute recherche (leçon de la 0009)", () => {
    expect(code).toMatch(/p_nom !~ '\^\[0-9a-f\]\{8\}/u);
  });
});

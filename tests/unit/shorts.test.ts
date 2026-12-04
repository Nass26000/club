import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  ailleursPourLeLien,
  DUREE_MAX_S,
  extensionDuType,
  filDemande,
  lienDuShort,
  POIDS_MAX,
  shortDemande,
  typeDeLaVideo,
  verifierVideo,
} from "@/lib/shorts/regles";

/** Les Shorts du club (D89, D92) : les règles d'envoi, l'onglet et le lien de partage. */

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

describe("l'onglet de la page Shorts (D92)", () => {
  it("« Club » par défaut, « Shorts » (tous les clubs) sur demande", () => {
    expect(filDemande(undefined)).toBe("club");
    expect(filDemande("club")).toBe("club");
    expect(filDemande("tous")).toBe("tous");
    expect(filDemande("TOUS")).toBe("club");
    expect(filDemande("shorts")).toBe("club");
  });
});

describe("le lien du bouton Partager", () => {
  it("ramène sur la page Shorts, dans le même onglet, sur ce Short, sans autre donnée", () => {
    expect(lienDuShort("https://clubxi.fr", "club", SHORT)).toBe(
      `https://clubxi.fr/shorts?fil=club&short=${SHORT}`
    );
    expect(lienDuShort("https://clubxi.fr", "tous", SHORT)).toBe(
      `https://clubxi.fr/shorts?fil=tous&short=${SHORT}`
    );
  });
  it("refuse un identifiant mal formé", () => {
    expect(lienDuShort("https://clubxi.fr", "club", "../../autre")).toBeNull();
    expect(lienDuShort("https://clubxi.fr", "club", "x")).toBeNull();
  });
  it("un Short partagé depuis l'onglet Club, absent du mien, est cherché chez tous les clubs", () => {
    expect(ailleursPourLeLien("club", SHORT, false)).toBe(`/shorts?fil=tous&short=${SHORT}`);
    expect(ailleursPourLeLien("club", SHORT, true)).toBeNull();
    // Déjà dans l'onglet de tous : on n'y retourne pas (pas de boucle).
    expect(ailleursPourLeLien("tous", SHORT, false)).toBeNull();
    expect(ailleursPourLeLien("club", undefined, false)).toBeNull();
    expect(ailleursPourLeLien("club", "../../autre", false)).toBeNull();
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

describe("la migration 0021 (garde-fous écrits, D92)", () => {
  const code = readFileSync(
    join(process.cwd(), "supabase/migrations/0021_shorts_pour_tous.sql"),
    "utf8"
  )
    .split("\n")
    .filter((ligne) => !ligne.trimStart().startsWith("--"))
    .join("\n");

  it("n'ouvre rien à anon et ne donne aucun accès direct aux tables", () => {
    expect(code).not.toMatch(/\bto\s+(public|anon)\b/iu);
    expect(code).not.toMatch(/grant\s+(select|insert|update|delete|all)\b/iu);
    expect(code).not.toMatch(/create policy/iu);
  });

  it("ne détruit rien et ne modifie aucune table", () => {
    expect(code).not.toMatch(/\bdrop\b|\btruncate\b|\bdelete from public\.shorts\b/iu);
    expect(code).not.toMatch(/\balter table\b|\bcreate table\b/iu);
  });

  it("chaque fonction est en security definer, au chemin de recherche vide", () => {
    const fonctions = code.match(/create or replace function/giu) ?? [];
    expect(fonctions).toHaveLength(5);
    expect(code.match(/security definer/giu) ?? []).toHaveLength(5);
    expect(code.match(/set search_path = ''/giu) ?? []).toHaveLength(5);
  });

  it("le fil de tous ne montre que des clubs publiés, en ligne, dans la version vérifiée", () => {
    const tous = code.slice(code.indexOf("function public.shorts_de_tous"));
    expect(tous).toMatch(/c\.supporter_publie_le is not null/u);
    expect(tous).toMatch(/s\.en_ligne_le is not null/u);
    expect(tous).toMatch(/o\.version = s\.fichier_version/u);
    expect(tous).toMatch(/public\.peut_voir_les_shorts\(\)/u);
  });

  it("le fil de tous les clubs est fermé aux joueurs de moins de 15 ans", () => {
    const qui = code.slice(
      code.indexOf("function public.peut_voir_les_shorts"),
      code.indexOf("function public.shorts_de_mon_club")
    );
    expect(qui).toMatch(/a\.role in \('responsable', 'entraineur'\)/u);
    expect(qui).toMatch(/j\.date_naissance\s+<= \(public\.jour_paris\(\) - interval '15 years'\)::date/u);
    expect(qui).toMatch(/j\.user_id = \(select auth\.uid\(\)\)/u);
  });

  it("la vidéo reste lue dans sa seule version vérifiée", () => {
    expect(code).toMatch(/s\.fichier_version = p_version/u);
  });
});

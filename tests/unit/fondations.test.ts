import { describe, expect, it } from "vitest";

import { codeDe, ErreurBase, leverSiErreur } from "@/lib/club/erreurs";
import { lireValeurMesure } from "@/lib/evaluation/formulaire";
import { cheminPhoto } from "@/lib/joueurs/depot";
import { dansLaListe, estIdentifiant } from "@/lib/forme";

function formulaire(champs: Record<string, string>): FormData {
  const donnees = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
  return donnees;
}

describe("la valeur d'une mesure (bug vidéo du 30 nov.)", () => {
  it("lit la valeur calculée sur la vidéo, seul champ envoyé en mode vidéo", () => {
    expect(lireValeurMesure(formulaire({ valeurVideo: "1.84" }))).toBe(1.84);
  });

  it("lit toujours la valeur saisie à la main, virgule comprise", () => {
    expect(lireValeurMesure(formulaire({ valeur: "4,21" }))).toBe(4.21);
  });

  it("lit la mesure de l'adversaire d'un duel, vidéo ou saisie", () => {
    expect(lireValeurMesure(formulaire({ valeurVideoAdversaire: "2" }), "Adversaire")).toBe(2);
    expect(lireValeurMesure(formulaire({ valeurAdversaire: "3" }), "Adversaire")).toBe(3);
  });

  it("refuse un champ vide, un texte et une valeur hors bornes", () => {
    expect(lireValeurMesure(formulaire({}))).toBeNull();
    expect(lireValeurMesure(formulaire({ valeurVideo: "", valeur: "" }))).toBeNull();
    expect(lireValeurMesure(formulaire({ valeurVideo: "vite" }))).toBeNull();
    expect(lireValeurMesure(formulaire({ valeur: "1e9" }))).toBeNull();
  });
});

describe("les contrôles de forme partagés", () => {
  it("reconnaît un identifiant de ligne, et rien d'autre", () => {
    expect(estIdentifiant("3f2b8c1e-9a4d-4c3b-8e2f-1a2b3c4d5e6f")).toBe(true);
    expect(estIdentifiant("3f2b8c1e-9a4d-4c3b-8e2f")).toBe(false);
    expect(estIdentifiant("'; drop table joueurs; --")).toBe(false);
    expect(estIdentifiant(42)).toBe(false);
  });

  it("une liste fermée n'accepte que ses propres valeurs", () => {
    const estCouleur = dansLaListe(["vert", "noir"] as const);
    expect(estCouleur("vert")).toBe(true);
    expect(estCouleur("violet")).toBe(false);
    expect(estCouleur(undefined)).toBe(false);
  });
});

describe("les erreurs de la base, traduites une seule fois", () => {
  it("ne lève rien sans erreur, et lève le code traduit sinon", () => {
    expect(() => leverSiErreur(null)).not.toThrow();
    expect(() => leverSiErreur({ code: "PGRST205", message: "schema cache" })).toThrow(
      new ErreurBase("BASE_PAS_A_JOUR")
    );
    expect(() => leverSiErreur({ code: "42501", message: "permission denied" })).toThrow(
      new ErreurBase("ACCES_REFUSE")
    );
  });

  it("donne le code d'un souci attrapé, ou « inattendue »", () => {
    expect(codeDe(new ErreurBase("ACCES_REFUSE"))).toBe("ACCES_REFUSE");
    expect(codeDe(new Error("boum"))).toBe("INATTENDUE");
  });
});

describe("le chemin d'une photo (revue de sécurité du 30 nov.)", () => {
  it("est le même, que l'identifiant arrive en minuscules ou en majuscules", () => {
    const club = "11111111-2222-4333-8444-555555555555";
    const joueur = "3f2b8c1e-9a4d-4c3b-8e2f-1a2b3c4d5e6f";
    expect(cheminPhoto(club, joueur.toUpperCase())).toBe(cheminPhoto(club, joueur));
    expect(cheminPhoto(club, joueur)).toBe(`${club}/${joueur}.webp`);
  });
});

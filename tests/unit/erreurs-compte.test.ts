import { describe, expect, it } from "vitest";

import {
  LONGUEUR_MAXIMALE_NOM,
  LONGUEUR_MINIMALE_MOT_DE_PASSE,
  codeDepuisErreurSupabase,
  verifierSaisie,
} from "@/lib/comptes/erreurs";
import { messageErreurCompte, messageErreurMesure } from "@/lib/messages";

describe("traduction des erreurs Supabase", () => {
  it("reconnaît un mot de passe ou une adresse incorrects", () => {
    expect(codeDepuisErreurSupabase({ code: "invalid_credentials" })).toBe(
      "IDENTIFIANTS_INCORRECTS"
    );
    expect(codeDepuisErreurSupabase({ message: "Invalid login credentials" })).toBe(
      "IDENTIFIANTS_INCORRECTS"
    );
  });

  it("reconnaît une adresse déjà utilisée", () => {
    expect(codeDepuisErreurSupabase({ code: "user_already_exists" })).toBe(
      "EMAIL_DEJA_UTILISE"
    );
  });

  it("reconnaît l'absence de réseau", () => {
    expect(codeDepuisErreurSupabase(new TypeError("Failed to fetch"))).toBe("PAS_DE_RESEAU");
    expect(codeDepuisErreurSupabase({ name: "AuthRetryableFetchError" })).toBe("PAS_DE_RESEAU");
  });

  it("reconnaît un mot de passe trop faible et le trop-plein de tentatives", () => {
    expect(codeDepuisErreurSupabase({ code: "weak_password" })).toBe("MOT_DE_PASSE_TROP_COURT");
    expect(codeDepuisErreurSupabase({ code: "over_request_rate_limit" })).toBe(
      "TROP_DE_TENTATIVES"
    );
  });

  it("retombe sur une erreur générique plutôt que de montrer de l'anglais", () => {
    expect(codeDepuisErreurSupabase({ message: "unexpected_failure" })).toBe("INATTENDUE");
  });
});

describe("vérification de la saisie", () => {
  it("exige une adresse e-mail valide", () => {
    expect(verifierSaisie({ email: "", motDePasse: "motdepasse" })).toBe("EMAIL_MANQUANT");
    expect(verifierSaisie({ email: "nassim", motDePasse: "motdepasse" })).toBe(
      "EMAIL_INVALIDE"
    );
  });

  it("exige un nom à l'inscription", () => {
    expect(verifierSaisie({ email: "a@b.fr", motDePasse: "motdepasse", nom: "  " })).toBe(
      "NOM_MANQUANT"
    );
  });

  it("refuse un nom plus long que ce que la table accepte", () => {
    expect(LONGUEUR_MAXIMALE_NOM).toBe(80);
    expect(
      verifierSaisie({
        email: "a@b.fr",
        motDePasse: "motdepasse",
        nom: "n".repeat(LONGUEUR_MAXIMALE_NOM + 1),
      })
    ).toBe("NOM_TROP_LONG");
    expect(
      verifierSaisie({
        email: "a@b.fr",
        motDePasse: "motdepasse",
        nom: "n".repeat(LONGUEUR_MAXIMALE_NOM),
      })
    ).toBe(null);
  });

  it("exige 8 caractères à l'inscription", () => {
    expect(LONGUEUR_MINIMALE_MOT_DE_PASSE).toBe(8);
    expect(verifierSaisie({ email: "a@b.fr", motDePasse: "court", nom: "Nassim" })).toBe(
      "MOT_DE_PASSE_TROP_COURT"
    );
    expect(verifierSaisie({ email: "a@b.fr", motDePasse: "12345678", nom: "Nassim" })).toBe(
      null
    );
  });

  it("ne juge pas la longueur à la connexion : la base décide", () => {
    expect(verifierSaisie({ email: "a@b.fr", motDePasse: "court" })).toBe(null);
  });
});

describe("messages affichés", () => {
  it("sont en français, sans mot technique anglais", () => {
    expect(messageErreurCompte("IDENTIFIANTS_INCORRECTS")).toBe(
      "Adresse e-mail ou mot de passe incorrect."
    );
    expect(messageErreurCompte("PAS_DE_RESEAU")).toContain("Pas de réseau");
    expect(messageErreurCompte("EMAIL_DEJA_UTILISE")).toContain("déjà un compte");
  });

  it("montrent la cadence lue quand la vidéo est trop lente", () => {
    expect(messageErreurMesure("CADENCE_TROP_LENTE", 30)).toBe(
      "30 images/s : trop lent pour mesurer une détente."
    );
  });

  it("disent « cadence inconnue » sans jamais deviner", () => {
    expect(messageErreurMesure("CADENCE_INCONNUE", null)).toContain("Cadence inconnue");
  });
});

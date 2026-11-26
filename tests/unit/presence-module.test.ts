import { describe, expect, it } from "vitest";

import {
  auDessusDuSeuil,
  estMotif,
  estReponse,
  estTypeEvenement,
  MOTIFS,
  tauxDepuisComptes,
} from "@/lib/presence/types";
import {
  jourEtDate,
  lienWhatsApp,
  messageDeConvocation,
} from "@/lib/presence/whatsapp";
import { textes } from "@/textes/fr";

describe("taux de présence à partir des comptes", () => {
  it("calcule un pourcentage à une décimale", () => {
    expect(tauxDepuisComptes(7, 10)).toBe(70);
    expect(tauxDepuisComptes(2, 3)).toBe(66.7);
    expect(tauxDepuisComptes(10, 10)).toBe(100);
  });

  it("rend null plutôt que zéro quand il n'y a rien eu à honorer", () => {
    // Un joueur jamais convoqué n'a pas « 0 % de présence » : il n'a pas de
    // taux. Le zéro l'accuserait à tort devant son entraîneur.
    expect(tauxDepuisComptes(0, 0)).toBeNull();
  });

  it("rend bien zéro quand le joueur a été convoqué et n'est jamais venu", () => {
    expect(tauxDepuisComptes(0, 4)).toBe(0);
  });
});

describe("seuil de sélection (XI-07)", () => {
  it("compare le taux à la barre, égalité comprise", () => {
    // « 70 % » se lit « au moins 70 % » : à l'égalité, on est au-dessus.
    expect(auDessusDuSeuil(70, 70)).toBe(true);
    expect(auDessusDuSeuil(71, 70)).toBe(true);
    expect(auDessusDuSeuil(69.9, 70)).toBe(false);
  });

  it("ne classe personne quand aucun seuil n'est réglé", () => {
    expect(auDessusDuSeuil(50, null)).toBeNull();
  });

  it("ne classe pas un joueur qui n'a pas de taux", () => {
    // Sans séance, il n'est ni au-dessus ni en dessous.
    expect(auDessusDuSeuil(null, 70)).toBeNull();
    expect(auDessusDuSeuil(null, null)).toBeNull();
  });

  it("accepte les bornes 0 et 100", () => {
    expect(auDessusDuSeuil(0, 0)).toBe(true);
    expect(auDessusDuSeuil(99.9, 100)).toBe(false);
    expect(auDessusDuSeuil(100, 100)).toBe(true);
  });
});

describe("listes fermées du module", () => {
  it("reconnaît les types, réponses et motifs valides", () => {
    expect(estTypeEvenement("seance")).toBe(true);
    expect(estTypeEvenement("tournoi")).toBe(false);
    expect(estReponse("oui")).toBe(true);
    expect(estReponse("peut-être")).toBe(false);
    expect(estMotif("blesse")).toBe(true);
    expect(estMotif("flemme")).toBe(false);
  });

  it("chaque motif a une phrase française, sans identifiant technique", () => {
    for (const motif of MOTIFS) {
      const libelle = textes.motifs[motif];
      expect(libelle.length, motif).toBeGreaterThan(2);
      expect(libelle, motif).not.toContain("_");
    }
  });
});

describe("message de convocation WhatsApp (XI-05)", () => {
  const base = {
    type: "seance" as const,
    equipeNom: "Seniors R3",
    date: "2027-03-04",
    heure: "19:30",
    lieu: "Stade municipal",
    adversaire: null,
    objectif: "Travail de conservation",
    lienDeReponse: "https://clubxi.test/calendrier",
  };

  it("écrit le jour en toutes lettres", () => {
    expect(jourEtDate("2027-03-04")).toBe("jeudi 4 mars");
    expect(jourEtDate("2026-11-26")).toBe("jeudi 26 novembre");
    expect(jourEtDate("2027-01-01")).toBe("vendredi 1 janvier");
  });

  it("met l'essentiel sur les premières lignes", () => {
    // Un message WhatsApp se lit d'abord dans une notification : ce qui compte
    // doit tenir avant que le texte soit coupé.
    const lignes = messageDeConvocation(base).split("\n");
    expect(lignes[0]).toBe("Entraînement — Seniors R3");
    expect(lignes[1]).toBe("jeudi 4 mars à 19:30");
    expect(lignes[2]).toBe("Stade municipal");
  });

  it("nomme l'adversaire pour un match", () => {
    const message = messageDeConvocation({
      ...base,
      type: "match",
      adversaire: "AS Exemple",
    });
    expect(message).toContain("Match contre AS Exemple");
  });

  it("se passe de l'heure, du lieu et de l'objectif quand ils manquent", () => {
    const message = messageDeConvocation({
      ...base,
      heure: null,
      lieu: null,
      objectif: null,
    });
    expect(message).toContain("jeudi 4 mars");
    expect(message).not.toContain("null");
    expect(message).not.toContain("undefined");
  });

  it("finit toujours par le lien de réponse", () => {
    const message = messageDeConvocation(base);
    expect(message.trimEnd().endsWith(base.lienDeReponse)).toBe(true);
  });

  it("encode le message dans le lien wa.me", () => {
    const lien = lienWhatsApp(messageDeConvocation(base));
    expect(lien.startsWith("https://wa.me/?text=")).toBe(true);
    // Les retours à la ligne et les accents doivent survivre à l'encodage.
    expect(decodeURIComponent(lien.slice("https://wa.me/?text=".length))).toBe(
      messageDeConvocation(base)
    );
  });

  it("ne laisse échapper ni espace ni retour à la ligne brut", () => {
    const lien = lienWhatsApp("deux mots\net une ligne");
    expect(lien).not.toContain(" ");
    expect(lien).not.toContain("\n");
  });
});

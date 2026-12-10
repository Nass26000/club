import { describe, expect, it } from "vitest";

import { adresseApercu, doitMontrerApercu, type RequeteApercu } from "@/lib/apercu/iphone";

/** D107 : sur ordinateur, en développement, l'application s'ouvre dans l'iPhone 15 Pro. */
const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

const ORDINATEUR: RequeteApercu = {
  methode: "GET",
  chemin: "/accueil",
  destination: "document",
  agent: MAC,
  temoinSansApercu: false,
  environnement: "development",
  interrupteur: undefined,
};

describe("aperçu iPhone par défaut (D107)", () => {
  it("ouvre une page de l'ordinateur dans l'iPhone, en développement", () => {
    expect(doitMontrerApercu(ORDINATEUR)).toBe(true);
    expect(adresseApercu("/effectif?onglet=liste")).toBe("/apercu-iphone?page=%2Feffectif%3Fonglet%3Dliste");
  });

  it("jamais en production", () => {
    expect(doitMontrerApercu({ ...ORDINATEUR, environnement: "production" })).toBe(false);
  });

  it("jamais sur un vrai téléphone ou une tablette", () => {
    expect(doitMontrerApercu({ ...ORDINATEUR, agent: IPHONE })).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, agent: "Mozilla/5.0 (Linux; Android 14) Mobile Safari" })).toBe(false);
  });

  it("jamais dans l'écran de l'aperçu (le cadre ne s'emboîte pas), ni pour une requête qui n'est pas une page", () => {
    expect(doitMontrerApercu({ ...ORDINATEUR, destination: "iframe" })).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, destination: "empty" })).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, destination: null })).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, methode: "POST" })).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, chemin: "/apercu-iphone" })).toBe(false);
  });

  it("se coupe : APERCU_IPHONE=non, « Voir sans l'iPhone », tests automatiques", () => {
    expect(doitMontrerApercu({ ...ORDINATEUR, interrupteur: "non" })).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, temoinSansApercu: true })).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, agent: MAC.replace("Chrome/", "HeadlessChrome/") })).toBe(false);
  });
});

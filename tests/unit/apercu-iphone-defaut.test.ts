import { describe, expect, it } from "vitest";

import { adresseApercu, doitMontrerApercu, estUnTelephone, type RequeteApercu } from "@/lib/apercu/iphone";

/** D107 : hors d'un vrai téléphone, CLUB XI ne s'affiche que dans l'écran d'un iPhone 15 Pro. */
const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const IPAD =
  "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const ANDROID_TELEPHONE = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const ANDROID_TABLETTE = "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";

const ORDINATEUR: RequeteApercu = {
  methode: "GET",
  chemin: "/accueil",
  destination: "document",
  agent: MAC,
  interrupteur: undefined,
};

describe("seul affichage : un écran d'iPhone (D107)", () => {
  it("sur ordinateur, la page s'ouvre dans l'iPhone", () => {
    expect(doitMontrerApercu(ORDINATEUR)).toBe(true);
    expect(adresseApercu("/effectif?onglet=liste")).toBe("/apercu-iphone?page=%2Feffectif%3Fonglet%3Dliste");
  });

  it("sur tablette aussi, et en ligne comme en développement", () => {
    expect(doitMontrerApercu({ ...ORDINATEUR, agent: IPAD })).toBe(true);
    expect(doitMontrerApercu({ ...ORDINATEUR, agent: ANDROID_TABLETTE })).toBe(true);
  });

  it("sur un vrai téléphone, l'application telle quelle", () => {
    expect(estUnTelephone(IPHONE)).toBe(true);
    expect(estUnTelephone(ANDROID_TELEPHONE)).toBe(true);
    expect(estUnTelephone(IPAD)).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, agent: IPHONE })).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, agent: ANDROID_TELEPHONE })).toBe(false);
  });

  it("jamais dans l'écran de l'iPhone lui-même (le cadre ne s'emboîte pas), ni pour ce qui n'est pas une page", () => {
    expect(doitMontrerApercu({ ...ORDINATEUR, destination: "iframe" })).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, destination: "empty" })).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, destination: null })).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, methode: "POST" })).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, chemin: "/apercu-iphone" })).toBe(false);
  });

  it("les tests automatiques seuls voient l'application sans cadre", () => {
    expect(doitMontrerApercu({ ...ORDINATEUR, interrupteur: "non" })).toBe(false);
    expect(doitMontrerApercu({ ...ORDINATEUR, agent: MAC.replace("Chrome/", "HeadlessChrome/") })).toBe(false);
  });
});

import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * Échap referme une couche à la fois (bulle ⓘ dans la fenêtre joueur ou la
 * fiche : la bulle seule). Un `document` minimal suffit : un `EventTarget`.
 */

beforeAll(() => {
  vi.stubGlobal("document", new EventTarget());
});

const { empilerEchap, nombreDeCouches } = await import("@/lib/interface/echap");

function echap(): Event {
  const evenement = new Event("keydown", { cancelable: true });
  Object.defineProperty(evenement, "key", { value: "Escape" });
  document.dispatchEvent(evenement);
  return evenement;
}

const retraits: (() => void)[] = [];
afterEach(() => {
  for (const retirer of retraits.splice(0)) retirer();
});

describe("la pile d'Échap", () => {
  it("referme la dernière couche ouverte, elle seule, et annule la touche", () => {
    const fenetre = vi.fn();
    const bulle = vi.fn();
    retraits.push(empilerEchap(fenetre));
    const retirerBulle = empilerEchap(bulle);
    retraits.push(retirerBulle);

    const premier = echap();
    expect(bulle).toHaveBeenCalledTimes(1);
    expect(fenetre).not.toHaveBeenCalled();
    // Annulée : un <dialog> natif ne se ferme pas avec.
    expect(premier.defaultPrevented).toBe(true);

    retirerBulle();
    echap();
    expect(fenetre).toHaveBeenCalledTimes(1);
  });

  it("ne fait rien sans couche, ni pour une touche déjà prise", () => {
    expect(nombreDeCouches()).toBe(0);
    expect(echap().defaultPrevented).toBe(false);

    const fenetre = vi.fn();
    retraits.push(empilerEchap(fenetre));
    const deja = new Event("keydown", { cancelable: true });
    Object.defineProperty(deja, "key", { value: "Escape" });
    deja.preventDefault();
    document.dispatchEvent(deja);
    expect(fenetre).not.toHaveBeenCalled();
  });
});

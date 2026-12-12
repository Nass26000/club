"use client";

import { useEffect, useState } from "react";

import { usePathname, useSearchParams } from "next/navigation";

/** Au-delà, la page ne viendra plus : l'anneau ne doit pas tourner pour rien. */
const ABANDON_MS = 12_000;

/**
 * L'anneau qui tourne autour du cercle XI pendant qu'un écran arrive (D111).
 * Sans lui, un lien touché sur un réseau lent ne répondait par rien, et l'on
 * touchait deux fois. Il n'apparaît qu'après un court instant (CSS) : une page
 * rapide ne le montre jamais.
 */
export function TemoinNavigation() {
  const ici = `${usePathname()}?${useSearchParams().toString()}`;
  // L'écran d'où l'on est parti : dès que l'adresse change, on est arrivé.
  const [departDe, setDepartDe] = useState<string | null>(null);
  const enRoute = departDe === ici;

  useEffect(() => {
    function surToucher(evenement: MouseEvent) {
      if (evenement.button !== 0 || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey) return;
      const lien = evenement.target instanceof Element ? evenement.target.closest("a") : null;
      if (lien === null || lien.target === "_blank" || lien.hasAttribute("download")) return;
      const vers = new URL(lien.href, window.location.href);
      if (vers.origin !== window.location.origin) return;
      const versIci = vers.pathname === window.location.pathname && vers.search === window.location.search;
      if (!versIci) setDepartDe(ici);
    }
    document.addEventListener("click", surToucher, { capture: true });
    return () => document.removeEventListener("click", surToucher, { capture: true });
  }, [ici]);

  useEffect(() => {
    if (!enRoute) return;
    const minuterie = window.setTimeout(() => setDepartDe(null), ABANDON_MS);
    return () => window.clearTimeout(minuterie);
  }, [enRoute]);

  return enRoute ? <span className="temoin-navigation" aria-hidden="true" data-test="temoin-navigation" /> : null;
}

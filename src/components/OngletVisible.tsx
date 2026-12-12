"use client";

import { useEffect, useRef } from "react";

/**
 * Posé dans une rangée d'onglets qui défile : amène l'onglet choisi à l'écran.
 * Sans lui, ouvrir le dernier onglet laissait la rangée au début, et l'on ne
 * voyait plus où l'on était. Seule la rangée bouge, jamais la page.
 */
export function OngletVisible({ cle }: { /** L'onglet choisi : on recommence quand il change. */ cle: string }) {
  const repere = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const rangee = repere.current?.parentElement;
    const choisi = rangee?.querySelector<HTMLElement>('[aria-current="page"], [aria-selected="true"]');
    if (rangee == null || choisi == null) return;
    const ecart = choisi.getBoundingClientRect().left - rangee.getBoundingClientRect().left;
    rangee.scrollLeft += ecart - (rangee.clientWidth - choisi.offsetWidth) / 2;
  }, [cle]);

  return <span ref={repere} hidden />;
}

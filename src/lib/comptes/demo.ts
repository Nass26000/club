/**
 * L'accès rapide de démonstration (D105) : calcul pur, sans serveur ni base.
 *
 * L'interrupteur `DEMO_LOGIN_ENABLED` (variable serveur, jamais `NEXT_PUBLIC_`)
 * n'ouvre l'accès qu'avec la valeur exacte `"true"`, et jamais en production
 * (`VERCEL_ENV === "production"`).
 */

import fixtures from "@/lib/demo/fixtures.json";

export const PROFILS_DEMO = ["admin", "coach", "joueur", "supporter"] as const;
export type ProfilDemo = (typeof PROFILS_DEMO)[number];

export function estProfilDemo(valeur: unknown): valeur is ProfilDemo {
  return typeof valeur === "string" && (PROFILS_DEMO as readonly string[]).includes(valeur);
}

/** L'accès rapide est-il allumé ? Par défaut, lit les variables du serveur. */
export function accesRapideActif(env: Record<string, string | undefined> = process.env): boolean {
  return env.DEMO_LOGIN_ENABLED === "true" && env.VERCEL_ENV !== "production";
}

/** L'écran d'arrivée de chaque profil (spec Bloc 1 bis). */
export function arriveeDuProfil(profil: ProfilDemo): string {
  switch (profil) {
    case "admin":
    case "coach":
      return "/accueil";
    case "joueur":
      return "/evolution?onglet=profil";
    case "supporter":
      return "/supporter";
  }
}

/** L'e-mail du compte de démo d'un profil : toujours lu ici, jamais venu du navigateur. */
export function emailDuProfil(profil: ProfilDemo): string {
  return fixtures.comptes[profil];
}

/** Longueur minimale du mot de passe commun aux comptes de démo. */
export const LONGUEUR_MOT_DE_PASSE_DEMO = 16;

/** Le mot de passe est-il présent et assez long ? (sa valeur ne quitte jamais le serveur) */
export function motDePasseDemoPresent(env: Record<string, string | undefined> = process.env): boolean {
  return (env.DEMO_MOT_DE_PASSE ?? "").length >= LONGUEUR_MOT_DE_PASSE_DEMO;
}

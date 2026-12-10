"use server";

/**
 * Ouvrir un compte de démonstration d'un clic (D105).
 *
 * Revérifie l'interrupteur côté serveur (le bouton peut avoir été gardé dans
 * une page ouverte avant qu'on l'éteigne), n'accepte qu'un profil de la liste
 * et ne prend jamais d'e-mail ni de mot de passe venus du navigateur : l'e-mail
 * vient de `fixtures.json`, le mot de passe de `DEMO_MOT_DE_PASSE`.
 */

import { redirect } from "next/navigation";

import { clientServeur } from "@/lib/supabase/serveur";

import {
  accesRapideActif,
  arriveeDuProfil,
  emailDuProfil,
  estProfilDemo,
  motDePasseDemoPresent,
} from "./demo";

export async function ouvrirSessionDemo(formData: FormData): Promise<void> {
  if (!accesRapideActif()) redirect("/connexion");
  const profil = formData.get("profil");
  if (!estProfilDemo(profil) || !motDePasseDemoPresent()) redirect("/connexion?demo=absent");

  let reussi = false;
  try {
    const supabase = await clientServeur();
    const { error } = await supabase.auth.signInWithPassword({
      email: emailDuProfil(profil),
      password: process.env.DEMO_MOT_DE_PASSE ?? "",
    });
    reussi = error === null;
  } catch {
    reussi = false;
  }

  // `redirect` lève une exception que Next attrape : jamais dans le `try`.
  if (!reussi) redirect("/connexion?demo=echec");
  redirect(arriveeDuProfil(profil));
}

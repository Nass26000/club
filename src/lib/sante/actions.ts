"use server";

/**
 * Actions serveur de l'onglet Santé (D83) sur la vraie base. Réservées au
 * joueur : l'écran ne propose rien d'autre au staff, et la base refuse de toute
 * façon (RLS de la migration 0015 : chaque ligne est à son joueur, et à lui seul).
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { codeDe, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";

import { exigerModuleAction } from "@/lib/modules/acces";
import { empreinteAccordPhoto } from "./accord-photo";
import { accesSante } from "./calculs";
import * as depot from "./depot";
import { estimateurAnthropic, estimationBranchee } from "./estimation";
import {
  activerSante,
  ajouterRepas,
  changerAccordPhoto,
  changerTaille,
  effacerSante,
  enregistrerPas,
  enregistrerPoids,
  estimerKcal,
  estimerKcalTelephone,
  type IssueSante,
  noterAccordPhoto,
  type ResultatAccordPhoto,
  type MagasinSante,
  type ResultatEstimation,
  supprimerRepas,
} from "./operations";

const PAGE = "/quete";
/** Module fermé : l'effacement se fait depuis le profil d'Évolution (RGPD, D84). */
const PROFIL = "/evolution?onglet=profil";

/**
 * `retrait` : effacer ou retirer un accord (RGPD, D84) reste permis quand
 * l'onglet est fermé ; seuls comptent alors « connecté » et « joueur du club ».
 * `versProfil` : le formulaire vient du profil d'Évolution (module fermé).
 */
type Options = { retrait?: boolean; versProfil?: boolean };

function magasin(clubId: string): MagasinSante {
  return {
    async lire() {
      const lecture = await depot.lireSante(clubId);
      return lecture.etat === "pret" ? lecture.donnees : null;
    },
    acces: async () => accesSante(await depot.maFiche(clubId), aujourdhuiAParis()),
    accordPhoto: (accepte) => depot.changerAccordPhoto(clubId, accepte),
    reserverEstimation: () => depot.reserverEstimation(clubId),
    activer: (taille) => depot.activerSante(clubId, taille),
    changerTaille: (taille) => depot.changerTaille(clubId, taille),
    ajouterRepas: (repas) => depot.ajouterRepas(clubId, repas),
    supprimerRepas: (id) => depot.supprimerRepas(clubId, id),
    enregistrerPoids: (poids) => depot.enregistrerPoids(clubId, poids),
    enregistrerPas: (pas) => depot.enregistrerPas(clubId, pas),
    effacerTout: () => depot.effacerMaSante(clubId),
  };
}

async function executer(
  operation: (magasin: MagasinSante) => Promise<IssueSante>,
  options: Options = {}
): Promise<void> {
  // Le garde du module (D104) : chaque action exportée passe par ici, sauf
  // l'effacement et le retrait d'un accord (RGPD), permis onglet fermé.
  if (options.retrait !== true && (await exigerModuleAction("sante")) === null) {
    redirect(`${PAGE}?onglet=sante&erreur=MODULE_FERME`);
  }
  const { clubId, contexte } = await lireClubActif();
  if (clubId === null) redirect("/accueil");
  if (contexte.active?.role !== "joueur") {
    redirect(options.versProfil === true ? `${PROFIL}&effacement=echec` : `${PAGE}?erreur=reserve-joueur`);
  }

  let issue: IssueSante | null = null;
  let erreur: CodeErreurBase | null = null;
  try {
    issue = await operation(magasin(clubId));
  } catch (souci) {
    erreur = codeDe(souci);
  }
  // `redirect` lève une exception : jamais à l'intérieur du `try`.
  if (options.versProfil === true) {
    if (erreur !== null) redirect(`${PROFIL}&effacement=echec`);
    revalidatePath("/evolution");
    redirect(`${PROFIL}&effacement=${issue === "sante-efface" ? "sante" : "echec"}`);
  }
  if (erreur !== null) redirect(`${PAGE}?onglet=sante&erreur=${erreur}`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?onglet=sante&issue=${issue ?? "sante-annule"}`);
}

export async function activerMaSante(formulaire: FormData): Promise<void> {
  await executer((m) => activerSante(m, formulaire));
}

export async function changerMaTaille(formulaire: FormData): Promise<void> {
  await executer((m) => changerTaille(m, formulaire));
}

export async function ajouterUnRepas(formulaire: FormData): Promise<void> {
  await executer((m) => ajouterRepas(m, formulaire, aujourdhuiAParis()));
}

/** Effacer un repas : un effacement, permis onglet fermé (RGPD). */
export async function supprimerUnRepas(formulaire: FormData): Promise<void> {
  await executer((m) => supprimerRepas(m, formulaire), { retrait: true });
}

export async function enregistrerMonPoids(formulaire: FormData): Promise<void> {
  await executer((m) => enregistrerPoids(m, formulaire, aujourdhuiAParis()));
}

export async function enregistrerMesPas(formulaire: FormData): Promise<void> {
  await executer((m) => enregistrerPas(m, formulaire, aujourdhuiAParis()));
}

/** Tout effacer : permis onglet fermé (RGPD), depuis la Santé ou le profil. */
export async function effacerMaSanteAction(formulaire: FormData): Promise<void> {
  await executer((m) => effacerSante(m, formulaire), {
    retrait: true,
    versProfil: formulaire.get("retour") === "profil",
  });
}

/** Donner l'accord photo : onglet ouvert seulement. Le retirer : toujours (RGPD). */
export async function changerMonAccordPhoto(formulaire: FormData): Promise<void> {
  await executer((m) => changerAccordPhoto(m, formulaire), {
    retrait: formulaire.get("photo") === "retirer",
  });
}

/**
 * Estimer les kcal d'une photo (D84). Appelée par le téléphone, elle rend un
 * résultat au lieu de rediriger : le joueur reste sur son formulaire. La
 * photo n'est ni enregistrée ni journalisée ; seule l'IA la voit.
 */
export async function estimerMesKcal(image: string): Promise<ResultatEstimation> {
  if ((await exigerModuleAction("sante")) === null) return { etat: "ferme" };
  const { clubId, contexte } = await lireClubActif();
  if (clubId === null || contexte.active?.role !== "joueur") return { etat: "ferme" };
  try {
    return await estimerKcal(magasin(clubId), image, estimationBranchee() ? estimateurAnthropic : null);
  } catch {
    return { etat: "indisponible" };
  }
}

/**
 * Estimer les kcal d'une photo quand le suivi vit dans le téléphone (D122).
 * Même garde que ci-dessus (module ouvert, joueur du club, 15 ans) ; la base
 * (migration 0029) vérifie en plus l'accord photo noté (D123) et le compteur.
 * La photo n'est ni enregistrée ni journalisée ; seule l'IA la voit.
 */
export async function estimerMesKcalTelephone(image: string): Promise<ResultatEstimation> {
  if ((await exigerModuleAction("sante")) === null) return { etat: "ferme" };
  const { clubId, contexte } = await lireClubActif();
  if (clubId === null || contexte.active?.role !== "joueur") return { etat: "ferme" };
  try {
    return await estimerKcalTelephone(
      {
        acces: async () => accesSante(await depot.maFiche(clubId), aujourdhuiAParis()),
        reserverEstimation: () => depot.reserverEstimationTelephone(clubId),
      },
      image,
      estimationBranchee() ? estimateurAnthropic : null
    );
  } catch {
    return { etat: "indisponible" };
  }
}

/**
 * Noter dans la base la date à laquelle le joueur donne ou retire son accord
 * photo (D123, migration 0029), avec l'empreinte du texte qu'il a lu. Aucune
 * donnée de santé. Donner : module ouvert, joueur du club, 15 ans. Retirer :
 * toujours permis, même module fermé (RGPD art. 7.3, comme les effacements).
 */
export async function noterMonAccordPhoto(accord: boolean): Promise<ResultatAccordPhoto> {
  if (accord === true && (await exigerModuleAction("sante")) === null) return { etat: "ferme" };
  let lecture: Awaited<ReturnType<typeof lireClubActif>>;
  try {
    lecture = await lireClubActif();
  } catch {
    return { etat: "indisponible" };
  }
  const { clubId, contexte } = lecture;
  // Sans club actif (joueur parti), un retrait vaut pour tous ses accords.
  if (clubId === null && accord !== false) return { etat: "ferme" };
  if (accord === true && contexte.active?.role !== "joueur") return { etat: "ferme" };
  return noterAccordPhoto(
    {
      acces: async () => (clubId === null ? "sans-fiche" : accesSante(await depot.maFiche(clubId), aujourdhuiAParis())),
      noter: (valeur) => depot.noterAccordPhoto(clubId, valeur, empreinteAccordPhoto()),
    },
    accord,
    estimationBranchee()
  );
}

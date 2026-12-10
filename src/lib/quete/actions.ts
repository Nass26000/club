"use server";

/**
 * Actions serveur de XI Quête (D79) sur la vraie base. Réservées au joueur :
 * l'écran ne propose rien d'autre au staff, et la base refuse de toute façon
 * (RLS de la migration 0013 : chaque ligne est à son joueur, et à lui seul).
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { codeDe, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { exigerModuleAction } from "@/lib/modules/acces";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";

import {
  ajouterTest,
  changerVisibilite as changerVisibiliteEnBase,
  creerProfil,
  effacerMaQuete,
  enregistrerJournee,
  lireQuete,
  supprimerJournee,
} from "./depot";
import {
  annulerJournee,
  changerVisibilite,
  commencer,
  effacerTout,
  type IssueQuete,
  type MagasinQuete,
  poserRepos,
  refaireTest,
  validerQuete,
} from "./operations";

const PAGE = "/quete";
/** Module fermé : l'effacement se fait depuis le profil d'Évolution (RGPD, D84). */
const PROFIL = "/evolution?onglet=profil";

/**
 * `retrait` : effacer ou se retirer (RGPD, D84) reste permis quand le module
 * est fermé ; seuls comptent alors « connecté » et « joueur du club ».
 * `versProfil` : le formulaire vient du profil d'Évolution (module fermé).
 */
type Options = { retrait?: boolean; versProfil?: boolean };

function venuDuProfil(formulaire: FormData): boolean {
  return formulaire.get("retour") === "profil";
}

function magasin(clubId: string): MagasinQuete {
  return {
    async lire() {
      const lecture = await lireQuete(clubId);
      return lecture.etat === "pret" ? lecture.donnees : null;
    },
    creerProfil: (palier) => creerProfil(clubId, palier),
    ajouterTest: (id, resultats) => ajouterTest(clubId, id, resultats),
    enregistrerJournee: (journee) => enregistrerJournee(clubId, journee),
    supprimerJournee: (id) => supprimerJournee(clubId, id),
    effacerTout: () => effacerMaQuete(clubId),
    changerVisibilite: (visible) => changerVisibiliteEnBase(clubId, visible),
  };
}

async function executer(
  operation: (magasin: MagasinQuete) => Promise<IssueQuete>,
  onglet: string,
  options: Options = {}
): Promise<void> {
  // Le garde du module (D104) : chaque action exportée passe par ici, sauf
  // l'effacement et le retrait (RGPD), permis module fermé.
  if (options.retrait !== true && (await exigerModuleAction("quete")) === null) {
    redirect(`${PAGE}?erreur=MODULE_FERME`);
  }
  const { clubId, contexte } = await lireClubActif();
  if (clubId === null) redirect("/accueil");
  if (contexte.active?.role !== "joueur") {
    redirect(options.versProfil === true ? `${PROFIL}&effacement=echec` : `${PAGE}?erreur=reserve-joueur`);
  }

  let issue: IssueQuete | null = null;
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
    const fait = issue === "efface" ? "quete" : issue === "masque" ? "classement" : "echec";
    redirect(`${PROFIL}&effacement=${fait}`);
  }
  if (erreur !== null) redirect(`${PAGE}?onglet=${onglet}&erreur=${erreur}`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?onglet=${onglet}&issue=${issue ?? "annule"}`);
}

export async function validerLaQuete(formulaire: FormData): Promise<void> {
  await executer((m) => validerQuete(m, formulaire, aujourdhuiAParis()), "aujourdhui");
}

export async function poserUnRepos(formulaire: FormData): Promise<void> {
  await executer((m) => poserRepos(m, formulaire, aujourdhuiAParis()), "aujourdhui");
}

/** Effacer une journée : un effacement, permis module fermé (RGPD). */
export async function annulerUneJournee(formulaire: FormData): Promise<void> {
  await executer((m) => annulerJournee(m, formulaire), "aujourdhui", { retrait: true });
}

export async function commencerLaQuete(formulaire: FormData): Promise<void> {
  await executer((m) => commencer(m, formulaire), "aujourdhui");
}

export async function refaireLeTest(formulaire: FormData): Promise<void> {
  await executer((m) => refaireTest(m, formulaire), "progression");
}

/** Tout effacer : permis module fermé (RGPD), depuis la Quête ou le profil. */
export async function effacerMaQueteAction(formulaire: FormData): Promise<void> {
  await executer((m) => effacerTout(m, formulaire), "aujourdhui", {
    retrait: true,
    versProfil: venuDuProfil(formulaire),
  });
}

/** Entrer au classement : module ouvert seulement. En sortir : toujours (RGPD). */
export async function changerMaVisibilite(formulaire: FormData): Promise<void> {
  await executer((m) => changerVisibilite(m, formulaire), "progression", {
    retrait: formulaire.get("visible") !== "oui",
    versProfil: venuDuProfil(formulaire) && formulaire.get("visible") !== "oui",
  });
}

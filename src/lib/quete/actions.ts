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

/** Le retour sur le classement garde l'équipe et la catégorie choisies. */
function ongletClassement(formulaire: FormData): string {
  const parametres = new URLSearchParams();
  for (const champ of ["equipe", "categorie"]) {
    const valeur = formulaire.get(champ);
    if (typeof valeur === "string" && /^[\w-]{1,64}$/u.test(valeur)) parametres.set(champ, valeur);
  }
  const suite = parametres.toString();
  return suite === "" ? "classement" : `classement&${suite}`;
}

async function executer(
  operation: (magasin: MagasinQuete) => Promise<IssueQuete>,
  onglet: string
): Promise<void> {
  const { clubId, contexte } = await lireClubActif();
  if (clubId === null) redirect("/accueil");
  if (contexte.active?.role !== "joueur") redirect(`${PAGE}?erreur=reserve-joueur`);

  let issue: IssueQuete | null = null;
  let erreur: CodeErreurBase | null = null;
  try {
    issue = await operation(magasin(clubId));
  } catch (souci) {
    erreur = codeDe(souci);
  }
  // `redirect` lève une exception : jamais à l'intérieur du `try`.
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

export async function annulerUneJournee(formulaire: FormData): Promise<void> {
  await executer((m) => annulerJournee(m, formulaire), "aujourdhui");
}

export async function commencerLaQuete(formulaire: FormData): Promise<void> {
  await executer((m) => commencer(m, formulaire), "aujourdhui");
}

export async function refaireLeTest(formulaire: FormData): Promise<void> {
  await executer((m) => refaireTest(m, formulaire), "progression");
}

export async function effacerMaQueteAction(formulaire: FormData): Promise<void> {
  await executer((m) => effacerTout(m, formulaire), "aujourdhui");
}

export async function changerMaVisibilite(formulaire: FormData): Promise<void> {
  await executer((m) => changerVisibilite(m, formulaire), ongletClassement(formulaire));
}

/**
 * Le message de convocation prêt à partager (XI-05).
 *
 * Un lien `wa.me` ouvre WhatsApp avec le texte déjà écrit : l'entraîneur choisit
 * le groupe et appuie sur envoyer. C'est gratuit et ça marche aujourd'hui,
 * là où l'API WhatsApp Business est payante et hors V1.
 *
 * Fichier sans dépendance : il se teste seul.
 */

import type { TypeEvenement } from "./types";

export type ConvocationAPartager = {
  type: TypeEvenement;
  equipeNom: string;
  /** Date ISO (AAAA-MM-JJ). */
  date: string;
  /** « 19:30 », ou null. */
  heure: string | null;
  lieu: string | null;
  adversaire: string | null;
  objectif: string | null;
  /** Adresse complète où répondre, par exemple https://…/calendrier */
  lienDeReponse: string;
};

const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

/** « 2027-03-04 » devient « jeudi 4 mars ». Sans Intl : même rendu partout. */
export function jourEtDate(iso: string): string {
  const [annee, mois, jour] = iso.split("-").map(Number);
  if (annee === undefined || mois === undefined || jour === undefined) return iso;
  const quand = new Date(Date.UTC(annee, mois - 1, jour));
  const nomJour = JOURS[quand.getUTCDay()] ?? "";
  const nomMois = MOIS[mois - 1] ?? "";
  return `${nomJour} ${jour} ${nomMois}`;
}

/**
 * Le texte du message. Écrit comme un éducateur l'écrirait : l'essentiel sur
 * les premières lignes, parce qu'un message WhatsApp se lit dans une notification.
 */
export function messageDeConvocation(convocation: ConvocationAPartager): string {
  const lignes: string[] = [];

  const quoi =
    convocation.type === "match"
      ? convocation.adversaire === null
        ? "Match"
        : `Match contre ${convocation.adversaire}`
      : "Entraînement";

  lignes.push(`${quoi} — ${convocation.equipeNom}`);

  const quand =
    convocation.heure === null
      ? jourEtDate(convocation.date)
      : `${jourEtDate(convocation.date)} à ${convocation.heure}`;
  lignes.push(quand);

  if (convocation.lieu !== null && convocation.lieu.length > 0) {
    lignes.push(convocation.lieu);
  }
  if (convocation.objectif !== null && convocation.objectif.length > 0) {
    lignes.push("");
    lignes.push(convocation.objectif);
  }

  lignes.push("");
  lignes.push("Réponds ici :");
  lignes.push(convocation.lienDeReponse);

  return lignes.join("\n");
}

/**
 * Le lien à ouvrir. `wa.me` sans numéro laisse l'entraîneur choisir le groupe
 * ou la personne — c'est ce qu'on veut pour une équipe.
 */
export function lienWhatsApp(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

import type { ComponentProps } from "react";

import {
  AjouterClub,
  Ballon,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  Compte,
  HeartPulse,
  House,
  ListOrdered,
  Lock,
  Newspaper,
  Reglages,
  Shield,
  Shirt,
  Shorts,
  TrafficCone,
  TrendingUp,
  Trophy,
  Video,
  type Icone,
} from "@/components/Pictos";
import type { CleIconeModule } from "@/lib/modules/registre";

/**
 * La SEULE table « clé d'icône d'un module → pictogramme » (D103). Le
 * registre (`src/lib/modules/registre.ts`) donne à chaque module sa clé ; le
 * menu du cercle XI, les raccourcis de l'accueil, la rangée Statistiques, les
 * onglets du supporter et la grille Autorisations dessinent tous d'ici.
 *
 * `Record` complet : une clé ajoutée au registre sans son dessin ne compile pas.
 */
export const ICONES_MODULES: Readonly<Record<CleIconeModule, Icone>> = {
  maison: House,
  "ajouter-club": AjouterClub,
  maillot: Shirt,
  graphique: ChartColumn,
  journal: Newspaper,
  ballon: Ballon,
  calendrier: CalendarDays,
  classement: ListOrdered,
  bouclier: Shield,
  plot: TrafficCone,
  "presse-papiers": ClipboardList,
  courbe: TrendingUp,
  trophee: Trophy,
  coeur: HeartPulse,
  video: Video,
  shorts: Shorts,
  reglages: Reglages,
  cadenas: Lock,
  compte: Compte,
};

/** Le dessin d'une clé ; une clé inconnue (venue d'ailleurs) donne la maison. */
export function iconeDuModule(cle: CleIconeModule | undefined): Icone {
  return cle === undefined ? House : (ICONES_MODULES[cle] ?? House);
}

/** `<IconeModule cle="maillot" className="size-5" />` : le dessin d'un module. */
export function IconeModule({
  cle,
  ...proprietes
}: { cle: CleIconeModule } & ComponentProps<Icone>) {
  // Une lecture de la table (fixe), pas un composant fabriqué au rendu.
  const Dessin = ICONES_MODULES[cle] ?? House;
  return <Dessin {...proprietes} />;
}

import { Shield } from "@/components/Pictos";
import { textes } from "@/textes/fr";

/**
 * Le logo du club (D110), rond, à côté de son nom. Sans logo déposé (ou pour
 * qui ne peut pas le voir), l'écusson de l'application à la place.
 * `adresse` est une adresse signée d'une heure (`adresseLogoClub`).
 */
export function LogoClub({
  adresse,
  club,
  taille,
  className,
}: {
  adresse: string | null;
  club: string;
  /** Côté en pixels. */
  taille: number;
  className?: string;
}) {
  if (adresse === null) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full ${className ?? ""}`}
        style={{ width: taille, height: taille }}
        aria-hidden="true"
        data-test="logo-club-absent"
      >
        <Shield className="size-[60%] text-accent" />
      </span>
    );
  }
  return (
    // L'adresse signée change à chaque affichage : `next/image` n'apporterait rien.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={adresse}
      alt={textes.parametres.logoAlt(club)}
      width={taille}
      height={taille}
      className={`shrink-0 rounded-full object-contain ${className ?? ""}`}
      data-test="logo-club"
    />
  );
}

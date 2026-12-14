import { initiales } from "@/lib/joueurs/composition";
import { drapeau, nomDuPays } from "@/lib/joueurs/pays";
import { formaterNombre } from "@/lib/metier";

const DIMENSIONS = {
  petit: { classe: "size-9", cote: 36 },
  moyen: { classe: "size-14", cote: 56 },
  grand: { classe: "size-28", cote: 112 },
} as const;

/**
 * La photo du joueur, ou ses initiales s'il n'en a pas. Le numéro et le
 * drapeau sont posés dessus, comme sur la capture.
 */
export function Portrait({
  joueur,
  taille,
}: {
  joueur: {
    prenom: string;
    nom: string;
    numero: number | null;
    nationalite: string | null;
    photo: string | null;
  };
  /** « petit » : posé sur une carte de terrain. */
  taille: "petit" | "moyen" | "grand";
}) {
  const dimension = DIMENSIONS[taille].classe;
  const cote = DIMENSIONS[taille].cote;
  const pays = joueur.nationalite === null ? "" : drapeau(joueur.nationalite);
  return (
    <span className={`relative block ${dimension} shrink-0`}>
      {joueur.photo === null ? (
        <span
          className={`flex ${dimension} items-center justify-center portrait-rond rounded-full border border-texte/25 bg-carte font-bold tracking-tight text-texte ${
            taille === "grand" ? "text-3xl" : taille === "petit" ? "text-xs" : "text-base"
          }`}
          aria-hidden
        >
          {initiales(joueur.prenom, joueur.nom)}
        </span>
      ) : (
        // Une adresse signée et privée : `next/image` la ferait transiter par
        // le serveur et la mettrait en cache, ce qu'on ne veut pas pour une
        // photo de personne.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={joueur.photo}
          alt=""
          // Taille réservée d'avance : la page ne saute pas quand la photo arrive (D91).
          width={cote}
          height={cote}
          className={`${dimension} portrait-rond rounded-full border border-texte/25 object-cover`}
          decoding="async"
          draggable={false}
        />
      )}
      {joueur.numero === null ? null : (
        <span
          className={`absolute -left-1 -top-1 flex items-center justify-center rounded-full bg-accent font-semibold tabular-nums text-fond ${
            taille === "grand" ? "size-9 text-base" : "size-6 text-[11px]"
          }`}
          data-test="numero-joueur"
        >
          {formaterNombre(joueur.numero)}
        </span>
      )}
      {pays.length === 0 ? null : (
        <span
          className={`absolute -bottom-0.5 -right-1 leading-none ${
            taille === "grand" ? "text-3xl" : "text-lg"
          }`}
          title={nomDuPays(joueur.nationalite ?? "")}
          data-test="drapeau"
        >
          {pays}
        </span>
      )}
    </span>
  );
}

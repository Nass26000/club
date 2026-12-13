import { initiales } from "@/lib/joueurs/composition";
import { drapeau, nomDuPays } from "@/lib/joueurs/pays";
import { formaterNombre } from "@/lib/metier";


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
  taille: "moyen" | "grand";
}) {
  const dimension = taille === "grand" ? "size-28" : "size-14";
  const pays = joueur.nationalite === null ? "" : drapeau(joueur.nationalite);
  return (
    <span className={`relative block ${dimension} shrink-0`}>
      {joueur.photo === null ? (
        <span
          className={`flex ${dimension} items-center justify-center portrait-rond rounded-full border border-texte/25 bg-carte font-bold tracking-tight text-texte ${
            taille === "grand" ? "text-3xl" : "text-base"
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
          width={taille === "grand" ? 112 : 56}
          height={taille === "grand" ? 112 : 56}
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

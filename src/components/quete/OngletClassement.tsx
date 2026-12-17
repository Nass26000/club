import { UserRound } from "@/components/Pictos";
import Link from "next/link";

import { KpiInfo } from "@/components/KpiInfo";
import { initiales } from "@/lib/joueurs/composition";
import { formaterNombre } from "@/lib/metier";
import { classer, type LigneClassee } from "@/lib/quete/classement";
import type { DonneesClassement } from "@/lib/quete/depot";
import { textes } from "@/textes/fr";

const T = textes.quete.classement;

/**
 * Onglet « Classement » de XI Quête (D80) : une seule liste, et rien d'autre
 * (demande de Nassim) — la place, la miniature de la photo de la fiche, le
 * prénom et le nom, le rang et les points.
 *
 * Le nom et la photo viennent de la fiche joueur ; un nom ouvre la fiche quand
 * on a le droit de la lire (le staff ; un joueur, la sienne seulement, T03).
 * Un joueur qui n'a pas accepté d'apparaître garde sa place et ses points, sans
 * nom ni photo : personne ne passe devant le premier sans qu'on le voie arriver.
 */
export function OngletClassement({
  donnees,
  lienFiches,
  estJoueur,
}: {
  donnees: DonneesClassement;
  /** `/joueurs` ; `null` (l'exemple) : aucun lien. */
  lienFiches: string | null;
  /** Un joueur n'ouvre que sa propre fiche ; le staff, toutes celles du classement. */
  estJoueur: boolean;
}) {
  const lignes = classer(donnees.lignes, "points");
  const lien = (ligne: LigneClassee): string | null =>
    lienFiches === null || ligne.joueurId === null || (estJoueur && !ligne.estMoi)
      ? null
      : `${lienFiches}/${ligne.joueurId}`;

  return (
    <section className="panneau p-3" data-test="classement-quete">
      {lignes.length === 0 ? (
        <p className="p-2 text-sm text-secondaire" data-test="classement-vide">
          {T.vide}
        </p>
      ) : (
        <>
          {/* Les intitulés sont cachés aux lecteurs d'écran (chaque ligne se
              lit seule) ; le ⓘ du classement (D106), lui, reste atteignable. */}
          <p className="grid grid-cols-[2rem_1fr_2.5rem_4.5rem] max-[379px]:grid-cols-[2rem_1fr_1.5rem_3.5rem] items-center gap-2 px-2 pb-2 text-[0.65rem] font-bold tracking-wide text-texte/60 uppercase">
            <span className="text-center" aria-hidden="true">
              {T.colonnes.place}
            </span>
            <span className="pl-12" aria-hidden="true">
              {T.colonnes.joueur}
            </span>
            <span className="text-center" aria-hidden="true">
              {T.colonnes.rang}
            </span>
            <span className="text-right">
              <span aria-hidden="true">{T.colonnes.points}</span>
              <KpiInfo id="quete.classement" />
            </span>
          </p>
          <ol className="space-y-1.5">
            {lignes.map((ligne, index) => (
              <LigneDuClassement
                key={`${ligne.place}-${index}`}
                ligne={ligne}
                photo={
                  ligne.joueurId === null ? null : (donnees.photos.get(ligne.joueurId) ?? null)
                }
                lien={lien(ligne)}
              />
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

function Miniature({ ligne, photo }: { ligne: LigneClassee; photo: string | null }) {
  if (ligne.nomme && photo !== null) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- adresse signée, à ne pas mettre en cache côté serveur
      <img
        src={photo}
        alt=""
        // Taille réservée, chargée seulement quand la ligne approche de l'écran (D91).
        width={40}
        height={40}
        loading="lazy"
        decoding="async"
        className="size-10 shrink-0 rounded-full object-cover"
        data-test="miniature"
      />
    );
  }
  if (ligne.nomme) {
    return (
      <span
        className="flex size-10 shrink-0 items-center justify-center rounded-full border border-texte/15 bg-carte max-[379px]:hidden text-sm font-bold text-texte"
        aria-hidden="true"
        data-test="miniature"
      >
        {initiales(ligne.prenom ?? "", ligne.nom ?? "")}
      </span>
    );
  }
  return (
    <span
      className="flex size-10 shrink-0 items-center justify-center rounded-full border border-texte/15 bg-carte max-[379px]:hidden text-texte/50"
      aria-hidden="true"
      data-test="silhouette"
    >
      <UserRound className="size-5" />
    </span>
  );
}

function LigneDuClassement({
  ligne,
  photo,
  lien,
}: {
  ligne: LigneClassee;
  photo: string | null;
  lien: string | null;
}) {
  // Pas de podium pour qui n'a encore aucun point.
  const podium = ligne.place <= 3 && ligne.valeur > 0;
  const nom = ligne.nomme ? `${ligne.prenom ?? ""} ${ligne.nom ?? ""}` : T.masque;
  const joueur = (
    <>
      <Miniature ligne={ligne} photo={photo} />
      <span
        className={`min-w-0 text-sm leading-tight font-semibold break-words ${lien === null ? "text-texte" : "text-texte underline-offset-4 group-hover:underline"}`}
        data-test="nom-classe"
      >
        {nom}
        {ligne.estMoi ? (
          <span className="block text-[0.65rem] font-normal text-accent">{T.toi}</span>
        ) : null}
      </span>
    </>
  );

  return (
    <li
      className={`verre grid grid-cols-[2rem_1fr_2.5rem_4.5rem] max-[379px]:grid-cols-[2rem_1fr_1.5rem_3.5rem] items-center gap-2 px-2 py-2 ${ligne.estMoi ? "border-accent" : ""}`}
      data-test={ligne.estMoi ? "ligne-moi" : ligne.nomme ? "ligne-nommee" : "ligne-masquee"}
    >
      <span
        className={`flex size-8 items-center justify-center rounded-full text-sm font-black ${
          podium ? "bg-accent text-fond" : "border border-texte/25 text-texte"
        }`}
        data-test="place"
      >
        {formaterNombre(ligne.place)}
      </span>

      {lien === null ? (
        <span className="flex min-w-0 items-center gap-2">{joueur}</span>
      ) : (
        <Link
          href={lien}
          className="group flex min-w-0 items-center gap-2"
          data-test="lien-fiche"
        >
          {joueur}
        </Link>
      )}

      <span
        className="font-titre text-center text-xl font-bold tracking-tight text-accent"
        aria-label={`${T.colonnes.rang} ${ligne.rang}`}
        data-test="rang-classe"
      >
        {ligne.rang}
      </span>
      <span
        className="text-right text-sm font-bold text-texte tabular-nums"
        data-test="valeur-classee"
      >
        {formaterNombre(ligne.valeur)}
        <span className="block text-[0.65rem] font-normal text-texte/60">{T.pts}</span>
      </span>
    </li>
  );
}

import { Eye, EyeOff, Trophy, UserRound } from "lucide-react";
import Link from "next/link";

import { TitrePanneau } from "@/components/TitrePanneau";
import { accorder } from "@/lib/affichage";
import { initiales } from "@/lib/joueurs/composition";
import { formaterNombre } from "@/lib/metier";
import {
  CATEGORIES_CLASSEMENT,
  type CategorieClassement,
  classer,
  type LigneClassee,
} from "@/lib/quete/classement";
import type { DonneesClassement } from "@/lib/quete/depot";
import { textes } from "@/textes/fr";

const T = textes.quete.classement;

/**
 * Onglet « Classement » de XI Quête (D80). La place, la miniature de la fiche,
 * le nom, le rang et la valeur de la catégorie. Un joueur qui n'a pas accepté
 * d'apparaître garde sa place et ses points, sans nom ni photo : personne ne
 * passe devant le premier sans qu'on le voie arriver.
 */
export function OngletClassement({
  donnees,
  categorie,
  base,
  actionVisibilite,
}: {
  donnees: DonneesClassement;
  categorie: CategorieClassement;
  base: string;
  /** Le joueur règle son apparition ; `null` pour le staff. */
  actionVisibilite: ((formulaire: FormData) => Promise<void>) | null;
}) {
  const lignes = classer(donnees.lignes, categorie);
  const adresse = (cible: { equipe?: string | null; categorie?: CategorieClassement }) => {
    const parametres = new URLSearchParams({ onglet: "classement" });
    const equipe = cible.equipe === undefined ? donnees.equipe : cible.equipe;
    parametres.set("equipe", equipe ?? "club");
    parametres.set("categorie", cible.categorie ?? categorie);
    return `${base}?${parametres.toString()}`;
  };

  return (
    <div className="space-y-4">
      {actionVisibilite === null ? (
        <p className="verre p-3 text-xs text-texte/85" data-test="classement-staff">
          {T.staffAide}
        </p>
      ) : donnees.moiVisible === null ? (
        <p className="message-attention text-sm" data-test="classement-commencer">
          {T.commencerAvant}
        </p>
      ) : (
        <section className="panneau" data-test="visibilite-classement">
          <TitrePanneau icone={donnees.moiVisible ? Eye : EyeOff}>{T.visibiliteTitre}</TitrePanneau>
          <p className="mt-1 text-sm font-semibold text-texte" data-test="etat-visibilite">
            {donnees.moiVisible ? T.visibiliteEtatOui : T.visibiliteEtatNon}
          </p>
          <p className="mt-1 text-xs text-texte/80">{T.visibiliteAide}</p>
          <form action={actionVisibilite} className="mt-3">
            <input type="hidden" name="visible" value={donnees.moiVisible ? "non" : "oui"} />
            <input type="hidden" name="equipe" value={donnees.equipe ?? "club"} />
            <input type="hidden" name="categorie" value={categorie} />
            <button
              type="submit"
              className={donnees.moiVisible ? "bouton-secondaire w-full" : "bouton-principal w-full"}
              data-test="changer-visibilite"
            >
              {donnees.moiVisible ? T.visibiliteNon : T.visibiliteOui}
            </button>
          </form>
        </section>
      )}

      <section className="panneau" data-test="classement-quete">
        <TitrePanneau icone={Trophy}>{T.titre}</TitrePanneau>

        <p className="mt-3 text-xs font-semibold text-texte/80">{T.perimetre}</p>
        <div className="rangee-defilante mt-1 flex gap-2 overflow-x-auto pb-1" data-test="perimetres">
          {donnees.equipes.map((equipe) => (
            <Link
              key={equipe.id}
              href={adresse({ equipe: equipe.id })}
              className="puce-filtre"
              aria-current={donnees.equipe === equipe.id ? "true" : undefined}
              data-test="perimetre-equipe"
            >
              {equipe.nom}
            </Link>
          ))}
          <Link
            href={adresse({ equipe: null })}
            className="puce-filtre"
            aria-current={donnees.equipe === null ? "true" : undefined}
            data-test="perimetre-club"
          >
            {T.toutLeClub}
          </Link>
        </div>
        {actionVisibilite !== null && donnees.equipes.length === 0 ? (
          <p className="mt-2 text-xs text-secondaire">{T.sansEquipe}</p>
        ) : null}

        <p className="mt-3 text-xs font-semibold text-texte/80">{T.categorie}</p>
        <div className="rangee-defilante mt-1 flex gap-2 overflow-x-auto pb-1" data-test="categories">
          {CATEGORIES_CLASSEMENT.map((choix) => (
            <Link
              key={choix}
              href={adresse({ categorie: choix })}
              className="puce-filtre"
              aria-current={categorie === choix ? "true" : undefined}
              data-test={`categorie-${choix}`}
            >
              {T.categories[choix]}
            </Link>
          ))}
        </div>
        <p className="mt-2 text-xs text-secondaire">{T.aidesCategories[categorie]}</p>

        {lignes.length === 0 ? (
          <p className="mt-4 text-sm text-secondaire" data-test="classement-vide">
            {T.vide}
          </p>
        ) : (
          <ol className="mt-4 space-y-1.5">
            {lignes.map((ligne, index) => (
              <LigneDuClassement
                key={`${ligne.place}-${index}`}
                ligne={ligne}
                categorie={categorie}
                photo={ligne.joueurId === null ? null : (donnees.photos.get(ligne.joueurId) ?? null)}
              />
            ))}
          </ol>
        )}
        <p className="mt-3 text-[0.7rem] text-secondaire">{T.aide}</p>
      </section>
    </div>
  );
}

/** « ex æquo · toi · anonyme pour les autres » : ce qui s'applique, rien de plus. */
function sousTitre(ligne: LigneClassee): string {
  const parties: (string | null)[] = [
    ligne.exAequo ? T.exAequo : null,
    ligne.estMoi ? T.toi : null,
    ligne.estMoi && !ligne.visible ? T.toiAnonyme : null,
  ];
  return parties.filter((partie): partie is string => partie !== null).join(" · ");
}

function valeurLisible(ligne: LigneClassee, categorie: CategorieClassement): string {
  if (categorie === "serie") return accorder(ligne.valeur, T.jour, T.jours);
  if (categorie === "validees") return accorder(ligne.valeur, T.quete, T.quetes);
  return `${formaterNombre(ligne.valeur)} ${T.pts}`;
}

function LigneDuClassement({
  ligne,
  categorie,
  photo,
}: {
  ligne: LigneClassee;
  categorie: CategorieClassement;
  photo: string | null;
}) {
  // Pas de podium pour un zéro : un lundi matin, personne n'a encore de points de la semaine.
  const podium = ligne.place <= 3 && ligne.valeur > 0;
  return (
    <li
      className={`verre flex items-center gap-3 px-3 py-2 ${ligne.estMoi ? "border-accent" : ""}`}
      data-test={ligne.estMoi ? "ligne-moi" : ligne.nomme ? "ligne-nommee" : "ligne-masquee"}
    >
      <span
        className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-black ${
          podium ? "bg-accent text-fond" : "border border-texte/25 text-texte"
        }`}
        data-test="place"
      >
        {formaterNombre(ligne.place)}
      </span>

      {ligne.nomme && photo !== null ? (
        // eslint-disable-next-line @next/next/no-img-element -- adresse signée, à ne pas mettre en cache côté serveur
        <img src={photo} alt="" className="size-10 shrink-0 rounded-full object-cover" data-test="miniature" />
      ) : ligne.nomme ? (
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-carte text-sm font-bold text-texte"
          aria-hidden="true"
          data-test="miniature"
        >
          {initiales(ligne.prenom ?? "", ligne.nom ?? "")}
        </span>
      ) : (
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-carte text-texte/50"
          aria-hidden="true"
          data-test="silhouette"
        >
          <UserRound className="size-5" />
        </span>
      )}

      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-tight font-semibold break-words text-texte" data-test="nom-classe">
          {ligne.nomme ? `${ligne.prenom ?? ""} ${ligne.nom ?? ""}` : T.masque}
        </span>
        {sousTitre(ligne) === "" ? null : (
          <span className="block text-[0.7rem] text-texte/70">{sousTitre(ligne)}</span>
        )}
      </span>

      <span className="flex shrink-0 flex-col items-end">
        <span className="text-sm font-bold text-texte tabular-nums" data-test="valeur-classee">
          {valeurLisible(ligne, categorie)}
        </span>
        <span className="text-[0.7rem] text-texte/70" data-test="rang-classe">
          {T.rang}{" "}
          <span className="font-titre text-sm font-black italic text-accent">{ligne.rang}</span>
        </span>
      </span>
    </li>
  );
}

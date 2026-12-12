import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { ShieldCheck } from "@/components/Pictos";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterHorodatage } from "@/lib/affichage";
import type { ClubAValider } from "@/lib/club/validation";
import { deciderClub } from "@/lib/supporter/actions";
import { textes } from "@/textes/fr";

const T = textes.validationClub;

function etat(club: ClubAValider): string {
  if (club.valideLe !== null) return club.publieLe === null ? T.etatValide : T.etatValidePublie;
  return club.demandeeLe === null ? T.etatPublieSansValidation : T.etatAttend;
}

/** Réglages → Clubs à valider (D112) : montré aux validateurs de CLUB XI seulement. */
export function ClubsAValider({
  clubs,
  message,
}: {
  clubs: readonly ClubAValider[];
  message?: "valide" | "refuse";
}) {
  return (
    <section className="panneau mb-4" id="clubs-a-valider" data-test="section-clubs-a-valider">
      <TitrePanneau icone={ShieldCheck}>{T.titre}</TitrePanneau>
      <p className="mt-1 text-xs text-secondaire">{T.aide}</p>
      {message === undefined ? null : (
        <p className="message-succes mt-3 text-sm" role="status" data-test="validation-confirmee">
          {message === "valide" ? T.valideConfirme : T.refuseConfirme}
        </p>
      )}
      {clubs.length === 0 ? (
        <p className="mt-3 text-sm text-secondaire">{T.aucun}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {clubs.map((club) => (
            <li key={club.id} className="rounded-xl border border-secondaire/20 p-3" data-test="club-a-valider" data-club={club.id}>
              <p className="break-words text-texte">
                {club.nom}
                {club.ville === "" ? "" : ` · ${club.ville}`}
              </p>
              <p className="mt-1 text-sm break-words text-secondaire">
                {`${T.affiliation} : ${club.numeroAffiliation ?? T.sansAffiliation}`}
                <br />
                {`${T.responsable} : ${club.responsables ?? ""}`}
              </p>
              <p className="mt-1 text-xs text-secondaire">
                {etat(club)}
                {club.demandeeLe === null ? "" : ` · ${formaterHorodatage(club.demandeeLe)}`}
              </p>
              <div className="mt-3 flex gap-2">
                {club.valideLe === null ? (
                  <form action={deciderClub} className="flex-1">
                    <input type="hidden" name="clubId" value={club.id} />
                    <input type="hidden" name="valide" value="1" />
                    <input type="hidden" name="nom" value={club.nom} />
                    <input type="hidden" name="numero" value={club.numeroAffiliation ?? ""} />
                    <BoutonEnvoi libelle={T.valider} dataTest="valider-club" />
                  </form>
                ) : null}
                <form action={deciderClub} className="flex-1">
                  <input type="hidden" name="clubId" value={club.id} />
                  <input type="hidden" name="valide" value="0" />
                  <BoutonEnvoi libelle={club.valideLe === null ? T.refuser : T.retirer} secondaire dataTest="refuser-club" />
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { IdCard, MapPin, Trash2, Users } from "@/components/Pictos";

import { Champ } from "@/components/Champ";
import { ChoixLogo } from "@/components/club/ChoixLogo";
import { LogoClub } from "@/components/club/LogoClub";
import { TitrePanneau } from "@/components/TitrePanneau";
import {
  ajouterMembreBureau,
  ajouterStade,
  enregistrerFicheClub,
  supprimerMembreBureau,
  supprimerStade,
} from "@/lib/club/actions";
import type { FicheClub as Fiche } from "@/lib/club/types";
import { textes } from "@/textes/fr";

const T = textes.parametres;

/**
 * La fiche du club dans Paramètres (D85) : identité, siège, couleurs, e-mail
 * officiel, puis les stades et le bureau. Réservée au responsable (l'écran
 * l'est ; la base refuse toute écriture d'un autre rôle).
 */
export function FicheClub({
  clubId,
  clubNom,
  fiche,
  logo,
  validationEnJeu,
}: {
  clubId: string;
  clubNom: string;
  fiche: Fiche | "pas-a-jour";
  /** Le logo (D110) : son adresse signée, ou « pas-a-jour » sans la migration 0026. */
  logo: string | null | "pas-a-jour";
  /** Publié, validé ou en attente (D112) : changer le numéro fait tout redemander. */
  validationEnJeu: boolean;
}) {
  if (fiche === "pas-a-jour") {
    return (
      <section className="panneau mb-4" data-test="section-fiche-club">
        <TitrePanneau icone={IdCard}>{T.sectionFiche}</TitrePanneau>
        <p className="message-attention mt-3 text-sm" data-test="fiche-pas-a-jour">
          {T.fichePasAJour}
        </p>
      </section>
    );
  }

  return (
    <>
      <section className="panneau mb-4" data-test="section-fiche-club">
        <TitrePanneau icone={IdCard}>{T.sectionFiche}</TitrePanneau>
        <p className="mt-2 text-xs text-secondaire">{T.ficheAide}</p>
        {/* Le logo du club (D110), comme une photo : déposé ici par le responsable. */}
        <div className="mt-4" data-test="fiche-logo">
          <p className="text-sm font-medium text-texte">{T.logoTitre}</p>
          {logo === "pas-a-jour" ? (
            <p className="mt-1 text-xs text-secondaire">{T.logoPasAJour}</p>
          ) : (
            <div className="mt-2 flex items-center gap-4">
              <LogoClub adresse={logo} club={clubNom} taille={72} className="logo-club-fiche" />
              <div className="min-w-0 flex-1">
                <ChoixLogo clubId={clubId} aUnLogo={logo !== null} />
                <p className="mt-2 text-xs text-secondaire">{T.logoAide}</p>
              </div>
            </div>
          )}
        </div>
        <form action={enregistrerFicheClub} className="mt-3 space-y-3">
          <input type="hidden" name="clubId" value={clubId} />
          <Champ id="fiche-affiliation" libelle={T.ficheAffiliation}>
            <input
              id="fiche-affiliation"
              name="numeroAffiliation"
              className="champ"
              inputMode="numeric"
              maxLength={12}
              defaultValue={fiche.numeroAffiliation ?? ""}
              data-test="champ-affiliation"
            />
          </Champ>
          {validationEnJeu ? (
            <p className="text-xs text-secondaire">{textes.validationClub.changementAide}</p>
          ) : null}
          <Champ id="fiche-ligue" libelle={T.ficheLigue}>
            <input id="fiche-ligue" name="ligue" className="champ" maxLength={80} defaultValue={fiche.ligue ?? ""} />
          </Champ>
          <Champ id="fiche-district" libelle={T.ficheDistrict}>
            <input
              id="fiche-district"
              name="district"
              className="champ"
              maxLength={80}
              defaultValue={fiche.district ?? ""}
            />
          </Champ>
          <Champ
            id="fiche-siege"
            libelle={T.ficheSiege}
            aide={<p className="mt-1 text-[0.7rem] text-secondaire">{T.ficheSiegeAide}</p>}
          >
            <textarea
              id="fiche-siege"
              name="siege"
              className="champ min-h-24"
              maxLength={200}
              defaultValue={fiche.siege ?? ""}
              data-test="champ-siege"
            />
          </Champ>
          <Champ id="fiche-couleurs" libelle={T.ficheCouleurs}>
            <input
              id="fiche-couleurs"
              name="couleurs"
              className="champ"
              maxLength={60}
              defaultValue={fiche.couleurs ?? ""}
            />
          </Champ>
          <Champ
            id="fiche-email"
            libelle={T.ficheEmail}
            aide={<p className="mt-1 text-[0.7rem] text-secondaire">{T.ficheEmailAide}</p>}
          >
            <input
              id="fiche-email"
              name="emailOfficiel"
              type="email"
              className="champ"
              maxLength={120}
              defaultValue={fiche.emailOfficiel ?? ""}
              data-test="champ-email-officiel"
            />
          </Champ>
          <Champ id="fiche-equipes" libelle={T.ficheNombreEquipes}>
            <input
              id="fiche-equipes"
              name="nombreEquipes"
              type="number"
              inputMode="numeric"
              min={0}
              max={99}
              className="champ"
              defaultValue={fiche.nombreEquipes ?? ""}
            />
          </Champ>
          <BoutonEnvoi libelle={T.enregistrer} dataTest="enregistrer-fiche" />
        </form>
      </section>

      <section className="panneau mb-4" data-test="section-stades">
        <TitrePanneau icone={MapPin}>{T.sectionStades}</TitrePanneau>
        {fiche.stades.length === 0 ? (
          <p className="mt-3 text-sm text-secondaire">{T.aucunStade}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {fiche.stades.map((stade) => (
              <li key={stade.id} className="flex items-start justify-between gap-3" data-test="stade">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-texte">{stade.nom}</span>
                  {stade.adresse === "" ? null : (
                    <span className="block text-xs text-secondaire">{stade.adresse}</span>
                  )}
                </span>
                <form action={supprimerStade}>
                  <input type="hidden" name="stadeId" value={stade.id} />
                  <button type="submit" className="bouton-fleche" aria-label={T.supprimer}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={ajouterStade} className="mt-4 space-y-3 border-t border-secondaire/20 pt-4">
          <input type="hidden" name="clubId" value={clubId} />
          <Champ id="stade-nom" libelle={T.stadeNom}>
            <input id="stade-nom" name="nom" className="champ" maxLength={80} required />
          </Champ>
          <Champ id="stade-adresse" libelle={T.stadeAdresse}>
            <input id="stade-adresse" name="adresse" className="champ" maxLength={200} />
          </Champ>
          <BoutonEnvoi libelle={T.nouveauStade} dataTest="ajouter-stade" secondaire />
        </form>
      </section>

      <section className="panneau mb-4" data-test="section-bureau">
        <TitrePanneau icone={Users}>{T.sectionBureau}</TitrePanneau>
        <p className="mt-2 text-xs text-secondaire">{T.bureauAide}</p>
        {fiche.bureau.length === 0 ? (
          <p className="mt-3 text-sm text-secondaire">{T.aucunMembreBureau}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {fiche.bureau.map((membre) => (
              <li key={membre.id} className="flex items-start justify-between gap-3" data-test="membre-bureau">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-texte">{membre.nom}</span>
                  <span className="block text-xs text-secondaire">{membre.role}</span>
                </span>
                <form action={supprimerMembreBureau}>
                  <input type="hidden" name="membreId" value={membre.id} />
                  <button type="submit" className="bouton-fleche" aria-label={T.supprimer}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={ajouterMembreBureau} className="mt-4 space-y-3 border-t border-secondaire/20 pt-4">
          <input type="hidden" name="clubId" value={clubId} />
          <Champ id="bureau-nom" libelle={T.bureauNom}>
            <input id="bureau-nom" name="nom" className="champ" maxLength={80} required />
          </Champ>
          <Champ id="bureau-role" libelle={T.bureauRole}>
            <input id="bureau-role" name="role" className="champ" maxLength={80} required />
          </Champ>
          <BoutonEnvoi libelle={T.nouveauMembreBureau} dataTest="ajouter-membre-bureau" secondaire />
        </form>
      </section>
    </>
  );
}

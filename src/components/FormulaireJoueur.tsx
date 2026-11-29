import type { Equipe } from "@/lib/club/types";
import { paysParNom } from "@/lib/joueurs/pays";
import { estMineur, PIEDS, POSTES, type Joueur } from "@/lib/joueurs/types";
import { textes } from "@/textes/fr";

/**
 * Les champs d'une fiche joueur, partagés par la création et la modification :
 * les deux écrans doivent proposer exactement les mêmes champs, sinon un champ
 * n'est saisissable qu'à un seul moment.
 *
 * `joueur` vaut `null` à la création. `equipes` ne sert qu'à la création : le
 * rattachement se gère ensuite depuis la fiche, où un joueur peut appartenir à
 * plusieurs équipes.
 */
export function FormulaireJoueur({
  joueur,
  equipes,
  aujourdhui,
}: {
  joueur: Joueur | null;
  equipes: readonly Equipe[] | null;
  aujourdhui: string;
}) {
  const mineur = joueur !== null && estMineur(joueur.dateNaissance, aujourdhui);

  return (
    <>
      <div>
        <label className="etiquette" htmlFor="prenom">
          {textes.fiche.prenom}
        </label>
        <input
          id="prenom"
          name="prenom"
          className="champ"
          defaultValue={joueur?.prenom ?? ""}
          maxLength={60}
          required
          data-test="champ-prenom"
        />
      </div>

      <div>
        <label className="etiquette" htmlFor="nom">
          {textes.fiche.nomDeFamille}
        </label>
        <input
          id="nom"
          name="nom"
          className="champ"
          defaultValue={joueur?.nom ?? ""}
          maxLength={60}
          required
          data-test="champ-nom"
        />
      </div>

      <div>
        <label className="etiquette" htmlFor="dateNaissance">
          {textes.fiche.neLe}
        </label>
        <input
          id="dateNaissance"
          name="dateNaissance"
          type="date"
          className="champ"
          defaultValue={joueur?.dateNaissance ?? ""}
          max={aujourdhui}
          required
          data-test="champ-naissance"
        />
      </div>

      <div>
        <label className="etiquette" htmlFor="numero">
          {textes.fiche.numero}
        </label>
        <input
          id="numero"
          name="numero"
          type="number"
          min="1"
          max="99"
          className="champ"
          defaultValue={joueur?.numero ?? ""}
          data-test="champ-numero"
        />
      </div>

      <div>
        <label className="etiquette" htmlFor="tailleCm">
          {textes.fiche.taille}
        </label>
        <input
          id="tailleCm"
          name="tailleCm"
          type="number"
          min="120"
          max="230"
          className="champ"
          defaultValue={joueur?.tailleCm ?? ""}
          data-test="champ-taille"
        />
        <p className="mt-1 text-xs text-secondaire">{textes.fiche.tailleAide}</p>
      </div>

      <div>
        <label className="etiquette" htmlFor="nationalite">
          {textes.fiche.nationalite}
        </label>
        <select
          id="nationalite"
          name="nationalite"
          className="champ"
          defaultValue={joueur?.nationalite ?? ""}
          data-test="champ-nationalite"
        >
          <option value="">{textes.fiche.nationaliteAucune}</option>
          {paysParNom().map((pays) => (
            <option key={pays.code} value={pays.code}>
              {pays.nom}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="etiquette" htmlFor="piedFort">
          {textes.fiche.piedFort}
        </label>
        <select
          id="piedFort"
          name="piedFort"
          className="champ"
          defaultValue={joueur?.piedFort ?? "droit"}
        >
          {PIEDS.map((pied) => (
            <option key={pied} value={pied}>
              {textes.pieds[pied]}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className="etiquette">{textes.fiche.postes}</legend>
        <div className="space-y-2">
          {POSTES.map((poste) => (
            <label key={poste} className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                name="postes"
                value={poste}
                defaultChecked={joueur?.postes.includes(poste) ?? false}
                className="size-5 accent-accent"
              />
              {textes.postes[poste]}
            </label>
          ))}
        </div>
      </fieldset>

      {equipes !== null ? (
        <div>
          <label className="etiquette" htmlFor="equipeId">
            {textes.fiche.equipe}
          </label>
          <select id="equipeId" name="equipeId" className="champ" defaultValue="">
            <option value="">{textes.effectif.sansEquipe}</option>
            {equipes.map((equipe) => (
              <option key={equipe.id} value={equipe.id}>
                {equipe.nom}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <fieldset className="border-t border-secondaire/20 pt-4">
        <legend className="etiquette">{textes.fiche.titreConsentements}</legend>
        <p className="mb-3 text-xs text-secondaire">{textes.fiche.sousTitreConsentements}</p>

        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="consentementDonnees"
            defaultChecked={joueur?.consentementDonneesLe !== null && joueur !== null}
            className="mt-1 size-5 shrink-0 accent-accent"
            data-test="consentement-donnees"
          />
          <span>{textes.fiche.consentementDonnees}</span>
        </label>

        {/* Le consentement au partage de la carte n'est PAS ici : il appartient
            au joueur, qui le donnera lui-même. Le club ne coche pas à sa place. */}
        <p className="mt-3 text-xs text-secondaire">
          {textes.fiche.consentementPartageAuJoueur}
        </p>
      </fieldset>

      <fieldset className="border-t border-secondaire/20 pt-4">
        <legend className="etiquette">{textes.fiche.titreRepresentant}</legend>
        {mineur ? (
          <p className="mb-3 text-xs text-incertain">{textes.fiche.joueurMineur}</p>
        ) : null}

        <div>
          <label className="etiquette" htmlFor="representantLegalNom">
            {textes.fiche.representantNom}
          </label>
          <input
            id="representantLegalNom"
            name="representantLegalNom"
            className="champ"
            defaultValue={joueur?.representantLegalNom ?? ""}
            maxLength={120}
          />
        </div>

        <div className="mt-3">
          <label className="etiquette" htmlFor="representantLegalContact">
            {textes.fiche.representantContact}
          </label>
          <input
            id="representantLegalContact"
            name="representantLegalContact"
            className="champ"
            defaultValue={joueur?.representantLegalContact ?? ""}
            maxLength={180}
          />
        </div>

        <label className="mt-3 flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="consentementRepresentant"
            defaultChecked={joueur?.consentementRepresentantLe !== null && joueur !== null}
            className="mt-1 size-5 shrink-0 accent-accent"
          />
          <span>{textes.fiche.consentementRepresentant}</span>
        </label>
      </fieldset>
    </>
  );
}

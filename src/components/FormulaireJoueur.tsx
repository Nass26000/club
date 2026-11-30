import { Champ } from "@/components/Champ";
import { paysParNom } from "@/lib/joueurs/pays";
import { estMineur, PIEDS, POSTES, type Joueur } from "@/lib/joueurs/types";
import { textes } from "@/textes/fr";

/**
 * Les champs de la fiche joueur, en modification (`/joueurs/[id]?modifier=1`).
 * La création passe par la fenêtre de fiche de l'Effectif ; le rattachement aux
 * équipes se gère depuis la fiche, où un joueur peut appartenir à plusieurs.
 */
type Proprietes = { joueur: Joueur; aujourdhui: string };

export function FormulaireJoueur({ joueur, aujourdhui }: Proprietes) {
  const mineur = estMineur(joueur.dateNaissance, aujourdhui);

  return (
    <>
      <Champ id="prenom" libelle={textes.fiche.prenom}>
        <input
          id="prenom"
          name="prenom"
          className="champ"
          defaultValue={joueur.prenom}
          maxLength={60}
          required
          data-test="champ-prenom"
        />
      </Champ>

      <Champ id="nom" libelle={textes.fiche.nomDeFamille}>
        <input
          id="nom"
          name="nom"
          className="champ"
          defaultValue={joueur.nom}
          maxLength={60}
          required
          data-test="champ-nom"
        />
      </Champ>

      <Champ id="dateNaissance" libelle={textes.fiche.neLe}>
        <input
          id="dateNaissance"
          name="dateNaissance"
          type="date"
          className="champ"
          defaultValue={joueur.dateNaissance}
          max={aujourdhui}
          required
          data-test="champ-naissance"
        />
      </Champ>

      <Champ id="numero" libelle={textes.fiche.numero}>
        <input
          id="numero"
          name="numero"
          type="number"
          min="1"
          max="99"
          className="champ"
          defaultValue={joueur.numero ?? ""}
          data-test="champ-numero"
        />
      </Champ>

      <Champ
        id="tailleCm"
        libelle={textes.fiche.taille}
        aide={<p className="mt-1 text-xs text-secondaire">{textes.fiche.tailleAide}</p>}
      >
        <input
          id="tailleCm"
          name="tailleCm"
          type="number"
          min="120"
          max="230"
          className="champ"
          defaultValue={joueur.tailleCm ?? ""}
          data-test="champ-taille"
        />
      </Champ>

      <Champ id="nationalite" libelle={textes.fiche.nationalite}>
        <select
          id="nationalite"
          name="nationalite"
          className="champ"
          defaultValue={joueur.nationalite ?? ""}
          data-test="champ-nationalite"
        >
          <option value="">{textes.fiche.nationaliteAucune}</option>
          {paysParNom().map((pays) => (
            <option key={pays.code} value={pays.code}>
              {pays.nom}
            </option>
          ))}
        </select>
      </Champ>

      <Champ id="piedFort" libelle={textes.fiche.piedFort}>
        <select id="piedFort" name="piedFort" className="champ" defaultValue={joueur.piedFort}>
          {PIEDS.map((pied) => (
            <option key={pied} value={pied}>
              {textes.pieds[pied]}
            </option>
          ))}
        </select>
      </Champ>

      <fieldset>
        <legend className="etiquette">{textes.fiche.postes}</legend>
        <div className="space-y-2">
          {POSTES.map((poste) => (
            <label key={poste} className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                name="postes"
                value={poste}
                defaultChecked={joueur.postes.includes(poste)}
                className="size-5 accent-accent"
              />
              {textes.postes[poste]}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="border-t border-secondaire/20 pt-4">
        <legend className="etiquette">{textes.fiche.titreConsentements}</legend>
        <p className="mb-3 text-xs text-secondaire">{textes.fiche.sousTitreConsentements}</p>

        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="consentementDonnees"
            defaultChecked={joueur.consentementDonneesLe !== null}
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

        <Champ id="representantLegalNom" libelle={textes.fiche.representantNom}>
          <input
            id="representantLegalNom"
            name="representantLegalNom"
            className="champ"
            defaultValue={joueur.representantLegalNom ?? ""}
            maxLength={120}
          />
        </Champ>

        <Champ
          id="representantLegalContact"
          libelle={textes.fiche.representantContact}
          className="mt-3"
        >
          <input
            id="representantLegalContact"
            name="representantLegalContact"
            className="champ"
            defaultValue={joueur.representantLegalContact ?? ""}
            maxLength={180}
          />
        </Champ>

        <label className="mt-3 flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="consentementRepresentant"
            defaultChecked={joueur.consentementRepresentantLe !== null}
            className="mt-1 size-5 shrink-0 accent-accent"
          />
          <span>{textes.fiche.consentementRepresentant}</span>
        </label>
      </fieldset>
    </>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Champ } from "@/components/Champ";
import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { listerEquipes } from "@/lib/club/depot";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import { creerUnEvenement } from "@/lib/evenements/actions";
import { estTypeEvenement } from "@/lib/evenements/types";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreNouvelEvenement };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string; equipe?: string; type?: string };

/** Créer un entraînement ou un match (`?type=seance` le choisit d'avance). */
export default async function PageNouvelEvenement({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("calendrier", { suite: "/evenements/nouveau" });

  const parametres = await searchParams;
  const { clubId, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <BasePasAJour />
      </Cadre>
    );
  }
  if (clubId === null) redirect("/accueil");
  // Programmer est un geste du staff : un joueur qui force l'adresse est renvoyé
  // (et la base refuserait de toute façon l'enregistrement).
  if (contexte.active?.role === "joueur") redirect("/entrainement");

  let equipes;
  try {
    equipes = await listerEquipes(clubId);
  } catch (souci) {
    return (
      <Cadre>
        <MessageErreur souci={souci} />
      </Cadre>
    );
  }

  if (equipes.length === 0) {
    return (
      <Cadre>
        <p className="message-attention" data-test="aucune-equipe">
          {textes.erreurs.aucuneEquipe}
        </p>
      </Cadre>
    );
  }

  return (
    <Cadre>
      <ErreurDeLAdresse code={parametres.erreur} />

      <form
        action={creerUnEvenement}
        className="panneau space-y-4"
        data-test="formulaire-evenement"
      >
        <Champ id="type" libelle={textes.evenements.champType}>
          <select
            id="type"
            name="type"
            className="champ"
            defaultValue={estTypeEvenement(parametres.type) ? parametres.type : "seance"}
            data-test="champ-type"
          >
            <option value="seance">{textes.evenements.seance}</option>
            <option value="match">{textes.evenements.match}</option>
          </select>
        </Champ>

        <Champ id="equipeId" libelle={textes.evenements.champEquipe}>
          <select
            id="equipeId"
            name="equipeId"
            className="champ"
            defaultValue={parametres.equipe ?? equipes[0]?.id ?? ""}
            data-test="champ-equipe"
          >
            {equipes.map((equipe) => (
              <option key={equipe.id} value={equipe.id}>
                {equipe.nom}
              </option>
            ))}
          </select>
        </Champ>

        <div className="flex gap-3">
          <Champ id="date" libelle={textes.evenements.champDate} className="min-w-0 flex-1">
            <input
              id="date"
              name="date"
              type="date"
              className="champ"
              required
              data-test="champ-date"
            />
          </Champ>
          <Champ id="heure" libelle={textes.evenements.champHeure} className="min-w-0 flex-1">
            <input id="heure" name="heure" type="time" className="champ" data-test="champ-heure" />
          </Champ>
        </div>

        <Champ id="lieu" libelle={textes.evenements.champLieu}>
          <input id="lieu" name="lieu" className="champ" maxLength={120} data-test="champ-lieu" />
        </Champ>

        <Champ id="adversaire" libelle={textes.evenements.champAdversaire}>
          <input
            id="adversaire"
            name="adversaire"
            className="champ"
            maxLength={80}
            data-test="champ-adversaire"
          />
        </Champ>

        <Champ
          id="competition"
          libelle={textes.evenements.champCompetition}
          aide={
            <p className="mt-1 text-xs text-secondaire">{textes.evenements.champCompetitionAide}</p>
          }
        >
          <input
            id="competition"
            name="competition"
            className="champ"
            maxLength={80}
            data-test="champ-competition"
          />
        </Champ>

        <Champ
          id="domicile"
          libelle={textes.evenements.champDomicile}
          aide={
            <p className="mt-1 text-xs text-secondaire">{textes.evenements.champDomicileAide}</p>
          }
        >
          <select id="domicile" name="domicile" className="champ" defaultValue="">
            <option value="">{textes.evenements.lieuNonPrecise}</option>
            <option value="domicile">{textes.evenements.aDomicile}</option>
            <option value="exterieur">{textes.evenements.aLExterieur}</option>
          </select>
        </Champ>

        <Champ id="objectif" libelle={textes.evenements.champObjectif}>
          <textarea
            id="objectif"
            name="objectif"
            className="champ"
            rows={3}
            maxLength={500}
            data-test="champ-objectif"
          />
        </Champ>

        <button type="submit" className="bouton-principal" data-test="creer-evenement">
          {textes.evenements.creer}
        </button>
      </form>
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <CadreEcran>
      <EnTeteModule
        module={textes.evenements.nouveau}
        retour={{ libelle: textes.evenements.titreCalendrier, href: "/calendrier" }}
      />
      {children}
    </CadreEcran>
  );
}

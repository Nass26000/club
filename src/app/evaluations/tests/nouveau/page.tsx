import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Champ } from "@/components/Champ";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { CadreEvaluations } from "@/components/OngletsEvaluations";
import { estStaff } from "@/lib/club/roles";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import { libelleMethode, libelleSens } from "@/lib/affichage";
import { enregistrerProtocole } from "@/lib/evaluation/actions";
import { lireProtocole } from "@/lib/evaluation/depot";
import { METHODES, SENS, type Protocole } from "@/lib/evaluation/types";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreNouveauProtocole };
export const dynamic = "force-dynamic";

type Parametres = { id?: string; erreur?: string };

/** E08 — créer ou modifier un test. Un test qui a servi n'arrive jamais ici. */
export default async function PageNouveauProtocole({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("evaluations", { suite: "/evaluations/tests/nouveau" });

  const parametres = await searchParams;
  const { clubId, contexte } = await lireClubActif();

  if (contexte.basePasAJour) return <Cadre><BasePasAJour /></Cadre>;
  if (clubId === null) redirect("/accueil");

  // Écran d'organisation : la base refuserait de toute façon, mais un joueur
  // n'a rien à faire devant un formulaire qui finira par un refus.
  if (!estStaff(contexte.active?.role)) redirect("/accueil");

  let existant: Protocole | null = null;
  let souci: unknown = null;

  if (parametres.id !== undefined && parametres.id.length > 0) {
    try {
      existant = await lireProtocole(parametres.id, clubId);
    } catch (probleme) {
      souci = probleme;
    }
  }

  if (souci !== null) return <Cadre><MessageErreur souci={souci} /></Cadre>;

  return (
    <Cadre>
      <ErreurDeLAdresse code={parametres.erreur} />

      {existant?.verrouille === true ? (
        <p className="message-attention mb-4" data-test="protocole-verrouille">
          {textes.protocoles.verrouilleAide}
        </p>
      ) : null}

      <form action={enregistrerProtocole} className="panneau space-y-4" data-test="formulaire-protocole">
        {existant === null ? null : (
          <input type="hidden" name="protocoleId" value={existant.id} />
        )}

        <Champ id="nom" libelle={textes.protocoles.champNom}>
          <input
            id="nom"
            name="nom"
            type="text"
            required
            maxLength={80}
            className="champ"
            defaultValue={existant?.nom ?? ""}
          />
        </Champ>

        <Champ id="dimension" libelle={textes.protocoles.champDimension}>
          <input
            id="dimension"
            name="dimension"
            type="text"
            required
            maxLength={60}
            className="champ"
            defaultValue={existant?.dimension ?? ""}
          />
        </Champ>

        <div className="flex gap-3">
          <Champ id="unite" libelle={textes.protocoles.champUnite} className="flex-1">
            <input
              id="unite"
              name="unite"
              type="text"
              required
              maxLength={10}
              className="champ"
              defaultValue={existant?.unite ?? ""}
            />
          </Champ>
          <Champ id="decimales" libelle={textes.protocoles.champDecimales} className="flex-1">
            <input
              id="decimales"
              name="decimales"
              type="number"
              min="0"
              max="3"
              required
              className="champ"
              defaultValue={existant?.decimales ?? 2}
            />
          </Champ>
        </div>

        <Champ id="sens" libelle={textes.protocoles.champSens}>
          <select id="sens" name="sens" className="champ" defaultValue={existant?.sens ?? "plus_bas"}>
            {SENS.map((sens) => (
              <option key={sens} value={sens}>
                {libelleSens(sens)}
              </option>
            ))}
          </select>
        </Champ>

        <Champ
          id="methode"
          libelle={textes.protocoles.champMethode}
          aide={
            <p className="mt-1 text-xs text-secondaire">{textes.protocoles.methodeVideoAide}</p>
          }
        >
          <select
            id="methode"
            name="methode"
            className="champ"
            defaultValue={existant?.methode ?? "saisie"}
          >
            {METHODES.map((methode) => (
              <option key={methode} value={methode}>
                {libelleMethode(methode)}
              </option>
            ))}
          </select>
        </Champ>

        <div className="flex gap-3">
          <Champ
            id="nbTentatives"
            libelle={textes.protocoles.champNbTentatives}
            className="flex-1"
          >
            <input
              id="nbTentatives"
              name="nbTentatives"
              type="number"
              min="1"
              max="10"
              required
              className="champ"
              defaultValue={existant?.nbTentatives ?? 1}
            />
          </Champ>
          <Champ id="erreurType" libelle={textes.protocoles.champErreurType} className="flex-1">
            <input
              id="erreurType"
              name="erreurType"
              type="text"
              inputMode="decimal"
              required
              className="champ"
              defaultValue={
                existant === null
                  ? ""
                  : formaterNombre(existant.erreurType, existant.decimales)
              }
            />
          </Champ>
        </div>

        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            name="erreurTypeMesuree"
            defaultChecked={existant?.erreurTypeMesuree ?? false}
            className="size-5 accent-accent"
          />
          {textes.protocoles.champErreurTypeMesuree}
        </label>
        <p className="text-xs text-incertain">{textes.protocoles.erreurTypeEstimeeAide}</p>

        <Champ id="materiel" libelle={textes.protocoles.champMateriel}>
          <textarea
            id="materiel"
            name="materiel"
            rows={2}
            maxLength={500}
            className="champ"
            defaultValue={existant?.materiel ?? ""}
          />
        </Champ>

        <Champ id="consignes" libelle={textes.protocoles.champConsignes}>
          <textarea
            id="consignes"
            name="consignes"
            rows={4}
            maxLength={2000}
            className="champ"
            defaultValue={existant?.consignes ?? ""}
          />
        </Champ>

        <BoutonEnvoi libelle={textes.protocoles.enregistrer} dataTest="enregistrer-protocole" />
      </form>
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <CadreEvaluations
      titre={textes.protocoles.nouveau}
      retour={{ libelle: textes.protocoles.titre, href: "/evaluations/tests" }}
    >
      {children}
    </CadreEvaluations>
  );
}

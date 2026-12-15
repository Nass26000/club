import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Champ } from "@/components/Champ";
import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { mettreAJourClassement } from "@/lib/classement/actions";
import { lireClassement, lireReglagesFff, type ReglagesFff } from "@/lib/classement/depot";
import { ADRESSE_FFF_MAX } from "@/lib/classement/releve";
import { BORNES_CLASSEMENT, type Classement, type LigneClassement } from "@/lib/classement/types";
import { listerEquipes } from "@/lib/club/depot";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import type { Equipe } from "@/lib/club/types";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreClassementModifier };
export const dynamic = "force-dynamic";

const T = textes.classement;
const C = textes.classement.colonnes;

/** Des rangées vides en plus, pour ajouter une équipe. */
const RANGEES_EN_PLUS = 2;

type Parametres = { equipe?: string; erreur?: string };

/** Les sept chiffres d'une équipe, dans l'ordre de la FFF. */
const CHIFFRES = [
  { cle: "points", titre: C.points, bornes: BORNES_CLASSEMENT.points },
  { cle: "joues", titre: C.joues, bornes: BORNES_CLASSEMENT.matchs },
  { cle: "gagnes", titre: C.gagnes, bornes: BORNES_CLASSEMENT.matchs },
  { cle: "nuls", titre: C.nuls, bornes: BORNES_CLASSEMENT.matchs },
  { cle: "perdus", titre: C.perdus, bornes: BORNES_CLASSEMENT.matchs },
  { cle: "butsPour", titre: C.butsPour, bornes: BORNES_CLASSEMENT.buts },
  { cle: "butsContre", titre: C.butsContre, bornes: BORNES_CLASSEMENT.buts },
] as const;

/**
 * La mise à jour du classement (D85), par le responsable : une carte par
 * équipe (place, nom, sept chiffres). La base refuse l'écriture à tout autre
 * rôle ; l'écran ne fait que ne pas la proposer.
 */
export default async function PageModifierClassement({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("classement", { suite: "/classement/modifier" });

  const parametres = await searchParams;
  const { clubId, estResponsable, contexte } = await lireClubActif();
  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <BasePasAJour />
      </Cadre>
    );
  }
  if (clubId === null) redirect("/accueil");
  if (!estResponsable) {
    return (
      <Cadre>
        <p className="message-attention text-sm" data-test="reserve-responsable">
          {T.reserveResponsable}
        </p>
      </Cadre>
    );
  }

  let equipe: Equipe | undefined;
  let classement: Classement | null | "pas-a-jour" = null;
  // L'adresse FFF du bouton « Actualiser » (D125) ; "pas-a-jour" sans la 0030.
  let reglages: ReglagesFff | null | "pas-a-jour" = null;
  try {
    const equipes = await listerEquipes(clubId);
    equipe = equipes.find((candidate) => candidate.id === parametres.equipe);
    if (equipe !== undefined) {
      [classement, reglages] = await Promise.all([
        lireClassement(clubId, equipe.id),
        lireReglagesFff(clubId, equipe.id),
      ]);
    }
  } catch (souci) {
    return (
      <Cadre>
        <MessageErreur souci={souci} />
      </Cadre>
    );
  }
  if (equipe === undefined) redirect("/classement");
  if (classement === "pas-a-jour") {
    return (
      <Cadre>
        <p className="message-attention text-sm">{T.pasAJour}</p>
      </Cadre>
    );
  }

  const lignes: (LigneClassement | null)[] = [
    ...(classement?.lignes ?? []),
    ...Array.from({ length: RANGEES_EN_PLUS }, () => null),
  ];

  return (
    <Cadre sousTitre={equipe.nom}>
      <ErreurDeLAdresse code={parametres.erreur} />
      <form action={mettreAJourClassement} className="space-y-4" data-test="formulaire-classement">
        <input type="hidden" name="equipeId" value={equipe.id} />
        <input type="hidden" name="rangees" value={lignes.length} />

        <section className="panneau space-y-3">
          <p className="text-xs text-secondaire">{T.modifierAide}</p>
          <Champ id="competition" libelle={T.champCompetition}>
            <input
              id="competition"
              name="competition"
              className="champ"
              maxLength={BORNES_CLASSEMENT.texte}
              required
              defaultValue={classement?.competition ?? ""}
              data-test="champ-competition"
            />
          </Champ>
          {reglages === "pas-a-jour" ? null : (
            <Champ id="sourceFff" libelle={T.champSourceFff}>
              <input
                id="sourceFff"
                name="sourceFff"
                type="url"
                inputMode="url"
                className="champ"
                maxLength={ADRESSE_FFF_MAX}
                placeholder={T.exempleSourceFff}
                defaultValue={reglages?.source ?? ""}
                aria-describedby="aide-sourceFff"
                data-test="champ-source-fff"
              />
              <p id="aide-sourceFff" className="mt-1 text-[0.7rem] text-secondaire">
                {T.aideSourceFff}
              </p>
            </Champ>
          )}
          <div className="flex gap-3">
            <Champ id="journee" libelle={T.champJournee} className="min-w-0 flex-1">
              <input
                id="journee"
                name="journee"
                type="number"
                inputMode="numeric"
                min={BORNES_CLASSEMENT.journee[0]}
                max={BORNES_CLASSEMENT.journee[1]}
                className="champ"
                required
                defaultValue={classement?.journee ?? 0}
                data-test="champ-journee"
              />
            </Champ>
            <Champ id="arreteLe" libelle={T.champArreteLe} className="min-w-0 flex-1">
              <input
                id="arreteLe"
                name="arreteLe"
                type="date"
                className="champ"
                required
                defaultValue={aujourdhuiAParis()}
              />
            </Champ>
          </div>
        </section>

        {lignes.map((ligne, index) => (
          <fieldset
            key={index}
            className={`panneau space-y-3${ligne?.estNous === true ? " border-accent" : ""}`}
            data-test="rangee-classement"
          >
            <legend className="sr-only">{T.rangee(index + 1)}</legend>
            <div className="flex gap-3">
              <Champ id={`place-${index}`} libelle={C.place.long} className="w-20 shrink-0">
                <input
                  id={`place-${index}`}
                  name={`place-${index}`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={BORNES_CLASSEMENT.lignes[1]}
                  className="champ"
                  defaultValue={ligne?.place ?? index + 1}
                />
              </Champ>
              <Champ id={`equipe-${index}`} libelle={C.equipe.long} className="min-w-0 flex-1">
                <input
                  id={`equipe-${index}`}
                  name={`equipe-${index}`}
                  className="champ"
                  maxLength={BORNES_CLASSEMENT.texte}
                  defaultValue={ligne?.equipe ?? ""}
                  data-test="champ-equipe"
                />
              </Champ>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {CHIFFRES.map((chiffre) => (
                <Champ
                  key={chiffre.cle}
                  id={`${chiffre.cle}-${index}`}
                  libelle={<abbr title={chiffre.titre.long} className="no-underline">{chiffre.titre.court}</abbr>}
                >
                  <input
                    id={`${chiffre.cle}-${index}`}
                    name={`${chiffre.cle}-${index}`}
                    type="number"
                    inputMode="numeric"
                    min={chiffre.bornes[0]}
                    max={chiffre.bornes[1]}
                    className="champ px-2 text-center"
                    defaultValue={ligne === null ? "" : ligne[chiffre.cle]}
                    aria-label={chiffre.titre.long}
                    data-test={`champ-${chiffre.cle}`}
                  />
                </Champ>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm text-texte">
              <input
                type="radio"
                name="nous"
                value={index}
                defaultChecked={ligne?.estNous === true}
                className="size-4 accent-accent"
              />
              {T.champNous}
            </label>
          </fieldset>
        ))}

        <BoutonEnvoi libelle={T.enregistrer} dataTest="enregistrer-classement" />
        <Link href={`/classement?equipe=${equipe.id}`} className="bouton-secondaire w-full">
          {T.annuler}
        </Link>
      </form>
    </Cadre>
  );
}

function Cadre({ children, sousTitre }: { children: React.ReactNode; sousTitre?: string }) {
  return (
    <CadreEcran>
      <EnTeteModule
        module={T.modifierTitre}
        {...(sousTitre === undefined ? {} : { sousTitre })}
        retour={{ libelle: T.titre, href: "/classement" }}
      />
      {children}
    </CadreEcran>
  );
}

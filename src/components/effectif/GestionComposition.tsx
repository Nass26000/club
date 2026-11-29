"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";

import { useRouter } from "next/navigation";

import { sauverComposition } from "@/lib/effectif/actions";
import {
  changerFormation,
  deplacer,
  memeComposition,
  proposer,
  verifierComposition,
  type Cible,
} from "@/lib/effectif/composition";
import type { JoueurEffectif } from "@/lib/effectif/depot";
import { lireApercuJoueur, type ApercuJoueur } from "@/lib/joueurs/apercu";
import {
  CASES,
  FAMILLE,
  FORMATIONS,
  type Composition,
  type Formation,
  type LigneComposition,
} from "@/lib/effectif/types";
import { formaterHorodatage } from "@/lib/affichage";
import { formaterNombre } from "@/lib/metier";
import { messageErreurBase } from "@/lib/messages";
import { textes } from "@/textes/fr";

import { CarteJoueur } from "./CarteJoueur";
import { FenetreSportive } from "./FenetreSportive";

type Etat = Pick<Composition, "formation" | "capitaine" | "lignes">;

/**
 * L'onglet « Gestion d'équipe » (capture 1) : la formation, le terrain avec
 * les onze titulaires, les bandeaux Remplaçants et Réservistes.
 *
 * Un seul geste pour tout déplacer, le même sur téléphone et sur ordinateur :
 * « Remplacer » (ou toucher une case vide), puis toucher la destination — un
 * joueur (échange), une case vide, ou un bandeau. Sur ordinateur, on peut en
 * plus glisser un joueur sur un autre. La composition reste locale jusqu'à
 * « Enregistrer », qui l'envoie d'un bloc à la base (D68).
 */
export function GestionComposition({
  equipeId,
  joueurs,
  initiale,
  peutModifier,
  refonteDisponible,
  onOuvrirFiche,
  onChangement,
  formationImposee,
}: {
  equipeId: string;
  /** Les joueurs de l'équipe, archivés exclus. */
  joueurs: readonly JoueurEffectif[];
  initiale: Composition;
  peutModifier: boolean;
  refonteDisponible: boolean;
  onOuvrirFiche: (joueurId: string) => void;
  /** Prévient le module qu'il y a des changements non enregistrés (changement d'équipe). */
  onChangement: (modifie: boolean) => void;
  /** Le dispositif de la tactique active (D72) : la formation se règle dans l'onglet Tactique. */
  formationImposee: Formation | null;
}) {
  const router = useRouter();
  const [reference, setReference] = useState<Etat>(initiale);
  const [etat, setEtat] = useState<Etat>(initiale);
  const [origine, setOrigine] = useState(initiale.origine);
  const [enMain, setEnMain] = useState<string | null>(null);
  const [caseEnAttente, setCaseEnAttente] = useState<number | null>(null);
  const [ouvert, setOuvert] = useState<{ id: string; apercu: Promise<ApercuJoueur | null> } | null>(null);
  // Les mesures déjà demandées : rouvrir un joueur ne redemande rien.
  const memoire = useRef(new Map<string, Promise<ApercuJoueur | null>>());
  const precharger = useCallback((joueurId: string) => {
    let demande = memoire.current.get(joueurId);
    if (demande === undefined) {
      demande = lireApercuJoueur(joueurId).catch(() => null);
      memoire.current.set(joueurId, demande);
    }
    return demande;
  }, []);
  const [message, setMessage] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);
  const [enCours, demarrer] = useTransition();
  const [glisse, setGlisse] = useState<string | null>(null);

  const parId = useMemo(() => new Map(joueurs.map((joueur) => [joueur.id, joueur])), [joueurs]);
  const modifie = !memeComposition(etat, reference);
  // Une proposition ou une reprise de feuille n'est pas encore enregistrée :
  // on peut l'enregistrer telle quelle, sans inventer un changement.
  const aEnregistrer = modifie || (origine !== "enregistree" && initiale.illisible !== true);

  useEffect(() => {
    onChangement(modifie);
  }, [modifie, onChangement]);
  // On compose même avant la migration 0010 ; seul l'enregistrement l'attend.
  const modifiable = peutModifier;

  // Prévenir avant de quitter la page avec des changements non enregistrés.
  useEffect(() => {
    if (!modifie) return;
    const avertir = (evenement: BeforeUnloadEvent) => evenement.preventDefault();
    window.addEventListener("beforeunload", avertir);
    return () => window.removeEventListener("beforeunload", avertir);
  }, [modifie]);

  const cases = CASES[etat.formation];
  const titulaireDe = (emplacement: number) =>
    etat.lignes.find((ligne) => ligne.statut === "titulaire" && ligne.emplacement === emplacement);
  const remplacants = etat.lignes.filter((ligne) => ligne.statut === "remplacant");
  const reservistes = etat.lignes.filter((ligne) => ligne.statut === "reserviste");

  const appliquer = useCallback((lignes: LigneComposition[]) => {
    setEtat((avant) => {
      // Un capitaine qui quitte le onze perd le brassard.
      const capitaineReste = lignes.some(
        (ligne) => ligne.joueur === avant.capitaine && ligne.statut === "titulaire"
      );
      return { ...avant, lignes, capitaine: capitaineReste ? avant.capitaine : null };
    });
    setMessage(null);
  }, []);

  function viser(cible: Cible) {
    if (enMain === null) return;
    appliquer(deplacer(etat.lignes, enMain, cible));
    setEnMain(null);
  }

  function toucherJoueur(joueurId: string) {
    if (enMain !== null && enMain !== joueurId) {
      viser({ type: "joueur", joueur: joueurId });
      return;
    }
    if (caseEnAttente !== null && modifiable) {
      appliquer(deplacer(etat.lignes, joueurId, { type: "case", emplacement: caseEnAttente }));
      setCaseEnAttente(null);
      return;
    }
    setEnMain(null);
    setOuvert({ id: joueurId, apercu: precharger(joueurId) });
  }

  function toucherCaseVide(emplacement: number) {
    if (!modifiable) return;
    if (enMain !== null) {
      viser({ type: "case", emplacement });
      return;
    }
    setCaseEnAttente((avant) => (avant === emplacement ? null : emplacement));
  }

  function enregistrer() {
    if (!refonteDisponible) {
      setMessage({ type: "erreur", texte: textes.module.migrationAJouer });
      return;
    }
    if (initiale.illisible === true) {
      setMessage({ type: "erreur", texte: textes.module.compositionIllisible });
      return;
    }
    const eligibles = new Set(joueurs.map((joueur) => joueur.id));
    if (verifierComposition(etat, eligibles) !== null) {
      setMessage({ type: "erreur", texte: textes.erreurs.compositionInvalide });
      return;
    }
    demarrer(async () => {
      try {
        const resultat = await sauverComposition({
          equipeId,
          formation: etat.formation,
          capitaine: etat.capitaine,
          lignes: etat.lignes,
          eligibles: [...eligibles],
        });
        if (resultat.ok) {
          setReference(etat);
          setOrigine("enregistree");
          setMessage({ type: "ok", texte: textes.module.enregistree });
          router.refresh();
        } else {
          setMessage({
            type: "erreur",
            texte:
              resultat.code === "SAISIE_INVALIDE"
                ? textes.erreurs.compositionInvalide
                : messageErreurBase(resultat.code),
          });
        }
      } catch {
        setMessage({ type: "erreur", texte: textes.module.erreurReseau });
      }
    });
  }

  // Glisser-déposer (ordinateur) : le même `deplacer` que le toucher.
  const glissable = (joueurId: string) =>
    modifiable
      ? {
          draggable: true,
          onDragStart: (evenement: React.DragEvent) => {
            evenement.dataTransfer.setData("text/plain", joueurId);
            evenement.dataTransfer.effectAllowed = "move";
            setGlisse(joueurId);
          },
          onDragEnd: () => setGlisse(null),
        }
      : {};
  const deposable = (cible: Cible) =>
    modifiable
      ? {
          onDragOver: (evenement: React.DragEvent) => {
            evenement.preventDefault();
            evenement.dataTransfer.dropEffect = "move";
          },
          onDrop: (evenement: React.DragEvent) => {
            evenement.preventDefault();
            const joueurId = evenement.dataTransfer.getData("text/plain");
            if (parId.has(joueurId)) appliquer(deplacer(etat.lignes, joueurId, cible));
            setGlisse(null);
          },
        }
      : {};

  const joueurOuvert = ouvert === null ? null : (parId.get(ouvert.id) ?? null);
  const ligneOuverte = etat.lignes.find((ligne) => ligne.joueur === ouvert?.id) ?? null;

  return (
    <div data-test="gestion-composition">
      {/* La formation, et l'état de la composition. */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm text-secondaire">
          {textes.module.formation}
          <select
            className="champ w-auto py-2 font-semibold text-texte"
            value={etat.formation}
            disabled={!modifiable || formationImposee !== null}
            title={formationImposee === null ? undefined : textes.tactique.lienComposition}
            onChange={(evenement) => {
              const formation = evenement.target.value as Formation;
              appliquer(
                changerFormation(etat.lignes, formation, (id) => parId.get(id)?.postes ?? [])
              );
              setEtat((avant) => ({ ...avant, formation }));
            }}
            data-test="choix-formation"
          >
            {FORMATIONS.map((formation) => (
              <option key={formation} value={formation}>
                {formation}
              </option>
            ))}
          </select>
        </label>
        {modifiable ? (
          <button
            type="button"
            className="bouton-secondaire px-3 py-2 text-sm"
            onClick={() =>
              appliquer(
                proposer(
                  etat.formation,
                  joueurs.map((joueur) => ({
                    id: joueur.id,
                    postes: joueur.postes,
                    disponible: joueur.disponibilite === null || joueur.disponibilite === "disponible",
                  }))
                )
              )
            }
            data-test="proposer"
          >
            {textes.module.proposer}
          </button>
        ) : null}
      </div>

      {formationImposee !== null ? (
        <p className="mb-3 text-xs text-secondaire" data-test="formation-imposee">{textes.tactique.lienComposition}</p>
      ) : null}
      {!refonteDisponible ? (
        <p className="message-attention mb-3" data-test="migration-a-jouer">
          {textes.module.migrationAJouer}
        </p>
      ) : null}
      {initiale.illisible === true ? (
        <p className="message-erreur mb-3" role="alert">{textes.module.compositionIllisible}</p>
      ) : null}
      {!peutModifier ? (
        <p className="mb-3 text-xs text-secondaire">{textes.module.lectureSeule}</p>
      ) : (
        <p className="mb-3 text-xs text-secondaire" data-test="origine-composition">
          {modifie
            ? textes.module.changementsNonEnregistres
            : origine === "enregistree"
              ? `${textes.module.origineEnregistree}${
                  initiale.modifieLe === null
                    ? ""
                    : ` · ${textes.module.modifieeLe} ${formaterHorodatage(initiale.modifieLe)}`
                }`
              : origine === "feuille"
                ? textes.module.origineFeuille
                : textes.module.origineProposition}
        </p>
      )}

      {/* Le terrain. */}
      <section
        className="terrain-formation relative mb-4 overflow-hidden rounded-2xl border border-secondaire/25"
        aria-label={textes.module.titulaires}
        data-test="terrain-titulaires"
      >
        <div aria-hidden className="pointer-events-none absolute inset-3 rounded-md border border-texte/15" />
        <div aria-hidden className="pointer-events-none absolute inset-x-3 top-1/2 h-px bg-texte/15" />
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 size-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-texte/15" />
        <div aria-hidden className="pointer-events-none absolute bottom-3 left-1/2 h-[14%] w-[44%] -translate-x-1/2 border border-b-0 border-texte/15" />
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-3 h-[14%] w-[44%] -translate-x-1/2 border border-t-0 border-texte/15" />

        {cases.map((laCase, emplacement) => {
          const ligne = titulaireDe(emplacement);
          const joueur = ligne === undefined ? undefined : parId.get(ligne.joueur);
          const style = { left: `${laCase.x}%`, top: `${laCase.y}%` };

          if (joueur === undefined) {
            return (
              <button
                key={emplacement}
                type="button"
                className={`case-terrain absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 rounded-xl p-1 ${
                  caseEnAttente === emplacement ? "ring-2 ring-accent" : ""
                }`}
                style={style}
                onClick={() => toucherCaseVide(emplacement)}
                disabled={!modifiable}
                data-test="case-vide"
                {...deposable({ type: "case", emplacement })}
              >
                <span className="flex size-11 items-center justify-center rounded-full border border-dashed border-accent/60 text-lg text-accent">
                  {laCase.poste}
                </span>
                <span className="rounded bg-fond/80 px-1 text-[10px] text-secondaire">
                  {textes.module.caseVide}
                </span>
              </button>
            );
          }

          return (
            <button
              key={emplacement}
              type="button"
              className={`case-terrain absolute -translate-x-1/2 -translate-y-1/2 ${glisse === joueur.id ? "opacity-40" : ""}`}
              style={style}
              onClick={() => toucherJoueur(joueur.id)}
              onPointerDown={() => void precharger(joueur.id)}
              data-test="carte-joueur"
              data-joueur={joueur.id}
              {...glissable(joueur.id)}
              {...deposable({ type: "joueur", joueur: joueur.id })}
            >
              <CarteJoueur
                joueur={joueur}
                poste={laCase.poste}
                horsPoste={!joueur.postes.includes(FAMILLE[laCase.poste])}
                capitaine={etat.capitaine === joueur.id}
                format="terrain"
                selectionne={enMain === joueur.id}
                cible={enMain !== null && enMain !== joueur.id}
              />
            </button>
          );
        })}
      </section>

      {/* Le mode « remplacement » : où poser le joueur en main. */}
      {enMain !== null || caseEnAttente !== null ? (
        <div
          className="sticky bottom-2 z-10 mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-accent/50 bg-carte/95 p-3 shadow-lg backdrop-blur"
          role="status"
          data-test="mode-remplacement"
        >
          <p className="w-full text-sm text-texte">
            {enMain !== null
              ? `${textes.module.modeRemplacement} ${parId.get(enMain)?.nom ?? ""}.`
              : textes.module.caseVide}
          </p>
          {enMain !== null ? (
            <>
              <button type="button" className="bouton-secondaire px-3 py-2 text-sm" onClick={() => viser({ type: "groupe", statut: "remplacant" })} data-test="vers-remplacants">
                {textes.module.versRemplacants}
              </button>
              <button type="button" className="bouton-secondaire px-3 py-2 text-sm" onClick={() => viser({ type: "groupe", statut: "reserviste" })} data-test="vers-reservistes">
                {textes.module.versReservistes}
              </button>
            </>
          ) : null}
          <button
            type="button"
            className="bouton-secondaire px-3 py-2 text-sm text-secondaire"
            onClick={() => {
              setEnMain(null);
              setCaseEnAttente(null);
            }}
            data-test="annuler-remplacement"
          >
            {textes.module.annulerRemplacement}
          </button>
        </div>
      ) : null}

      <Bandeau
        titre={textes.module.remplacants}
        lignes={remplacants}
        parId={parId}
        test="bandeau-remplacants"
        enMain={enMain}
        glisse={glisse}
        onToucher={toucherJoueur}
        onPrecharger={precharger}
        glissable={glissable}
        deposable={deposable}
        groupe="remplacant"
      />
      <Bandeau
        titre={textes.module.reservistes}
        lignes={reservistes}
        parId={parId}
        test="bandeau-reservistes"
        enMain={enMain}
        glisse={glisse}
        onToucher={toucherJoueur}
        onPrecharger={precharger}
        glissable={glissable}
        deposable={deposable}
        groupe="reserviste"
      />

      {joueurs.length === 0 ? (
        <p className="panneau text-sm text-secondaire">{textes.module.aucunJoueurEquipe}</p>
      ) : (
        <p className="mb-24 text-xs text-secondaire">
          {textes.module.aideSelection}{" "}
          <span className="hidden pointer-fine:inline">{textes.module.aideSelectionOrdinateur}</span>
        </p>
      )}

      {/* La barre d'enregistrement : toujours accessible, au-dessus du pouce. */}
      {modifiable && (aEnregistrer || message !== null) ? (
        <div className="barre-enregistrement" data-test="barre-enregistrement">
          {message === null ? null : (
            <p
              className={`mb-2 text-sm ${message.type === "ok" ? "text-accent" : "text-erreur"}`}
              role={message.type === "erreur" ? "alert" : "status"}
              data-test={message.type === "ok" ? "composition-enregistree" : "erreur-composition"}
            >
              {message.texte}
            </p>
          )}
          {aEnregistrer ? (
            <div className="flex gap-2">
              <button
                type="button"
                className="bouton-secondaire flex-1"
                disabled={enCours || !modifie}
                onClick={() => {
                  setEtat(reference);
                  setMessage(null);
                }}
                data-test="annuler-changements"
              >
                {textes.module.annulerChangements}
              </button>
              <button
                type="button"
                className="bouton-principal flex-1"
                disabled={enCours}
                onClick={enregistrer}
                data-test="enregistrer-composition"
              >
                {enCours ? textes.module.enregistrement : textes.module.enregistrer}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {joueurOuvert === null ? null : (
        <FenetreSportive
          key={joueurOuvert.id}
          joueur={joueurOuvert}
          apercu={ouvert?.apercu ?? Promise.resolve(null)}
          posteAffiche={
            ligneOuverte?.statut === "titulaire" && ligneOuverte.emplacement !== null
              ? (cases[ligneOuverte.emplacement]?.poste ?? null)
              : null
          }
          titulaire={ligneOuverte?.statut === "titulaire"}
          capitaine={etat.capitaine === joueurOuvert.id}
          modifiable={modifiable}
          onFermer={() => setOuvert(null)}
          onRemplacer={() => {
            setOuvert(null);
            setEnMain(joueurOuvert.id);
          }}
          onCapitaine={(nommer) => {
            setEtat((avant) => ({ ...avant, capitaine: nommer ? joueurOuvert.id : null }));
            setMessage(null);
          }}
          onFiche={() => {
            setOuvert(null);
            onOuvrirFiche(joueurOuvert.id);
          }}
        />
      )}
    </div>
  );
}

function Bandeau({
  titre,
  lignes,
  parId,
  test,
  enMain,
  glisse,
  onToucher,
  onPrecharger,
  glissable,
  deposable,
  groupe,
}: {
  titre: string;
  lignes: readonly LigneComposition[];
  parId: ReadonlyMap<string, JoueurEffectif>;
  test: string;
  enMain: string | null;
  glisse: string | null;
  onToucher: (joueurId: string) => void;
  onPrecharger: (joueurId: string) => unknown;
  glissable: (joueurId: string) => object;
  deposable: (cible: Cible) => object;
  groupe: "remplacant" | "reserviste";
}) {
  const joueurs = lignes
    .map((ligne) => parId.get(ligne.joueur))
    .filter((joueur): joueur is JoueurEffectif => joueur !== undefined);

  return (
    <section
      className="mb-4 rounded-2xl border border-secondaire/20 bg-carte/60 p-3"
      data-test={test}
      {...deposable({ type: "groupe", statut: groupe })}
    >
      <h2 className="mb-2 flex items-baseline gap-2 text-base text-texte">
        {titre}
        <span className="font-texte text-sm font-normal not-italic text-secondaire" data-test="compteur">
          ({formaterNombre(joueurs.length)})
        </span>
      </h2>
      {joueurs.length === 0 ? null : (
        <ul className="grid grid-cols-2 gap-2 large:grid-cols-4">
          {joueurs.map((joueur) => (
            <li key={joueur.id}>
              <button
                type="button"
                className={`carte-joueur block h-full w-full text-left ${glisse === joueur.id ? "opacity-40" : ""}`}
                onClick={() => onToucher(joueur.id)}
                onPointerDown={() => void onPrecharger(joueur.id)}
                data-test="carte-joueur"
                data-joueur={joueur.id}
                {...glissable(joueur.id)}
                {...deposable({ type: "joueur", joueur: joueur.id })}
              >
                <CarteJoueur
                  joueur={joueur}
                  poste={joueur.postes[0] === undefined ? "" : textes.postesCourts[joueur.postes[0]]}
                  horsPoste={false}
                  capitaine={false}
                  format="bandeau"
                  selectionne={enMain === joueur.id}
                  cible={enMain !== null && enMain !== joueur.id}
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

import { FilAriane } from "@/components/EnTeteModule";
import { NotebookPen } from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Champ } from "@/components/Champ";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import { basculerAnnulation, enregistrerLeBilan } from "@/lib/evenements/actions";
import { lireEvenement } from "@/lib/evenements/depot";
import { formaterDate, titreEvenement } from "@/lib/affichage";
import { clientServeur } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";
import { TitrePanneau } from "@/components/TitrePanneau";

export const metadata: Metadata = { title: textes.meta.titreEvenement };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string; enregistre?: string };

/** Un entraînement ou un match : lieu, objectif, bilan, annulation (et la feuille de match). */
export default async function PageEvenement({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Parametres>;
}) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("calendrier");

  const { id } = await params;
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

  // On lit TOUT avant de composer : React ne rend pas le JSX tout de suite,
  // donc un `try` qui entoure du JSX n'attrape rien.
  let evenement: Awaited<ReturnType<typeof lireEvenement>> = null;
  let souci: unknown = null;

  try {
    evenement = await lireEvenement(id, clubId);
  } catch (probleme) {
    souci = probleme;
  }

  if (souci !== null) {
    return (
      <Cadre>
        <MessageErreur souci={souci} />
      </Cadre>
    );
  }
  if (evenement === null) {
    return (
      <Cadre>
        <p className="panneau text-secondaire" data-test="evenement-introuvable">
          {textes.evenements.aucun}
        </p>
      </Cadre>
    );
  }

  // Le staff modifie ; un joueur lit. On demande le droit À LA BASE plutôt
  // que de le déduire du rôle affiché.
  const supabase = await clientServeur();
  const { data: droit } = await supabase.rpc("encadre_l_equipe", {
    p_equipe: evenement.equipeId,
  });
  const encadre = droit === true;

  const annule = evenement.annuleLe !== null;

  return (
    <Cadre
      retour={evenement.type === "seance" ? "entrainement" : "calendrier"}
      titre={titreEvenement(evenement)}
      sousTitre={`${formaterDate(evenement.date)}${
        evenement.heure === null ? "" : ` ${textes.evenements.a} ${evenement.heure}`
      } · ${evenement.equipeNom}${evenement.competition === null ? "" : ` · ${evenement.competition}`}`}
    >
      {parametres.enregistre === "1" ? (
        <p className="message-succes mb-4" data-test="enregistre">
          {textes.fiche.enregistre}
        </p>
      ) : null}

      <ErreurDeLAdresse code={parametres.erreur} />

      {annule ? (
        <p className="message-attention mb-4" data-test="evenement-annule">
          {textes.evenements.annule} · {textes.evenements.annuleAide}
        </p>
      ) : null}

      {evenement.lieu === null && evenement.objectif === null ? null : (
        <section className="panneau mb-4">
          {evenement.lieu === null ? null : <p className="text-texte">{evenement.lieu}</p>}
          {evenement.objectif === null ? null : (
            <p className="mt-2 text-sm text-secondaire">{evenement.objectif}</p>
          )}
        </section>
      )}

      {encadre && evenement.type === "match" ? (
        <Link
          href={`/evenements/${evenement.id}/feuille`}
          className="panneau mb-4 block"
          data-test="lien-feuille"
        >
          <span className="font-semibold text-accent">{textes.feuille.lien}</span>
          <span className="mt-1 block text-sm text-secondaire">{textes.feuille.sousTitre}</span>
        </Link>
      ) : null}

      {/* ---------------- Bilan ---------------- */}
      {encadre ? (
        <section className="panneau mb-4" data-test="section-bilan">
          <TitrePanneau icone={NotebookPen}>{textes.evenements.bilan}</TitrePanneau>
          <p className="mt-1 text-xs text-secondaire">{textes.evenements.bilanAide}</p>

          <form action={enregistrerLeBilan} className="mt-3 space-y-3">
            <input type="hidden" name="evenementId" value={evenement.id} />

            {evenement.type === "match" ? (
              <div className="flex gap-3">
                <Champ className="flex-1" id="scorePour" libelle={textes.evenements.scorePour}>
                  <input
                    id="scorePour"
                    name="scorePour"
                    type="number"
                    min="0"
                    max="99"
                    className="champ"
                    defaultValue={evenement.scorePour ?? ""}
                  />
                </Champ>
                <Champ
                  className="flex-1"
                  id="scoreContre"
                  libelle={textes.evenements.scoreContre}
                >
                  <input
                    id="scoreContre"
                    name="scoreContre"
                    type="number"
                    min="0"
                    max="99"
                    className="champ"
                    defaultValue={evenement.scoreContre ?? ""}
                  />
                </Champ>
              </div>
            ) : null}

            <textarea
              name="bilan"
              aria-label={textes.evenements.bilan}
              className="champ"
              rows={4}
              maxLength={2000}
              defaultValue={evenement.bilan ?? ""}
              data-test="champ-bilan"
            />
            <button type="submit" className="bouton-secondaire w-full" data-test="enregistrer-bilan">
              {textes.evenements.enregistrerBilan}
            </button>
          </form>
        </section>
      ) : null}

      {encadre ? (
        <form action={basculerAnnulation} className="panneau">
          <input type="hidden" name="evenementId" value={evenement.id} />
          <input type="hidden" name="annule" value={annule ? "0" : "1"} />
          <button
            type="submit"
            className={annule ? "bouton-secondaire w-full" : "w-full py-2 text-sm text-erreur underline"}
            data-test="basculer-annulation"
          >
            {annule ? textes.evenements.retablir : textes.evenements.annuler}
          </button>
          <p className="mt-1 text-xs text-secondaire">{textes.evenements.annuleAide}</p>
        </form>
      ) : null}
    </Cadre>
  );
}

function Cadre({
  children,
  titre,
  sousTitre,
  retour = "calendrier",
}: {
  children: React.ReactNode;
  titre?: string;
  sousTitre?: string;
  /** Un entraînement ramène à l'écran Entraînement, un match au calendrier. */
  retour?: "calendrier" | "entrainement";
}) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="entete-module">
        <FilAriane
          retour={{
            libelle: retour === "entrainement" ? textes.entrainement.titre : textes.evenements.titreCalendrier,
            href: `/${retour}`,
          }}
          ici={titre ?? textes.evenements.titreCalendrier}
          test="retour-evenement"
        />
        <h1 className="titre-ecran" data-test="titre-evenement">
          {titre ?? textes.evenements.titreCalendrier}
        </h1>
        {sousTitre === undefined ? null : (
          <p className="sous-titre">{sousTitre}</p>
        )}
      </header>
      {children}
    </main>
  );
}

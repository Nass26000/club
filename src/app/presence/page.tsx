import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { listerEquipes } from "@/lib/club/depot";
import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { enregistrerSeuil } from "@/lib/presence/actions";
import { lireTableauPresence } from "@/lib/presence/depot";
import { formaterPourcentage } from "@/lib/affichage";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { formaterNombre } from "@/lib/metier";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titrePresence };
export const dynamic = "force-dynamic";

type Parametres = { equipe?: string; erreur?: string };

/**
 * E16 — le tableau de présence de l'équipe.
 *
 * Les comptes viennent des vues SQL, les taux des fonctions pures. Un joueur
 * jamais convoqué affiche « — », jamais 0 % : un zéro accuserait à tort.
 */
export default async function PagePresence({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const parametres = await searchParams;
  const { clubId, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }
  if (clubId === null) redirect("/contexte?erreur=AUCUN_CLUB_ACTIF");

  let equipes;
  try {
    equipes = await listerEquipes(clubId);
  } catch (souci) {
    return (
      <Cadre>
        <p className="message-erreur" data-test="message-erreur">
          {messageErreur(souci)}
        </p>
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

  const equipeChoisie =
    equipes.find((equipe) => equipe.id === parametres.equipe) ?? equipes[0];
  if (equipeChoisie === undefined) redirect("/accueil");

  const { lignes, regle } = await lireTableauPresence(clubId, equipeChoisie.id);

  const supabase = await clientServeur();
  const { data: droit } = await supabase.rpc("encadre_l_equipe", {
    p_equipe: equipeChoisie.id,
  });
  const encadre = droit === true;

  return (
    <Cadre>
      {estCodeErreurBase(parametres.erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(parametres.erreur)}
        </p>
      ) : null}

      <form className="panneau mb-4" method="get" data-test="filtre-equipe">
        <label className="etiquette" htmlFor="equipe">
          {textes.evenements.champEquipe}
        </label>
        <select id="equipe" name="equipe" className="champ" defaultValue={equipeChoisie.id}>
          {equipes.map((equipe) => (
            <option key={equipe.id} value={equipe.id}>
              {equipe.nom}
            </option>
          ))}
        </select>
        <button type="submit" className="bouton-secondaire mt-3 w-full">
          {textes.effectif.filtrer}
        </button>
      </form>

      {regle === null ? (
        <p className="message-attention mb-4" data-test="seuil-non-regle">
          {textes.presence.seuilNonRegle}
        </p>
      ) : null}

      {lignes.length === 0 ? (
        <p className="panneau text-sm text-secondaire" data-test="aucun-joueur">
          {textes.presence.aucunJoueur}
        </p>
      ) : (
        <ul className="space-y-3" data-test="tableau-presence">
          {lignes.map((ligne) => (
            <li key={ligne.joueurId} className="panneau" data-test="ligne-presence">
              <p className="font-semibold text-texte">
                {ligne.numero === null ? "" : `${formaterNombre(ligne.numero)} · `}
                {ligne.nom}
              </p>

              {ligne.seancesConvoque === 0 ? (
                <p className="mt-1 text-sm text-secondaire" data-test="jamais-convoque">
                  {textes.presence.jamaisConvoque}
                </p>
              ) : (
                <dl className="mt-2 grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-secondaire">{textes.presence.tauxSaison}</dt>
                    <dd className="tabular-nums" data-test="taux-saison">
                      {formaterPourcentage(ligne.tauxSaison)}
                    </dd>
                    <dd className="text-xs text-secondaire">
                      {textes.presence.surNSeances} {formaterNombre(ligne.seancesConvoque)}{" "}
                      {textes.presence.seances}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-secondaire">
                      {textes.presence.tauxQuatreSemaines}
                    </dt>
                    <dd className="tabular-nums" data-test="taux-4s">
                      {formaterPourcentage(ligne.tauxQuatreSemaines)}
                    </dd>
                    <dd className="text-xs text-secondaire">
                      {textes.presence.surNSeances} {formaterNombre(ligne.seances4s)}{" "}
                      {textes.presence.seances}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-secondaire">{textes.presence.serie}</dt>
                    <dd className="tabular-nums" data-test="serie">
                      {formaterNombre(ligne.serie)}
                    </dd>
                  </div>
                </dl>
              )}

              {ligne.auDessusDuSeuil === null ? null : (
                <p
                  className={
                    ligne.auDessusDuSeuil ? "mt-2 text-sm text-accent" : "mt-2 text-sm text-incertain"
                  }
                  data-test={ligne.auDessusDuSeuil ? "au-dessus" : "en-dessous"}
                >
                  {ligne.auDessusDuSeuil ? textes.presence.auDessus : textes.presence.enDessous}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-xs text-secondaire">{textes.presence.serieAide}</p>

      {encadre ? (
        <section className="panneau mt-6" data-test="section-seuil">
          <h2 className="text-base">{textes.presence.titreSeuil}</h2>
          <p className="mt-1 text-xs text-secondaire">{textes.presence.sousTitreSeuil}</p>

          <form action={enregistrerSeuil} className="mt-3 space-y-3">
            <input type="hidden" name="equipeId" value={equipeChoisie.id} />
            <div>
              <label className="etiquette" htmlFor="seuilPct">
                {textes.presence.champSeuil}
              </label>
              <input
                id="seuilPct"
                name="seuilPct"
                type="number"
                min="0"
                max="100"
                className="champ"
                defaultValue={regle?.seuilPct ?? 70}
                data-test="champ-seuil"
              />
            </div>
            <div>
              <label className="etiquette" htmlFor="periodeSemaines">
                {textes.presence.champPeriode}
              </label>
              <input
                id="periodeSemaines"
                name="periodeSemaines"
                type="number"
                min="1"
                max="52"
                className="champ"
                defaultValue={regle?.periodeSemaines ?? 4}
              />
            </div>
            <button type="submit" className="bouton-principal" data-test="enregistrer-seuil">
              {textes.presence.enregistrerSeuil}
            </button>
          </form>
        </section>
      ) : null}
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/accueil" className="text-sm text-secondaire underline">
          {textes.accueil.titre}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.presence.titre}</h1>
        <p className="mt-1 text-sm text-secondaire">{textes.presence.sousTitre}</p>
      </header>
      {children}
    </main>
  );
}

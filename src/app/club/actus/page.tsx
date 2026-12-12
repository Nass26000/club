import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { Newspaper, PencilLine } from "@/components/Pictos";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { TitrePanneau } from "@/components/TitrePanneau";
import { gesteSurActu, enregistrerActu } from "@/lib/actus/actions";
import { listerActus } from "@/lib/actus/depot";
import { etatActu, TEXTE_MAX, TITRE_MAX, type Actualite } from "@/lib/actus/types";
import { formaterDate } from "@/lib/affichage";
import { estStaff } from "@/lib/club/roles";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import { lirePublication } from "@/lib/supporter/depot";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreActus };
export const dynamic = "force-dynamic";

const T = textes.actus;

type Parametres = { erreur?: string | string[]; fait?: string | string[] };

function premier(valeur: string | string[] | undefined): string | undefined {
  return Array.isArray(valeur) ? valeur[0] : valeur;
}

const CONFIRMATIONS: Record<string, string> = {
  enregistree: T.enregistree,
  modifiee: T.modifiee,
  supprimee: T.supprimee,
};

/**
 * Les actus du club (D87) : le responsable et les entraîneurs les écrivent,
 * les supporters les lisent dans l'espace supporter (s'il est publié).
 */
export default async function PageActus({ searchParams }: { searchParams: Promise<Parametres> }) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("actus", { suite: "/club/actus" });
  const brut = await searchParams;
  const parametres = { erreur: premier(brut.erreur), fait: premier(brut.fait) };

  const { clubId, contexte } = await lireClubActif();
  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <BasePasAJour />
      </Cadre>
    );
  }
  if (clubId === null) redirect("/accueil");
  const staff = estStaff(contexte.active?.role);

  let actus: Actualite[] | "pas-a-jour";
  let publication: string | null | "pas-a-jour";
  try {
    [actus, publication] = await Promise.all([listerActus(clubId), lirePublication(clubId)]);
  } catch (souci) {
    return (
      <Cadre>
        <MessageErreur souci={souci} />
      </Cadre>
    );
  }
  if (actus === "pas-a-jour") {
    return (
      <Cadre>
        <p className="message-attention text-sm" data-test="actus-pas-a-jour">
          {T.pasAJour}
        </p>
      </Cadre>
    );
  }
  const maintenant = new Date();
  const confirmation = parametres.fait === undefined ? undefined : CONFIRMATIONS[parametres.fait];

  return (
    <Cadre>
      <ErreurDeLAdresse code={parametres.erreur} />
      {confirmation === undefined ? null : (
        <p className="message-succes mb-4 text-sm" role="status" data-test="actu-confirmee">
          {confirmation}
        </p>
      )}
      {publication === null ? (
        <p className="message-attention mb-4 text-sm" data-test="espace-pas-publie">
          {T.pasPublie}
        </p>
      ) : null}

      {staff ? (
        <section id="nouvelle-actu" className="panneau mb-4" data-test="nouvelle-actu">
          <TitrePanneau icone={PencilLine}>{T.nouvelle}</TitrePanneau>
          <form action={enregistrerActu} className="mt-3 space-y-3">
            <div>
              <label htmlFor="actu-titre" className="mb-1 block text-sm font-semibold text-texte">
                {T.champTitre}
              </label>
              <input id="actu-titre" name="titre" className="champ" maxLength={TITRE_MAX} required data-test="actu-titre" />
            </div>
            <div>
              <label htmlFor="actu-texte" className="mb-1 block text-sm font-semibold text-texte">
                {T.champTexte}
              </label>
              <textarea
                id="actu-texte"
                name="texte"
                className="champ min-h-32"
                maxLength={TEXTE_MAX}
                required
                data-test="actu-texte"
              />
              <p className="mt-1 text-xs text-secondaire">{T.champTexteAide}</p>
            </div>
            <label className="flex items-start gap-3 text-sm text-texte">
              <input type="checkbox" name="publier" value="1" defaultChecked className="mt-1 size-5 accent-accent" data-test="actu-publier" />
              <span>
                {T.publierMaintenant}
                <span className="block text-xs text-secondaire">{T.publierAide}</span>
              </span>
            </label>
            <BoutonEnvoi libelle={T.enregistrer} dataTest="enregistrer-actu" />
          </form>
        </section>
      ) : (
        <p className="message-attention mb-4 text-sm">{T.lectureSeule}</p>
      )}

      <section className="panneau" data-test="liste-actus">
        <TitrePanneau icone={Newspaper}>{T.liste}</TitrePanneau>
        {actus.length === 0 ? (
          <p className="mt-3 text-sm text-secondaire" data-test="aucune-actu-staff">
            {T.aucune}
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {actus.map((actu) => {
              const etat = etatActu(actu, maintenant);
              return (
                <li key={actu.id} className="verre p-3" data-test="actu-staff">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="min-w-0 text-base text-texte">{actu.titre}</h2>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                        etat === "publiee" ? "bg-accent text-fond" : "border border-secondaire/40 text-secondaire"
                      }`}
                      data-test="etat-actu"
                    >
                      {etat === "publiee" ? T.etatPubliee : etat === "archivee" ? T.etatArchivee : T.etatBrouillon}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-secondaire">{T.creeeLe(formaterDate(aujourdhuiAParis(new Date(actu.creeLe))))}</p>
                  <p className="mt-2 line-clamp-4 whitespace-pre-line text-sm text-texte/90">{actu.texte}</p>
                  {staff ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {etat === "publiee" ? null : <Geste actuId={actu.id} geste="publier" libelle={T.publier} />}
                      {etat === "archivee" ? null : <Geste actuId={actu.id} geste="archiver" libelle={T.archiver} />}
                      <Geste actuId={actu.id} geste="supprimer" libelle={T.supprimer} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Cadre>
  );
}

function Geste({ actuId, geste, libelle }: { actuId: string; geste: "publier" | "archiver" | "supprimer"; libelle: string }) {
  return (
    <form action={gesteSurActu}>
      <input type="hidden" name="actuId" value={actuId} />
      <input type="hidden" name="geste" value={geste} />
      <button type="submit" className="bouton-secondaire w-auto px-3 text-sm" data-test={`actu-${geste}`}>
        {libelle}
      </button>
    </form>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <CadreEcran>
      <EnTeteModule module={T.titre} sousTitre={T.sousTitre} />
      {children}
    </CadreEcran>
  );
}

import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BoutonCopier } from "@/components/BoutonCopier";
import {
  activerSaison,
  ajouterEquipe,
  ajouterSaison,
  creerInvitation,
  enregistrerClub,
  enregistrerEquipe,
  enregistrerMembre,
  enregistrerSaison,
  revoquerInvitation,
  supprimerEquipe,
  supprimerSaison,
  terminerAdhesion,
} from "@/lib/club/actions";
import {
  lireAudit,
  lireClub,
  listerEquipes,
  listerInvitations,
  listerMembres,
  listerSaisons,
} from "@/lib/club/depot";
import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { CATEGORIES, ROLES, type Equipe, type Saison } from "@/lib/club/types";
import {
  formaterDate,
  formaterHorodatage,
  libelleCategorie,
  libellePerimetre,
  libelleRole,
} from "@/lib/affichage";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreParametres };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string };

/** Liste déroulante des équipes du club, pour rattacher un rôle ou une invitation. */
function ChoixEquipe({
  equipes,
  valeur,
  identifiant,
}: {
  equipes: readonly Equipe[];
  valeur: string | null;
  identifiant: string;
}) {
  return (
    <select id={identifiant} name="equipeId" className="champ" defaultValue={valeur ?? ""}>
      {/* L'option vide, c'est le périmètre « tout le club ». */}
      <option value="">{libellePerimetre("club")}</option>
      {equipes.map((equipe) => (
        <option key={equipe.id} value={equipe.id}>
          {equipe.nom}
        </option>
      ))}
    </select>
  );
}

function ChoixSaison({
  saisons,
  valeur,
  identifiant,
}: {
  saisons: readonly Saison[];
  valeur: string | null;
  identifiant: string;
}) {
  return (
    <select id={identifiant} name="saisonId" className="champ" defaultValue={valeur ?? ""}>
      <option value="">{textes.parametres.sansSaison}</option>
      {saisons.map((saison) => (
        <option key={saison.id} value={saison.id}>
          {saison.libelle}
        </option>
      ))}
    </select>
  );
}

/**
 * E05 — paramètres du club, réservés au responsable.
 *
 * Le renvoi vers l'accueil pour un non-responsable est un confort d'affichage.
 * Ce qui protège vraiment, c'est la RLS : même en forçant l'adresse, chaque
 * écriture de cet écran est refusée par la base si le rôle ne va pas.
 */
export default async function PageParametres({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const { erreur } = await searchParams;
  const { clubId, estResponsable, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <main className="mx-auto w-full max-w-md px-4 py-10">
        <h1 className="titre-ecran text-accent">{textes.parametres.titre}</h1>
        <p className="message-attention mt-4" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </main>
    );
  }
  // Dire POURQUOI on renvoie ailleurs : un renvoi muet laisse croire à un bug.
  if (clubId === null) redirect("/contexte?erreur=AUCUN_CLUB_ACTIF");
  if (!estResponsable) redirect("/accueil");

  let contenu;
  try {
    contenu = {
      club: await lireClub(clubId),
      saisons: await listerSaisons(clubId),
      equipes: await listerEquipes(clubId),
      membres: await listerMembres(clubId),
      invitations: await listerInvitations(clubId),
      audit: await lireAudit(clubId),
    };
  } catch (souci) {
    return (
      <main className="mx-auto w-full max-w-md px-4 py-10">
        <h1 className="titre-ecran text-accent">{textes.parametres.titre}</h1>
        <p className="message-erreur mt-4" data-test="message-erreur">
          {messageErreur(souci)}
        </p>
      </main>
    );
  }

  const { club, saisons, equipes, membres, invitations, audit } = contenu;
  if (club === null) redirect("/contexte");

  const entetes = await headers();
  const hote = entetes.get("x-forwarded-host") ?? entetes.get("host") ?? "";
  const protocole = entetes.get("x-forwarded-proto") ?? "http";
  const origine = hote.length > 0 ? `${protocole}://${hote}` : "";
  // Les adresses sont fabriquées ici, hors du JSX : un chemin d'URL n'est pas du
  // texte d'interface, et la règle L1 n'a pas à l'attraper.
  const liens = new Map(
    invitations.map((invitation) => [
      invitation.id,
      `${origine}/invitation/${invitation.jeton}`,
    ])
  );

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <header className="mb-6">
        <Link href="/accueil" className="text-sm text-secondaire underline">
          {textes.accueil.titre}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.parametres.titre}</h1>
        <p className="mt-1 text-sm text-secondaire">{textes.parametres.sousTitre}</p>
      </header>

      {estCodeErreurBase(erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(erreur)}
        </p>
      ) : null}

      {/* ---------------- Le club ---------------- */}
      <section className="panneau mb-4" data-test="section-club">
        <h2 className="text-lg text-texte">{textes.parametres.sectionClub}</h2>
        <form action={enregistrerClub} className="mt-3 space-y-3">
          <input type="hidden" name="clubId" value={club.id} />
          <div>
            <label className="etiquette" htmlFor="club-nom">
              {textes.creationClub.champNom}
            </label>
            <input
              id="club-nom"
              name="nom"
              className="champ"
              defaultValue={club.nom}
              maxLength={80}
              required
              data-test="champ-nom-club"
            />
          </div>
          <div>
            <label className="etiquette" htmlFor="club-ville">
              {textes.creationClub.champVille}
            </label>
            <input
              id="club-ville"
              name="ville"
              className="champ"
              defaultValue={club.ville}
              maxLength={80}
            />
          </div>
          <div>
            <label className="etiquette" htmlFor="club-pays">
              {textes.creationClub.champPays}
            </label>
            <input
              id="club-pays"
              name="pays"
              className="champ"
              defaultValue={club.pays}
              maxLength={60}
            />
          </div>
          <button type="submit" className="bouton-principal" data-test="enregistrer-club">
            {textes.parametres.enregistrer}
          </button>
        </form>
      </section>

      {/* ---------------- Saisons ---------------- */}
      <section className="panneau mb-4" data-test="section-saisons">
        <h2 className="text-lg text-texte">{textes.parametres.sectionSaisons}</h2>

        {saisons.length === 0 ? (
          <p className="mt-2 text-sm text-secondaire">{textes.parametres.aucuneSaison}</p>
        ) : (
          <ul className="mt-3 space-y-4">
            {saisons.map((saison) => (
              <li
                key={saison.id}
                className="rounded-xl border border-secondaire/20 p-3"
                data-test="saison"
              >
                <form action={enregistrerSaison} className="space-y-2">
                  <input type="hidden" name="saisonId" value={saison.id} />
                  <div>
                    <label className="etiquette" htmlFor={`saison-nom-${saison.id}`}>
                      {textes.parametres.saisonLibelle}
                    </label>
                    <input
                      id={`saison-nom-${saison.id}`}
                      name="libelle"
                      className="champ"
                      defaultValue={saison.libelle}
                      maxLength={60}
                      required
                    />
                  </div>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <label className="etiquette" htmlFor={`saison-debut-${saison.id}`}>
                        {textes.parametres.saisonDebut}
                      </label>
                      <input
                        id={`saison-debut-${saison.id}`}
                        name="debut"
                        type="date"
                        className="champ"
                        defaultValue={saison.debut}
                      />
                    </div>
                    <div className="flex-1">
                      <label className="etiquette" htmlFor={`saison-fin-${saison.id}`}>
                        {textes.parametres.saisonFin}
                      </label>
                      <input
                        id={`saison-fin-${saison.id}`}
                        name="fin"
                        type="date"
                        className="champ"
                        defaultValue={saison.fin}
                      />
                    </div>
                  </div>
                  <button type="submit" className="bouton-secondaire w-full">
                    {textes.parametres.enregistrer}
                  </button>
                </form>

                {saison.active ? (
                  <p className="mt-2 text-sm font-semibold text-accent" data-test="saison-active">
                    {textes.parametres.active}
                  </p>
                ) : (
                  <form action={activerSaison} className="mt-2">
                    <input type="hidden" name="saisonId" value={saison.id} />
                    <button type="submit" className="bouton-secondaire w-full" data-test="activer-saison">
                      {textes.parametres.activer}
                    </button>
                  </form>
                )}

                <form action={supprimerSaison} className="mt-2">
                  <input type="hidden" name="saisonId" value={saison.id} />
                  <button type="submit" className="w-full py-2 text-sm text-erreur underline">
                    {textes.parametres.supprimer}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}

        <form action={ajouterSaison} className="mt-4 space-y-2 border-t border-secondaire/20 pt-4">
          <h3 className="text-base text-texte">{textes.parametres.nouvelleSaison}</h3>
          <input type="hidden" name="clubId" value={club.id} />
          <div>
            <label className="etiquette" htmlFor="nouvelle-saison-nom">
              {textes.parametres.saisonLibelle}
            </label>
            <input
              id="nouvelle-saison-nom"
              name="libelle"
              className="champ"
              maxLength={60}
              required
              data-test="champ-nouvelle-saison"
            />
          </div>
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="etiquette" htmlFor="nouvelle-saison-debut">
                {textes.parametres.saisonDebut}
              </label>
              <input
                id="nouvelle-saison-debut"
                name="debut"
                type="date"
                className="champ"
                required
              />
            </div>
            <div className="flex-1">
              <label className="etiquette" htmlFor="nouvelle-saison-fin">
                {textes.parametres.saisonFin}
              </label>
              <input id="nouvelle-saison-fin" name="fin" type="date" className="champ" required />
            </div>
          </div>
          <label className="flex items-center gap-3 text-sm text-texte">
            <input type="checkbox" name="active" className="size-5 accent-accent" />
            <span>{textes.parametres.active}</span>
          </label>
          <button type="submit" className="bouton-principal" data-test="ajouter-saison">
            {textes.parametres.ajouter}
          </button>
        </form>
      </section>

      {/* ---------------- Équipes ---------------- */}
      <section className="panneau mb-4" data-test="section-equipes">
        <h2 className="text-lg text-texte">{textes.parametres.sectionEquipes}</h2>

        {equipes.length === 0 ? (
          <p className="mt-2 text-sm text-secondaire">{textes.parametres.aucuneEquipe}</p>
        ) : (
          <ul className="mt-3 space-y-4">
            {equipes.map((equipe) => (
              <li
                key={equipe.id}
                className="rounded-xl border border-secondaire/20 p-3"
                data-test="equipe"
              >
                <form action={enregistrerEquipe} className="space-y-2">
                  <input type="hidden" name="equipeId" value={equipe.id} />
                  <div>
                    <label className="etiquette" htmlFor={`equipe-nom-${equipe.id}`}>
                      {textes.parametres.equipeNom}
                    </label>
                    <input
                      id={`equipe-nom-${equipe.id}`}
                      name="nom"
                      className="champ"
                      defaultValue={equipe.nom}
                      maxLength={60}
                      required
                    />
                  </div>
                  <div>
                    <label className="etiquette" htmlFor={`equipe-categorie-${equipe.id}`}>
                      {textes.parametres.equipeCategorie}
                    </label>
                    <select
                      id={`equipe-categorie-${equipe.id}`}
                      name="categorie"
                      className="champ"
                      defaultValue={equipe.categorie}
                    >
                      {CATEGORIES.map((categorie) => (
                        <option key={categorie} value={categorie}>
                          {libelleCategorie(categorie)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="etiquette" htmlFor={`equipe-saison-${equipe.id}`}>
                      {textes.parametres.equipeSaison}
                    </label>
                    <ChoixSaison
                      saisons={saisons}
                      valeur={equipe.saisonId}
                      identifiant={`equipe-saison-${equipe.id}`}
                    />
                  </div>
                  <button type="submit" className="bouton-secondaire w-full">
                    {textes.parametres.enregistrer}
                  </button>
                </form>

                <form action={supprimerEquipe} className="mt-2">
                  <input type="hidden" name="equipeId" value={equipe.id} />
                  <button type="submit" className="w-full py-2 text-sm text-erreur underline">
                    {textes.parametres.supprimer}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}

        <form action={ajouterEquipe} className="mt-4 space-y-2 border-t border-secondaire/20 pt-4">
          <h3 className="text-base text-texte">{textes.parametres.nouvelleEquipe}</h3>
          <input type="hidden" name="clubId" value={club.id} />
          <div>
            <label className="etiquette" htmlFor="nouvelle-equipe-nom">
              {textes.parametres.equipeNom}
            </label>
            <input
              id="nouvelle-equipe-nom"
              name="nom"
              className="champ"
              maxLength={60}
              required
              data-test="champ-nouvelle-equipe"
            />
          </div>
          <div>
            <label className="etiquette" htmlFor="nouvelle-equipe-categorie">
              {textes.parametres.equipeCategorie}
            </label>
            <select id="nouvelle-equipe-categorie" name="categorie" className="champ">
              {CATEGORIES.map((categorie) => (
                <option key={categorie} value={categorie}>
                  {libelleCategorie(categorie)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="etiquette" htmlFor="nouvelle-equipe-saison">
              {textes.parametres.equipeSaison}
            </label>
            <ChoixSaison
              saisons={saisons}
              valeur={saisons.find((saison) => saison.active)?.id ?? null}
              identifiant="nouvelle-equipe-saison"
            />
          </div>
          <button type="submit" className="bouton-principal" data-test="ajouter-equipe">
            {textes.parametres.ajouter}
          </button>
        </form>
      </section>

      {/* ---------------- Membres et rôles ---------------- */}
      <section className="panneau mb-4" data-test="section-membres">
        <h2 className="text-lg text-texte">{textes.parametres.sectionMembres}</h2>

        {membres.length === 0 ? (
          <p className="mt-2 text-sm text-secondaire">{textes.parametres.aucunMembre}</p>
        ) : (
          <ul className="mt-3 space-y-4">
            {membres.map((membre) => (
              <li
                key={membre.adhesionId}
                className="rounded-xl border border-secondaire/20 p-3"
                data-test="membre"
              >
                <p className="text-texte">
                  {membre.nom ?? textes.accueil.sansNom}
                  {membre.userId === personne.id ? ` (${textes.parametres.cestVous})` : ""}
                </p>
                <p className="mt-1 text-sm text-secondaire">
                  {textes.parametres.membreDepuis} {formaterDate(membre.debut)}
                </p>

                <form action={enregistrerMembre} className="mt-2 space-y-2">
                  <input type="hidden" name="adhesionId" value={membre.adhesionId} />
                  {/* Le périmètre se déduit de l'équipe choisie : « tout le club »
                      quand la liste reste sur l'option vide. */}
                  <input type="hidden" name="perimetre" value="equipe" />
                  <div>
                    <label className="etiquette" htmlFor={`membre-role-${membre.adhesionId}`}>
                      {textes.parametres.membreRole}
                    </label>
                    <select
                      id={`membre-role-${membre.adhesionId}`}
                      name="role"
                      className="champ"
                      defaultValue={membre.role}
                    >
                      {ROLES.map((role) => (
                        <option key={role} value={role}>
                          {libelleRole(role)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="etiquette" htmlFor={`membre-equipe-${membre.adhesionId}`}>
                      {textes.parametres.membreEquipe}
                    </label>
                    <ChoixEquipe
                      equipes={equipes}
                      valeur={membre.equipeId}
                      identifiant={`membre-equipe-${membre.adhesionId}`}
                    />
                  </div>
                  <div>
                    <label className="etiquette" htmlFor={`membre-fin-${membre.adhesionId}`}>
                      {textes.parametres.membreJusqu}
                    </label>
                    <input
                      id={`membre-fin-${membre.adhesionId}`}
                      name="fin"
                      type="date"
                      className="champ"
                      defaultValue={membre.fin ?? ""}
                    />
                  </div>
                  <button type="submit" className="bouton-secondaire w-full">
                    {textes.parametres.enregistrer}
                  </button>
                </form>

                <form action={terminerAdhesion} className="mt-2">
                  <input type="hidden" name="adhesionId" value={membre.adhesionId} />
                  <button
                    type="submit"
                    className="w-full py-2 text-sm text-erreur underline"
                    data-test="terminer-adhesion"
                  >
                    {textes.parametres.terminer}
                  </button>
                  <p className="text-xs text-secondaire">{textes.parametres.terminerAide}</p>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------------- Invitations ---------------- */}
      <section className="panneau mb-4" data-test="section-invitations">
        <h2 className="text-lg text-texte">{textes.parametres.sectionInvitations}</h2>

        {invitations.length === 0 ? (
          <p className="mt-2 text-sm text-secondaire">{textes.parametres.aucuneInvitation}</p>
        ) : (
          <ul className="mt-3 space-y-4">
            {invitations.map((invitation) => (
              <li
                key={invitation.id}
                className="rounded-xl border border-secondaire/20 p-3"
                data-test="invitation"
              >
                <p className="text-texte">
                  {libelleRole(invitation.role)}
                  {invitation.equipeNom === null ? "" : ` · ${invitation.equipeNom}`}
                </p>
                <p className="mt-1 text-sm text-secondaire">
                  {invitation.etat === "en_attente"
                    ? `${textes.parametres.invitationEnAttente} · ${textes.parametres.invitationExpire} ${formaterHorodatage(invitation.expireLe)}`
                    : invitation.etat === "utilisee"
                      ? `${textes.parametres.invitationUtilisee} ${formaterHorodatage(invitation.utiliseeLe ?? invitation.expireLe)}`
                      : invitation.etat === "revoquee"
                        ? textes.parametres.invitationRevoquee
                        : textes.parametres.invitationPerimee}
                </p>

                {invitation.etat === "en_attente" ? (
                  <>
                    <p className="etiquette mt-3">{textes.parametres.invitationLien}</p>
                    <p
                      className="break-all rounded-lg bg-fond p-2 text-xs text-secondaire"
                      data-test="lien-invitation"
                    >
                      {liens.get(invitation.id) ?? ""}
                    </p>
                    <BoutonCopier texteACopier={liens.get(invitation.id) ?? ""} />

                    <form action={revoquerInvitation} className="mt-2">
                      <input type="hidden" name="invitationId" value={invitation.id} />
                      <button type="submit" className="w-full py-2 text-sm text-erreur underline">
                        {textes.parametres.revoquer}
                      </button>
                    </form>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        <form
          action={creerInvitation}
          className="mt-4 space-y-2 border-t border-secondaire/20 pt-4"
        >
          <h3 className="text-base text-texte">{textes.parametres.nouvelleInvitation}</h3>
          <input type="hidden" name="clubId" value={club.id} />
          <input type="hidden" name="perimetre" value="equipe" />
          <div>
            <label className="etiquette" htmlFor="invitation-role">
              {textes.parametres.invitationRole}
            </label>
            <select
              id="invitation-role"
              name="role"
              className="champ"
              defaultValue="entraineur"
              data-test="invitation-role"
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {libelleRole(role)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="etiquette" htmlFor="invitation-equipe">
              {textes.parametres.invitationEquipe}
            </label>
            <ChoixEquipe equipes={equipes} valeur={null} identifiant="invitation-equipe" />
          </div>
          <div>
            <label className="etiquette" htmlFor="invitation-email">
              {textes.parametres.invitationEmail}
            </label>
            <input
              id="invitation-email"
              name="email"
              type="email"
              className="champ"
              maxLength={180}
            />
            <p className="mt-1 text-xs text-secondaire">
              {textes.parametres.invitationEmailAide}
            </p>
          </div>
          <button type="submit" className="bouton-principal" data-test="creer-invitation">
            {textes.parametres.invitationCreer}
          </button>
        </form>
      </section>

      {/* ---------------- Journal d'audit ---------------- */}
      <section className="panneau" data-test="section-audit">
        <h2 className="text-lg text-texte">{textes.parametres.sectionAudit}</h2>
        <p className="mt-1 text-sm text-secondaire">{textes.parametres.auditAide}</p>

        {audit.length === 0 ? (
          <p className="mt-2 text-sm text-secondaire">{textes.parametres.auditAucun}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {audit.map((ligne) => (
              <li key={ligne.id} className="text-sm text-secondaire" data-test="ligne-audit">
                <span className="text-texte">
                  {textes.parametres.auditActions[ligne.action]}
                </span>
                {` · ${
                  ligne.tableCible === "clubs"
                    ? textes.parametres.auditTables.clubs
                    : ligne.tableCible === "saisons"
                      ? textes.parametres.auditTables.saisons
                      : ligne.tableCible === "equipes"
                        ? textes.parametres.auditTables.equipes
                        : ligne.tableCible === "adhesions"
                          ? textes.parametres.auditTables.adhesions
                          : textes.parametres.auditTables.invitations
                } · ${formaterHorodatage(ligne.horodatage)}`}
                {ligne.auteurNom === null ? "" : ` · ${ligne.auteurNom}`}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

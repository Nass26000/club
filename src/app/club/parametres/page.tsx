import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import {
  CalendarRange,
  ChevronRight,
  Lock,
  MailPlus,
  ScrollText,
  Shield,
  UserCog,
  Users,
} from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { BoutonCopier } from "@/components/BoutonCopier";
import { ClubsAValider } from "@/components/club/ClubsAValider";
import { EspaceSupporterReglage } from "@/components/club/EspaceSupporterReglage";
import { FicheClub } from "@/components/club/FicheClub";
import { Champ } from "@/components/Champ";
import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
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
  lireFicheClub,
  listerEquipes,
  listerInvitations,
  listerMembres,
  listerSaisons,
} from "@/lib/club/depot";
import { lirePublication } from "@/lib/supporter/depot";
import { lireLogoClub } from "@/lib/club/logo";
import { lireClubsAValider, lireValidation } from "@/lib/club/validation";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import { CATEGORIES, ROLES, type Equipe, type Saison } from "@/lib/club/types";
import {
  formaterDate,
  formaterHorodatage,
  libelleCategorie,
  libellePerimetre,
  libelleRole,
} from "@/lib/affichage";
import { textes } from "@/textes/fr";
import { TitrePanneau } from "@/components/TitrePanneau";

export const metadata: Metadata = { title: textes.meta.titreParametres };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string; supporter?: string; validation?: string };

/**
 * Nomme la table touchée, en français. Une cascade de « sinon » finissait par
 * appeler « une invitation » tout ce qu'elle ne connaissait pas : dès que les
 * fiches joueurs sont arrivées, le journal annonçait « Accès · une invitation ».
 */
function libelleTableAudit(table: string): string {
  const libelles: Record<string, string> = textes.parametres.auditTables;
  return libelles[table] ?? textes.parametres.auditTables.autre;
}

const OPTIONS_CATEGORIES = CATEGORIES.map((categorie) => ({
  valeur: categorie,
  libelle: libelleCategorie(categorie),
}));
const OPTIONS_ROLES = ROLES.map((role) => ({ valeur: role, libelle: libelleRole(role) }));

/** Une liste déroulante et son étiquette. Chaque option : la valeur envoyée, ce qu'on lit. */
function ListeDeroulante({
  id,
  libelle,
  nom,
  valeur,
  options,
  test,
}: {
  id: string;
  libelle: string;
  nom: string;
  valeur?: string | undefined;
  options: readonly { valeur: string; libelle: string }[];
  test?: string;
}) {
  return (
    <Champ id={id} libelle={libelle}>
      <select id={id} name={nom} className="champ" defaultValue={valeur} data-test={test}>
        {options.map((option) => (
          <option key={option.valeur} value={option.valeur}>
            {option.libelle}
          </option>
        ))}
      </select>
    </Champ>
  );
}

/** Les équipes du club, pour rattacher un rôle ou une invitation. */
function optionsEquipes(equipes: readonly Equipe[]) {
  return [
    // L'option vide, c'est le périmètre « tout le club ».
    { valeur: "", libelle: libellePerimetre("club") },
    ...equipes.map((equipe) => ({ valeur: equipe.id, libelle: equipe.nom })),
  ];
}

/** Libellé et dates d'une saison : ceux d'une saison existante, ou vides pour une nouvelle. */
function ChampsSaison({ prefixe, saison }: { prefixe: string; saison?: Saison }) {
  const nouvelle = saison === undefined;
  const id = (champ: string) => `${prefixe}-${champ}`;
  return (
    <>
      <Champ id={id("nom")} libelle={textes.parametres.saisonLibelle}>
        <input
          id={id("nom")}
          name="libelle"
          className="champ"
          defaultValue={saison?.libelle}
          maxLength={60}
          required
          data-test={nouvelle ? "champ-nouvelle-saison" : undefined}
        />
      </Champ>
      <div className="flex gap-2">
        <Champ id={id("debut")} libelle={textes.parametres.saisonDebut} className="min-w-0 flex-1">
          <input
            id={id("debut")}
            name="debut"
            type="date"
            className="champ"
            defaultValue={saison?.debut}
            required={nouvelle}
          />
        </Champ>
        <Champ id={id("fin")} libelle={textes.parametres.saisonFin} className="min-w-0 flex-1">
          <input
            id={id("fin")}
            name="fin"
            type="date"
            className="champ"
            defaultValue={saison?.fin}
            required={nouvelle}
          />
        </Champ>
      </div>
    </>
  );
}

/** Nom, catégorie et saison d'une équipe : existante, ou nouvelle (saison active proposée). */
function ChampsEquipe({
  prefixe,
  equipe,
  saisons,
}: {
  prefixe: string;
  equipe?: Equipe;
  saisons: readonly Saison[];
}) {
  const id = (champ: string) => `${prefixe}-${champ}`;
  const saison =
    equipe === undefined ? saisons.find((candidate) => candidate.active)?.id : equipe.saisonId;
  const optionsSaisons = [
    { valeur: "", libelle: textes.parametres.sansSaison },
    ...saisons.map((candidate) => ({ valeur: candidate.id, libelle: candidate.libelle })),
  ];
  return (
    <>
      <Champ id={id("nom")} libelle={textes.parametres.equipeNom}>
        <input
          id={id("nom")}
          name="nom"
          className="champ"
          defaultValue={equipe?.nom}
          maxLength={60}
          required
          data-test={equipe === undefined ? "champ-nouvelle-equipe" : undefined}
        />
      </Champ>
      <ListeDeroulante
        id={id("categorie")}
        libelle={textes.parametres.equipeCategorie}
        nom="categorie"
        valeur={equipe?.categorie}
        options={OPTIONS_CATEGORIES}
      />
      <ListeDeroulante
        id={id("saison")}
        libelle={textes.parametres.equipeSaison}
        nom="saisonId"
        valeur={saison ?? ""}
        options={optionsSaisons}
      />
    </>
  );
}

/** Un formulaire d'un seul bouton, qui envoie l'identifiant d'une ligne. */
function BoutonAction({
  action,
  nom,
  valeur,
  libelle,
  className = "w-full py-2 text-sm text-erreur underline",
  test,
  children,
}: {
  action: (donnees: FormData) => Promise<void>;
  nom: string;
  valeur: string;
  libelle: string;
  className?: string;
  test?: string;
  children?: React.ReactNode;
}) {
  return (
    <form action={action} className="mt-2">
      <input type="hidden" name={nom} value={valeur} />
      <button type="submit" className={className} data-test={test}>
        {libelle}
      </button>
      {children}
    </form>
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
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  const { personne } = await exigerModule("reglages", { suite: "/club/parametres" });

  const { erreur, supporter, validation: decision } = await searchParams;
  const { clubId, estResponsable, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <CadreEcran>
        <h1 className="titre-ecran text-accent">{textes.parametres.titre}</h1>
        <BasePasAJour className="mt-4" />
      </CadreEcran>
    );
  }
  if (clubId === null || !estResponsable) redirect("/accueil");

  let contenu;
  try {
    // Toutes ensemble : l'écran attend la plus lente, pas la somme de toutes.
    const [club, fiche, supporterPublieLe, validation, clubsAValider, logo, saisons, equipes, membres, invitations, audit] =
      await Promise.all([
        lireClub(clubId),
        lireFicheClub(clubId),
        lirePublication(clubId),
        lireValidation(clubId),
        lireClubsAValider(),
        lireLogoClub(clubId),
        listerSaisons(clubId),
        listerEquipes(clubId),
        listerMembres(clubId),
        listerInvitations(clubId),
        lireAudit(clubId),
      ]);
    contenu = { club, fiche, supporterPublieLe, validation, clubsAValider, logo, saisons, equipes, membres, invitations, audit };
  } catch (souci) {
    return (
      <CadreEcran>
        <h1 className="titre-ecran text-accent">{textes.parametres.titre}</h1>
        <MessageErreur souci={souci} className="mt-4" />
      </CadreEcran>
    );
  }

  const { club, fiche, logo, supporterPublieLe, validation, clubsAValider, saisons, equipes, membres, invitations, audit } = contenu;
  // Changer le nom ou le numéro dépublie le club et retire sa validation (D112) :
  // on le dit à côté des deux champs, dès qu'il y a quelque chose à perdre.
  const validationEnJeu =
    validation !== "pas-a-jour" &&
    (supporterPublieLe !== null || validation.valideLe !== null || validation.demandeeLe !== null);
  if (club === null || fiche === null) redirect("/accueil");

  const entetes = await headers();
  const hote = entetes.get("x-forwarded-host") ?? entetes.get("host") ?? "";
  const protocole = entetes.get("x-forwarded-proto") ?? "http";
  const origine = hote.length > 0 ? `${protocole}://${hote}` : "";
  // Les adresses sont fabriquées ici, hors du JSX : un chemin d'URL n'est pas du
  // texte d'interface, et la règle L1 n'a pas à l'attraper.
  const liens = new Map(
    invitations.map((invit) => [invit.id, `${origine}/invitation/${invit.jeton}`])
  );

  return (
    <CadreEcran>
      <EnTeteModule module={textes.parametres.titre} sousTitre={textes.parametres.sousTitre} />
      <ErreurDeLAdresse code={erreur} />

      {/* ---------------- Autorisations (D104) : un onglet de Réglages ---------------- */}
      <Link
        href="/club/autorisations"
        className="panneau mb-4 flex items-center gap-3"
        data-test="lien-autorisations"
      >
        <Lock className="size-5 shrink-0 text-accent" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-texte">{textes.autorisations.lienReglages}</span>
          <span className="block text-xs text-secondaire">{textes.autorisations.lienReglagesAide}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-secondaire" aria-hidden="true" />
      </Link>

      {/* ---------------- Le club ---------------- */}
      <section className="panneau mb-4" data-test="section-club">
        <TitrePanneau icone={Shield}>{textes.parametres.sectionClub}</TitrePanneau>
        <form action={enregistrerClub} className="mt-3 space-y-3">
          <input type="hidden" name="clubId" value={club.id} />
          <Champ id="club-nom" libelle={textes.creationClub.champNom}>
            <input
              id="club-nom"
              name="nom"
              className="champ"
              defaultValue={club.nom}
              maxLength={80}
              required
              data-test="champ-nom-club"
            />
          </Champ>
          {validationEnJeu ? (
            <p className="text-xs text-secondaire" data-test="aide-validation">
              {textes.validationClub.changementAide}
            </p>
          ) : null}
          <Champ id="club-ville" libelle={textes.creationClub.champVille}>
            <input
              id="club-ville"
              name="ville"
              className="champ"
              defaultValue={club.ville}
              maxLength={80}
            />
          </Champ>
          <Champ id="club-pays" libelle={textes.creationClub.champPays}>
            <input
              id="club-pays"
              name="pays"
              className="champ"
              defaultValue={club.pays}
              maxLength={60}
            />
          </Champ>
          <BoutonEnvoi libelle={textes.parametres.enregistrer} dataTest="enregistrer-club" />
        </form>
      </section>

      {/* ---------------- Fiche, stades et bureau (D85) ---------------- */}
      <FicheClub
        clubId={club.id}
        clubNom={club.nom}
        fiche={fiche}
        logo={logo}
        validationEnJeu={validationEnJeu}
      />

      {/* ---------------- Espace supporter (D86) ---------------- */}
      <EspaceSupporterReglage
        publieLe={supporterPublieLe}
        validation={validation}
        lien={`${origine}/supporter/${club.id}`}
        {...(supporter === "publie" || supporter === "retire" || supporter === "demande" ? { message: supporter } : {})}
      />

      {/* ---------------- Clubs à valider (D112) : les validateurs de CLUB XI ---------------- */}
      {clubsAValider === null ? null : (
        <ClubsAValider
          clubs={clubsAValider}
          {...(decision === "valide" || decision === "refuse" ? { message: decision } : {})}
        />
      )}

      {/* ---------------- Saisons ---------------- */}
      <section className="panneau mb-4" data-test="section-saisons">
        <TitrePanneau icone={CalendarRange}>{textes.parametres.sectionSaisons}</TitrePanneau>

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
                  <ChampsSaison prefixe={`saison-${saison.id}`} saison={saison} />
                  <button type="submit" className="bouton-secondaire w-full">
                    {textes.parametres.enregistrer}
                  </button>
                </form>

                {saison.active ? (
                  <p className="mt-2 text-sm font-semibold text-accent" data-test="saison-active">
                    {textes.parametres.active}
                  </p>
                ) : (
                  <BoutonAction
                    action={activerSaison}
                    nom="saisonId"
                    valeur={saison.id}
                    libelle={textes.parametres.activer}
                    className="bouton-secondaire w-full"
                    test="activer-saison"
                  />
                )}

                <BoutonAction
                  action={supprimerSaison}
                  nom="saisonId"
                  valeur={saison.id}
                  libelle={textes.parametres.supprimer}
                />
              </li>
            ))}
          </ul>
        )}

        <form action={ajouterSaison} className="mt-4 space-y-2 border-t border-secondaire/20 pt-4">
          <h3 className="text-base text-texte">{textes.parametres.nouvelleSaison}</h3>
          <input type="hidden" name="clubId" value={club.id} />
          <ChampsSaison prefixe="nouvelle-saison" />
          <label className="flex items-center gap-3 text-sm text-texte">
            <input type="checkbox" name="active" className="size-5 accent-accent" />
            <span>{textes.parametres.active}</span>
          </label>
          <BoutonEnvoi libelle={textes.parametres.ajouter} dataTest="ajouter-saison" />
        </form>
      </section>

      {/* ---------------- Équipes ---------------- */}
      <section className="panneau mb-4" data-test="section-equipes">
        <TitrePanneau icone={Users}>{textes.parametres.sectionEquipes}</TitrePanneau>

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
                  <ChampsEquipe
                    prefixe={`equipe-${equipe.id}`}
                    equipe={equipe}
                    saisons={saisons}
                  />
                  <button type="submit" className="bouton-secondaire w-full">
                    {textes.parametres.enregistrer}
                  </button>
                </form>

                <BoutonAction
                  action={supprimerEquipe}
                  nom="equipeId"
                  valeur={equipe.id}
                  libelle={textes.parametres.supprimer}
                />
              </li>
            ))}
          </ul>
        )}

        <form action={ajouterEquipe} className="mt-4 space-y-2 border-t border-secondaire/20 pt-4">
          <h3 className="text-base text-texte">{textes.parametres.nouvelleEquipe}</h3>
          <input type="hidden" name="clubId" value={club.id} />
          <ChampsEquipe prefixe="nouvelle-equipe" saisons={saisons} />
          <BoutonEnvoi libelle={textes.parametres.ajouter} dataTest="ajouter-equipe" />
        </form>
      </section>

      {/* ---------------- Membres et rôles ---------------- */}
      <section className="panneau mb-4" data-test="section-membres">
        <TitrePanneau icone={UserCog}>{textes.parametres.sectionMembres}</TitrePanneau>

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
                  <ListeDeroulante
                    id={`membre-role-${membre.adhesionId}`}
                    libelle={textes.parametres.membreRole}
                    nom="role"
                    valeur={membre.role}
                    options={OPTIONS_ROLES}
                  />
                  <ListeDeroulante
                    id={`membre-equipe-${membre.adhesionId}`}
                    libelle={textes.parametres.membreEquipe}
                    nom="equipeId"
                    valeur={membre.equipeId ?? ""}
                    options={optionsEquipes(equipes)}
                  />
                  <Champ
                    id={`membre-fin-${membre.adhesionId}`}
                    libelle={textes.parametres.membreJusqu}
                  >
                    <input
                      id={`membre-fin-${membre.adhesionId}`}
                      name="fin"
                      type="date"
                      className="champ"
                      defaultValue={membre.fin ?? ""}
                    />
                  </Champ>
                  <button type="submit" className="bouton-secondaire w-full">
                    {textes.parametres.enregistrer}
                  </button>
                </form>

                <BoutonAction
                  action={terminerAdhesion}
                  nom="adhesionId"
                  valeur={membre.adhesionId}
                  libelle={textes.parametres.terminer}
                  test="terminer-adhesion"
                >
                  <p className="text-xs text-secondaire">{textes.parametres.terminerAide}</p>
                </BoutonAction>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------------- Invitations ---------------- */}
      <section className="panneau mb-4" data-test="section-invitations">
        <TitrePanneau icone={MailPlus}>{textes.parametres.sectionInvitations}</TitrePanneau>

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

                    <BoutonAction
                      action={revoquerInvitation}
                      nom="invitationId"
                      valeur={invitation.id}
                      libelle={textes.parametres.revoquer}
                    />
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
          <ListeDeroulante
            id="invitation-role"
            libelle={textes.parametres.invitationRole}
            nom="role"
            valeur="entraineur"
            options={OPTIONS_ROLES}
            test="invitation-role"
          />
          <ListeDeroulante
            id="invitation-equipe"
            libelle={textes.parametres.invitationEquipe}
            nom="equipeId"
            valeur=""
            options={optionsEquipes(equipes)}
          />
          <Champ
            id="invitation-email"
            libelle={textes.parametres.invitationEmail}
            aide={
              <p className="mt-1 text-xs text-secondaire">
                {textes.parametres.invitationEmailAide}
              </p>
            }
          >
            <input
              id="invitation-email"
              name="email"
              type="email"
              className="champ"
              maxLength={180}
            />
          </Champ>
          <BoutonEnvoi libelle={textes.parametres.invitationCreer} dataTest="creer-invitation" />
        </form>
      </section>

      {/* ---------------- Journal d'audit ---------------- */}
      <section className="panneau" data-test="section-audit">
        <TitrePanneau icone={ScrollText}>{textes.parametres.sectionAudit}</TitrePanneau>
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
                {` · ${libelleTableAudit(ligne.tableCible)} · ${formaterHorodatage(ligne.horodatage)}`}
                {ligne.auteurNom === null ? "" : ` · ${ligne.auteurNom}`}
              </li>
            ))}
          </ul>
        )}
      </section>
    </CadreEcran>
  );
}

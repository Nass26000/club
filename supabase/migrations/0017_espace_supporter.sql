-- =====================================================================
-- CLUB XI — 0017 · l'espace supporter (D86)
--
-- Demande de Nassim (3 décembre 2026) : un espace supporter, lisible SANS
-- COMPTE, pour les matchs et le classement du club. Ses choix :
--   · le club décide de publier (le responsable seul) ; non publié = rien ;
--   · contenu : matchs (calendrier, résultats) et classement, fiche publique ;
--   · noms des joueurs (effectif, buteurs) SEULEMENT avec l'accord du joueur
--     lui-même, jamais pour les moins de 15 ans, jamais pour un joueur archivé.
--
-- Sécurité : AUCUNE TABLE N'EST OUVERTE À `anon`. Les supporters lisent par six
-- fonctions `security definer` qui ne renvoient que des colonnes listées une à
-- une, d'un club PUBLIÉ. Un club non publié répond comme un club inexistant :
-- rien. Ni fiche de joueur, ni évaluation, ni XI Quête, ni santé, ni bureau, ni
-- e-mail, ni bilan de match ne sortent par ici.
--
-- Ce qui est ajouté :
--   1. `clubs.supporter_publie_le` : null = pas publié. Écrit SEULEMENT par
--      `publier_espace_supporter()`, pour le responsable, et seulement si le
--      club a un numéro d'affiliation (contre les faux clubs). `clubs` est
--      déjà journalisée.
--   2. `joueurs.nom_public_le` : null = pas d'accord. Écrit SEULEMENT par
--      `accepter_nom_public()`, pour UNE fiche du joueur connecté, dans un club
--      dont il est membre actif (un accord coché par le club ne prouverait rien).
--      L'accord tombe tout seul si la fiche change de compte, de date de
--      naissance, de prénom ou de nom (`oublier_nom_public`) : sinon le staff pourrait « vieillir »
--      un enfant ou relier la fiche à son propre compte pour accepter à sa place.
--   Un nom ne paraît que si : accord donné, titulaire membre ACTIF du club,
--   fiche non archivée, 15 ans révolus aujourd'hui, et, pour un but, 15 ans
--   révolus le jour du match.
--   3. Les lectures publiques : supporter_clubs, supporter_club,
--      supporter_matchs, supporter_classements, supporter_joueurs,
--      supporter_buteurs.
--
-- Non destructive : deux colonnes, neuf fonctions, un déclencheur. Retour en arrière :
--   drop trigger if exists oublier_nom_public on public.joueurs;
--   drop function if exists public.oublier_nom_public();
--   drop function if exists public.supporter_buteurs(uuid);
--   drop function if exists public.supporter_joueurs(uuid);
--   drop function if exists public.supporter_classements(uuid);
--   drop function if exists public.supporter_matchs(uuid);
--   drop function if exists public.supporter_club(uuid);
--   drop function if exists public.supporter_clubs();
--   drop function if exists public.supporter_nom_visible(uuid, uuid, date, timestamptz, timestamptz, date);
--   drop function if exists public.accepter_nom_public(uuid, boolean);
--   drop function if exists public.publier_espace_supporter(uuid, boolean);
--   alter table public.joueurs drop column if exists nom_public_le;
--   alter table public.clubs drop column if exists supporter_publie_le;
-- (ce retour en arrière ferme l'espace supporter et oublie les accords.)
-- Suppose 0001 à 0016 jouées (lit `club_stades`, `classements`, `competition`).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Les deux colonnes
-- ---------------------------------------------------------------------
alter table public.clubs
  add column if not exists supporter_publie_le timestamptz;
alter table public.joueurs
  add column if not exists nom_public_le timestamptz;

comment on column public.clubs.supporter_publie_le is
  'D86 : date de publication de l''espace supporter ; null = pas publié. Écrit par publier_espace_supporter().';
comment on column public.joueurs.nom_public_le is
  'D86 : date de l''accord du joueur pour que son nom paraisse dans l''espace supporter ; null = non. Écrit par accepter_nom_public() seulement.';

-- Aucun droit d'écriture direct sur ces deux colonnes, exprès : seules les
-- deux fonctions ci-dessous les écrivent (une date de publication inventée, ou
-- un accord écrit par le club, ne prouveraient rien).

-- ---------------------------------------------------------------------
-- 2. Publier ou retirer l'espace supporter (le responsable)
-- ---------------------------------------------------------------------
create or replace function public.publier_espace_supporter(p_club uuid, p_publie boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_club is null or p_publie is null or not public.a_role(p_club, 'responsable') then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  -- Contre les faux clubs : on ne publie qu'un club qui porte son numéro
  -- d'affiliation (fiche du club, Paramètres).
  if p_publie and not exists (
    select 1 from public.clubs where id = p_club and numero_affiliation is not null
  ) then
    raise exception 'supporter_sans_affiliation' using errcode = '42501';
  end if;
  update public.clubs
     set supporter_publie_le = case when p_publie then coalesce(supporter_publie_le, now()) end
   where id = p_club
     and supporter_publie_le is distinct from
         (case when p_publie then coalesce(supporter_publie_le, now()) end);
end;
$$;

revoke all on function public.publier_espace_supporter(uuid, boolean) from public, anon;
grant execute on function public.publier_espace_supporter(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 3. L'accord du joueur (le joueur seul, 15 ans et plus)
-- ---------------------------------------------------------------------
create or replace function public.accepter_nom_public(p_joueur uuid, p_accord boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fiche record;
begin
  if p_joueur is null or p_accord is null or (select auth.uid()) is null then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  -- UNE fiche, la sienne : un accord donné dans un club ne vaut pas pour un autre.
  select id, club_id, date_naissance, nom_public_le into v_fiche
    from public.joueurs
   where id = p_joueur and user_id = (select auth.uid());
  if not found then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  if p_accord then
    if not public.est_membre_du_club(v_fiche.club_id, (select auth.uid())) then
      raise exception 'supporter_refuse' using errcode = '42501';
    end if;
    if v_fiche.date_naissance > ((now() at time zone 'Europe/Paris')::date - interval '15 years')::date then
      raise exception 'nom_public_trop_jeune' using errcode = '42501';
    end if;
    if v_fiche.nom_public_le is null then
      update public.joueurs set nom_public_le = now() where id = p_joueur;
    end if;
  elsif v_fiche.nom_public_le is not null then
    -- Retirer marche toujours, même après avoir quitté le club (RGPD).
    update public.joueurs set nom_public_le = null where id = p_joueur;
  end if;
end;
$$;

revoke all on function public.accepter_nom_public(uuid, boolean) from public, anon;
grant execute on function public.accepter_nom_public(uuid, boolean) to authenticated;

-- L'accord tombe si la fiche change de titulaire, de date de naissance ou de
-- nom : il prouvait l'accord de CETTE personne, à CET âge-là, pour CE nom.
create or replace function public.oublier_nom_public()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id
     or new.date_naissance is distinct from old.date_naissance
     or new.prenom is distinct from old.prenom
     or new.nom is distinct from old.nom then
    new.nom_public_le := null;
  end if;
  return new;
end;
$$;

revoke all on function public.oublier_nom_public() from public, anon, authenticated;

drop trigger if exists oublier_nom_public on public.joueurs;
create trigger oublier_nom_public before update of user_id, date_naissance, prenom, nom on public.joueurs
  for each row execute function public.oublier_nom_public();

-- ---------------------------------------------------------------------
-- 4. Les lectures publiques
-- ---------------------------------------------------------------------

-- Un nom peut-il paraître ? Accord donné, titulaire membre ACTIF du club,
-- fiche non archivée, 15 ans révolus aujourd'hui (Paris) ET au jour `p_jour`
-- (le jour du match, pour un but). Recalculé à chaque lecture : rien n'est stocké.
create or replace function public.supporter_nom_visible(
  p_club uuid, p_titulaire uuid, p_naissance date, p_accord timestamptz,
  p_archive timestamptz, p_jour date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_accord is not null
     and p_archive is null
     and p_titulaire is not null
     and public.est_membre_du_club(p_club, p_titulaire)
     and p_naissance <= ((now() at time zone 'Europe/Paris')::date - interval '15 years')::date
     and p_naissance <= (p_jour - interval '15 years')::date;
$$;

-- Les clubs publiés, pour « Choisir son club ».
create or replace function public.supporter_clubs()
returns table (id uuid, nom text, ville text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.nom, c.ville
    from public.clubs c
   where c.supporter_publie_le is not null
   order by c.nom;
$$;

-- La fiche publique : ni bureau, ni e-mail, ni siège, ni affiliation.
create or replace function public.supporter_club(p_club uuid)
returns table (
  id uuid, nom text, ville text, ligue text, district text, couleurs text,
  nombre_equipes integer, stades jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.nom, c.ville, c.ligue, c.district, c.couleurs, c.nombre_equipes,
         coalesce((select jsonb_agg(jsonb_build_object('nom', s.nom, 'adresse', s.adresse)
                                    order by s.ordre, s.nom)
                     from public.club_stades s where s.club_id = c.id), '[]'::jsonb)
    from public.clubs c
   where c.id = p_club and c.supporter_publie_le is not null;
$$;

-- Les matchs : ni bilan, ni objectif, ni séance.
create or replace function public.supporter_matchs(p_club uuid)
returns table (
  id uuid, equipe_id uuid, equipe text, date date, heure time, lieu text,
  competition text, adversaire text, domicile boolean,
  score_pour integer, score_contre integer, annule boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.equipe_id, q.nom, e.date, e.heure, e.lieu, e.competition,
         e.adversaire, e.domicile, e.score_pour, e.score_contre, e.annule_le is not null
    from public.evenements e
    join public.equipes q on q.club_id = e.club_id and q.id = e.equipe_id
    join public.clubs c on c.id = e.club_id
   where e.club_id = p_club and c.supporter_publie_le is not null and e.type = 'match'
   order by e.date, e.heure nulls last;
$$;

-- Les classements : une ligne par équipe de la poule, l'en-tête répété.
create or replace function public.supporter_classements(p_club uuid)
returns table (
  equipe_id uuid, equipe_club text, competition text, journee integer, arrete_le date,
  place integer, equipe text, est_nous boolean, points integer, joues integer,
  gagnes integer, nuls integer, perdus integer, buts_pour integer, buts_contre integer)
language sql
stable
security definer
set search_path = ''
as $$
  select k.equipe_id, q.nom, k.competition, k.journee, k.arrete_le,
         l.ordre, l.equipe, l.est_nous, l.points, l.joues, l.gagnes, l.nuls, l.perdus,
         l.buts_pour, l.buts_contre
    from public.classements k
    join public.classement_lignes l on l.classement_id = k.id and l.club_id = k.club_id
    join public.equipes q on q.club_id = k.club_id and q.id = k.equipe_id
    join public.clubs c on c.id = k.club_id
   where k.club_id = p_club and c.supporter_publie_le is not null
   order by q.categorie, l.ordre;
$$;

-- L'effectif public : seulement les joueurs qui l'acceptent, 15 ans et plus,
-- rattachés aujourd'hui à une équipe. Ni photo, ni date de naissance.
create or replace function public.supporter_joueurs(p_club uuid)
returns table (equipe_id uuid, equipe text, prenom text, nom text, numero integer, postes text[])
language sql
stable
security definer
set search_path = ''
as $$
  select r.equipe_id, q.nom, j.prenom, j.nom, j.numero, j.postes
    from public.joueurs j
    join public.joueurs_equipes r on r.club_id = j.club_id and r.joueur_id = j.id
    join public.equipes q on q.club_id = r.club_id and q.id = r.equipe_id
    join public.clubs c on c.id = j.club_id
   where j.club_id = p_club and c.supporter_publie_le is not null
     and r.depuis <= (now() at time zone 'Europe/Paris')::date
     and (r.jusqu is null or r.jusqu >= (now() at time zone 'Europe/Paris')::date)
     and public.supporter_nom_visible(j.club_id, j.user_id, j.date_naissance, j.nom_public_le,
                                      j.archive_le, (now() at time zone 'Europe/Paris')::date)
   order by r.equipe_id, j.numero nulls last, j.nom, j.prenom;
$$;

-- Les buteurs de chaque match. Ceux dont le nom ne peut pas paraître sont
-- regroupés en UNE ligne sans nom (prenom et nom nuls) : leurs buts comptent,
-- sans dire qui ni combien de joueurs.
create or replace function public.supporter_buteurs(p_club uuid)
returns table (evenement_id uuid, prenom text, nom text, buts integer)
language sql
stable
security definer
set search_path = ''
as $$
  with b as (
    select f.evenement_id,
           public.supporter_nom_visible(j.club_id, j.user_id, j.date_naissance, j.nom_public_le,
                                        j.archive_le, e.date) as visible,
           j.prenom, j.nom, f.buts
      from public.feuille_match f
      join public.joueurs j on j.club_id = f.club_id and j.id = f.joueur_id
      join public.evenements e on e.club_id = f.club_id and e.id = f.evenement_id
      join public.clubs c on c.id = f.club_id
     where f.club_id = p_club and c.supporter_publie_le is not null
       and e.type = 'match' and f.buts > 0
  )
  select evenement_id, prenom, nom, buts from b where visible
  union all
  select evenement_id, null, null, sum(buts)::integer from b where not visible
   group by evenement_id
  order by 1, 4 desc, 3 nulls last;
$$;

-- Droits : rien pour `public` ; la lecture pour tous, compte ou pas.
revoke all on function public.supporter_nom_visible(uuid, uuid, date, timestamptz, timestamptz, date) from public, anon, authenticated;
revoke all on function public.supporter_clubs() from public;
revoke all on function public.supporter_club(uuid) from public;
revoke all on function public.supporter_matchs(uuid) from public;
revoke all on function public.supporter_classements(uuid) from public;
revoke all on function public.supporter_joueurs(uuid) from public;
revoke all on function public.supporter_buteurs(uuid) from public;
grant execute on function public.supporter_clubs() to anon, authenticated;
grant execute on function public.supporter_club(uuid) to anon, authenticated;
grant execute on function public.supporter_matchs(uuid) to anon, authenticated;
grant execute on function public.supporter_classements(uuid) to anon, authenticated;
grant execute on function public.supporter_joueurs(uuid) to anon, authenticated;
grant execute on function public.supporter_buteurs(uuid) to anon, authenticated;

-- =====================================================================
-- CLUB XI — 0030 · le bouton « Actualiser depuis la FFF » du classement (D125)
--
-- Le classement de la poule (D85) se recopiait à la main. D125 ajoute un
-- bouton, au responsable seul : le serveur demande à Claude (API d'Anthropic)
-- de lire la page de classement de la FFF, puis enregistre le tableau par la
-- fonction d'aujourd'hui, `enregistrer_classement` (0016), après contrôle.
--
-- Cette migration ajoute :
--   · deux colonnes à `classements` :
--       `source_fff` : l'adresse de la page de classement sur epreuves.fff.fr,
--       donnée une fois par le responsable ; rien d'autre n'est accepté ;
--       `releve_auto` : vrai quand le dernier enregistrement vient du bouton,
--       faux quand il vient du formulaire (l'écran l'indique) ;
--   · la table `classement_essais_fff` : la date de chaque essai du bouton.
--     AUCUN droit direct pour personne : seule la fonction ci-dessous l'écrit.
--     Elle n'est liée qu'au club (pas au classement ni à l'équipe) : effacer
--     puis ressaisir le classement ne remet pas le délai à zéro ;
--   · `reserver_actualisation_classement(p_equipe)` : « ok » (l'essai est noté),
--     « trop-tot », « plafond », « non-valide », « sans-source » ou « refuse ».
--     Chaque essai coûte un appel à Anthropic, payé par la clé de l'application :
--       - responsable du club de l'équipe seulement ;
--       - club VALIDÉ seulement (D112) : un compte créé à la volée ne peut pas
--         s'en servir ;
--       - un essai par club toutes les 10 minutes ;
--       - 200 essais par jour pour toute l'application (verrou : deux clics au
--         même instant ne dépassent pas le plafond).
--     `security definer` pour ces seules écritures, après ces vérifications.
--     Le ménage : les essais de plus de 2 jours sont effacés au passage.
--
-- Les supporters ne lisent pas ces colonnes : `supporter_classements` (0017,
-- 0025) liste ses colonnes une à une, et elles n'y sont pas.
-- Suppose 0001 à 0016 et 0027 (`clubs.valide_le`) jouées.
-- Non destructive. Rien n'est ouvert à `anon`. TOUT OU RIEN : joué d'un bloc.
-- Retour en arrière : supabase/retours/0030_classement_source_fff.sql
-- =====================================================================

begin;
set local lock_timeout = '3s';

alter table public.classements add column if not exists source_fff text;
alter table public.classements add column if not exists releve_auto boolean not null default false;

alter table public.classements drop constraint if exists classement_source_fff;
alter table public.classements add constraint classement_source_fff check (
  source_fff is null
  or (char_length(source_fff) <= 300
      and source_fff ~ '^https://epreuves\.fff\.fr/competition/engagement/[0-9A-Za-z_-]+/phase/[0-9]+/[0-9]+/classement$')
);

comment on column public.classements.source_fff is
  'La page de classement de la FFF lue par le bouton « Actualiser » (D125). Seulement epreuves.fff.fr.';
comment on column public.classements.releve_auto is
  'Vrai si le dernier enregistrement vient du bouton « Actualiser » (D125), faux s''il est saisi à la main.';

-- Les mêmes règles qu'en 0016 : seul le responsable modifie (politique
-- `classements_modification`). L'adresse et l'origine s'ajoutent à la liste permise.
grant update (source_fff, releve_auto) on table public.classements to authenticated;

-- Les essais du bouton : aucun droit direct, RLS sans politique (tout refusé).
create table if not exists public.classement_essais_fff (
  id         bigint generated always as identity primary key,
  club_id    uuid not null references public.clubs (id) on delete cascade,
  equipe_id  uuid not null,
  essaye_le  timestamptz not null default now()
);
create index if not exists classement_essais_fff_club on public.classement_essais_fff (club_id, essaye_le desc);
create index if not exists classement_essais_fff_date on public.classement_essais_fff (essaye_le);
alter table public.classement_essais_fff enable row level security;
revoke all on table public.classement_essais_fff from public, anon, authenticated;
comment on table public.classement_essais_fff is
  'Les essais du bouton « Actualiser depuis la FFF » (D125) : écrits par reserver_actualisation_classement seule, effacés après 2 jours.';

create or replace function public.reserver_actualisation_classement(p_equipe uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club   uuid;
  v_source text;
begin
  select e.club_id into v_club from public.equipes e where e.id = p_equipe;
  if v_club is null or not public.a_role(v_club, 'responsable') then
    return 'refuse';
  end if;
  if not exists (select 1 from public.clubs c where c.id = v_club and c.valide_le is not null) then
    return 'non-valide';
  end if;
  select k.source_fff into v_source
    from public.classements k
   where k.equipe_id = p_equipe and k.club_id = v_club;
  if v_source is null then
    return 'sans-source';
  end if;

  -- Un seul compteur pour toute l'application : deux réservations à la fois
  -- s'attendent ici, le temps de cette transaction.
  perform pg_advisory_xact_lock(hashtext('classement_essais_fff'));
  delete from public.classement_essais_fff where essaye_le < now() - interval '2 days';
  if exists (select 1 from public.classement_essais_fff a
              where a.club_id = v_club and a.essaye_le > now() - interval '10 minutes') then
    return 'trop-tot';
  end if;
  if (select count(*) from public.classement_essais_fff a
       where a.essaye_le > now() - interval '1 day') >= 200 then
    return 'plafond';
  end if;
  insert into public.classement_essais_fff (club_id, equipe_id) values (v_club, p_equipe);
  return 'ok';
end;
$$;

comment on function public.reserver_actualisation_classement(uuid) is
  'Note un essai du bouton « Actualiser » (D125) : responsable d''un club validé, adresse FFF donnée, un essai par club et par 10 minutes, 200 par jour en tout.';

revoke all on function public.reserver_actualisation_classement(uuid) from public, anon;
grant execute on function public.reserver_actualisation_classement(uuid) to authenticated;

-- Le contrôle : s'il manque quelque chose, tout s'annule.
do $$
begin
  if (select count(*) from information_schema.columns
       where table_schema = 'public' and table_name = 'classements'
         and column_name in ('source_fff', 'releve_auto')) <> 2
     or to_regclass('public.classement_essais_fff') is null
     or not (select relrowsecurity from pg_class where oid = 'public.classement_essais_fff'::regclass)
     or has_table_privilege('authenticated', 'public.classement_essais_fff', 'select')
     or has_table_privilege('authenticated', 'public.classement_essais_fff', 'insert')
     or has_table_privilege('authenticated', 'public.classement_essais_fff', 'update')
     or has_table_privilege('authenticated', 'public.classement_essais_fff', 'delete')
     or has_table_privilege('anon', 'public.classement_essais_fff', 'select')
     or not exists (select 1 from pg_constraint where conname = 'classement_source_fff')
     or to_regprocedure('public.reserver_actualisation_classement(uuid)') is null
     or has_function_privilege('anon', 'public.reserver_actualisation_classement(uuid)', 'execute')
     or not has_column_privilege('authenticated', 'public.classements', 'source_fff', 'update')
     or has_column_privilege('anon', 'public.classements', 'source_fff', 'select')
  then
    raise exception 'La 0030 est incomplète : rien n''est enregistré, préviens Claude.';
  end if;
end;
$$;

commit;

-- Ce que l'éditeur affiche.
select 'OK : la 0030 est enregistrée' as resultat;

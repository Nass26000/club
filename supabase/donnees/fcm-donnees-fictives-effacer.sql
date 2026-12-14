-- =====================================================================
-- CLUB XI : EFFACE les donnees fictives du FCM (D117), et seulement elles
-- A jouer par Nassim dans le SQL Editor de Supabase, AVANT les vraies mesures
-- (semaine 0 : 3 mars 2027). Ecrit sans accent expres.
--
-- Garde tout ce qui a ete saisi ou corrige dans l'application depuis :
--  - une ligne fictive modifiee a la main (presence, feuille de match) reste ;
--  - une case de fiche qui ne porte plus la valeur fictive reste.
-- A savoir : si tu as confirme une valeur fictive SANS la changer (meme taille,
-- par exemple), rien ne la distingue : elle est effacee.
--
-- Les cases de fiche se retrouvent grace au journal, garde 12 mois : ne pas
-- attendre decembre 2027.
--
-- Ne vise que le club 528941. Tout ou rien. Rejouable sans risque.
-- =====================================================================
-- Tout se joue dans un seul bloc : s'il y a un probleme, rien n'est change et la
-- colonne "resultat", tout en bas, dit pourquoi.
begin;
do $depart$ begin perform set_config('clubxi.resultat', 'PAS LANCE', false); end $depart$;
do $essai$
declare v_texte text; v_regle text; v_table text;
begin
execute $clubxi$

create temp table cible on commit drop as
select id as club from public.clubs where numero_affiliation = '528941';
do $$
begin
  if (select count(*) from cible) <> 1 then
    raise exception 'Il faut un seul club avec le numero 528941. Rien n''a ete change : previens Claude.';
  end if;
end $$;

-- 1. Les journees de tests : publiees, elles sont figees ; on les rouvre d'abord.
create temp table etaient_publiees on commit drop as
select j.id from public.journees_eval j join cible c on c.club = j.club_id
 where j.id::text like 'f1c71f00-%' and j.statut = 'publiee';
update public.journees_eval j set statut = 'brouillon' from cible c
 where j.club_id = c.club and j.id::text like 'f1c71f00-%' and j.statut = 'publiee';
delete from public.tentatives t using cible c
 where t.club_id = c.club and t.id::text like 'f1c71f00-%' and t.modifie_le = t.cree_le;
delete from public.ateliers a using cible c
 where a.club_id = c.club and a.id::text like 'f1c71f00-%'
   and not exists (select 1 from public.tentatives t where t.atelier_id = a.id);
delete from public.journees_eval j using cible c
 where j.club_id = c.club and j.id::text like 'f1c71f00-%'
   and not exists (select 1 from public.ateliers a where a.journee_id = j.id);
delete from public.protocoles p using cible c
 where p.club_id = c.club and p.id::text like 'f1c71f00-%'
   and not exists (select 1 from public.ateliers a where a.protocole_id = p.id);
-- Une journee qui etait publiee, et ou il reste de vraies mesures, le redevient.
update public.journees_eval j set statut = 'publiee'
 where j.id in (select id from etaient_publiees);

-- 2. Les matchs et les seances
delete from public.feuille_match f using cible c
 where f.club_id = c.club and f.id::text like 'f1c71f00-%' and f.modifie_le = f.cree_le;
delete from public.convocations v using cible c
 where v.club_id = c.club and v.id::text like 'f1c71f00-%' and v.modifie_le = v.cree_le;
delete from public.evenements e using cible c
 where e.club_id = c.club and e.id::text like 'f1c71f00-%' and e.modifie_le = e.cree_le
   and not exists (select 1 from public.convocations v where v.evenement_id = e.id);

-- 3. Les notes (une note ne se modifie pas : une nouvelle s'ajoute)
delete from public.notes_joueur n using cible c
 where n.club_id = c.club and n.id::text like 'f1c71f00-%';

-- 4. Les cases de fiche, d'apres le journal
create temp table posees on commit drop as
select a.ligne_id as id, v.key as colonne, v.value as valeur, j.etat_maj_le as maintenant,
       nullif(a.details ->> 'etat_maj_le', '')::timestamptz as etat_avant, a.horodatage
  from public.audit_log a
  join cible c on c.club = a.club_id
  join public.joueurs j on j.id = a.ligne_id and j.club_id = c.club
 cross join lateral jsonb_each(a.details -> 'valeurs') v
 where a.table_cible = 'donnees_fictives'
   and to_jsonb(j) -> v.key = v.value;
-- Une reprise prevue a ete ajoutee a la main : la disponibilite est devenue vraie.
delete from posees p using public.joueurs j
 where j.id = p.id and p.colonne = 'disponibilite' and j.reprise_prevue is not null;

update public.joueurs j set
  taille_cm         = case when x.c ? 'taille_cm' then null else j.taille_cm end,
  poids_kg          = case when x.c ? 'poids_kg' then null else j.poids_kg end,
  numero            = case when x.c ? 'numero' then null else j.numero end,
  nationalite       = case when x.c ? 'nationalite' then null else j.nationalite end,
  date_arrivee      = case when x.c ? 'date_arrivee' then null else j.date_arrivee end,
  disponibilite     = case when x.c ? 'disponibilite' then null else j.disponibilite end,
  forme             = case when x.c ? 'forme' then null else j.forme end,
  moral             = case when x.c ? 'moral' then null else j.moral end,
  condition_pct     = case when x.c ? 'condition_pct' then null else j.condition_pct end,
  energie_pct       = case when x.c ? 'energie_pct' then null else j.energie_pct end,
  role_sportif      = case when x.c ? 'role_sportif' then null else j.role_sportif end,
  objectif_tactique = case when x.c ? 'objectif_tactique' then null else j.objectif_tactique end,
  type_acceleration = case when x.c ? 'type_acceleration' then null else j.type_acceleration end,
  styles_jeu        = case when x.c ? 'styles_jeu' then null else j.styles_jeu end
  from (select id, jsonb_object_agg(colonne, true) as c from posees group by id) x
 where x.id = j.id;
-- La date d'observation d'avant, si personne n'a touche l'etat depuis, ou si
-- plus rien d'observe ne reste.
update public.joueurs j set etat_maj_le = x.avant
  from (select id, (array_agg(etat_avant order by horodatage))[1] as avant, max(maintenant) = max(horodatage) as intact
          from posees group by id) x
 where x.id = j.id
   and (x.intact or (j.disponibilite is null
        and coalesce(j.forme, j.moral, j.condition_pct, j.energie_pct) is null));
delete from public.audit_log a using cible c
 where a.club_id = c.club and a.table_cible = 'donnees_fictives';

$clubxi$;
perform set_config('clubxi.resultat', 'OK : tout est efface', false);
exception when others then
  get stacked diagnostics v_texte = message_text,
                          v_regle = constraint_name, v_table = table_name;
  perform set_config('clubxi.resultat', left(concat_ws(' / ', 'ERREUR ' || sqlstate, v_texte,
                     nullif(v_table, ''), nullif(v_regle, '')), 600), false);
end $essai$;
commit;

-- Le bilan : que des zeros, sauf si une ligne fictive a ete corrigee a la main.
select current_setting('clubxi.resultat', true) as resultat,
       c.nom as club,
       (select count(*) from public.notes_joueur n where n.club_id = c.id and n.id::text like 'f1c71f00-%') as notes_fictives,
       (select count(*) from public.evenements v where v.club_id = c.id and v.id::text like 'f1c71f00-%') as seances_fictives,
       (select count(*) from public.feuille_match f where f.club_id = c.id and f.id::text like 'f1c71f00-%') as lignes_de_match_fictives,
       (select count(*) from public.tentatives t where t.club_id = c.id and t.id::text like 'f1c71f00-%') as mesures_fictives
  from public.clubs c where c.numero_affiliation = '528941';

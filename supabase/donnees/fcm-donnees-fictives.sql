-- =====================================================================
-- CLUB XI : donnees FICTIVES mais coherentes pour les Seniors R3 (D117)
-- A jouer par Nassim dans le SQL Editor de Supabase. Ecrit sans accent expres.
--
-- Remplit ce que l'application demande sur un joueur et que personne n'a encore
-- saisi : fiche, etat du moment, notes, seances et presences, feuilles des
-- matchs deja joues, deux journees de tests.
--
-- NE TOUCHE JAMAIS a une donnee deja saisie : seules les cases vides sont
-- remplies. Scores, calendrier, classement, composition, roles, noms et dates
-- de naissance restent les vrais.
-- Seule exception : la saison commence le 1er juillet 2026 (la vraie date), pour
-- que les presences de l'ete et de l'automne comptent.
-- N'invente JAMAIS : blessure, maladie, carton rouge, comportement, accord,
-- numero de licence, score d'un match, retard, absence non prevenue.
-- A savoir : buteurs, passeurs et cartons JAUNES sont inventes, sur de vrais noms.
-- L'espace supporter ne nomme un buteur que s'il l'a accepte ; sinon il ne montre
-- que le nombre de buts, donc le vrai score. Un joueur qui a deja accepte ne recoit
-- donc AUCUN faux but. Ne pas faire accepter de joueur avant d'avoir tout efface.
--
-- Ne vise que le club 528941. Tout ou rien. Rejouable : il complete alors les
-- nouveaux joueurs, les seances passees et les matchs dont le score est arrive.
-- Pour tout enlever : fcm-donnees-fictives-effacer.sql.
--
-- Comment on les reconnait : chaque ligne creee porte un identifiant qui
-- commence par f1c71f00, et les cases de fiche remplies sont notees dans le
-- journal (audit_log, table_cible = 'donnees_fictives').
-- =====================================================================
-- Tout se joue dans un seul bloc : s'il y a un probleme, rien n'est change et la
-- colonne "resultat", tout en bas, dit pourquoi.
begin;
do $depart$ begin perform set_config('clubxi.resultat', 'PAS LANCE', false); end $depart$;
do $essai$
declare v_texte text; v_regle text; v_table text;
begin
execute $clubxi$

-- Un identifiant fictif, toujours le meme pour la meme chose.
create or replace function pg_temp.fid(t text) returns uuid language sql immutable as $$
  select ('f1c71f00-' || substr(md5(t), 1, 4) || '-4' || substr(md5(t), 5, 3) || '-8'
          || substr(md5(t), 8, 3) || '-' || substr(md5(t), 11, 12))::uuid $$;
-- Un hasard toujours identique, entre 0 et 1 (jamais 0 tout rond).
create or replace function pg_temp.h(t text) returns double precision language sql immutable as $$
  select (('x' || substr(md5(t), 1, 8))::bit(32)::bigint + 1) / 4294967297.0 $$;
-- Un entier entre a et b.
create or replace function pg_temp.entre(t text, a integer, b integer) returns integer language sql immutable as $$
  select a + floor(pg_temp.h(t) * (b - a + 1))::integer $$;

create temp table cible on commit drop as
select c.id as club, e.id as equipe, (now() at time zone 'Europe/Paris')::date as jour
  from public.clubs c join public.equipes e on e.club_id = c.id and e.categorie = 'seniors_r3'
 where c.numero_affiliation = '528941';

do $$
declare n integer;
begin
  select count(*) into n from cible;
  if n <> 1 then
    raise exception 'Il faut un seul club 528941 avec une seule equipe Seniors R3 (trouve : %). Rien n''a ete change : previens Claude.', n;
  end if;
  select count(*) into n from public.joueurs j join cible c on c.club = j.club_id where j.archive_le is null;
  if n not between 11 and 60 then
    raise exception 'Il y a % joueurs dans le club, environ 30 etaient attendus. Rien n''a ete change : previens Claude.', n;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Qui joue ou : d'apres le role deja saisi (le PREMIER s'il y en a deux), sinon le premier poste ; et sa
-- place dans la composition enregistree (titulaire, remplacant, reserviste).
-- ---------------------------------------------------------------------
create temp table effectif on commit drop as
select j.id, j.date_naissance, j.pied_fort, c.club, c.equipe, c.jour,
       extract(year from age(c.jour, j.date_naissance))::integer as age,
       coalesce(k.statut, 'reserviste') as statut, k.emplacement,
       case
         when 'gardien' = any (j.postes) then 'GB'
         when split_part(j.role_sportif, ',', 1) ~* 'lat.ral|piston' then 'LAT'
         when split_part(j.role_sportif, ',', 1) ~* 'd.fenseur' then 'DC'
         when split_part(j.role_sportif, ',', 1) ~* 'milieu d.f' then 'MDC'
         when split_part(j.role_sportif, ',', 1) ~* 'milieu off' then 'MOC'
         when split_part(j.role_sportif, ',', 1) ~* 'milieu' then 'MC'
         when split_part(j.role_sportif, ',', 1) ~* 'ailier' then 'AIL'
         when split_part(j.role_sportif, ',', 1) ~* 'avant|buteur|attaquant' then 'BU'
         when j.postes[1] = 'defenseur' then case when pg_temp.h('poste' || j.id) < 0.5 then 'DC' else 'LAT' end
         when j.postes[1] = 'milieu' then (array['MDC', 'MC', 'MOC'])[pg_temp.entre('poste' || j.id, 1, 3)]
         else case when pg_temp.h('poste' || j.id) < 0.6 then 'AIL' else 'BU' end
       end as poste
  from public.joueurs j
  join cible c on c.club = j.club_id
  join public.joueurs_equipes r on r.joueur_id = j.id and r.equipe_id = c.equipe
       and (r.jusqu is null or r.jusqu >= c.jour)
  left join public.compositions x on x.club_id = c.club and x.equipe_id = c.equipe
  left join public.composition_joueurs k on k.composition_id = x.id and k.joueur_id = j.id
 where j.archive_le is null;

-- ---------------------------------------------------------------------
-- 1. Les notes du staff, a l'echelle d'un Regional 3 (environ 50 a 80)
-- ---------------------------------------------------------------------
create temp table gabarit (poste text, attribut text, base integer, cle boolean) on commit drop;
insert into gabarit
select p.poste, a.attribut, p.bases[a.rang], a.rang = any (p.cles)
  from (values
    --        rapid tirs passes dribb defen physi techn tacti cogni colle
    ('DC',  array[60, 43, 59, 51, 68, 70, 56, 65, 63, 66], array[5, 6, 8]),
    ('LAT', array[70, 49, 62, 62, 65, 64, 60, 62, 61, 65], array[1, 5, 3]),
    ('MDC', array[60, 54, 66, 60, 66, 68, 62, 67, 65, 68], array[3, 5, 6]),
    ('MC',  array[63, 59, 68, 65, 60, 65, 66, 66, 65, 68], array[3, 4, 8]),
    ('MOC', array[67, 65, 69, 70, 45, 57, 70, 66, 67, 65], array[2, 3, 4]),
    ('AIL', array[74, 63, 62, 71, 42, 57, 68, 60, 61, 62], array[1, 2, 4]),
    ('BU',  array[70, 71, 56, 65, 35, 69, 63, 63, 62, 61], array[1, 2, 6]),
    ('GB',  array[48, 30, 54, 40, 45, 66, 56, 64, 64, 65], array[8, 9, 10])
  ) as p(poste, bases, cles)
 cross join unnest(array['rapidite', 'tirs', 'passes', 'dribbles', 'defense', 'physique', 'technique',
                         'intelligence_tactique', 'cognitif', 'jeu_collectif']) with ordinality as a(attribut, rang);
insert into gabarit values
  ('GB', 'gb_plongeon', 67, true), ('GB', 'gb_jeu_main', 65, true), ('GB', 'gb_jeu_pied', 58, false),
  ('GB', 'gb_reflexes', 69, true), ('GB', 'gb_placement', 66, true), ('GB', 'gb_vitesse', 54, false);

create temp table notes on commit drop as
select e.id, g.attribut, g.cle,
       least(84, greatest(28, g.base
         + case e.statut when 'titulaire' then 3 when 'remplacant' then 0 else -4 end
         + pg_temp.entre('note' || e.id || g.attribut, -4, 4)
         + case when g.attribut = 'rapidite' then case when e.age < 22 then 2 when e.age > 34 then -7 when e.age > 30 then -3 else 0 end
                when g.attribut = 'physique' then case when e.age < 20 then -4 when e.age > 36 then -4 else 0 end
                when g.attribut in ('intelligence_tactique', 'cognitif') then case when e.age < 20 then -3 when e.age > 29 then 4 else 0 end
                else 0 end)) as note
  from effectif e join gabarit g on g.poste = e.poste;
-- La note generale : proche des qualites qui comptent a son poste.
insert into notes
select id, 'generale', false, round(avg(note) filter (where cle) * 0.75 + avg(note) * 0.25)::integer
  from notes group by id;
insert into notes
select e.id, 'gestes_techniques', false,
       least(5, greatest(1, case e.poste when 'MOC' then 4 when 'AIL' then 4 when 'MC' then 3 when 'BU' then 3
                                         when 'LAT' then 3 when 'GB' then 1 else 2 end
                            + pg_temp.entre('etoiles' || e.id, -1, 0)
                            + case when e.statut = 'titulaire' then 1 else 0 end))
  from effectif e;

-- Deux saisies, en septembre et en decembre : l'ecran montre "+1" ou "-2".
-- Une qualite deja notee par le staff n'est pas touchee.
insert into public.notes_joueur (id, club_id, joueur_id, attribut, note, evalue_le)
select pg_temp.fid('note' || d.quand || n.id || n.attribut), e.club, n.id, n.attribut,
       case when d.quand = '2026-12-10' or n.attribut = 'gestes_techniques' then n.note
            else greatest(1, n.note - (array[2, 1, 1, 0, 0, 0, 0, -1])[pg_temp.entre('ecart' || n.id || n.attribut, 1, 8)]) end,
       d.quand::date
  from notes n join effectif e on e.id = n.id
 cross join (values ('2026-09-10'), ('2026-12-10')) as d(quand)
 where d.quand::date <= e.jour
   and not exists (select 1 from public.notes_joueur v
                    where v.joueur_id = n.id and v.attribut = n.attribut and v.id::text not like 'f1c71f00-%')
 order by d.quand
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 2. La fiche : seulement les cases vides, notees au journal
-- ---------------------------------------------------------------------
create temp table fiche on commit drop as
select e.*,
       t.taille,
       t.taille - 100 + pg_temp.entre('poids' || e.id, -6, 1)
         + case when e.poste in ('DC', 'BU', 'GB') then 2 else 0 end as poids
  from effectif e
 cross join lateral (select case e.poste when 'GB' then 187 when 'DC' then 185 when 'BU' then 182 when 'MDC' then 181
                                  when 'MC' then 178 when 'LAT' then 177 else 175 end
                            + pg_temp.entre('taille' || e.id, -5, 5) as taille) t;

-- Les numeros : ceux du onze d'abord (4-3-3), puis les numeros encore libres.
create temp table numeros on commit drop as
with onze as (
  select f.id, (array[1, 3, 4, 5, 2, 6, 10, 8, 11, 9, 7])[f.emplacement + 1] as numero
    from fiche f join public.joueurs j on j.id = f.id
   where f.emplacement is not null and j.numero is null
), gardes as (
  select o.* from onze o
   where not exists (select 1 from public.joueurs j join cible c on c.club = j.club_id where j.numero = o.numero)
), libres as (
  select n, row_number() over (order by n) as rang from generate_series(1, 99) n
   where n not in (select numero from gardes)
     and not exists (select 1 from public.joueurs j join cible c on c.club = j.club_id where j.numero = n)
     and n >= 12
), reste as (
  select f.id, row_number() over (order by case f.statut when 'titulaire' then 0 when 'remplacant' then 1 else 2 end, f.id) as rang
    from fiche f join public.joueurs j on j.id = f.id
   where j.numero is null and f.id not in (select id from gardes)
)
select id, numero from gardes union all select r.id, l.n from reste r join libres l using (rang);

create temp table valeurs on commit drop as
select f.id, f.club, v.colonne, v.valeur
  from fiche f
  left join numeros n on n.id = f.id
 cross join lateral (values
    ('taille_cm', to_jsonb(f.taille)),
    ('poids_kg', to_jsonb(f.poids)),
    ('numero', to_jsonb(n.numero)),
    ('nationalite', to_jsonb('FR'::text)),
    ('date_arrivee', to_jsonb(make_date(case when f.age < 19 then 2026 else pg_temp.entre('arrivee' || f.id, 2021, 2026) end, 7, 1))),
    ('disponibilite', to_jsonb('disponible'::text)),
    ('forme', to_jsonb((array[3, 3, 4, 4, 4, 5])[pg_temp.entre('forme' || f.id, 1, 6)])),
    ('moral', to_jsonb(case f.statut when 'titulaire' then pg_temp.entre('moral' || f.id, 4, 5)
                                     when 'remplacant' then pg_temp.entre('moral' || f.id, 3, 4)
                                     else pg_temp.entre('moral' || f.id, 3, 4) end)),
    ('condition_pct', to_jsonb(case f.statut when 'titulaire' then pg_temp.entre('cond' || f.id, 84, 96)
                                             when 'remplacant' then pg_temp.entre('cond' || f.id, 78, 92)
                                             else pg_temp.entre('cond' || f.id, 68, 86) end)),
    ('energie_pct', to_jsonb(case f.statut when 'titulaire' then pg_temp.entre('ener' || f.id, 70, 88)
                                           else pg_temp.entre('ener' || f.id, 80, 97) end)),
    ('role_sportif', to_jsonb(case f.poste when 'GB' then 'Gardien' when 'DC' then E'D\u00e9fenseur central'
                                when 'LAT' then E'Lat\u00e9ral' when 'MDC' then E'Milieu d\u00e9fensif' when 'MC' then 'Milieu central'
                                when 'MOC' then 'Milieu offensif' when 'AIL' then 'Ailier' else 'Avant-centre' end)),
    ('objectif_tactique', to_jsonb(case f.poste when 'GB' then 'defensif' when 'DC' then 'defensif' when 'MDC' then 'defensif'
                                when 'LAT' then (array['equilibre', 'soutien', 'offensif'])[pg_temp.entre('obj' || f.id, 1, 3)]
                                when 'MC' then (array['equilibre', 'soutien'])[pg_temp.entre('obj' || f.id, 1, 2)]
                                when 'MOC' then (array['soutien', 'liberte', 'offensif'])[pg_temp.entre('obj' || f.id, 1, 3)]
                                else 'offensif' end)),
    ('type_acceleration', to_jsonb(case when f.poste in ('AIL', 'LAT') then 'explosive'
                                        when f.poste in ('GB', 'DC') then 'longue'
                                        when f.poste = 'BU' then (array['explosive', 'longue'])[pg_temp.entre('acc' || f.id, 1, 2)]
                                        else 'controlee' end)),
    ('styles_jeu', case f.poste
        when 'GB'  then (array['["arret_reflexe","relance"]', '["sortie_aerienne","arret_reflexe"]'])[pg_temp.entre('sty' || f.id, 1, 2)]
        when 'DC'  then (array['["duel_aerien","interception"]', '["tacle","relance"]', '["puissance","interception"]'])[pg_temp.entre('sty' || f.id, 1, 3)]
        when 'LAT' then (array['["vitesse","centre"]', '["endurance","tacle"]', '["conduite_rapide","centre"]'])[pg_temp.entre('sty' || f.id, 1, 3)]
        when 'MDC' then (array['["interception","endurance"]', '["tacle","passe_longue"]'])[pg_temp.entre('sty' || f.id, 1, 2)]
        when 'MC'  then (array['["endurance","premier_controle"]', '["passe_longue","pressing"]'])[pg_temp.entre('sty' || f.id, 1, 2)]
        when 'MOC' then (array['["passe_en_profondeur","premier_controle"]', '["frappe_de_loin","dribble_court"]'])[pg_temp.entre('sty' || f.id, 1, 2)]
        when 'AIL' then (array['["vitesse","dribble_court"]', '["conduite_rapide","tir_enroule"]', '["vitesse","centre"]'])[pg_temp.entre('sty' || f.id, 1, 3)]
        else            (array['["jeu_de_tete","puissance"]', '["frappe_puissante","vitesse"]'])[pg_temp.entre('sty' || f.id, 1, 2)]
      end::jsonb)
  ) as v(colonne, valeur)
  join public.joueurs j on j.id = f.id
 where v.valeur is not null and v.valeur <> 'null'::jsonb
   and (to_jsonb(j) -> v.colonne is null or to_jsonb(j) -> v.colonne in ('null'::jsonb, '[]'::jsonb));
-- Une disponibilite deja saisie (meme avec une date de reprise) est restee hors de la liste.

insert into public.audit_log (club_id, action, table_cible, ligne_id, details)
select v.club, 'creation', 'donnees_fictives', v.id,
       jsonb_build_object('joueur_id', v.id, 'valeurs', jsonb_object_agg(v.colonne, v.valeur), 'etat_maj_le', to_jsonb(max(j.etat_maj_le)))
  from valeurs v join public.joueurs j on j.id = v.id
 group by v.club, v.id;

update public.joueurs j set
  taille_cm         = coalesce(j.taille_cm, (x.o ->> 'taille_cm')::integer),
  poids_kg          = coalesce(j.poids_kg, (x.o ->> 'poids_kg')::integer),
  numero            = coalesce(j.numero, (x.o ->> 'numero')::integer),
  nationalite       = coalesce(j.nationalite, x.o ->> 'nationalite'),
  date_arrivee      = coalesce(j.date_arrivee, (x.o ->> 'date_arrivee')::date),
  disponibilite     = coalesce(j.disponibilite, x.o ->> 'disponibilite'),
  forme             = coalesce(j.forme, (x.o ->> 'forme')::smallint),
  moral             = coalesce(j.moral, (x.o ->> 'moral')::smallint),
  condition_pct     = coalesce(j.condition_pct, (x.o ->> 'condition_pct')::smallint),
  energie_pct       = coalesce(j.energie_pct, (x.o ->> 'energie_pct')::smallint),
  role_sportif      = coalesce(j.role_sportif, x.o ->> 'role_sportif'),
  objectif_tactique = coalesce(j.objectif_tactique, x.o ->> 'objectif_tactique'),
  type_acceleration = coalesce(j.type_acceleration, x.o ->> 'type_acceleration'),
  styles_jeu        = case when x.o ? 'styles_jeu' then array(select jsonb_array_elements_text(x.o -> 'styles_jeu')) else j.styles_jeu end
  from (select id, jsonb_object_agg(colonne, valeur) as o from valeurs group by id) x
 where x.id = j.id;

-- ---------------------------------------------------------------------
-- 3. Les seances du mardi et du jeudi, deja passees, et qui etait la
-- ---------------------------------------------------------------------
create temp table seances on commit drop as
select pg_temp.fid('seance' || d::date) as id, c.club, c.equipe, d::date as date,
       (array[E'Jeu \u00e0 une touche et transitions', E'Sorties de balle et jeu court', E'Pressing \u00e0 la perte',
              'Finition et centres', E'Bloc \u00e9quipe et coulissements', E'Coups de pied arr\u00eat\u00e9s et opposition',
              E'Conservation et jeu entre les lignes', E'Vitesse et explosivit\u00e9 avec ballon'])
         [1 + ((d::date - date '2026-07-21') / 3) % 8] as objectif
  from cible c
 cross join generate_series(timestamp '2026-07-21', (c.jour - 1)::timestamp, interval '1 day') d
 where extract(isodow from d) in (2, 4)
   and d::date not between '2026-12-21' and '2027-01-03'
   and d::date < '2027-06-01'
   and not exists (select 1 from public.evenements v
                    where v.equipe_id = c.equipe and v.date = d::date and v.id::text not like 'f1c71f00-%');

insert into public.evenements (id, club_id, equipe_id, type, date, heure, lieu, objectif)
select id, club, equipe, 'seance', date, '19:30', 'Stade Bagatelle', objectif from seances
on conflict (id) do nothing;

-- Une presence ne compte que pendant la saison. L'application fait commencer une
-- saison le jour ou le club a ete cree : on la ramene a son vrai debut, le 1er
-- juillet 2026. C'est une vraie date : le fichier qui efface la garde.
update public.saisons s set debut = '2026-07-01'
  from cible c join public.equipes e on e.id = c.equipe
 where s.id = e.saison_id and s.debut > '2026-07-01' and s.fin > '2026-12-31' and s.debut < '2027-07-01';

create temp table presences on commit drop as
select s.id as seance, s.date, e.id as joueur, e.club,
       pg_temp.h('la' || s.date || e.id) < least(0.97,
         case e.statut when 'titulaire' then 0.90 when 'remplacant' then 0.83 else 0.71 end
         + (pg_temp.h('assidu' || e.id) - 0.5) * 0.14) as present,
       (array['travail_horaires', 'travail_horaires', 'travail_horaires', 'personnel', 'personnel', 'transport', 'autre'])
         [pg_temp.entre('motif' || s.date || e.id, 1, 7)] as motif
  from seances s cross join effectif e;

-- Toute absence est prevenue, avec un motif banal : ni faute, ni retard inventes.
insert into public.convocations
  (id, club_id, evenement_id, joueur_id, reponse, motif, repondu_le, present, motif_constate, pointe_le)
select pg_temp.fid('conv' || p.seance || p.joueur), p.club, p.seance, p.joueur,
       case when p.present then 'oui' else 'non' end,
       case when not p.present then p.motif end,
       (p.date - 1 + time '18:00') at time zone 'Europe/Paris',
       p.present,
       case when not p.present then p.motif end,
       (p.date + time '19:40') at time zone 'Europe/Paris'
  from presences p
 where exists (select 1 from public.evenements v where v.id = p.seance)
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 4. Les feuilles des matchs deja joues : les buts retombent sur le VRAI score
-- ---------------------------------------------------------------------
create temp table matchs on commit drop as
select v.id, v.date, v.score_pour, c.club
  from public.evenements v join cible c on c.equipe = v.equipe_id
 where v.type = 'match' and v.annule_le is null and v.score_pour is not null and v.date <= c.jour
   and not exists (select 1 from public.feuille_match f where f.evenement_id = v.id);

create temp table groupe_feuille on commit drop as
with rangs as (
  select m.id as match, m.club, e.id as joueur, e.poste,
         case e.poste when 'MDC' then 'MIL' when 'MC' then 'MIL' when 'MOC' then 'MIL' else e.poste end as ligne,
         case e.statut when 'titulaire' then 100 when 'remplacant' then 68 else 35 end
           + pg_temp.h('choix' || m.id || e.id) * 48 as envie
    from matchs m cross join effectif e
), places as (
  select *, row_number() over (partition by match, ligne order by envie desc) as rang from rangs
), depart as (
  select *, rang <= case ligne when 'GB' then 1 when 'LAT' then 2 when 'DC' then 2 when 'MIL' then 3 when 'AIL' then 2 else 1 end as titulaire
    from places
), complete as (
  -- S'il manque quelqu'un a un poste, le meilleur des autres (hors gardiens) complete a onze.
  select *, row_number() over (partition by match order by titulaire desc, (ligne = 'GB'), envie desc) as ordre
    from depart
)
select match, club, joueur, poste, ordre <= 11 as titulaire, ordre from complete
 where ordre <= 14 and (ordre <= 11 or ligne <> 'GB');

-- Trois changements : le douzieme, le treizieme et le quatorzieme homme.
create temp table feuille on commit drop as
with changements as (
  select g.match, g.joueur as entrant, g.ordre - 11 as n,
         pg_temp.entre('change' || g.match || g.ordre, (55 + (g.ordre - 12) * 9)::integer, (63 + (g.ordre - 12) * 9)::integer) as minute
    from groupe_feuille g where not g.titulaire
), sortants as (
  select g.match, g.joueur, row_number() over (partition by g.match
           order by case when g.poste in ('AIL', 'BU', 'MOC') then 0 else 1 end, pg_temp.h('sort' || g.match || g.joueur)) as n
    from groupe_feuille g where g.titulaire and g.poste <> 'GB'
)
select g.match, g.club, g.joueur, g.poste, g.titulaire,
       case when g.titulaire then 0 else c.minute end as entree,
       case when g.titulaire then x.minute end as sortie
  from groupe_feuille g
  left join changements c on c.match = g.match and c.entrant = g.joueur
  left join sortants s on s.match = g.match and s.joueur = g.joueur
  left join changements x on x.match = g.match and x.n = s.n;

create temp table buts on commit drop as
select m.id as match, b.n, t.joueur
  from matchs m cross join lateral generate_series(1, m.score_pour) b(n)
 cross join lateral (
   select f.joueur from feuille f join public.joueurs j on j.id = f.joueur and j.nom_public_le is null
     where f.match = m.id and f.poste <> 'GB'
    order by -ln(pg_temp.h('but' || m.id || b.n || f.joueur))
             / (case f.poste when 'BU' then 9 when 'AIL' then 5 when 'MOC' then 4 when 'MC' then 2 when 'MDC' then 1 when 'DC' then 1 else 0.7 end
                * (coalesce(f.sortie, 90) - f.entree))
    limit 1) t;
create temp table passes on commit drop as
select b.match, t.joueur
  from buts b
 cross join lateral (
   select f.joueur from feuille f where f.match = b.match and f.joueur <> b.joueur and f.poste <> 'GB'
    order by -ln(pg_temp.h('passe' || b.match || b.n || f.joueur))
             / (case f.poste when 'MOC' then 7 when 'AIL' then 7 when 'MC' then 4 when 'LAT' then 4 when 'BU' then 3 else 1 end
                * (coalesce(f.sortie, 90) - f.entree))
    limit 1) t
 where pg_temp.h('avecpasse' || b.match || b.n) < 0.75;

insert into public.feuille_match
  (id, club_id, evenement_id, joueur_id, titulaire, minute_entree, minute_sortie, buts, passes_d, cartons_jaunes)
select pg_temp.fid('feuille' || f.match || f.joueur), f.club, f.match, f.joueur, f.titulaire, f.entree, f.sortie,
       (select count(*) from buts b where b.match = f.match and b.joueur = f.joueur),
       (select count(*) from passes p where p.match = f.match and p.joueur = f.joueur),
       case when pg_temp.h('jaune' || f.match || f.joueur)
                 < case when f.poste in ('DC', 'MDC') then 0.18 when f.poste = 'GB' then 0.02 else 0.09 end then 1 else 0 end
  from feuille f
on conflict do nothing;

insert into public.convocations
  (id, club_id, evenement_id, joueur_id, reponse, repondu_le, present, pointe_le)
select pg_temp.fid('conv' || f.match || f.joueur), f.club, f.match, f.joueur, 'oui',
       (m.date - 2 + time '18:00') at time zone 'Europe/Paris', true, (m.date + time '13:00') at time zone 'Europe/Paris'
  from feuille f join matchs m on m.id = f.match
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 5. Deux journees de tests, coherentes avec les notes
-- ---------------------------------------------------------------------
create temp table tests (code text, nom text, dimension text, unite text, sens text, decimales integer, erreur numeric, essais integer) on commit drop;
insert into tests values
  ('sprint',  'Sprint 30 m',                'Vitesse',   's',    'plus_bas',  2, 0.05, 2),
  ('detente', E'D\u00e9tente verticale',    'Puissance', 'cm',   'plus_haut', 1, 1.5,  2),
  ('agilite', E'Agilit\u00e9 T-test',       E'Agilit\u00e9', 's', 'plus_bas', 2, 0.15, 2),
  ('vma',     'VMA (demi-Cooper)',          'Endurance', 'km/h', 'plus_haut', 1, 0.3,  1),
  ('slalom',  'Slalom balle au pied',       'Technique', 's',    'plus_bas',  1, 0.2,  2);
create temp table journees (code text, libelle text, date date, type text) on commit drop;
insert into journees values
  ('rentree', E'Tests de rentr\u00e9e', '2026-09-08', 'reference'),
  ('hiver',   'Tests d''hiver',         '2026-12-08', 'retest');
delete from journees j using cible c where j.date > c.jour;
-- Deja la (fichier rejoue) : publiees, donc figees. On n'y revient pas.
delete from journees j using cible c
 where exists (select 1 from public.journees_eval x where x.id = pg_temp.fid('journee' || j.code || c.club));

insert into public.protocoles
  (id, club_id, nom, version, dimension, consignes, nb_tentatives, unite, sens, methode, decimales, erreur_type)
select pg_temp.fid('test' || t.code || c.club), c.club, t.nom,
       -- Un test du meme nom existe deja au club : la version suivante.
       coalesce((select max(p.version) + 1 from public.protocoles p where p.club_id = c.club and p.nom = t.nom), 1),
       t.dimension, E'Mesures fictives, en attendant les vraies (D117).', t.essais, t.unite, t.sens, 'saisie', t.decimales, t.erreur
  from tests t cross join cible c
 where not exists (select 1 from public.protocoles p where p.id = pg_temp.fid('test' || t.code || c.club));

insert into public.journees_eval (id, club_id, libelle, date, lieu, conditions, type, statut)
select pg_temp.fid('journee' || j.code || c.club), c.club, j.libelle, j.date, 'Stade Bagatelle',
       E'Mesures fictives, en attendant les vraies (D117).', j.type, 'brouillon'
  from journees j cross join cible c;
insert into public.ateliers (id, club_id, journee_id, protocole_id, groupe)
select pg_temp.fid('atelier' || j.code || t.code || c.club), c.club, pg_temp.fid('journee' || j.code || c.club),
       pg_temp.fid('test' || t.code || c.club), 'tous'
  from journees j cross join tests t cross join cible c;

insert into public.tentatives (id, club_id, atelier_id, joueur_id, valeur_brute, horodatage, source)
select pg_temp.fid('essai' || j.code || t.code || e.id || k.n), e.club,
       pg_temp.fid('atelier' || j.code || t.code || e.club), e.id,
       round((b.base
              -- Entre les deux journees : progres net, ecart trop petit pour conclure, ou recul.
              + case when j.code = 'hiver' then (case when t.sens = 'plus_haut' then 1 else -1 end) * t.erreur
                  * (case when pg_temp.h('evol' || t.code || e.id) < 0.45 then 2.2 + pg_temp.h('gain' || t.code || e.id) * 0.9
                          when pg_temp.h('evol' || t.code || e.id) < 0.88 then pg_temp.h('gain' || t.code || e.id) * 2.6 - 0.9
                          else -2.2 - pg_temp.h('gain' || t.code || e.id) * 0.4 end) else 0 end
              -- Le second essai est un peu moins bon que le premier.
              + (k.n - 1) * (case when t.sens = 'plus_haut' then -1 else 1 end) * t.erreur * (0.3 + pg_temp.h('bis' || j.code || t.code || e.id))
             )::numeric, t.decimales),
       (j.date + time '19:30' + k.n * interval '7 minutes') at time zone 'Europe/Paris', 'saisie'
  from effectif e
 cross join journees j cross join tests t
 cross join lateral generate_series(1, t.essais) k(n)
 cross join lateral (
   select case t.code
     when 'sprint'  then 4.47 - (n.rap - 66) * 0.017
     when 'detente' then 41 + (n.phy - 62) * 0.35 + (n.rap - 66) * 0.3
     when 'agilite' then 10.3 - (n.rap - 66) * 0.026 - (n.dri - 62) * 0.012
     when 'vma'     then 16.2 + (n.phy - 62) * 0.04 + case e.poste when 'GB' then -1.6 when 'MC' then 0.8 when 'MDC' then 0.6 when 'LAT' then 0.6 else 0 end
                         - greatest(0, e.age - 31) * 0.12
     else                12.3 - (n.dri - 62) * 0.06 - (n.tec - 62) * 0.03
   end + (pg_temp.h('base' || t.code || e.id) - 0.5) * 3 * t.erreur as base
     from (select max(note) filter (where attribut = 'rapidite') as rap, max(note) filter (where attribut = 'physique') as phy,
                  max(note) filter (where attribut = 'dribbles') as dri, max(note) filter (where attribut = 'technique') as tec
             from notes where id = e.id) n) b
 -- Un ou deux absents par journee, comme dans la vraie vie : "non evalue".
 where pg_temp.h('absent' || j.code || e.id) > 0.08;

update public.journees_eval set statut = 'publiee'
 where id in (select pg_temp.fid('journee' || j.code || c.club) from journees j cross join cible c);

$clubxi$;
perform set_config('clubxi.resultat', 'OK : tout est enregistre', false);
exception when others then
  get stacked diagnostics v_texte = message_text,
                          v_regle = constraint_name, v_table = table_name;
  perform set_config('clubxi.resultat', left(concat_ws(' / ', 'ERREUR ' || sqlstate, v_texte,
                     nullif(v_table, ''), nullif(v_regle, '')), 600), false);
end $essai$;
commit;

-- Le bilan : une seule ligne.
select current_setting('clubxi.resultat', true) as resultat,
       c.nom as club,
       (select count(*) from public.joueurs j where j.club_id = c.id and j.archive_le is null and j.taille_cm is not null) as fiches_remplies,
       (select count(distinct n.joueur_id) from public.notes_joueur n where n.club_id = c.id) as joueurs_notes,
       (select count(*) from public.evenements v where v.club_id = c.id and v.id::text like 'f1c71f00-%') as seances_fictives,
       (select count(distinct f.evenement_id) from public.feuille_match f where f.club_id = c.id) as feuilles_de_match,
       (select sum(f.buts) from public.feuille_match f where f.club_id = c.id) as buts_marques,
       (select count(*) from public.tentatives t where t.club_id = c.id and t.id::text like 'f1c71f00-%') as mesures_fictives
  from public.clubs c where c.numero_affiliation = '528941';

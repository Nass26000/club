-- =====================================================================
-- CLUB XI — données réelles du Football Club Montélimar, saison 2026-2027 (D85)
--
-- À jouer par Nassim dans le SQL Editor de Supabase, APRÈS la migration 0016.
-- Relevé à la main par Claude le 3 décembre 2026 sur epreuves.fff.fr (le site
-- refuse les programmes) : fiche du club, stades, bureau, calendrier complet
-- des Seniors 1 (Régional 3, poule G) et de la réserve (Senior 2, District 3,
-- poule C), classements après la 8e journée. Données PUBLIQUES et RÉELLES :
-- aucune donnée inventée. Les téléphones et e-mails personnels des dirigeants,
-- affichés par la FFF, ne sont PAS repris (choix de Nassim) : noms et rôles seulement.
--
-- AVANT de le jouer : dans l'application, Paramètres → Fiche du club, tape le
-- numéro d'affiliation 528941 et enregistre. Le fichier ne vise QUE le club qui
-- porte ce numéro ET dont le nom contient « Montélimar » (ou « Montelimar »),
-- avec une équipe « Seniors R3 » et une équipe « Réserve ». Sinon, il s'arrête
-- avec un message qui dit quoi faire, et n'écrit RIEN. (Le nom seul ne suffit
-- pas : n'importe quel compte peut créer un club et l'appeler « Montélimar ».)
--
-- Rejouable sans rien écraser : la fiche n'est remplie que là où elle est vide ;
-- les stades et le bureau ne sont ajoutés que s'il n'y en a aucun ; un match
-- déjà présent (même équipe, même date, même adversaire) n'est pas recréé ; un
-- classement déjà mis à jour au-delà de la 8e journée est gardé.
-- =====================================================================

do $$
declare
  v_club    uuid;
  v_nombre  integer;
  v_r3      uuid;
  v_reserve uuid;
  v_classement uuid;
begin
  -- --- Le club --------------------------------------------------------
  select count(*) into v_nombre from public.clubs where numero_affiliation = '528941';
  if v_nombre = 0 then
    raise exception 'Aucun club ne porte le numéro d''affiliation 528941. Dans l''application, Paramètres → Fiche du club : tape 528941, enregistre, puis rejoue ce fichier.';
  elsif v_nombre > 1 then
    raise exception 'Plusieurs clubs (%) portent le numéro d''affiliation 528941. Il en faut un seul : préviens Claude, rien n''a été écrit.', v_nombre;
  end if;
  select id into v_club from public.clubs where numero_affiliation = '528941';
  if not exists (select 1 from public.clubs where id = v_club and nom ilike '%mont_limar%') then
    raise exception 'Le club qui porte le numéro 528941 n''a pas « Montélimar » dans son nom. Vérifie que c''est bien le tien (Paramètres), renomme-le si besoin, puis rejoue ce fichier.';
  end if;

  -- --- Les deux équipes (celle de la saison active si plusieurs) ------
  select e.id into v_r3
    from public.equipes e left join public.saisons s on s.id = e.saison_id
   where e.club_id = v_club and e.categorie = 'seniors_r3'
   order by coalesce(s.active, false) desc, e.cree_le desc
   limit 1;
  select e.id into v_reserve
    from public.equipes e left join public.saisons s on s.id = e.saison_id
   where e.club_id = v_club and e.categorie = 'reserve'
   order by coalesce(s.active, false) desc, e.cree_le desc
   limit 1;
  if v_r3 is null then
    raise exception 'Le club n''a pas d''équipe de catégorie « Seniors R3 ». Crée-la dans Paramètres, puis rejoue ce fichier.';
  end if;
  if v_reserve is null then
    raise exception 'Le club n''a pas d''équipe de catégorie « Réserve ». Crée-la dans Paramètres, puis rejoue ce fichier.';
  end if;

  -- --- La fiche du club -----------------------------------------------
  -- Seulement les cases vides : ce que le responsable a saisi reste.
  update public.clubs
     set ligue              = coalesce(ligue, 'Auvergne-Rhône-Alpes'),
         district           = coalesce(district, 'Drôme-Ardèche'),
         siege              = coalesce(siege, E'BP 75\nrue André Messager\nStade Bagatelle\n26200 Montélimar'),
         couleurs           = coalesce(couleurs, 'Blanc et bleu'),
         email_officiel     = coalesce(email_officiel, '528941@laurafoot.net'),
         nombre_equipes     = coalesce(nombre_equipes, 15),
         ville              = case when btrim(ville) = '' then 'Montélimar' else ville end
   where id = v_club;

  -- --- Les stades -----------------------------------------------------
  if not exists (select 1 from public.club_stades where club_id = v_club) then
  insert into public.club_stades (club_id, nom, adresse, ordre) values
    (v_club, 'Stade Bagatelle',              '17 rue Jules Michelet, 26200 Montélimar',          1),
    (v_club, 'Stade Alexandre Tropenas',     '105 route de Marseille, 26200 Montélimar',         2),
    (v_club, 'Stade de l''Hippodrome 1',     '56 route d''Espeluche, 26200 Montélimar',          3),
    (v_club, 'Stade de l''Hippodrome 4',     'Route d''Espeluche, 26200 Montélimar',             4),
    (v_club, 'Stade Michel Hidalgo',         '205 allée Fernand Pellegrin, 26290 Donzère',       5);
  end if;

  -- --- Le bureau : noms tels que publiés par la FFF, et rôles ---------
  if not exists (select 1 from public.club_bureau where club_id = v_club) then
  insert into public.club_bureau (club_id, nom, role, ordre) values
    (v_club, 'BENSID AHMED KARIM',   'Président, référent sécurité',                          1),
    (v_club, 'MAZIERE PHILIPPE',     'Correspondant, secrétaire général',                     2),
    (v_club, 'GHANI OSRAFIL LATIFA', 'Trésorier',                                             3),
    (v_club, 'MAZIERE PHILIPPE',     'Référent programme éducatif fédéral, projet club et labels', 4),
    (v_club, 'MAZIERE PHILIPPE',     'Responsable technique de l''école de foot (U6 à U13)',  5),
    (v_club, 'BAGHOUGHI AZIZ',       'Référent arbitre',                                      6),
    (v_club, 'HABASSI MOURAD',       'Responsable technique des gardiens de but',             7);
  end if;

  -- --- Le calendrier --------------------------------------------------
  -- domicile : true quand le FCM reçoit. Scores du point de vue du FCM.
  insert into public.evenements
    (club_id, equipe_id, type, date, heure, competition, adversaire, domicile, score_pour, score_contre, bilan)
  select v_club, m.equipe, 'match', m.jour::date, m.heure::time, m.competition, m.adversaire,
         m.domicile, m.pour, m.contre, m.bilan
    from (values
      -- Seniors 1 : Régional 3 poule G, Coupe de France, Coupe LAURAfoot
      (v_r3, '2026-08-30', '14:30', 'Coupe de France · 2e tour',   'U.S. Vallée Jabron',  false, 1, 0, null::text),
      (v_r3, '2026-09-05', '18:00', 'Régional 3 · Journée 1',      'Ent. Crest Aouste 2', true,  1, 2, null),
      (v_r3, '2026-09-12', '20:00', 'Coupe de France · 3e tour',   'Hostun',              true,  1, 3, null),
      (v_r3, '2026-09-19', '19:00', 'Régional 3 · Journée 2',      'Eybens OC',           false, 3, 1, null),
      (v_r3, '2026-10-03', '18:00', 'Régional 3 · Journée 3',      'ESB Foot Marboz',     true,  2, 0, null),
      (v_r3, '2026-10-11', '15:00', 'Coupe LAURAfoot · 2e tour',   'FC Rhône Vallées',    true,  1, 0, null),
      (v_r3, '2026-10-18', '15:00', 'Régional 3 · Journée 4',      'Varèze FC',           false, 3, 1, null),
      (v_r3, '2026-10-24', '18:00', 'Régional 3 · Journée 5',      'F.C. Gerland Lyon',   true,  4, 0, null),
      (v_r3, '2026-11-01', '14:30', 'Coupe LAURAfoot · 3e tour',   'U.S. Moursoise',      false, 1, 1, 'Qualifié aux tirs au but (4-3).'),
      (v_r3, '2026-11-08', '15:00', 'Régional 3 · Journée 6',      'Gières US',           false, 4, 3, null),
      (v_r3, '2026-11-14', '18:00', 'Régional 3 · Journée 7',      'CS Méginand',         true,  7, 0, null),
      (v_r3, '2026-11-21', '18:00', 'Régional 3 · Journée 8',      'USVO Grenoble',       true,  0, 2, null),
      (v_r3, '2026-12-05', '18:30', 'Régional 3 · Journée 9',      'Ol. de Rillieux',     false, null, null, null),
      (v_r3, '2026-12-12', '18:00', 'Régional 3 · Journée 10',     'Bourg Sud',           true,  null, null, null),
      (v_r3, '2027-01-31', '15:00', 'Régional 3 · Journée 11',     'Chaponnay Marennes',  false, null, null, null),
      (v_r3, '2027-02-06', '18:00', 'Régional 3 · Journée 12',     'Eybens OC',           true,  null, null, null),
      (v_r3, '2027-02-27', '18:00', 'Régional 3 · Journée 13',     'ESB Foot Marboz',     false, null, null, null),
      (v_r3, '2027-03-06', '18:00', 'Régional 3 · Journée 14',     'Varèze FC',           true,  null, null, null),
      (v_r3, '2027-03-21', '15:00', 'Régional 3 · Journée 15',     'F.C. Gerland Lyon',   false, null, null, null),
      (v_r3, '2027-04-03', '18:00', 'Régional 3 · Journée 16',     'Gières US',           true,  null, null, null),
      (v_r3, '2027-04-10', '18:00', 'Régional 3 · Journée 17',     'CS Méginand',         false, null, null, null),
      (v_r3, '2027-04-25', '15:00', 'Régional 3 · Journée 18',     'USVO Grenoble',       false, null, null, null),
      (v_r3, '2027-05-01', '18:00', 'Régional 3 · Journée 19',     'Ol. de Rillieux',     true,  null, null, null),
      (v_r3, '2027-05-16', '15:00', 'Régional 3 · Journée 20',     'Bourg Sud',           false, null, null, null),
      (v_r3, '2027-05-22', '18:00', 'Régional 3 · Journée 21',     'Chaponnay Marennes',  true,  null, null, null),
      (v_r3, '2027-05-30', '15:00', 'Régional 3 · Journée 22',     'Ent. Crest Aouste 2', false, null, null, null),
      -- Réserve (Senior 2) : District 3 poule C, Coupe Xavier Bouvier
      (v_reserve, '2026-09-06', '15:00', 'District 3 · Journée 1',       'A.S.V.M 2',              true,  4, 1, null),
      (v_reserve, '2026-09-19', '18:00', 'District 3 · Journée 2',       'F.C. Eyrieux Embroye 2', false, 0, 1, null),
      (v_reserve, '2026-09-26', '14:30', 'Coupe Xavier Bouvier · 1er tour', 'F.A. Le Teil Melas',  true,  5, 3, null),
      (v_reserve, '2026-10-03', '20:00', 'District 3 · Journée 3',       'Valdaine F.C.',          true,  4, 1, null),
      (v_reserve, '2026-10-17', '19:00', 'District 3 · Journée 4',       'A.S. Valensolles',       false, 3, 3, null),
      (v_reserve, '2026-10-24', '20:00', 'District 3 · Journée 5',       'F.C. Sauzet',            true,  6, 0, null),
      (v_reserve, '2026-10-31', '20:00', 'Coupe Xavier Bouvier · 2e tour', 'FC Rochegudien',       true,  0, 2, null),
      (v_reserve, '2026-11-07', '18:00', 'District 3 · Journée 6',       'U.S. Rochemaure',        false, 0, 0, null),
      (v_reserve, '2026-11-14', '20:00', 'District 3 · Journée 7',       'US Drôme-Provence',      true,  3, 1, null),
      (v_reserve, '2026-11-21', '20:00', 'District 3 · Journée 8',       'Union Sportive Beauf',   true,  4, 3, null),
      (v_reserve, '2026-12-06', '15:00', 'District 3 · Journée 9',       'A.C.E FC',               false, null, null, null),
      (v_reserve, '2026-12-12', '20:00', 'District 3 · Journée 10',      'JS Livron',              true,  null, null, null),
      (v_reserve, '2027-01-30', '20:00', 'District 3 · Journée 11',      'C.O. Donzérois 2',       false, null, null, null),
      (v_reserve, '2027-02-06', '20:00', 'District 3 · Journée 12',      'F.C. Eyrieux Embroye 2', true,  null, null, null),
      (v_reserve, '2027-02-20', '18:00', 'District 3 · Journée 13',      'Valdaine F.C.',          false, null, null, null),
      (v_reserve, '2027-02-28', '15:00', 'District 3 · Journée 14',      'A.S. Valensolles',       true,  null, null, null),
      (v_reserve, '2027-03-07', '15:00', 'District 3 · Journée 15',      'F.C. Sauzet',            false, null, null, null),
      (v_reserve, '2027-03-21', '15:00', 'District 3 · Journée 16',      'U.S. Rochemaure',        true,  null, null, null),
      (v_reserve, '2027-04-04', '15:00', 'District 3 · Journée 17',      'US Drôme-Provence',      false, null, null, null),
      (v_reserve, '2027-04-11', '15:00', 'District 3 · Journée 18',      'Union Sportive Beauf',   false, null, null, null),
      (v_reserve, '2027-04-25', '15:00', 'District 3 · Journée 19',      'A.C.E FC',               true,  null, null, null),
      (v_reserve, '2027-05-01', '20:00', 'District 3 · Journée 20',      'JS Livron',              false, null, null, null),
      (v_reserve, '2027-05-22', '20:00', 'District 3 · Journée 21',      'C.O. Donzérois 2',       true,  null, null, null),
      (v_reserve, '2027-05-29', '13:00', 'District 3 · Journée 22',      'A.S.V.M 2',              false, null, null, null)
    ) as m(equipe, jour, heure, competition, adversaire, domicile, pour, contre, bilan)
   where not exists (
     select 1 from public.evenements x
      where x.club_id = v_club and x.equipe_id = m.equipe and x.type = 'match'
        and x.date = m.jour::date and x.adversaire = m.adversaire);

  -- --- Les classements après la 8e journée (relevés le 3 décembre) ----
  -- Un classement plus récent (journée > 8), saisi dans l'application, est gardé.
  delete from public.classements where equipe_id in (v_r3, v_reserve) and journee <= 8;

  if not exists (select 1 from public.classements where equipe_id = v_r3) then

  insert into public.classements (club_id, equipe_id, competition, journee, arrete_le)
  values (v_club, v_r3, 'Régional 3 · Poule G', 8, '2026-12-03')
  returning id into v_classement;
  insert into public.classement_lignes
    (club_id, classement_id, ordre, equipe, est_nous, points, joues, gagnes, nuls, perdus, buts_pour, buts_contre)
  select v_club, v_classement, l.* from (values
    ( 1, 'USVO Grenoble',       false, 20, 8, 6, 2, 0, 20,  7),
    ( 2, 'Ent. Crest Aouste 2', false, 18, 8, 6, 0, 2, 24, 15),
    ( 3, 'FC Montélimar',       true,  18, 8, 6, 0, 2, 24,  9),
    ( 4, 'Ol. de Rillieux',     false, 16, 8, 5, 1, 2, 19, 15),
    ( 5, 'F.C. Gerland Lyon',   false, 16, 8, 5, 1, 2, 17, 11),
    ( 6, 'ESB Foot Marboz',     false, 15, 8, 5, 0, 3, 24, 10),
    ( 7, 'Gières US',           false, 10, 8, 3, 1, 4, 18, 17),
    ( 8, 'Varèze FC',           false,  7, 8, 2, 1, 5, 13, 18),
    ( 9, 'CS Méginand',         false,  6, 8, 2, 0, 6, 12, 26),
    (10, 'Bourg Sud',           false,  4, 8, 1, 1, 6,  7, 23),
    (11, 'Chaponnay Marennes',  false,  4, 8, 0, 4, 4,  7, 23),
    (12, 'Eybens OC',           false,  4, 8, 1, 1, 6, 10, 21)
  ) as l;
  end if;

  if not exists (select 1 from public.classements where equipe_id = v_reserve) then
  insert into public.classements (club_id, equipe_id, competition, journee, arrete_le)
  values (v_club, v_reserve, 'District 3 · Poule C', 8, '2026-12-03')
  returning id into v_classement;
  insert into public.classement_lignes
    (club_id, classement_id, ordre, equipe, est_nous, points, joues, gagnes, nuls, perdus, buts_pour, buts_contre)
  select v_club, v_classement, l.* from (values
    ( 1, 'FC Montélimar 2',        true,  17, 8, 5, 2, 1, 24, 10),
    ( 2, 'JS Livron',              false, 16, 7, 5, 1, 1, 20,  6),
    ( 3, 'A.S. Valensolles',       false, 16, 7, 5, 1, 1, 17, 11),
    ( 4, 'C.O. Donzérois 2',       false, 16, 7, 5, 1, 1, 19, 13),
    ( 5, 'Valdaine F.C.',          false, 12, 8, 3, 3, 2, 15, 17),
    ( 6, 'U.S. Rochemaure',        false, 11, 7, 3, 2, 2, 16, 11),
    ( 7, 'US Drôme-Provence',      false, 11, 8, 3, 2, 3, 16, 20),
    ( 8, 'A.S.V.M 2',              false,  8, 8, 2, 2, 4,  9, 16),
    ( 9, 'Union Sportive Beauf',   false,  6, 8, 1, 3, 4, 21, 22),
    (10, 'A.C.E FC',               false,  5, 7, 1, 2, 4, 16, 20),
    (11, 'F.C. Sauzet',            false,  3, 7, 0, 3, 4,  7, 20),
    (12, 'F.C. Eyrieux Embroye 2', false,  3, 8, 1, 0, 7,  7, 21)
  ) as l;
  end if;
end;
$$;

-- Le bilan, affiché sous l'éditeur SQL (« Results ») : ce qui est en place.
select c.nom as club,
       (select count(*) from public.club_stades s where s.club_id = c.id) as stades,
       (select count(*) from public.club_bureau b where b.club_id = c.id) as lignes_de_bureau,
       (select count(*) from public.evenements e where e.club_id = c.id and e.type = 'match') as matchs,
       (select count(*) from public.classements k where k.club_id = c.id) as classements
  from public.clubs c
 where c.numero_affiliation = '528941';

-- =====================================================================
-- CLUB XI : une seule equipe au FCM, les Seniors R3 (D114, 13 decembre 2026)
-- A jouer par Nassim dans le SQL Editor de Supabase. Ecrit sans accent expres.
--
-- 1. Range tous les joueurs du club dans l'equipe Seniors R3.
-- 2. Supprime la deuxieme equipe avec ses matchs, ses seances, son classement,
--    sa composition, ses tactiques et ses invitations. DEFINITIF.
--
-- Ne vise que le club 528941. Tout ou rien : au moindre doute, il s'arrete avec
-- un message et n'ecrit rien. Rejouable sans risque.
-- =====================================================================
do $$
declare
  v_club    uuid;
  v_r3      uuid;
  v_nom_r3  text;
  v_autre   uuid;
  v_nombre  integer;
begin
  -- Le club
  select count(*) into v_nombre from public.clubs where numero_affiliation = '528941';
  if v_nombre <> 1 then
    raise exception 'Il y a % club(s) avec le numero 528941, il en faut un seul. Rien n''a ete change : previens Claude.', v_nombre;
  end if;
  select id into v_club from public.clubs where numero_affiliation = '528941';

  -- L'equipe gardee
  select count(*) into v_nombre from public.equipes where club_id = v_club and categorie = 'seniors_r3';
  if v_nombre <> 1 then
    raise exception 'Il y a % equipe(s) de categorie Seniors R3, il en faut une seule. Rien n''a ete change : previens Claude.', v_nombre;
  end if;
  select id, nom into v_r3, v_nom_r3 from public.equipes where club_id = v_club and categorie = 'seniors_r3';
  if v_nom_r3 not ilike '%R3%' then
    raise exception 'L''equipe gardee s''appelle "%", pas R3. Rien n''a ete change : previens Claude.', v_nom_r3;
  end if;

  -- L'equipe retiree
  select count(*) into v_nombre from public.equipes where club_id = v_club and id <> v_r3;
  if v_nombre > 1 then
    raise exception 'Il y a % autres equipes, une seule etait attendue. Rien n''a ete change : previens Claude.', v_nombre;
  end if;
  select id into v_autre from public.equipes where club_id = v_club and id <> v_r3;

  -- Les joueurs
  select count(*) into v_nombre from public.joueurs where club_id = v_club and archive_le is null;
  if v_nombre not between 1 and 45 then
    raise exception 'Il y a % joueurs dans le club, environ 30 etaient attendus. Rien n''a ete change : previens Claude.', v_nombre;
  end if;

  -- Ce qui ne doit pas disparaitre ou changer de droits sans que Nassim le sache
  if v_autre is not null then
    select count(*) into v_nombre
      from public.feuille_match f join public.evenements e on e.id = f.evenement_id
     where e.equipe_id = v_autre;
    if v_nombre > 0 then
      raise exception 'La deuxieme equipe a des feuilles de match remplies (% lignes). Rien n''a ete change : previens Claude.', v_nombre;
    end if;
    select count(*) into v_nombre
      from public.adhesions
     where equipe_id = v_autre and role = 'entraineur' and (fin is null or fin >= current_date);
    if v_nombre > 0 then
      raise exception 'La deuxieme equipe a encore % entraineur(s). Rien n''a ete change : previens Claude.', v_nombre;
    end if;
  end if;

  -- 1. Tous les joueurs en Seniors R3
  insert into public.joueurs_equipes (club_id, joueur_id, equipe_id)
  select v_club, j.id, v_r3
    from public.joueurs j
   where j.club_id = v_club
     and j.archive_le is null
     and not exists (
       select 1 from public.joueurs_equipes r
        where r.joueur_id = j.id and r.equipe_id = v_r3
          and (r.jusqu is null or r.jusqu >= current_date));

  -- 2. La deuxieme equipe
  if v_autre is not null then
    delete from public.joueurs_equipes where equipe_id = v_autre;
    -- Un compte de joueur limite a la deuxieme equipe passe en Seniors R3.
    delete from public.adhesions a
     where a.equipe_id = v_autre and a.fin is null
       and exists (select 1 from public.adhesions b
                    where b.club_id = a.club_id and b.user_id = a.user_id
                      and b.role = a.role and b.equipe_id = v_r3 and b.fin is null);
    update public.adhesions set equipe_id = v_r3 where equipe_id = v_autre;
    delete from public.evenements where equipe_id = v_autre;
    delete from public.equipes where id = v_autre;
  end if;
end $$;

-- Le bilan : une seule ligne, l'equipe Seniors R3 avec tous ses joueurs.
select e.nom as equipe,
       (select count(distinct r.joueur_id) from public.joueurs_equipes r
         where r.equipe_id = e.id and (r.jusqu is null or r.jusqu >= current_date)) as joueurs,
       (select count(*) from public.evenements v where v.equipe_id = e.id and v.type = 'match') as matchs,
       (select count(*) from public.classements k where k.equipe_id = e.id) as classements
  from public.equipes e
  join public.clubs c on c.id = e.club_id
 where c.numero_affiliation = '528941';

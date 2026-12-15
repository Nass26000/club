-- =====================================================================
-- CLUB XI — retour en arrière de la 0029 (compteur des estimations et
-- dates des accords photo, D122, D123)
--
-- Enlève les fonctions du téléphone (réserver une estimation, noter un
-- accord). Si la 0015 n'a PAS été jouée entre-temps, enlève aussi le compteur
-- et la fonction d'âge (sinon ils servent à la 0015 et restent). Le compteur
-- ne contient qu'un nombre par personne et par jour : rien n'est perdu.
-- Les dates des accords photo sont des PREUVES (RGPD art. 7.1) : la table
-- n'est enlevée que si elle est vide ; sinon elle reste, sans aucun droit,
-- et l'éditeur l'affiche.
-- À jouer D'UN BLOC. Ce fichier n'est PAS une migration.
-- =====================================================================

begin;
set local lock_timeout = '3s';

drop function if exists public.sante_reserver_estimation_telephone(uuid);
drop function if exists public.sante_noter_accord_photo(uuid, boolean, text);
drop function if exists public.sante_menage_accords_photo();
drop function if exists public.sante_debut_adhesion_joueur(uuid);

do $$
begin
  if to_regclass('public.sante_profils') is null then
    drop table if exists public.sante_estimations;
    drop function if exists public.sante_age_autorise(uuid);
  end if;
  if to_regclass('public.sante_accords_photo') is not null
     and not exists (select 1 from public.sante_accords_photo) then
    drop table public.sante_accords_photo;
  end if;
end;
$$;

commit;

select case
  when to_regclass('public.sante_accords_photo') is null then 'OK : la 0029 est retirée'
  else 'OK : la 0029 est retirée ; les dates des accords photo sont gardées (sante_accords_photo)'
end as resultat;

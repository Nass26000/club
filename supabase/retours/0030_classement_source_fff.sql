-- =====================================================================
-- CLUB XI — retour en arrière de la 0030 (bouton « Actualiser depuis la
-- FFF » du classement, D125)
--
-- Enlève la fonction, la table des essais (des dates d'essai seulement) et
-- les deux colonnes. Le classement lui-même (0016)
-- reste tel quel ; seule l'adresse de la page FFF de chaque équipe est
-- perdue (elle se redonne dans « Mettre à jour le classement »).
-- À jouer D'UN BLOC. Ce fichier n'est PAS une migration.
-- =====================================================================

begin;
set local lock_timeout = '3s';

drop function if exists public.reserver_actualisation_classement(uuid);
drop table if exists public.classement_essais_fff;
alter table public.classements drop constraint if exists classement_source_fff;
alter table public.classements
  drop column if exists source_fff,
  drop column if exists releve_auto;

commit;

select 'OK : la 0030 est retirée ; le classement est gardé' as resultat;

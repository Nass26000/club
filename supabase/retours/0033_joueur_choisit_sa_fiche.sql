-- =====================================================================
-- CLUB XI — retour en arrière de la 0033 (le joueur choisit sa fiche, D135)
--
-- Retire les deux fonctions. Les fiches déjà choisies RESTENT reliées à leur
-- compte (aucune donnée touchée) : le responsable peut les délier une à une
-- depuis la fiche s'il le faut. Les lignes du journal restent.
-- À jouer D'UN BLOC. Ce fichier n'est PAS une migration.
-- =====================================================================

begin;
set local lock_timeout = '3s';

drop function if exists public.choisir_ma_fiche(uuid);
drop function if exists public.fiches_a_choisir();

commit;

select 'OK : la 0033 est retirée' as resultat;

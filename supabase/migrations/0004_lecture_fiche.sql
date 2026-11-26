-- CLUB XI — Palier 3 — correction de la politique de lecture des fiches
--
-- Suppose 0003_joueurs.sql déjà jouée.
--
-- LE DÉFAUT
-- ---------
-- `joueur_lecture` appelait `voit_le_joueur(id)`, qui RELIT `public.joueurs`
-- pour retrouver la ligne et juger. Or pendant un `insert … returning` — ce
-- que fait `supabase-js` dès qu'on demande la ligne créée — la ligne tout
-- juste écrite n'est pas encore visible à une requête de la même commande.
-- La fonction ne trouvait rien, répondait « non », et PostgreSQL refusait le
-- `returning` :
--
--     new row violates row-level security policy for table "joueurs"
--
-- La fiche était pourtant écrite. L'écran annonçait une erreur, la personne
-- recommençait, et chaque clic laissait une fiche de plus derrière lui.
--
-- LA CORRECTION
-- -------------
-- La politique juge désormais sur les COLONNES DE LA LIGNE (`user_id`,
-- `club_id`, `id`) au lieu d'aller la rechercher. Aucune des trois branches ne
-- relit `public.joueurs` : elles marchent donc aussi sur une ligne qui vient
-- de naître.
--
-- Les droits ne changent pas d'un iota : responsable = tout son club,
-- entraîneur = ses équipes, joueur = la sienne tant qu'il est membre. Seule la
-- façon de les évaluer change.

-- Les équipes d'un joueur, SANS relire la table des joueurs. C'est ce qui rend
-- la branche « entraîneur » utilisable dans la politique de lecture.
create or replace function public.entraine_ce_joueur(p_joueur uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.joueurs_equipes je
    where je.joueur_id = p_joueur
      and je.depuis <= current_date
      and (je.jusqu is null or je.jusqu >= current_date)
      and public.entraine_equipe(je.equipe_id)
  );
$$;

revoke all on function public.entraine_ce_joueur(uuid) from public, anon;
grant execute on function public.entraine_ce_joueur(uuid) to authenticated;

-- Les deux fonctions d'aide s'appuient maintenant dessus : une seule
-- définition de « l'entraîneur de ce joueur », au lieu de deux copies.
create or replace function public.voit_le_joueur(p_joueur uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.joueurs j
    where j.id = p_joueur
      and (
        (j.user_id = (select auth.uid()) and public.est_membre(j.club_id))
        or public.a_role(j.club_id, 'responsable')
        or public.entraine_ce_joueur(j.id)
      )
  );
$$;

create or replace function public.modifie_le_joueur(p_joueur uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.joueurs j
    where j.id = p_joueur
      and (
        public.a_role(j.club_id, 'responsable')
        or public.entraine_ce_joueur(j.id)
      )
  );
$$;

-- La politique, elle, ne passe plus par `voit_le_joueur` : elle lit la ligne
-- qu'on lui présente. C'est tout le correctif.
drop policy if exists "joueur_lecture" on public.joueurs;
create policy "joueur_lecture"
  on public.joueurs for select to authenticated
  using (
    (user_id = (select auth.uid()) and public.est_membre(club_id))
    or public.a_role(club_id, 'responsable')
    or public.entraine_ce_joueur(id)
  );

comment on policy "joueur_lecture" on public.joueurs is
  'T03. Juge sur les colonnes de la ligne, et non en relisant la table : sinon un insert … returning se refuse lui-même.';

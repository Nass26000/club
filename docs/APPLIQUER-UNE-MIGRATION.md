# Jouer une migration dans la base « dev » (pour Nassim)

Cinq minutes. À refaire à chaque fois qu'un fichier nouveau apparaît dans
`supabase/migrations/`. Tant que ce n'est pas fait, les écrans concernés affichent en
orange « la base de données n'est pas à jour », et les tests correspondants se mettent en
attente au lieu d'échouer.

> **Pourquoi à la main.** L'outil en ligne de commande de Supabase a besoin du mot de
> passe de la base, que Claude n'a pas et ne doit pas avoir. Une fois le projet relié à ta
> machine (`npx supabase link`), les migrations suivantes pourront être poussées
> automatiquement. On verra ça quand tu auras une demi-heure.

---

## 1. Couper la traduction automatique — à faire AVANT de coller

C'est le piège n° 1, déjà rencontré le 25 novembre. Google Translate traduit le SQL
lui-même : `revoke all on function` devient « révoquer tout sur la fonction publique »,
`authenticated` devient « authentifié ». La migration échoue alors avec un message
incompréhensible.

Dans Chrome : clic droit sur la page de Supabase → **Traduire en français** doit être
**décoché**. Ou, plus sûr : clic droit → **Jamais traduire ce site**.

## Raccourci : les trois migrations qui restent, en un seul copier-coller

Le fichier `docs/migrations-a-jouer.sql` contient `0005`, `0006` et `0007` bout à bout,
dans l'ordre. Un seul collage au lieu de trois. Il a été rejoué à l'identique sur une
base PostgreSQL 15 neuve avant d'être écrit : les neuf tables arrivent sans erreur.

Les trois fichiers d'origine restent la référence ; celui-là n'est qu'une commodité.

## 2. Copier la migration

Dans le Terminal, depuis le dossier `clubxi` :

```bash
pbcopy < supabase/migrations/0002_club_et_roles.sql
```

(Remplace le nom du fichier par celui de la migration à jouer. La commande ne dit rien
quand elle réussit : c'est normal, le contenu est dans le presse-papier.)

## 3. Coller et exécuter

1. Ouvre **https://supabase.com**, puis le projet **clubxi-dev**.
2. Menu de gauche : **SQL Editor**, puis **New query**.
3. Colle **tout le fichier d'un seul coup** (⌘V).
4. Clique sur **Run** (ou ⌘Entrée).

Tu dois voir **Success. No rows returned**.

> **Colle le fichier entier, jamais morceau par morceau.** Il contient des blocs
> `$$ … $$` qui ne doivent pas être coupés. Et si une migration échouait au milieu, ne la
> rejoue pas par morceaux : préviens, on repart d'un schéma propre.

## 4. Vérifier

```bash
npm test
```

Les tests de permissions du palier ne doivent plus être « skipped » mais verts. Puis :

```bash
npm run test:e2e
```

Les parcours du palier doivent passer aussi.

---

## État des migrations

| Fichier | Ce qu'elle crée | Jouée ? |
|---|---|---|
| `0001_profiles.sql` | table des comptes, RLS, déclencheur d'inscription | **oui**, 25 nov. 2026 |
| `0002_club_et_roles.sql` | clubs, saisons, équipes, adhésions, invitations, journal d'audit, RLS partout | **oui**, 26 nov. 2026 |
| `0003_joueurs.sql` | fiches joueurs, rattachement aux équipes, T03, journal des accès | **oui**, 26 nov. 2026 |
| `0004_lecture_fiche.sql` | corrige la politique de lecture : `insert … returning` se refusait lui-même | **oui**, 26 nov. 2026 |
| `0005_presence.sql` | séances et matchs, convocations, pointage, séries, seuil de sélection | **à jouer** |
| `0006_feuille_match.sql` | feuille de match et temps de jeu cumulé | **à jouer** |
| `0007_evaluation.sql` | protocoles, journées, ateliers, tentatives, vidéos, classement interne | **à jouer** |

Les trois dernières se jouent **dans cet ordre** : chacune s'appuie sur la précédente.
Tant qu'elles ne sont pas jouées, les écrans concernés disent simplement qu'ils
attendent une migration — rien ne casse, et le reste de l'application fonctionne.

---

## Nettoyer les données d'essai (quand tu veux)

Les tests de permissions créent de vrais clubs dans la base « dev », reconnaissables :
leur nom commence par `ESSAI`. L'application ne sait pas supprimer un club (ce n'est pas
dans le périmètre du palier 2), donc ils s'accumulent sans gêner personne.

Pour faire le ménage, dans le **SQL Editor** :

```sql
delete from public.clubs where nom like 'ESSAI%';
```

Les saisons, équipes, adhésions, invitations et lignes de journal de ces clubs partent
avec eux. Les comptes d'essai (`@clubxi-test.fr`) se suppriment depuis
**Authentication › Users**, en filtrant sur `clubxi-test.fr`.

---

## Si les tests disent « Request rate limit reached »

Supabase limite le nombre d'inscriptions par tranche de temps, et la suite complète crée
une quarantaine de comptes jetables. Les tests patientent et recommencent tout seuls,
mais au-delà d'un certain point ils abandonnent.

Deux façons de régler ça, au choix :

**La plus simple**, dans le tableau de bord Supabase : **Authentication › Rate Limits**,
et monter « Sign ups and sign ins » de 30 à 150 par heure. C'est une base de
développement, personne d'autre ne s'y inscrit.

**Ou simplement relancer plus tard** : `npm test` seul relance tout, et la limite se
relâche d'elle-même au bout de quelques minutes.

Pour faire le ménage des comptes d'essai, dans **Authentication › Users**, filtre sur
`clubxi-test.fr`.

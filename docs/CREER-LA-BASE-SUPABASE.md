# Créer la base de données « dev » (pour Nassim)

À faire une seule fois, environ 10 minutes. Tant que ce n'est pas fait, l'écran de
connexion affiche en rouge « La base de données n'est pas encore configurée ». Le
laboratoire vidéo (`/labo/video`), lui, marche déjà sans la base.

Rappel des décisions : la base est un projet Supabase **« dev »**, hébergé en **région
UE**, en offre gratuite (D14). On développe en local et on met en ligne plus tard (D13).

---

## 1. Créer le compte et le projet

1. Ouvre **https://supabase.com** et clique sur **Start your project**.
   Connecte-toi (avec GitHub ou une adresse e-mail, au choix).
2. Clique sur **New project**.
3. Remplis :
   - **Name** : `clubxi-dev`
   - **Database Password** : clique sur **Generate a password**, puis **copie-le** et
     range-le dans ton gestionnaire de mots de passe. Il ne sert pas à l'application,
     mais on ne peut plus le revoir ensuite.
   - **Region** : choisis une région d'Europe — **Central EU (Frankfurt)** ou
     **West EU (Ireland)** ou **West EU (Paris)**. C'est obligatoire (RGPD, TRD §9).
   - **Pricing plan** : **Free**.
4. Clique sur **Create new project** et attends une à deux minutes.

## 2. Couper la confirmation d'adresse e-mail (D15)

Tant qu'on travaille en local, créer un compte doit connecter tout de suite, sans
e-mail à cliquer.

1. Dans le menu de gauche : **Authentication**.
2. Onglet **Sign In / Providers** (ou **Providers**), ligne **Email**.
3. Décoche **Confirm email**.
4. Clique sur **Save**.

> À rallumer avant la mise en ligne, donc avant qu'un vrai joueur s'inscrive.
> C'est une case à cocher de la recette du Palier 4.

## 3. Créer la table des comptes

1. Dans le menu de gauche : **SQL Editor**, puis **New query**.
2. Ouvre le fichier `supabase/migrations/0001_profiles.sql` de ce dossier, copie tout
   son contenu et colle-le dans l'éditeur.
3. Clique sur **Run**. Tu dois voir **Success. No rows returned**.

> Pourquoi à la main cette fois : l'outil en ligne de commande de Supabase a besoin du
> mot de passe de la base et d'un lien vers le projet. Une fois les clés en place, les
> migrations suivantes pourront être poussées automatiquement.

## 4. Récupérer les deux clés

1. Menu de gauche, tout en bas : **Project Settings** (la roue dentée).
2. Rubrique **API Keys** (ou **API**).
3. Note deux choses :
   - **Project URL** — ressemble à `https://abcdefghijklm.supabase.co`
   - la clé **anon public** (appelée aussi **publishable**) — une longue suite de
     caractères.

> **Ne prends jamais la clé `service_role` / `secret`.** Elle donne tous les droits et
> ne doit jamais entrer dans le code ni dans le navigateur.

## 5. Coller les clés dans le projet

Dans le dossier `clubxi`, crée un fichier nommé **`.env.local`** (avec le point au
début) contenant exactement ces deux lignes, complétées avec tes valeurs :

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Le plus simple, dans le Terminal, depuis le dossier `clubxi` : colle la commande
ci-dessous après avoir remplacé les deux valeurs, puis appuie sur Entrée.

```bash
printf 'NEXT_PUBLIC_SUPABASE_URL=%s\nNEXT_PUBLIC_SUPABASE_ANON_KEY=%s\n' 'COLLE_ICI_L_URL' 'COLLE_ICI_LA_CLE' > .env.local
```

> Claude ne peut pas créer ce fichier à ta place : une règle de sécurité du projet
> (`deny: Edit(./.env.*)` dans `.claude/settings.json`) lui interdit d'écrire tout
> fichier dont le nom commence par `.env`, pour qu'aucune clé ne lui passe entre les
> mains. C'est volontaire.

Vérifie ensuite que le fichier est bien là, avec deux lignes remplies :

```bash
cat .env.local
```

Ce fichier n'est jamais envoyé dans git : il est déjà dans `.gitignore`.

## 6. Vérifier

Dans le Terminal, dans le dossier `clubxi` :

```
npm run dev
```

Ouvre `http://localhost:3000`. Le message rouge a disparu. Crée un compte : tu arrives
directement sur l'accueil, avec ton nom.

Puis, pour vérifier que les permissions tiennent :

```
npm test
```

Les tests de permissions (`tests/rls`) ne doivent plus être « skipped » mais verts.

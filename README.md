# CLUB XI

Application web (téléphone d'abord) d'un club de football : effectif, évaluations,
entraînements, feuille de match, espace supporter.

Pour installer et lancer l'application, lire **`COMMENT-DEMARRER.md`**.
Pour savoir où en est le projet : `docs/PLAN.md`, section « Où on en est ».

---

## L'accès rapide de démonstration (D105)

### À quoi il sert

Sous le formulaire de `/connexion`, une zone **« Accès rapide (démo) »** ouvre d'un
clic l'un des 4 comptes du club fictif **« XI Démo FC »**, sans taper de mot de passe.
Pratique pour montrer l'application ou vérifier un écran dans chaque espace.

| Bouton    | Compte                          | Arrive sur                  |
|-----------|---------------------------------|-----------------------------|
| Admin     | `demo-admin@clubxi-demo.fr`     | `/accueil` (responsable)    |
| Coach     | `demo-coach@clubxi-demo.fr`     | `/accueil` (entraîneur)     |
| Joueur    | `demo-joueur@clubxi-demo.fr`    | `/evolution?onglet=profil` (fiche de Karim Amrani) |
| Supporter | `demo-supporter@clubxi-demo.fr` | `/supporter`                |

Le lien **« Découvrir l'application »**, en bas de la page, ouvre le compte Admin : la
démo est la vraie application, sans écran à part (D118). Restent deux exemples,
`/demo/evolution` et `/demo/quete`, montrés à un compte sans fiche joueur ; ils ne
s'ouvrent, eux aussi, qu'avec l'accès rapide allumé.

### Les 3 variables (dans `.env.local`, jamais dans le code)

- `DEMO_LOGIN_ENABLED` : l'interrupteur. Seule la valeur exacte `true` l'allume.
- `DEMO_MOT_DE_PASSE` : le mot de passe commun aux 4 comptes, **16 signes au moins**,
  tiré au hasard. Il ne quitte jamais le serveur : la page ne le reçoit pas.
- `DEMO_BASE_DEV` : lue par `npm run demo:preparer` seulement. Mettre `oui`
  **uniquement** si `.env.local` pointe vers la base Supabase de DÉVELOPPEMENT.
  Sans elle, la commande refuse de créer quoi que ce soit. La commande s'arrête
  aussi d'elle-même si le club touché porte le numéro d'affiliation du club pilote.

Ce sont des variables du serveur : jamais de préfixe `NEXT_PUBLIC_`.

Pour les ajouter sans ouvrir `.env.local` (le mot de passe est tiré au hasard et
n'est pas affiché), coller dans le Terminal, depuis le dossier du projet :

```sh
printf '\nDEMO_LOGIN_ENABLED=true\nDEMO_BASE_DEV=oui\nDEMO_MOT_DE_PASSE=%s\n' "$(openssl rand -hex 16)" >> .env.local
```

### Créer le club de démo

```sh
npm run demo:preparer
```

La commande crée (ou retrouve) les 4 comptes, le club « XI Démo FC » (numéro
d'affiliation fictif `999000001`), et le remplit comme un vrai club : 30 joueurs notés,
la composition, la saison (matchs, feuilles, entraînements), le classement, deux
journées de tests (`outils/demo/donnees.json` : joueurs, adversaires, notes et
mesures inventés ; dates et scores repris du club pilote) ; puis elle publie
l'espace supporter. On peut la relancer : elle ne crée rien en double.
Elle n'utilise que la clé publique de Supabase (les mêmes droits que l'application),
dit ce qu'elle a créé ou retrouvé, et n'affiche jamais le mot de passe.

Elle refuse de tourner sans l'interrupteur, sans le mot de passe, ou en production ;
elle s'arrête si le compte admin de démo est membre d'un autre club.

Puis relancer `npm run dev` : les 4 boutons sont actifs.

### Jamais sur Vercel ni en production

L'accès rapide est **refusé en production** (`VERCEL_ENV=production`), même si
l'interrupteur est allumé. Ne mettez **jamais** ces deux variables dans les réglages
de Vercel : l'accès rapide sert sur l'ordinateur de développement seulement.

### L'éteindre

Dans `.env.local`, remplacer `DEMO_LOGIN_ENABLED=true` par `DEMO_LOGIN_ENABLED=false`
(ou supprimer la ligne), puis relancer `npm run dev`. La zone disparaît de la page
(elle n'est même plus dans le code HTML) et `/demo` se ferme.

### Le risque du Wi-Fi

`npm run dev` écoute sur tout le réseau local (`next dev -H 0.0.0.0`) pour qu'on
puisse ouvrir l'application depuis un téléphone. Tant que l'accès rapide est
allumé, **n'importe qui sur le même Wi-Fi** peut ouvrir les comptes de démo d'un
clic. Ils ne contiennent que des données inventées, mais éteignez l'accès rapide
sur un réseau public (café, gare, salon).

### Effacer le club de démo

1. Éteindre l'accès rapide (ci-dessus).
2. Dans Supabase (projet « dev ») → **Authentication** → **Users** : supprimer les
   4 comptes `demo-…@clubxi-demo.fr`.
3. Dans **Table Editor** → `clubs` : supprimer la ligne « XI Démo FC » (ses équipes,
   joueurs, matchs et adhésions partent avec elle).

## La carte de la course à pied (facultatif, D131)

`NEXT_PUBLIC_MAPTILER_CLE` dans `.env.local` : une clé gratuite créée sur maptiler.com
(compte à ton nom ; dans « Allowed HTTP origins », mettre seulement l'adresse de CLUB XI).
Elle est publique par nature (le téléphone la montre en demandant la carte). Sans elle, la
course marche quand même : le tracé s'affiche sur le fond de l'application, sans les rues.

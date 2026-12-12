# Allumer la vérification des adresses e-mail (D112)

**Pour Nassim. À faire une seule fois, avant d'ouvrir l'application au club.**

Aujourd'hui, n'importe qui peut s'inscrire avec l'adresse de quelqu'un d'autre : rien ne
vérifie qu'elle est à lui (D15). L'application est prête à demander cette vérification ;
il reste à l'allumer dans Supabase.

## À ne pas faire

**Ne l'allume pas sur la base actuelle (« dev »).** Les tests automatiques y créent des
comptes d'essai avec des adresses inventées, qui ne recevront jamais d'e-mail : tous les
tests s'arrêteraient. On l'allume sur la **base du club**, celle de la mise en ligne.

## Ce que verra la personne

1. Elle s'inscrit : « Vérifiez votre boîte mail », avec un bouton « Renvoyer l'e-mail ».
2. Elle ouvre le lien : la page de connexion dit « Adresse confirmée. Connectez-vous. »
3. Elle se connecte. Si elle vient d'une invitation ou d'un Short partagé, elle y retourne.
4. Si elle essaie de se connecter avant d'avoir ouvert le lien, l'application le dit et
   propose de renvoyer l'e-mail.

Sur iPhone, le lien s'ouvre dans Safari, pas dans l'application posée sur l'écran
d'accueil : c'est pour cela qu'on lui demande de se connecter au lieu de le faire seul.

## Les étapes, dans l'ordre

### 1. Un service d'envoi d'e-mails

Celui de Supabase ne sert qu'aux essais : il n'envoie qu'aux membres de ton projet, et
quelques e-mails par heure. Il faut donc un service d'envoi (« SMTP »), avec le nom de
domaine de l'application. Brevo (français) ou Resend font l'affaire. Le service te donne
une adresse de serveur, un identifiant et un mot de passe.

Dans Supabase, projet du club : **Authentication → Emails → SMTP Settings**, allume
« Custom SMTP » et recopie ces informations **toi-même**. Ne me les envoie pas.

### 2. L'adresse de l'application

**Authentication → URL Configuration** :

- *Site URL* : l'adresse exacte de l'application en ligne, par exemple
  `https://clubxi.example`
- *Redirect URLs* : la même suivie de `/connexion**`, par exemple
  `https://clubxi.example/connexion**`

Rien d'autre : jamais une étoile sur tout un domaine, sinon un lien d'e-mail pourrait
mener ailleurs que chez nous.

### 3. Allumer

**Authentication → Sign In / Providers → Email** : allume **Confirm email**, puis *Save*.

### 4. Vérifier tout de suite

Inscris-toi avec une adresse à toi qui n'a pas de compte et suis les quatre points de
« Ce que verra la personne ». Essaie aussi une adresse qui a **déjà** un compte : l'écran
doit être le même, pour ne pas révéler qui est inscrit.

## À savoir

- Les comptes créés **avant** l'allumage ne sont pas vérifiés après coup.
- Tant que ce n'est pas allumé, l'adresse affichée dans « Clubs à valider » ne prouve pas
  qui est la personne : appelle le club avant de valider.
- Cette partie n'a pas pu être essayée en vrai : les écrans sont testés avec une
  réponse imitée de Supabase (`tests/e2e/adresse-a-confirmer.spec.ts`) ; l'envoi d'un vrai
  e-mail ne le sera qu'à l'étape 4.
- Pour revenir en arrière : éteins « Confirm email ». Rien d'autre à changer.

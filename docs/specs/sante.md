# Le module Santé du joueur (D83, D84, D122, D123, D124, D137)

> Spec du module. Elle était une section de `docs/specs/quete.md` tant que la Santé était un
> onglet de XI Quête.

## Où on le trouve (D124)

**D124 (15 décembre)**, demandé par Nassim : la Santé devient un **module à part entière**.
- **Page** : `/sante` (code : `src/app/sante/page.tsx`, contenu `src/components/sante/OngletSante.tsx`) ;
  maquette `/demo/sante`. L'ancien lien `/quete?onglet=sante` renvoie vers `/sante`.
- **Menu du cercle XI** du joueur : « Santé » (cœur), juste après « Quête » (registre
  `src/lib/modules/registre.ts`). **Accueil** du joueur : raccourci « Ma santé ».
- **Le staff**, responsable compris, n'a ni l'entrée, ni le raccourci, ni la page (404).
- Elle **ne dépend plus de la Quête** : ouverte même si la Quête est fermée ou pas commencée.
  Le responsable peut fermer la Santé aux joueurs (`/club/autorisations`, D104) : entrée,
  raccourci et page disparaissent ; le joueur garde le bouton d'effacement dans son profil.

## Ce qu'il contient

Demande de Nassim du 3 décembre : la nutrition avec la photo du repas et ses kcal, le
total quand les repas sont du même jour, l'historique en dessous, le poids saisi à la main
et sa courbe avec l'IMC, un petit bouton « Nombre de pas » à côté, avec le nombre du jour.
**D122 (15 décembre)** : les joueurs seuls (aucun module Santé pour les supporters) ; **l'eau
et le sommeil** s'ajoutent, **les pas sont retirés** ; tout est **gardé dans le téléphone du
joueur**, en attendant l'avis sur l'hébergement, puis passera dans la base avec son accord.

| Élément | Règle |
|---|---|
| Accès | le joueur seul, **15 ans ou plus** d'après sa fiche reliée (D84 ; sinon un message dit pourquoi) ; le staff n'a pas le module et la base ne lui rend rien ; rien n'entre dans le classement |
| Premier passage | « À quoi sert cette page » (pourquoi, quoi faire) et une semaine d'**exemple** marquée « Exemple », jamais écrite dans le téléphone ; elle disparaît à la première saisie |
| Activation | rien ne s'enregistre avant que le joueur coche l'accord (données de santé) ; la taille est reprise de la fiche, modifiable |
| Stockage | **dans le téléphone** (`localStorage`, clé `clubxi.sante.v1.<compte>.<club>`) : rien dans la base ; un autre compte du même téléphone ne voit rien ; tout est relu et borné ; perdu si le joueur change de téléphone ou vide son navigateur (l'écran le dit) |
| Repas | photo (aperçu ; **jamais gardée**, envoyée seulement pour l'estimation, avec l'accord photo), libellé (120 caractères), kcal (0 à 5 000), aujourd'hui ou hier ; supprimable |
| Kcal depuis la photo | **D84** : après un second accord (« envoyée à Anthropic, États-Unis »), retirable ; **sa date (donné, retiré) et l'empreinte du texte lu sont notées dans la base d'abord (D123)**, sans donnée de santé, jamais lues par le club ; le serveur refuse l'estimation sans accord noté ; l'accord dure 12 mois (puis la case revient) et vaut pour l'adhésion en cours ; la photo, réduite à 1 024 px et ré-encodée en JPEG dans le téléphone (sans position), part une fois vers l'IA ; libellé et kcal préremplis, corrigeables ; marge ± 30 % affichée ; 8 par jour et par personne, 400 pour toute la base ; jamais dans la maquette en production ; sans clé, saisie à la main et l'écran le dit |
| Total du jour | la somme des kcal des repas du jour (Paris) |
| Historique | un jour par carte, le plus récent en haut (14 jours), total et repas |
| Poids | un par jour (30 à 200 kg), saisi pour aujourd'hui ; une nouvelle saisie le même jour remplace la première ; dernière pesée |
| IMC | poids ÷ taille² à un chiffre, en kg/m², sans catégorie ni couleur de jugement ; absent sans taille |
| Courbe | les 10 dernières pesées, l'IMC écrit au-dessus de chaque point |
| Eau | « + 0,25 L » et « + 0,5 L », « Retirer la dernière » ; le total du jour face à l'objectif choisi par le joueur (2 L proposé, de 0,5 à 6 L) ; au plus 10 L par jour ; les 7 derniers jours |
| Sommeil | heure du coucher et du lever, saisies à la main (ni l'app Santé ni la montre ne se lisent depuis une page web), pour la nuit qui finit aujourd'hui ou l'une des 6 d'avant (les 7 nuits montrées) ; durée calculée (minuit franchi), 16 h au plus ; une nuit déjà notée est remplacée ; les 7 dernières nuits |
| Pouls (D137) | « Mesurer mon pouls » : le bout du doigt sur l'objectif arrière et le flash, 30 s, au repos ; caméra arrière en petite image, flash demandé (s'il ne s'allume pas, l'écran le dit et propose une lumière forte) ; chaque image réduite à 40 × 30 points, seule la moyenne des couleurs sert, **l'image n'est jamais gardée ni envoyée** ; courbe en direct, compte à rebours, « Arrêter » ; caméra et flash éteints à la fin, à l'arrêt, en quittant la page ou en masquant l'écran ; résultat **« 62 bpm ± 3 »** (médiane des intervalles entre battements ; marge = 2 × l'erreur type, au moins ± 2), sinon « sans doigt », « trop courte » ou « **incertaine** » (moins de 15 battements, ou moins de 80 % des intervalles à ± 20 % de la médiane), sans chiffre ; **aucune catégorie** (ni « normal » ni « élevé ») ; « pas un appareil médical » ; « Enregistrer » garde le chiffre, sa marge, le jour et l'heure (35 à 200 bpm) ; les 7 dernières mesures. Calcul : `src/lib/sante/pouls.ts` ; écran : `src/components/sante/Pouls.tsx` |
| ~~Pas~~ | retirés par D122 |
| Effacer | « Effacer toutes mes données santé » : profil, accords, repas, pesées, eau, nuits, pouls, retirés du téléphone, et l'accord photo retiré dans la base (D123) ; aussi depuis le profil d'Évolution quand le module est fermé |
| Conservation | effacé après 12 mois : à chaque ouverture de l'application, **pour tous les comptes du téléphone**, connectés ou non ; **au départ du club** : à la prochaine ouverture de l'application par ce compte sur ce téléphone, son suivi pour tout club où il n'est plus joueur (jamais sur une panne de lecture) ; la notice le dit, et dit aussi que les données restent après la déconnexion et qu'il faut les effacer avant de prêter ou vendre le téléphone |
| Mise en service | ouvert dès maintenant (aucune donnée hébergée) ; **l'estimation par photo attend la 0029** (compteur et date de l'accord) et la clé `ANTHROPIC_API_KEY` ; la 0015 reste en attente de l'avis sur l'hébergement, et devra être reprise (eau, sommeil, sans pas) |

**Base pour l'estimation par photo (`0029_sante_estimations_telephone.sql`, D122, D123)** : le
compteur `sante_estimations` (un nombre par personne et par jour, aucune donnée de santé, aucun
droit direct) ; `sante_accords_photo` (qui, quel club, date de l'accord, date du retrait,
empreinte SHA-256 du texte lu ; aucun droit direct, **ni dans `audit_log`** que le responsable lit) ;
`sante_age_autorise` ; `sante_noter_accord_photo` (donner : joueur actif du club, 15 ans ou plus,
module Santé ouvert aux joueurs ; un nouveau texte ou un retour au club ouvre une nouvelle ligne ;
retirer : toujours, et sans club pour tous ses accords ; rend la date de la base) ;
`sante_reserver_estimation_telephone` (rend `ok`, `ferme`, `sans-accord` ou `plafond` : joueur actif
du club, 15 ans ou plus, module ouvert, accord noté pendant l'adhésion en cours, 8 par jour, 400 pour
toute l'application) ; `sante_menage_accords_photo` et `sante_debut_adhesion_joueur` (internes, sans
droit). Ménage au passage : compteurs de plus de 2 jours ; un accord est fermé 12 mois après avoir été
donné, et une ligne fermée s'efface 12 mois après sa fermeture. Le retour en arrière garde la table des accords
si elle n'est pas vide (des preuves). Le téléphone n'envoie la photo qu'après la case cochée **et**
notée ; si la base ne connaît plus l'accord, le téléphone l'oublie et la case revient.

**Plus tard, la base du suivi** (`0015_sante.sql`, non jouée, à reprendre) — les fenêtres de la base — poids 30 jours, pas 7 jours — laissent
la place à une correction a posteriori que l'écran ne propose pas encore) : `sante_profils` (accord daté, taille), `sante_repas`,
`sante_poids`, `sante_pas`, chacune liée au profil (effacer le profil efface tout), et
`sante_estimations` (le compteur du jour par personne, sans droit direct, **pas** lié au
profil pour qu'effacer puis réactiver ne le remette pas à zéro). Lecture et suppression : soi-même ;
création et correction : joueur actif du club, de 15 ans ou plus (`sante_age_autorise`),
dans les fenêtres ci-dessus. `sante_reserver_estimation` compte une estimation avant
l'appel à l'IA ; `sante_menage` (nuit) et le déclencheur sur `adhesions` effacent (D84). Code : `src/lib/sante/`, `src/components/sante/` ; tests :
`tests/unit/sante.test.ts`, `tests/unit/sante-telephone.test.ts`, `tests/rls/sante.test.ts`, `tests/rls/sante-0029.test.ts`,
`tests/e2e/sante.spec.ts`.

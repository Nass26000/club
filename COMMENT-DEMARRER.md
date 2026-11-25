# Comment démarrer (pour Nassim)

## Une seule fois
1. Vérifie dans le Terminal : `node -v` (Node LTS) et `git --version`.
2. Dépose le *Cahier des charges v1.0* et le cadrage V2 (PDF) dans `docs/reference/`.
3. Ouvre ce dossier dans l'app Claude desktop, onglet **Code**.

## Le cycle d'un palier
1. Nouvelle session → `/nouvelle-spec palier 0-1`
   Claude t'interroge puis écrit la spécification.
2. Nouvelle session → **mode plan**, puis : `implémente docs/specs/palier-0-1.md`
   Relis le plan, valide-le, laisse Claude coder.
3. Quand c'est fini → `/recette-palier 0-1`
   Claude vérifie, fait relire par ses sous-agents, te donne une checklist téléphone.
4. Avant de fermer → `/fin-de-session`

## Lancer l'application sur ton ordinateur
1. Une seule fois : crée la base en suivant `docs/CREER-LA-BASE-SUPABASE.md`.
2. Dans le Terminal, dans ce dossier : `npm run dev`
3. Ouvre `http://localhost:3000` sur l'ordinateur.
4. Depuis ton iPhone, sur le même Wi-Fi : ouvre `http://<adresse IP de l'ordinateur>:3000`
   (l'adresse s'affiche au lancement, ligne « Network »).
5. Avant de dire que c'est fini : `npm run verify` doit passer.

## Bonnes habitudes (documentation officielle)
- Une session = une tâche. Entre deux sujets différents : `/clear`.
- Si tu as corrigé Claude deux fois sur le même point : `/clear` et reformule.
- Demande toujours la preuve : « montre-moi la sortie des tests ».
- Une nouvelle idée en cours de palier ? Note-la dans `docs/PLAN.md`, ne la fais pas coder.

## Contenu du dossier
- `CLAUDE.md` : règles lues par Claude à chaque session (garde-le court).
- `docs/` : PRD (quoi), TRD (comment), DESIGN (charte, écrans), PLAN (avancement),
  DECISIONS, specs/ (une par palier), reference/ (cadrage, cahier des charges).
- `.claude/settings.json` : permissions + vérification automatique avant « terminé ».
- `.claude/hooks/` : le script de cette vérification.
- `.claude/agents/` : revue-securite, verificateur, explorateur.
- `.claude/skills/` : /nouvelle-spec, /recette-palier, /fin-de-session.

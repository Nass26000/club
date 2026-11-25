---
name: nouvelle-spec
description: Interroge Nassim puis rédige la spécification d'un palier dans docs/specs/. À lancer au début de chaque palier, avant d'écrire du code.
disable-model-invocation: true
---
Rédige la spécification du palier : $ARGUMENTS

1. Lis `docs/PLAN.md`, la partie du `docs/PRD.md` concernée, `docs/TRD.md` et la spec
   existante éventuelle dans `docs/specs/`.
2. Interroge Nassim avec l'outil AskUserQuestion. Il ne code pas : pose des questions
   de produit et d'usage (terrain, téléphone, entraîneurs, joueurs), pas de technique
   pure. Pour les choix techniques, propose une option recommandée et explique-la en
   une phrase. Ne pose pas de questions évidentes : creuse les cas limites, les
   permissions, le hors ligne, ce qui peut mal tourner un jour de match.
3. Continue jusqu'à ce que tout soit couvert, puis écris `docs/specs/palier-<n>.md`
   en suivant `docs/specs/_MODELE.md` : fichiers concernés, hors périmètre, cas limites,
   tests, vérification de bout en bout que Nassim peut faire sur son téléphone.
4. Note les décisions prises dans `docs/DECISIONS.md`.
5. Termine par : « Spec prête. Ouvre une nouvelle session et demande :
   implémente docs/specs/palier-<n>.md ».

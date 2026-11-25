---
name: recette-palier
description: Prépare la recette d'un palier de CLUB XI : vérifications automatiques, revues des sous-agents, puis checklist que Nassim valide sur son téléphone.
disable-model-invocation: true
---
Prépare la recette du palier : $ARGUMENTS

1. Lance `npm run verify` et `npm run test:e2e`. Montre les résultats.
2. Délègue au sous-agent `verificateur` (conformité à la spec du palier).
3. Si le palier touche la base, les droits ou les vidéos : délègue au sous-agent
   `revue-securite`.
4. Corrige uniquement les écarts bloquants. Les remarques mineures vont dans
   `docs/PLAN.md` (section du palier suivant), pas dans le code.
5. Rédige pour Nassim une checklist courte, en français simple, à faire sur son
   téléphone (iPhone et Android si notifications ou vidéo), reprenant les critères de
   recette du palier dans `docs/PLAN.md` et la « vérification de bout en bout » de la spec.
6. Attends sa validation. Une fois validé : coche les cases dans `docs/PLAN.md`,
   indique le palier suivant comme « en cours », ajoute une ligne au journal des
   sessions, et fais un commit `recette: palier <n> validé`.

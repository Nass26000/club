/**
 * Règle L1 (CLAUDE.md) : aucun texte d'interface écrit en dur dans un composant.
 * Tous les textes vivent dans `src/textes/fr.ts` et sont lus depuis là.
 *
 * La règle signale :
 *  - le texte posé directement entre deux balises :  <p>Se connecter</p>
 *  - le texte posé dans une expression :             <p>{"Se connecter"}</p>
 *  - le texte posé dans un attribut visible :        <img alt="Un joueur" />
 *
 * Elle laisse passer : les expressions qui lisent un texte (`{textes.connexion.titre}`),
 * les attributs techniques (className, href, type…), la ponctuation et les nombres seuls.
 */

const ATTRIBUTS_DE_TEXTE = new Set([
  "alt",
  "aria-description",
  "aria-label",
  "aria-placeholder",
  "aria-roledescription",
  "aria-valuetext",
  "label",
  "placeholder",
  "title",
]);

// Au moins deux lettres de suite : « 240 », « · » ou « ± » ne sont pas du texte.
const DEUX_LETTRES = /\p{L}\p{L}/u;

function estDuTexte(valeur) {
  return typeof valeur === "string" && DEUX_LETTRES.test(valeur);
}

const regle = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Interdit le texte d'interface écrit en dur dans un composant (règle L1 de CLUB XI).",
    },
    schema: [],
    messages: {
      texteEnDur:
        "Texte écrit en dur dans un composant : « {{extrait}} ». Mets-le dans src/textes/fr.ts (règle L1).",
      attributEnDur:
        "Texte écrit en dur dans l'attribut « {{attribut}} » : « {{extrait}} ». Mets-le dans src/textes/fr.ts (règle L1).",
    },
  },

  create(contexte) {
    function extrait(valeur) {
      const propre = valeur.trim().replace(/\s+/gu, " ");
      return propre.length > 40 ? `${propre.slice(0, 40)}…` : propre;
    }

    return {
      JSXText(noeud) {
        if (estDuTexte(noeud.value)) {
          contexte.report({
            node: noeud,
            messageId: "texteEnDur",
            data: { extrait: extrait(noeud.value) },
          });
        }
      },

      JSXExpressionContainer(noeud) {
        if (noeud.parent?.type !== "JSXElement" && noeud.parent?.type !== "JSXFragment") {
          return;
        }
        const expression = noeud.expression;
        if (expression.type === "Literal" && estDuTexte(expression.value)) {
          contexte.report({
            node: expression,
            messageId: "texteEnDur",
            data: { extrait: extrait(expression.value) },
          });
          return;
        }
        if (
          expression.type === "TemplateLiteral" &&
          expression.quasis.some((morceau) => estDuTexte(morceau.value.cooked))
        ) {
          contexte.report({
            node: expression,
            messageId: "texteEnDur",
            data: { extrait: extrait(expression.quasis[0].value.cooked ?? "") },
          });
        }
      },

      JSXAttribute(noeud) {
        const nom = noeud.name.type === "JSXIdentifier" ? noeud.name.name : null;
        if (nom === null || !ATTRIBUTS_DE_TEXTE.has(nom)) return;

        const valeur = noeud.value;
        if (valeur === null) return;

        if (valeur.type === "Literal" && estDuTexte(valeur.value)) {
          contexte.report({
            node: valeur,
            messageId: "attributEnDur",
            data: { attribut: nom, extrait: extrait(valeur.value) },
          });
          return;
        }
        if (
          valeur.type === "JSXExpressionContainer" &&
          valeur.expression.type === "Literal" &&
          estDuTexte(valeur.expression.value)
        ) {
          contexte.report({
            node: valeur.expression,
            messageId: "attributEnDur",
            data: { attribut: nom, extrait: extrait(valeur.expression.value) },
          });
        }
      },
    };
  },
};

/** Greffon ESLint « clubxi ». */
const greffon = {
  meta: { name: "clubxi" },
  rules: { "pas-de-texte-en-dur": regle },
};

export default greffon;

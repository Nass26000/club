"use client";

import { useEffect, useRef, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";

import { ArrowLeftRight } from "@/components/Pictos";
import { textes } from "@/textes/fr";

/** Le temps d'un appui long, comme sur l'iPhone. */
const APPUI_LONG = 450;
/** Au-delà, le doigt fait défiler la page : ce n'est plus un appui. */
const BOUGE = 10;

const SOURIS = "(pointer: fine)";
function suivreLaSouris(prevenir: () => void) {
  const media = window.matchMedia(SOURIS);
  media.addEventListener("change", prevenir);
  return () => media.removeEventListener("change", prevenir);
}

/**
 * Un joueur de la composition et ses deux gestes (Nassim, 13 déc. 2026) :
 * rester appuyé dessus (ou le toucher) ouvre sa fenêtre ; la petite icône à
 * côté de lui lance son remplacement.
 *
 * Deux boutons frères, jamais l'un dans l'autre : chacun a son nom pour un
 * lecteur d'écran et son propre toucher.
 */
export function JoueurAuToucher({
  joueurId,
  nom,
  format,
  style,
  attenue,
  enMain,
  remplacable,
  onToucher,
  onRester,
  onPrecharger,
  onRemplacer,
  glissable,
  deposable,
  children,
}: {
  joueurId: string;
  nom: string;
  format: "terrain" | "bandeau";
  style?: CSSProperties;
  /** Le joueur qu'on est en train de glisser. */
  attenue: boolean;
  enMain: boolean;
  remplacable: boolean;
  onToucher: () => void;
  onRester: () => void;
  onPrecharger: () => void;
  onRemplacer: () => void;
  glissable: object;
  deposable: object;
  children: ReactNode;
}) {
  const attente = useRef<number | null>(null);
  const depart = useRef({ x: 0, y: 0 });
  const tenu = useRef(false);
  const auDoigt = useRef(false);
  // Au doigt, un élément « glissable » s'envole après un appui long et prendrait
  // la place de la fenêtre : on ne glisse qu'à la souris.
  const souris = useSyncExternalStore(suivreLaSouris, () => window.matchMedia(SOURIS).matches, () => false);

  const lacher = () => {
    if (attente.current !== null) window.clearTimeout(attente.current);
    attente.current = null;
  };
  useEffect(() => lacher, []);

  const bouton = (
    <button
      type="button"
      className={`carte-joueur ${format === "bandeau" ? "block h-full w-full text-left" : "block"} ${attenue ? "opacity-40" : ""}`}
      onPointerDown={(evenement) => {
        onPrecharger();
        lacher();
        tenu.current = false;
        auDoigt.current = evenement.pointerType !== "mouse";
        if (evenement.button !== 0) return;
        depart.current = { x: evenement.clientX, y: evenement.clientY };
        attente.current = window.setTimeout(() => {
          attente.current = null;
          tenu.current = true;
          onRester();
        }, APPUI_LONG);
      }}
      onPointerMove={(evenement) => {
        if (Math.hypot(evenement.clientX - depart.current.x, evenement.clientY - depart.current.y) > BOUGE) lacher();
      }}
      onPointerUp={lacher}
      onPointerCancel={lacher}
      onPointerLeave={lacher}
      onContextMenu={(evenement) => {
        if (auDoigt.current) evenement.preventDefault();
      }}
      onClick={() => {
        lacher();
        // Le doigt se relève après un appui long : la fenêtre est déjà ouverte.
        if (tenu.current) {
          tenu.current = false;
          return;
        }
        onToucher();
      }}
      data-test="carte-joueur"
      data-joueur={joueurId}
      {...(souris ? glissable : {})}
      {...deposable}
    >
      {children}
    </button>
  );

  return (
    <div
      className={format === "terrain" ? "case-terrain absolute -translate-x-1/2 -translate-y-1/2" : "relative h-full"}
      style={style}
      onDragStart={lacher}
    >
      {bouton}
      {remplacable ? (
        <button
          type="button"
          className={`bouton-remplacer bouton-remplacer-${format}`}
          aria-label={`${textes.module.actionRemplacer} ${nom}`}
          aria-pressed={enMain}
          onClick={onRemplacer}
          data-test="icone-remplacer"
        >
          <ArrowLeftRight className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

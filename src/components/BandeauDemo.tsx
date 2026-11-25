import { textes } from "@/textes/fr";

/**
 * Dit franchement que ce qu'on regarde est une maquette (décision D19).
 * Sans ce bandeau, on pourrait croire que ces joueurs existent.
 */
export function BandeauDemo() {
  return (
    <div className="message-attention mb-6" data-test="bandeau-demo">
      <p className="font-semibold">{textes.demo.bandeau}</p>
      <p className="mt-1 text-xs">{textes.demo.explication}</p>
    </div>
  );
}

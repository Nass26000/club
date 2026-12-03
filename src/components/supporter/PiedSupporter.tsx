import Link from "next/link";

import { textes } from "@/textes/fr";

/** Le lien vers l'espace des membres du club, discret, au pied des pages publiques. */
export function PiedSupporter() {
  return (
    <p className="mt-6 text-center text-xs">
      <Link href="/connexion" className="text-secondaire underline underline-offset-4" data-test="espace-du-club">
        {textes.supporter.espaceDuClub}
      </Link>
    </p>
  );
}

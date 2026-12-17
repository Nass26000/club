import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CourseEnDirect } from "@/components/quete/course/CourseEnDirect";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import { lireCourseDemandee, type ParametresCourse } from "@/lib/quete/course/parametres";
import { cleCourses } from "@/lib/quete/course/telephone";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreQuete };
export const dynamic = "force-dynamic";

/**
 * La course à pied suivie au GPS (D131), pour le JOUEUR seul : le staff n'y
 * entre pas (comme pour la quête du jour). La course reste dans le téléphone :
 * cette page ne lit ni n'écrit rien dans la base.
 */
export default async function PageCourse({
  searchParams,
}: {
  searchParams: Promise<ParametresCourse>;
}) {
  const acces = await exigerModule("quete", { suite: "/quete/course" });
  const { clubId, contexte } = await lireClubActif();
  if (clubId === null) redirect("/accueil");
  if (contexte.active?.role !== "joueur") redirect("/quete?erreur=reserve-joueur");
  const demande = lireCourseDemandee(await searchParams);
  return (
    <main className="w-full">
      <CourseEnDirect
        cle={cleCourses(acces.personne.id, clubId)}
        numero={demande.numero}
        objectif={demande.objectif}
        nom={demande.nom}
        retour="/quete"
      />
    </main>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CourseEnDirect } from "@/components/quete/course/CourseEnDirect";
import { accesRapideActif } from "@/lib/comptes/demo";
import { lireCourseDemandee, type ParametresCourse } from "@/lib/quete/course/parametres";
import { cleCourses } from "@/lib/quete/course/telephone";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreQuete };
export const dynamic = "force-dynamic";

/**
 * La course à pied de la MAQUETTE (D131, D105) : la vraie course, avec le vrai
 * GPS du téléphone ; elle reste dans le téléphone, sous une clé à part.
 */
export default async function PageCourseDemo({
  searchParams,
}: {
  searchParams: Promise<ParametresCourse>;
}) {
  if (!accesRapideActif()) notFound();
  const demande = lireCourseDemandee(await searchParams);
  return (
    <main className="w-full">
      <CourseEnDirect
        cle={cleCourses("demo", "demo")}
        numero={demande.numero}
        objectif={demande.objectif}
        nom={demande.nom}
        retour="/demo/quete"
      />
    </main>
  );
}

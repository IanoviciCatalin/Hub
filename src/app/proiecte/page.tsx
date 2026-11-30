import type { Metadata } from "next";
import { ProjectExplorer } from "@/components/ProjectExplorer";
import { projects } from "@/content/projects";

export const metadata: Metadata = {
  title: "Proiecte",
  description: "Arhiva tuturor proiectelor, cu filtru pe categorii.",
};

export default function ProjectsPage() {
  return (
    <section className="container-x flex flex-col gap-10 pt-14 pb-24 md:pt-20">
      <div className="flex max-w-[60ch] flex-col gap-3">
        <p className="eyebrow line-in" style={{ "--i": 0 } as React.CSSProperties}>
          Toate proiectele
        </p>
        <h1 className="line-in text-4xl font-medium tracking-[-0.03em] md:text-5xl" style={{ "--i": 1 } as React.CSSProperties}>
          Arhiva
        </h1>
        <p className="line-in leading-relaxed text-muted" style={{ "--i": 2 } as React.CSSProperties}>
          Toate proiectele mele, de la aplicatii si automatizari pana la embedded si IoT. Filtreaza dupa categorie.
        </p>
      </div>
      <ProjectExplorer projects={projects} />
    </section>
  );
}

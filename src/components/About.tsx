import { profile } from "@/content/profile";
import { SectionHeading } from "./SectionHeading";

export function About() {
  return (
    <section id="despre" className="container-x scroll-mt-20 py-24">
      <div className="grid gap-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-6">
          <SectionHeading eyebrow="Despre" title={`${profile.name}. ${profile.role}.`} />
          <div data-reveal className="flex max-w-[58ch] flex-col gap-4 leading-relaxed text-muted">
            {profile.about.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </div>
        <div className="flex flex-col">
          <div data-reveal className="flex items-end gap-5 pb-6">
            <img
              src={profile.portrait.src}
              alt={profile.portrait.alt}
              width={168}
              height={200}
              loading="lazy"
              className="h-[200px] w-[168px] shrink-0 rounded-[18px] border border-line-strong object-cover"
            />
            <div className="flex flex-col gap-1 font-mono text-xs leading-relaxed text-muted">
              {profile.facts.map((f, i) => (
                <p key={f} className={i === 0 ? "uppercase tracking-[0.12em] text-accent" : undefined}>
                  {f}
                </p>
              ))}
            </div>
          </div>
          <dl data-reveal className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {Object.entries(profile.skills).map(([group, items]) => (
              <div key={group} className="flex flex-col gap-3 border-t border-line py-5">
                <dt className="font-mono text-xs uppercase tracking-[0.12em] text-muted">{group}</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {items.map((s) => (
                    <span key={s} className="chip text-fg">
                      {s}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { categories } from "@/content/site";
import { Reveal } from "./ui/Reveal";
import { SectionHeading } from "./ui/SectionHeading";

export function Categories() {
  return (
    <section id="kategorite" aria-labelledby="kategorite-title" className="py-24 lg:py-36">
      <div className="container-x">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading id="kategorite-title" eyebrow="Kategoritë" title="Zgjidh kënaqësinë tënde" />
          <Reveal delay={0.1}>
            <p className="max-w-xs text-ink/70">
              Nga torta festive te ëmbëlsirat e përditshme — gjeni atë që ju bën të buzëqeshni.
            </p>
          </Reveal>
        </div>

        <ul className="mt-14 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-16">
          {categories.map((c, i) => (
            <Reveal as="li" key={c.title} delay={(i % 3) * 0.08}>
              <a href={c.href} className="group block">
                <div className="relative aspect-[4/5] overflow-hidden rounded-[1.25rem] bg-beige">
                  <Image
                    src={c.src}
                    alt={c.alt}
                    fill
                    sizes="(min-width: 1024px) 30vw, 50vw"
                    className="object-cover transition-transform duration-[1.2s] ease-[var(--ease-soft)] group-hover:scale-[1.06]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-espresso/35 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                  <span className="absolute bottom-4 right-4 grid h-11 w-11 translate-y-2 place-items-center rounded-full bg-cream text-espresso opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                  <span className="absolute left-4 top-4 font-sans text-[0.65rem] font-semibold tracking-[0.2em] text-cream/90">
                    0{i + 1}
                  </span>
                </div>
                <h3 className="mt-5 text-2xl leading-tight sm:text-[1.9rem]">
                  <span className="link-underline">{c.title}</span>
                </h3>
                <p className="mt-2 hidden text-sm leading-relaxed text-ink/65 sm:block">{c.text}</p>
              </a>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

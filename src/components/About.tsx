import Image from "next/image";
import { about, site } from "@/content/site";
import { Reveal } from "./ui/Reveal";
import { InstagramIcon } from "./ui/icons";

export function About() {
  return (
    <section id="rreth-nesh" aria-labelledby="rreth-title" className="py-24 lg:py-36">
      <div className="container-x grid items-center gap-14 lg:grid-cols-12 lg:gap-20">
        <Reveal className="relative lg:col-span-6">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[1.5rem] bg-beige">
            <Image src={about.image.src} alt={about.image.alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
          </div>
          <div className="absolute -bottom-6 -right-2 rounded-2xl bg-espresso px-7 py-6 text-cream shadow-xl sm:-right-6">
            <p className="font-serif text-4xl italic leading-none">
              <span className="text-caramel">7</span>ven
            </p>
            <p className="mt-2 text-[0.65rem] font-semibold uppercase tracking-[0.25em] text-cream/70">
              {site.locality} · {site.country}
            </p>
          </div>
        </Reveal>

        <div className="lg:col-span-6">
          <Reveal>
            <p className="eyebrow">Rreth nesh</p>
            <h2 id="rreth-title" className="mt-4 text-[2.6rem] leading-[1.02] sm:text-5xl lg:text-[3.8rem]">
              Pas çdo shijeje, <em className="text-chocolate">një histori.</em>
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            {about.text.map((t, i) => (
              <p key={i} className={`mt-6 leading-relaxed text-ink/75 ${i === 0 ? "text-lg sm:text-xl" : ""}`}>
                {t}
              </p>
            ))}
          </Reveal>
          <Reveal delay={0.2}>
            <ul className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-chocolate/10 bg-chocolate/10">
              {about.highlights.map((h) => (
                <li key={h} className="flex items-center gap-3 bg-cream px-5 py-5 font-serif text-xl text-espresso sm:text-2xl">
                  <span className="text-xs text-caramel" aria-hidden>✦</span>
                  {h}
                </li>
              ))}
            </ul>
            <a href={site.instagram.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-10">
              <InstagramIcon className="h-4 w-4" /> Zbuloni më shumë
            </a>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

import Image from "next/image";
import { customCakes, type Settings } from "@/content/site";
import { Reveal } from "./ui/Reveal";
import { CakeRequestForm } from "./CakeRequestForm";

export function CustomCakes({ settings }: { settings: Settings }) {
  const [a, b, c] = customCakes.images;
  return (
    <section id="tortat" aria-labelledby="tortat-title" className="grain relative overflow-hidden bg-espresso py-24 text-cream lg:py-36">
      <div className="container-x relative">
        <div className="grid gap-16 lg:grid-cols-12 lg:gap-12">
          {/* Left: copy + types */}
          <div className="lg:col-span-6">
            <Reveal>
              <p className="eyebrow !text-caramel">Torta me porosi</p>
              <h2 id="tortat-title" className="mt-4 text-[2.6rem] leading-[1.02] !text-cream sm:text-5xl lg:text-[3.6rem]">
                Një tortë unike për momentet tuaja <em className="text-caramel">më të bukura.</em>
              </h2>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-cream/70">{customCakes.text}</p>
            </Reveal>

            <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl bg-cream/10 sm:grid-cols-2">
              {customCakes.types.map((t, i) => (
                <Reveal as="li" key={t.title} delay={i * 0.06} className="bg-espresso p-6">
                  <span className="font-sans text-xs font-semibold tracking-[0.2em] text-caramel">0{i + 1}</span>
                  <h3 className="mt-3 text-2xl !text-cream">{t.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-cream/60">{t.text}</p>
                </Reveal>
              ))}
            </ul>

            {/* Image collage */}
            <Reveal className="mt-12 grid grid-cols-5 gap-3" delay={0.1}>
              <div className="relative col-span-3 aspect-[4/5] overflow-hidden rounded-2xl">
                <Image src={a.src} alt={a.alt} fill sizes="(min-width: 1024px) 28vw, 60vw" className="object-cover" />
              </div>
              <div className="col-span-2 grid grid-rows-2 gap-3">
                <div className="relative overflow-hidden rounded-2xl">
                  <Image src={b.src} alt={b.alt} fill sizes="(min-width: 1024px) 18vw, 40vw" className="object-cover" />
                </div>
                <div className="relative overflow-hidden rounded-2xl">
                  <Image src={c.src} alt={c.alt} fill sizes="(min-width: 1024px) 18vw, 40vw" className="object-cover" />
                </div>
              </div>
            </Reveal>
          </div>

          {/* Right: request form */}
          <div className="lg:col-span-5 lg:col-start-8">
            <Reveal delay={0.15} className="lg:sticky lg:top-28">
              <CakeRequestForm settings={settings} />
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

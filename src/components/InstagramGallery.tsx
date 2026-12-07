import Image from "next/image";
import { site, type GalleryItem } from "@/content/site";
import { Reveal } from "./ui/Reveal";
import { InstagramIcon } from "./ui/icons";

export function InstagramGallery({ gallery }: { gallery: GalleryItem[] }) {
  return (
    <section id="galeria" aria-labelledby="galeria-title" className="py-24 lg:py-36">
      <div className="container-x">
        <div className="flex flex-col items-center text-center">
          <Reveal>
            <p className="eyebrow">Galeria</p>
            <h2 id="galeria-title" className="mt-4 text-[2.6rem] leading-[1.02] sm:text-5xl lg:text-[3.6rem]">
              Na ndiqni në Instagram
            </h2>
            <a
              href={site.instagram.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-block font-serif text-2xl italic text-caramel-deep transition-colors hover:text-chocolate"
            >
              {site.instagram.handle}
            </a>
          </Reveal>
        </div>

        <ul className="mt-14 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {gallery.map((g, i) => (
            <Reveal as="li" key={g.id} delay={(i % 4) * 0.06}>
              <a
                href={site.instagram.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${g.alt} — shiko në Instagram`}
                className="group relative block aspect-square overflow-hidden rounded-2xl bg-beige"
              >
                <Image
                  src={g.src}
                  alt={g.alt}
                  fill
                  sizes="(min-width: 768px) 25vw, 50vw"
                  className="object-cover transition-transform duration-[1.2s] ease-[var(--ease-soft)] group-hover:scale-[1.07]"
                />
                <span className="absolute inset-0 grid place-items-center bg-espresso/0 text-cream opacity-0 transition-all duration-500 group-hover:bg-espresso/35 group-hover:opacity-100">
                  <InstagramIcon className="h-8 w-8" />
                </span>
              </a>
            </Reveal>
          ))}
        </ul>

        <Reveal className="mt-14 text-center">
          <a href={site.instagram.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
            <InstagramIcon className="h-4 w-4" /> Na Ndiqni në Instagram
          </a>
        </Reveal>
      </div>
    </section>
  );
}

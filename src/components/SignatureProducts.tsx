import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { site, type Product } from "@/content/site";
import { OrderButton } from "./order/OrderProvider";
import { Reveal } from "./ui/Reveal";
import { SectionHeading } from "./ui/SectionHeading";

export function SignatureProducts({ products }: { products: Product[] }) {
  return (
    <section id="produktet" aria-labelledby="produktet-title" className="relative bg-sand py-24 lg:py-36">
      <div className="container-x">
        <SectionHeading
          id="produktet-title"
          eyebrow="Të preferuarat"
          title="Specialitetet tona"
          text="Disa nga krijimet që na pëlqen t'i bëjmë më shumë. Për ofertën e plotë dhe të ditës, na shkruani."
          align="center"
        />

        <div className="mt-16 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p, i) => (
            <Reveal as="article" key={p.name} delay={(i % 3) * 0.1} className={i % 3 === 1 ? "lg:mt-16" : ""}>
              <div className="group">
                <div className="relative aspect-[4/5] overflow-hidden rounded-[1.25rem] bg-beige">
                  <Image
                    src={p.src}
                    alt={p.alt}
                    fill
                    sizes="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover transition-transform duration-[1.2s] ease-[var(--ease-soft)] group-hover:scale-[1.05]"
                  />
                </div>
                <div className="mt-6 flex items-center justify-between gap-4">
                  <p className="eyebrow">{p.category}</p>
                  {p.price && <p className="font-serif text-xl text-chocolate">{p.price}</p>}
                </div>
                <h3 className="mt-2 text-[2rem] leading-tight">{p.name}</h3>
                <p className="mt-2 leading-relaxed text-ink/70">{p.text}</p>
                <OrderButton
                  product={p.name}
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-chocolate"
                  ariaLabel={`Porosit ${p.name}`}
                >
                  <span className="link-underline pb-0.5">Porosit</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                </OrderButton>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-20 text-center">
          <a href={site.instagram.url} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
            Shiko më shumë në Instagram
          </a>
        </Reveal>
      </div>
    </section>
  );
}

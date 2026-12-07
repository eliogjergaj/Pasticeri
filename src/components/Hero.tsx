"use client";

import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { ArrowDown } from "lucide-react";
import { hero, site } from "@/content/site";

const ease = [0.22, 1, 0.36, 1] as const;

export function Hero() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "8%"]);

  // Always animate to the visible state: the server render starts hidden, so with
  // reduced motion we still need an `animate` target (just with no duration).
  const fade = (delay: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 24 },
    animate: { opacity: 1, y: 0 },
    transition: reduce ? { duration: 0 } : { duration: 1, delay, ease },
  });

  const words = hero.title.split(" ");

  return (
    <section id="kreu" ref={ref} aria-labelledby="hero-title" className="relative overflow-hidden pt-28 lg:pt-32">
      {/* soft background shape */}
      <div aria-hidden className="absolute right-0 top-0 hidden h-full w-[42%] rounded-bl-[12rem] bg-beige/60 lg:block" />

      <div className="container-x relative grid items-center gap-12 pb-16 lg:grid-cols-12 lg:gap-8 lg:pb-24">
        {/* Text */}
        <div className="lg:col-span-6 lg:pr-6">
          <motion.p {...fade(0.1)} className="eyebrow flex items-center gap-3">
            <span className="h-px w-8 bg-caramel" aria-hidden />
            Pastiçeri · {site.locality}
          </motion.p>

          <h1 id="hero-title" className="mt-6 text-[3.1rem] leading-[0.98] sm:text-7xl lg:text-[5.4rem]">
            {words.map((w, i) => (
              <span key={i} className="inline-block overflow-hidden pb-1 align-top">
                <motion.span
                  className={`inline-block ${w.startsWith("veçantë") ? "italic text-chocolate" : ""}`}
                  initial={{ y: reduce ? 0 : "110%" }}
                  animate={{ y: 0 }}
                  transition={reduce ? { duration: 0 } : { duration: 1, delay: 0.2 + i * 0.06, ease }}
                >
                  {w}
                  {i < words.length - 1 ? " " : ""}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.p {...fade(0.75)} className="mt-7 max-w-md text-lg leading-relaxed text-ink/75">
            {hero.text}
          </motion.p>

          <motion.div {...fade(0.9)} className="mt-10 flex flex-wrap gap-3">
            <a href="#produktet" className="btn btn-primary">
              Zbulo Produktet
            </a>
            <a href="#kontakt" className="btn btn-outline">
              Na Kontakto
            </a>
          </motion.div>

          <motion.a
            {...fade(1.1)}
            href="#kategorite"
            className="mt-14 hidden items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-ink/60 transition-colors hover:text-espresso lg:inline-flex"
          >
            <span className="grid h-10 w-10 place-items-center rounded-full border border-chocolate/20">
              <ArrowDown className="h-4 w-4" />
            </span>
            Shfleto
          </motion.a>
        </div>

        {/* Images */}
        <div className="relative lg:col-span-6">
          <motion.div
            initial={reduce ? false : { opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.4, delay: 0.15, ease }}
            className="relative ml-auto aspect-[4/5] w-full overflow-hidden rounded-t-[14rem] rounded-b-3xl sm:w-[85%] lg:w-[88%]"
          >
            <motion.div style={{ y: imgY }} className="absolute inset-[-6%_0]">
              <Image
                src={hero.image.src}
                alt={hero.image.alt}
                fill
                priority
                sizes="(min-width: 1024px) 45vw, (min-width: 640px) 80vw, 100vw"
                className="object-cover"
              />
            </motion.div>
          </motion.div>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.1, delay: 0.7, ease }}
            className="absolute -bottom-8 left-0 aspect-square w-[38%] overflow-hidden rounded-2xl border-[6px] border-cream shadow-[0_30px_60px_-20px_rgba(41,32,28,0.35)] sm:w-[34%] lg:-left-6"
          >
            <Image src={hero.inset.src} alt={hero.inset.alt} fill sizes="(min-width: 1024px) 18vw, 38vw" className="object-cover" />
          </motion.div>

          {/* Rotating badge */}
          <motion.div
            initial={reduce ? false : { opacity: 0, rotate: -30 }}
            animate={{ opacity: 1, rotate: 0 }}
            transition={{ duration: 1.2, delay: 1, ease }}
            className="absolute left-[6%] top-[6%] hidden h-28 w-28 sm:block lg:left-[2%]"
            aria-hidden
          >
            <svg viewBox="0 0 120 120" className="h-full w-full animate-spin-slow">
              <defs>
                <path id="badge-circle" d="M60,60 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0" />
              </defs>
              <circle cx="60" cy="60" r="58" fill="#29201C" />
              <text fill="#F8F3EB" fontSize="10.5" letterSpacing="3.2" fontFamily="var(--font-manrope)">
                <textPath href="#badge-circle">MARRIM POROSI · TORTA · ËMBËLSIRA ·</textPath>
              </text>
            </svg>
            <span className="absolute inset-0 grid place-items-center font-serif text-4xl italic text-caramel">7</span>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

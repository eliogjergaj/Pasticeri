import { Clock, MapPin, Phone, ArrowUpRight } from "lucide-react";
import { mapsLink, orderLink, site, type Settings } from "@/content/site";
import { Reveal } from "./ui/Reveal";
import { InstagramIcon, ThreadsIcon, WhatsAppIcon } from "./ui/icons";

export function Contact({ settings }: { settings: Settings }) {
  const address = settings.streetAddress ?? `${site.locality}, ${site.country}`;
  const mapQuery = settings.streetAddress ? `${settings.streetAddress}, Sukth, Albania` : "Sukth, Albania";

  return (
    <section id="kontakt" aria-labelledby="kontakt-title" className="bg-sand py-24 lg:py-36">
      <div className="container-x grid gap-14 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <Reveal>
            <p className="eyebrow">Kontakt</p>
            <h2 id="kontakt-title" className="mt-4 text-[2.6rem] leading-[1.02] sm:text-5xl lg:text-[3.6rem]">
              Ju presim me <em className="text-chocolate">kënaqësi!</em>
            </h2>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-ink/70">
              Për porosi, pyetje apo thjesht për një kafe me diçka të ëmbël — na gjeni në Sukth ose na shkruani.
            </p>
          </Reveal>

          <Reveal delay={0.1}>
            <dl className="mt-10 divide-y divide-chocolate/10 border-y border-chocolate/10">
              <div className="flex gap-5 py-6">
                <dt><MapPin className="mt-1 h-5 w-5 text-caramel-deep" aria-label="Vendndodhja" /></dt>
                <dd>
                  <p className="font-serif text-2xl text-espresso">{site.name}</p>
                  <p className="mt-1 text-ink/70">{address}</p>
                  <a href={mapsLink(settings)} target="_blank" rel="noopener noreferrer" className="link-underline mt-2 inline-block text-sm font-semibold text-chocolate">
                    Hap në Google Maps
                  </a>
                </dd>
              </div>

              <div className="flex gap-5 py-6">
                <dt><InstagramIcon className="mt-1 h-5 w-5 text-caramel-deep" /><span className="sr-only">Instagram</span></dt>
                <dd>
                  <a href={site.instagram.url} target="_blank" rel="noopener noreferrer" className="font-serif text-2xl text-espresso hover:text-chocolate">
                    {site.instagram.handle}
                  </a>
                  <p className="mt-1 text-ink/70">Na shkruani në mesazh për porosi.</p>
                </dd>
              </div>

              {settings.phone && (
                <div className="flex gap-5 py-6">
                  <dt><Phone className="mt-1 h-5 w-5 text-caramel-deep" aria-label="Telefon" /></dt>
                  <dd>
                    <a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="font-serif text-2xl text-espresso hover:text-chocolate">
                      {settings.phone}
                    </a>
                  </dd>
                </div>
              )}

              <div className="flex gap-5 py-6">
                <dt><Clock className="mt-1 h-5 w-5 text-caramel-deep" aria-label="Orari" /></dt>
                <dd>
                  {settings.openingHours.length > 0 ? (
                    <ul className="space-y-1">
                      {settings.openingHours.map((o) => (
                        <li key={o.days} className="flex gap-4 text-ink/80">
                          <span className="min-w-36">{o.days}</span>
                          <span className="font-semibold text-espresso">{o.hours}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    // No opening hours saved in /admin yet
                    <p className="text-ink/70">Për oraret e hapjes, na shkruani në Instagram.</p>
                  )}
                </dd>
              </div>
            </dl>
          </Reveal>

          <Reveal delay={0.15} className="mt-10 flex flex-wrap gap-3">
            <a href={orderLink(settings, "Përshëndetje! Kam një pyetje.")} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
              {settings.whatsapp ? <WhatsAppIcon className="h-4 w-4" /> : <InstagramIcon className="h-4 w-4" />}
              Na Kontakto
            </a>
            <a href={site.threads} target="_blank" rel="noopener noreferrer" className="btn btn-outline" aria-label="Pasticeri 7ven në Threads">
              <ThreadsIcon className="h-4 w-4" /> Threads
            </a>
          </Reveal>
        </div>

        <Reveal delay={0.1} className="lg:col-span-7">
          <div className="relative h-full min-h-[26rem] overflow-hidden rounded-[1.75rem] border border-chocolate/10 bg-beige">
            {/* Shows the street address from /admin when set, otherwise the town of Sukth. */}
            <iframe
              title="Harta — Sukth, Shqipëri"
              src={`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=${settings.streetAddress ? 16 : 14}&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="absolute inset-0 h-full w-full border-0 grayscale-[35%] sepia-[15%]"
            />
            <a
              href={mapsLink(settings)}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute bottom-5 left-5 inline-flex items-center gap-2 rounded-full bg-cream px-5 py-3 text-sm font-semibold text-espresso shadow-lg transition-colors hover:bg-white"
            >
              <MapPin className="h-4 w-4 text-caramel-deep" /> {site.locality}, {site.country}
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

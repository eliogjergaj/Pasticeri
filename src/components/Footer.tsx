import { MapPin } from "lucide-react";
import { nav, site } from "@/content/site";
import { OrderButton } from "./order/OrderProvider";
import { Logo } from "./ui/Logo";
import { InstagramIcon, ThreadsIcon } from "./ui/icons";

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="grain relative overflow-hidden bg-espresso text-cream">
      <div className="container-x relative">
        {/* CTA band */}
        <div className="flex flex-col items-start justify-between gap-8 border-b border-cream/10 py-16 md:flex-row md:items-end lg:py-20">
          <p className="max-w-2xl font-serif text-4xl leading-[1.05] text-cream sm:text-5xl lg:text-6xl">
            Diçka e ëmbël po ju pret <em className="text-caramel">në Sukth.</em>
          </p>
          <OrderButton className="btn btn-light shrink-0">Porosit Tani</OrderButton>
        </div>

        <div className="grid gap-12 py-14 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Logo tone="light" />
            <p className="mt-5 max-w-sm leading-relaxed text-cream/60">
              Pastiçeri në Sukth — torta, ëmbëlsira, pasta dhe porosi për momentet tuaja të veçanta.
            </p>
          </div>

          <nav aria-label="Navigimi në fund të faqes" className="lg:col-span-3">
            <p className="eyebrow !text-caramel">Faqja</p>
            <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-cream/75">
              {nav.map((n) => (
                <li key={n.href}>
                  <a href={n.href} className="link-underline hover:text-cream">{n.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lg:col-span-4">
            <p className="eyebrow !text-caramel">Na gjeni</p>
            <ul className="mt-5 space-y-3 text-cream/75">
              <li className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-caramel" aria-hidden /> {site.locality}, {site.country}
              </li>
              <li>
                <a href={site.instagram.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 hover:text-cream">
                  <InstagramIcon className="h-4 w-4 text-caramel" /> {site.instagram.handle}
                </a>
              </li>
              <li>
                <a href={site.threads} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 hover:text-cream">
                  <ThreadsIcon className="h-4 w-4 text-caramel" /> Threads
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-cream/10 py-8 text-xs text-cream/45 sm:flex-row sm:justify-between">
          <p>© {year} {site.name}. Të gjitha të drejtat e rezervuara.</p>
          <p>Bërë me dashuri në {site.locality}.</p>
        </div>
      </div>
    </footer>
  );
}

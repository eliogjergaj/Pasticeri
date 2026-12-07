const items = ["Torta", "Ëmbëlsira", "Kafe & Kroasante", "Pasta", "Porosi për Evente", "Sukth"];

/** Slow decorative text band (hidden from screen readers). */
export function Marquee() {
  const row = [...items, ...items];
  return (
    <div aria-hidden className="relative overflow-hidden bg-espresso py-5 text-cream">
      <div className="flex w-max animate-marquee">
        {[0, 1].map((k) => (
          <div key={k} className="flex shrink-0 items-center">
            {row.map((t, i) => (
              <span key={`${k}-${i}`} className="flex items-center font-serif text-2xl italic sm:text-3xl">
                <span className="px-8">{t}</span>
                <span className="text-sm not-italic text-caramel">✦</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

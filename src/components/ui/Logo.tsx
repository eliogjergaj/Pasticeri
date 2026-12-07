type Props = { tone?: "dark" | "light"; className?: string };

/** Typographic wordmark: small spaced "PASTICERI" above an italic serif "7ven". */
export function Logo({ tone = "dark", className = "" }: Props) {
  const main = tone === "dark" ? "text-espresso" : "text-cream";
  return (
    <span className={`inline-flex flex-col items-start leading-none ${className}`} aria-label="Pasticeri 7ven">
      <span
        aria-hidden
        className={`font-sans text-[0.55rem] font-semibold uppercase tracking-[0.42em] ${tone === "dark" ? "text-caramel-deep" : "text-caramel"}`}
      >
        Pasticeri
      </span>
      <span aria-hidden className={`font-serif text-[2rem] font-medium italic -mt-0.5 ${main}`}>
        <span className="text-caramel not-italic">7</span>ven
      </span>
    </span>
  );
}

import { Reveal } from "./Reveal";

type Props = {
  eyebrow: string;
  title: string;
  text?: string;
  align?: "left" | "center";
  tone?: "dark" | "light";
  id?: string;
};

export function SectionHeading({ eyebrow, title, text, align = "left", tone = "dark", id }: Props) {
  const center = align === "center";
  return (
    <Reveal className={`${center ? "mx-auto text-center" : ""} max-w-2xl`}>
      <p className={`eyebrow ${tone === "light" ? "!text-caramel" : ""}`}>{eyebrow}</p>
      <h2
        id={id}
        className={`mt-4 text-[2.6rem] leading-[1.02] sm:text-5xl lg:text-[3.6rem] ${tone === "light" ? "!text-cream" : ""}`}
      >
        {title}
      </h2>
      {text && (
        <p className={`mt-5 text-base leading-relaxed sm:text-lg ${tone === "light" ? "text-cream/75" : "text-ink/75"}`}>
          {text}
        </p>
      )}
    </Reveal>
  );
}

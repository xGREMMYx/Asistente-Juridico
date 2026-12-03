import { Landmark } from "lucide-react";

/** Marca de LEX Chile. Ícono SVG en vez de emoji: se ve igual en todos los sistemas. */
export function Logo({ tamano = "grande" }: { tamano?: "grande" | "chico" }) {
  const grande = tamano === "grande";
  return (
    <span className={`flex items-center font-semibold tracking-tight text-white ${grande ? "gap-2.5 text-[20px]" : "gap-2 text-[17px]"}`}>
      <span
        className={`grid shrink-0 place-items-center rounded-md bg-white/10 ring-1 ring-white/15 ${grande ? "size-8" : "size-7"}`}
        aria-hidden
      >
        <Landmark size={grande ? 17 : 15} strokeWidth={1.75} />
      </span>
      LEX Chile
    </span>
  );
}

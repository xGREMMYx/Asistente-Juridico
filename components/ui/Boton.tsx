import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variante = "primario" | "secundario" | "peligro";

const ESTILOS: Record<Variante, string> = {
  primario: "bg-marino text-white hover:bg-marino-hover",
  secundario: "bg-chip text-marino hover:bg-[#dde5ef]",
  peligro: "bg-peligro text-white hover:bg-[#912018]",
};

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marino disabled:cursor-not-allowed disabled:opacity-60";

export function Boton({
  variante = "primario",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return <button type="button" className={`${BASE} ${ESTILOS[variante]} ${className}`} {...props} />;
}

export function BotonEnlace({
  href,
  children,
  variante = "primario",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variante?: Variante;
  className?: string;
}) {
  return (
    <Link href={href} className={`${BASE} ${ESTILOS[variante]} no-underline ${className}`}>
      {children}
    </Link>
  );
}

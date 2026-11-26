import type { ReactNode } from "react";

/** Clases compartidas para input, select y textarea. */
export const CLASE_CONTROL =
  "w-full rounded-lg border border-campo bg-white px-3 py-2.5 text-[15px] text-texto placeholder:text-[#8a99ad] focus:border-marino-claro focus:outline-none focus:ring-2 focus:ring-[#17263e1a]";

export function Campo({
  etiqueta,
  children,
  ayuda,
  className = "",
}: {
  etiqueta: string;
  children: ReactNode;
  ayuda?: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-semibold">{etiqueta}</span>
      {children}
      {ayuda && <span className="mt-1 block text-xs text-suave">{ayuda}</span>}
    </label>
  );
}

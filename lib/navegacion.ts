import {
  BookOpen,
  FolderOpen,
  LayoutDashboard,
  ListChecks,
  MessageSquareText,
  PenLine,
  Scale,
  ScanSearch,
  type LucideIcon,
} from "lucide-react";

export interface ItemNavegacion {
  href: string;
  etiqueta: string;
  icono: LucideIcon;
  principal: boolean;
}

export const NAVEGACION: ItemNavegacion[] = [
  { href: "/", etiqueta: "Chat", icono: MessageSquareText, principal: true },
  { href: "/dashboard", etiqueta: "Dashboard", icono: LayoutDashboard, principal: true },
  { href: "/causas", etiqueta: "Causas", icono: FolderOpen, principal: true },
  { href: "/analizar", etiqueta: "Analizador", icono: ScanSearch, principal: false },
  { href: "/redactar", etiqueta: "Redactor", icono: PenLine, principal: true },
  { href: "/legislacion", etiqueta: "Legislación", icono: BookOpen, principal: false },
  { href: "/procedimientos", etiqueta: "Asistente procesal", icono: ListChecks, principal: false },
  { href: "/jurisprudencia", etiqueta: "Jurisprudencia", icono: Scale, principal: false },
];

/** Activo si la ruta coincide o es una subruta (Causas incluye /causa?id=). */
export function estaActivo(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/causas") return pathname.startsWith("/causas") || pathname === "/causa";
  return pathname === href || pathname.startsWith(`${href}/`);
}

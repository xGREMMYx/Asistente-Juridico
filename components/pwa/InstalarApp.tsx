"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share } from "lucide-react";
import { Dialogo } from "@/components/ui/Dialogo";

interface EventoInstalacion extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Plataforma = "instalada" | "ios" | "otra";

const sinSuscripcion = () => () => {};
function detectarPlataforma(): Plataforma {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "instalada";
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ? "ios" : "otra";
}

export function InstalarApp({ oscuro = false }: { oscuro?: boolean }) {
  const plataforma = useSyncExternalStore(sinSuscripcion, detectarPlataforma, (): Plataforma => "instalada");
  const [evento, setEvento] = useState<EventoInstalacion | null>(null);
  const [ayudaIos, setAyudaIos] = useState(false);

  useEffect(() => {
    const alPedir = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalacion);
    };
    const alInstalar = () => setEvento(null);
    window.addEventListener("beforeinstallprompt", alPedir);
    window.addEventListener("appinstalled", alInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", alPedir);
      window.removeEventListener("appinstalled", alInstalar);
    };
  }, []);

  if (plataforma === "instalada" || (plataforma === "otra" && !evento)) return null;

  const clase = oscuro
    ? "flex w-full items-center gap-2 rounded-lg border border-[#3a4e6b] px-3 py-2 text-left text-[13px] text-white hover:bg-marino-hover"
    : "flex w-full items-center gap-2 rounded-lg bg-chip px-3 py-2.5 text-left text-sm font-medium text-marino";

  return (
    <>
      <button
        type="button"
        className={clase}
        onClick={async () => {
          if (evento) {
            await evento.prompt();
            await evento.userChoice;
            setEvento(null);
          } else {
            setAyudaIos(true);
          }
        }}
      >
        <Download size={15} aria-hidden />
        Instalar app
      </button>
      <Dialogo abierto={ayudaIos} onCerrar={() => setAyudaIos(false)} titulo="Instalar en iPhone o iPad">
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
          <li>
            Toca el botón Compartir <Share size={14} className="inline align-text-bottom" aria-label="(Compartir)" /> en Safari.
          </li>
          <li>Elige «Agregar a inicio».</li>
          <li>Confirma con «Agregar». La app se abrirá a pantalla completa.</li>
        </ol>
      </Dialogo>
    </>
  );
}

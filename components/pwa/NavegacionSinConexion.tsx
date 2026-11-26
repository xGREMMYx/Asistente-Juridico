"use client";

import { useEffect } from "react";

/**
 * Sin conexión, el router de Next no puede obtener el RSC de la página destino y su
 * recuperación a veces recarga la página actual en vez de navegar. Mientras no hay red,
 * los enlaces internos hacen navegación completa: el service worker sirve el HTML precacheado.
 */
export function NavegacionSinConexion() {
  useEffect(() => {
    function alHacerClic(e: MouseEvent) {
      if (navigator.onLine || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const enlace = (e.target as Element | null)?.closest?.("a[href]");
      if (!(enlace instanceof HTMLAnchorElement)) return;
      if (enlace.target && enlace.target !== "_self") return;
      if (enlace.hasAttribute("download")) return;
      const url = new URL(enlace.href);
      if (url.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      window.location.assign(url.href);
    }
    // Fase de captura: se adelanta al onClick de <Link>.
    document.addEventListener("click", alHacerClic, true);
    return () => document.removeEventListener("click", alHacerClic, true);
  }, []);
  return null;
}

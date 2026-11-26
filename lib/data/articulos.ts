import type { Materia } from "@/lib/types";

export interface Articulo {
  cita: string;
  descripcion: string;
  url: string;
}

export const ARTICULOS: Record<Materia, Articulo[]> = {
  Familia: [
    {
      cita: "Ley 19.968, art. 8 N.º 4",
      descripcion: "Competencia de los juzgados de familia en alimentos",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=229557&idParte=8651285&idVersion=2026-07-22",
    },
    {
      cita: "Ley 19.968, art. 106",
      descripcion: "Mediación previa y excepciones",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=229557&idParte=8651396&idVersion=2026-07-22",
    },
    {
      cita: "Ley 19.968, arts. 55 a 57",
      descripcion: "Procedimiento ordinario, inicio y requisitos de demanda",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=229557&idVersion=2026-07-22",
    },
    {
      cita: "Ley 19.968, arts. 28, 29 y 61",
      descripcion: "Medios de prueba y audiencia preparatoria",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=229557&idVersion=2026-07-22",
    },
    {
      cita: "Ley 14.908, art. 4",
      descripcion: "Alimentos provisorios",
      url: "https://www.bcn.cl/leychile/consulta/listaresultadosimple?cadena=14908",
    },
    {
      cita: "Código Civil, art. 321",
      descripcion: "Personas a quienes se deben alimentos",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=172986",
    },
  ],
  Laboral: [
    {
      cita: "Código del Trabajo, art. 446",
      descripcion: "Requisitos de demanda laboral",
      url: "https://dt.gob.cl/legislacion/1624/w3-propertyvalue-157338.html",
    },
    {
      cita: "Código del Trabajo, art. 168",
      descripcion: "Acciones y plazos frente al despido, según procedencia",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
    },
    {
      cita: "Código del Trabajo, art. 453",
      descripcion: "Audiencia preparatoria y prueba",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=207436",
    },
  ],
  Civil: [
    {
      cita: "Código de Procedimiento Civil, art. 254",
      descripcion: "Requisitos generales de la demanda",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=22740",
    },
    {
      cita: "Código Civil, art. 1698",
      descripcion: "Carga de probar obligaciones y su extinción",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=172986",
    },
  ],
  Penal: [
    {
      cita: "Código Procesal Penal, art. 173",
      descripcion: "Denuncia",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=176595",
    },
    {
      cita: "Código Procesal Penal, art. 111",
      descripcion: "Querellantes y legitimación",
      url: "https://www.bcn.cl/leychile/navegar?idNorma=176595",
    },
  ],
};

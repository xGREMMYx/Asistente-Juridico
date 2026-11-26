export interface Ley {
  nombre: string;
  url: string;
}

export const LEYES: Ley[] = [
  { nombre: "Código Civil", url: "https://www.bcn.cl/leychile/navegar?idNorma=172986" },
  { nombre: "Código de Procedimiento Civil", url: "https://www.bcn.cl/leychile/navegar?idNorma=22740" },
  { nombre: "Código del Trabajo", url: "https://www.bcn.cl/leychile/navegar?idNorma=207436" },
  { nombre: "Código Penal", url: "https://www.bcn.cl/leychile/navegar?idNorma=1984" },
  { nombre: "Código Procesal Penal", url: "https://www.bcn.cl/leychile/navegar?idNorma=176595" },
  { nombre: "Ley 19.968 · Tribunales de Familia", url: "https://www.bcn.cl/leychile/navegar?idNorma=229557" },
  { nombre: "Ley 21.430 · Niñez y Adolescencia", url: "https://www.bcn.cl/leychile/navegar?idNorma=1173643" },
  {
    nombre: "Ley 14.908 · Abandono de Familia y Pago de Pensiones Alimenticias",
    url: "https://www.bcn.cl/leychile/consulta/listaresultadosimple?cadena=14908",
  },
];

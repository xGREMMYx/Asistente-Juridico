import type { Actividad, Causa, EstadoCausa, Materia } from "@/lib/types";
import { aFechaHoraISO, aFechaISO, sumarDias } from "@/lib/fechas";
import { analizarLocal, informeLocalATexto } from "@/lib/analisis-local";
import { generarPlantilla, type TipoEscrito } from "@/lib/plantilla-escrito";

interface CausaBase {
  caratula: string;
  rol: string;
  materia: Materia;
  estado: EstadoCausa;
  tribunal: string;
  cliente: string;
  ingreso: number;
  notas?: string;
  plazos: [descripcion: string, dias: number, cumplido?: boolean][];
  audiencias: [tipo: string, dias: number, hora: string][];
}

const CAUSAS: CausaBase[] = [
  {
    caratula: "Rojas con Muñoz",
    rol: "C-1482-2026",
    materia: "Familia",
    estado: "activa",
    tribunal: "2.º Juzgado de Familia de Santiago",
    cliente: "Carolina Rojas",
    ingreso: -40,
    notas: "Primera fijación de alimentos para hijo de 7 años.",
    plazos: [
      ["Acompañar certificado de mediación frustrada", 2],
      ["Presentar presupuesto de gastos del hijo", 9],
    ],
    audiencias: [["Audiencia preparatoria", 6, "09:30"]],
  },
  {
    caratula: "Fuentes con Araya",
    rol: "C-903-2026",
    materia: "Familia",
    estado: "en_espera",
    tribunal: "Juzgado de Familia de Valparaíso",
    cliente: "Pedro Fuentes",
    ingreso: -75,
    plazos: [["Revisar informe de consejería técnica", 20]],
    audiencias: [["Audiencia de juicio", 30, "11:00"]],
  },
  {
    caratula: "Vera con Díaz",
    rol: "C-2210-2025",
    materia: "Familia",
    estado: "terminada",
    tribunal: "Juzgado de Familia de Concepción",
    cliente: "Javiera Vera",
    ingreso: -200,
    plazos: [["Verificar cumplimiento del acuerdo", -60, true]],
    audiencias: [],
  },
  {
    caratula: "González con Constructora Andes SpA",
    rol: "O-452-2026",
    materia: "Laboral",
    estado: "activa",
    tribunal: "1.º Juzgado de Letras del Trabajo de Santiago",
    cliente: "Luis González",
    ingreso: -25,
    plazos: [
      ["Contestar excepciones opuestas", -1],
      ["Ofrecer prueba documental", 4],
    ],
    audiencias: [["Audiencia preparatoria", 3, "08:30"]],
  },
  {
    caratula: "Morales con Retail Sur Ltda.",
    rol: "Sin rol (prejudicial)",
    materia: "Laboral",
    estado: "activa",
    tribunal: "2.º Juzgado de Letras del Trabajo de Santiago",
    cliente: "Daniela Morales",
    ingreso: -10,
    notas: "Despido por necesidades de la empresa; revisar plazo de caducidad.",
    plazos: [["Presentar demanda por despido injustificado", 12]],
    audiencias: [],
  },
  {
    caratula: "Castro con Transportes Norte S.A.",
    rol: "O-118-2025",
    materia: "Laboral",
    estado: "terminada",
    tribunal: "Juzgado de Letras del Trabajo de Antofagasta",
    cliente: "Ricardo Castro",
    ingreso: -300,
    plazos: [],
    audiencias: [],
  },
  {
    caratula: "Inmobiliaria Los Robles con Herrera",
    rol: "C-7731-2026",
    materia: "Civil",
    estado: "activa",
    tribunal: "3.º Juzgado Civil de Santiago",
    cliente: "Inmobiliaria Los Robles Ltda.",
    ingreso: -60,
    plazos: [["Evacuar traslado de excepciones", 1]],
    audiencias: [["Audiencia de conciliación", 10, "10:00"]],
  },
  {
    caratula: "Banco Austral con Pizarro",
    rol: "C-5120-2026",
    materia: "Civil",
    estado: "en_espera",
    tribunal: "12.º Juzgado Civil de Santiago",
    cliente: "Banco Austral",
    ingreso: -120,
    plazos: [["Solicitar notificación por cédula", 15]],
    audiencias: [],
  },
  {
    caratula: "Soto con Ramírez",
    rol: "C-641-2026",
    materia: "Civil",
    estado: "activa",
    tribunal: "1.º Juzgado de Letras de Talca",
    cliente: "Marcela Soto",
    ingreso: -5,
    plazos: [
      ["Reunión con la clienta", -3, true],
      ["Recopilar comprobantes de transferencia", 6],
    ],
    audiencias: [],
  },
  {
    caratula: "Valdés con N.N. (estafa)",
    rol: "RIT 3398-2026",
    materia: "Penal",
    estado: "activa",
    tribunal: "4.º Juzgado de Garantía de Santiago",
    cliente: "Jorge Valdés (querellante)",
    ingreso: -30,
    plazos: [["Presentar querella", 5]],
    audiencias: [["Audiencia de formalización", 13, "12:00"]],
  },
  {
    caratula: "Contreras con Bustos",
    rol: "RIT 871-2026",
    materia: "Penal",
    estado: "en_espera",
    tribunal: "Juzgado de Garantía de Rancagua",
    cliente: "Patricia Contreras (víctima)",
    ingreso: -90,
    plazos: [["Solicitar diligencias al fiscal", 25]],
    audiencias: [],
  },
];

const HECHOS: Record<Materia, string> = {
  Familia: "Una madre quiere fijar por primera vez una pensión de alimentos para su hijo.",
  Laboral: "Trabajador despedido sin carta de aviso y con cotizaciones impagas.",
  Civil: "Arrendatario adeuda cuatro meses de renta y no responde requerimientos.",
  Penal: "Víctima transfirió dinero por una venta en línea que nunca se concretó.",
};

/** [días atrás, tipo, índice de causa, tipo de escrito] */
const ACTIVIDADES: [number, "analisis" | "escrito", number, TipoEscrito?][] = [
  [0, "analisis", 0],
  [-2, "escrito", 3, "Solicitud"],
  [-4, "analisis", 9],
  [-6, "escrito", 6, "Contestación"],
  [-9, "analisis", 4],
  [-12, "escrito", 0, "Demanda"],
  [-15, "analisis", 8],
  [-19, "escrito", 9, "Escrito de mero trámite"],
  [-23, "analisis", 1],
  [-27, "escrito", 3, "Demanda"],
  [-31, "analisis", 6],
  [-36, "escrito", 7, "Solicitud"],
  [-41, "analisis", 10],
  [-47, "escrito", 1, "Recurso"],
  [-53, "analisis", 7],
];

export function crearEjemplo(hoy: Date): { causas: Causa[]; actividad: Actividad[] } {
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const conHora = (dias: number, hora: string) => `${aFechaISO(sumarDias(base, dias))}T${hora}`;

  const causas: Causa[] = CAUSAS.map((c, i) => ({
    id: `ej-c${i + 1}`,
    caratula: `${c.caratula} (Ejemplo)`,
    rol: c.rol,
    materia: c.materia,
    tribunal: c.tribunal,
    estado: c.estado,
    cliente: c.cliente,
    fechaIngreso: aFechaISO(sumarDias(base, c.ingreso)),
    notas: c.notas,
    plazos: c.plazos.map(([descripcion, dias, cumplido], j) => ({
      id: `ej-c${i + 1}-p${j + 1}`,
      descripcion,
      vence: aFechaISO(sumarDias(base, dias)),
      cumplido: cumplido ?? false,
    })),
    audiencias: c.audiencias.map(([tipo, dias, hora], j) => ({
      id: `ej-c${i + 1}-a${j + 1}`,
      tipo,
      fecha: conHora(dias, hora),
      tribunal: c.tribunal,
    })),
  }));

  const actividad: Actividad[] = ACTIVIDADES.map(([dias, tipo, idx, tipoEscrito], i) => {
    const causa = causas[idx];
    const fecha = aFechaHoraISO(new Date(base.getFullYear(), base.getMonth(), base.getDate() + dias, 9 + (i % 8), 15));
    if (tipo === "analisis") {
      return {
        id: `ej-a${i + 1}`,
        tipo,
        materia: causa.materia,
        titulo: `Análisis ${causa.materia}: ${HECHOS[causa.materia].slice(0, 40)}…`,
        fecha,
        causaId: causa.id,
        modo: "local",
        contenido: informeLocalATexto(analizarLocal(causa.materia, HECHOS[causa.materia])),
      };
    }
    const t = tipoEscrito ?? "Solicitud";
    return {
      id: `ej-a${i + 1}`,
      tipo,
      materia: causa.materia,
      titulo: `${t} · ${causa.tribunal}`,
      fecha,
      causaId: causa.id,
      contenido: generarPlantilla({ tipo: t, tribunal: causa.tribunal, peticion: "" }),
    };
  });

  return { causas, actividad };
}

import type { Horario } from "./business.js";

const NOMBRES = {
  lunes: "Lunes",
  martes: "Martes",
  miercoles: "Miércoles",
  jueves: "Jueves",
  viernes: "Viernes",
  sabado: "Sábado",
  domingo: "Domingo",
} as const;

type Dia = keyof typeof NOMBRES;
const POR_INGLES: Record<string, Dia> = {
  Mon: "lunes",
  Tue: "martes",
  Wed: "miercoles",
  Thu: "jueves",
  Fri: "viernes",
  Sat: "sabado",
  Sun: "domingo",
};

// Siempre hora de Bogotá, sin importar la zona horaria del servidor
const formato = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Bogota",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// shortcut: no conoce festivos, agregar lista de fechas si el negocio lo pide
export function estaAbierto(horario: Horario, fecha = new Date()): boolean {
  const partes: Record<string, string> = {};
  for (const p of formato.formatToParts(fecha)) partes[p.type] = p.value;

  const dia = POR_INGLES[partes.weekday ?? ""];
  const rango = dia ? horario[dia] : null;
  if (!rango) return false;

  // "HH:MM" con ceros a la izquierda se compara bien como texto
  const ahora = `${partes.hour}:${partes.minute}`;
  return ahora >= rango.abre && ahora < rango.cierra;
}

export function describirHorario(horario: Horario): string {
  return (Object.keys(NOMBRES) as Dia[])
    .map((dia) => {
      const rango = horario[dia];
      return `${NOMBRES[dia]}: ${rango ? `${rango.abre} a ${rango.cierra}` : "cerrado"}`;
    })
    .join("\n");
}

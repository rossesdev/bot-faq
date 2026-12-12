import { readFileSync } from "node:fs";
import { z } from "zod";

const ruta = new URL("./data/business.json", import.meta.url);

const Hora = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "hora en formato HH:MM");
const Rango = z
  .object({ abre: Hora, cierra: Hora })
  .refine((r) => r.abre < r.cierra, "abre debe ser antes de cierra")
  .nullable(); // null = cerrado ese día

const NegocioSchema = z.object({
  nombre: z.string().trim().min(1),
  descripcion: z.string().trim().min(1),
  horario: z.object({
    lunes: Rango,
    martes: Rango,
    miercoles: Rango,
    jueves: Rango,
    viernes: Rango,
    sabado: Rango,
    domingo: Rango,
  }),
});

export type Negocio = z.infer<typeof NegocioSchema>;
export type Horario = Negocio["horario"];

export function cargarNegocio(): Negocio {
  return NegocioSchema.parse(JSON.parse(readFileSync(ruta, "utf-8")));
}

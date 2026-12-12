export type Modo = "esperando" | "humano";

export interface Atencion {
  modo: Modo;
  nombre: string;
  temaId?: number;
  asesorId?: number;
  asesorNombre?: string;
}

// chatId del cliente -> su atención. Si no está, el cliente está en modo bot.
const atenciones = new Map<number, Atencion>();
// id del tema en el grupo -> chatId del cliente
const temas = new Map<number, number>();

export function obtenerAtencion(chatId: number): Atencion | undefined {
  return atenciones.get(chatId);
}

export function iniciarEspera(chatId: number, nombre: string): void {
  atenciones.set(chatId, { modo: "esperando", nombre });
}

export function asignarTema(chatId: number, temaId: number): void {
  const atencion = atenciones.get(chatId);
  if (!atencion) return;
  atenciones.set(chatId, { ...atencion, temaId });
  temas.set(temaId, chatId);
}

export function clienteDeTema(temaId: number): number | undefined {
  return temas.get(temaId);
}

// Devuelve false si no hay solicitud o si otro asesor ya la tomó
export function asignarAsesor(
  chatId: number,
  asesorId: number,
  asesorNombre: string,
): boolean {
  const atencion = atenciones.get(chatId);
  if (!atencion || atencion.modo !== "esperando") return false;
  atenciones.set(chatId, {
    ...atencion,
    modo: "humano",
    asesorId,
    asesorNombre,
  });
  return true;
}

export function cerrarAtencion(chatId: number): void {
  const atencion = atenciones.get(chatId);
  if (atencion?.temaId) temas.delete(atencion.temaId);
  atenciones.delete(chatId);
}

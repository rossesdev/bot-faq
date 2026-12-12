import type { Faq } from "./faqs.js";

export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD") // "á" -> "a" + tilde suelta
    .replace(/[̀-ͯ]/g, "") // borra las tildes sueltas
    .replace(/[^a-z0-9ñ\s]/g, " ") // signos (¿?¡!,.) -> espacio
    .replace(/\s+/g, " ")
    .trim();
}

function puntuar(palabras: string[], faq: Faq): number {
  const claves = faq.palabrasClave
    .map(normalizar)
    .filter((clave) => clave.length > 0);
  return palabras.filter((palabra) =>
    claves.some((clave) => palabra.startsWith(clave)),
  ).length;
}

export function buscarFaq(texto: string, faqs: Faq[]): Faq | null {
  const palabras = normalizar(texto).split(" ");

  let mejor: Faq | null = null;
  let mejorPuntaje = 0;

  for (const faq of faqs) {
    const puntaje = puntuar(palabras, faq);
    if (puntaje > mejorPuntaje) {
      mejor = faq;
      mejorPuntaje = puntaje;
    }
  }
  return mejor;
}

import type { Faq } from "./faqs.js";
import { normalizar } from "./search.js";

// Palabras tan comunes que no ayudan a distinguir una FAQ de otra
const VACIAS = new Set([
  "que",
  "los",
  "las",
  "del",
  "con",
  "para",
  "por",
  "una",
  "uno",
  "como",
  "tienen",
  "tiene",
  "hay",
  "puedo",
  "pueden",
  "cual",
  "cuanto",
  "hola",
]);

function palabrasUtiles(texto: string): string[] {
  return normalizar(texto)
    .split(" ")
    .filter((p) => p.length > 2 && !VACIAS.has(p));
}

function coinciden(a: string, b: string): boolean {
  return a.startsWith(b) || b.startsWith(a); // "domingo" ~ "domingos"
}

export function recuperarFaqs(
  pregunta: string,
  faqs: Faq[],
  maximo = 3,
): Faq[] {
  const palabras = palabrasUtiles(pregunta);

  const puntuadas = faqs.map((faq) => {
    const texto = palabrasUtiles(
      `${faq.titulo} ${faq.palabrasClave.join(" ")} ${faq.respuesta}`,
    );
    const puntaje = palabras.filter((p) =>
      texto.some((t) => coinciden(p, t)),
    ).length;
    return { faq, puntaje };
  });

  const relevantes = puntuadas
    .filter((x) => x.puntaje > 0)
    .sort((a, b) => b.puntaje - a.puntaje)
    .slice(0, maximo)
    .map((x) => x.faq);

  // Si no encontramos nada, mejor mandar todo que mandar nada
  return relevantes.length > 0 ? relevantes : faqs;
}

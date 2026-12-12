import { readFileSync } from "node:fs";
const ruta = new URL("./data/faqs.json", import.meta.url);

import { z } from "zod";

const FaqSchema = z.object({
  id: z
    .string()
    .regex(/^[a-z0-9-]+$/, "id: solo minúsculas, números y guiones"),
  titulo: z.string().trim().min(1).max(40),
  palabrasClave: z.array(z.string().trim().min(1)).min(1),
  respuesta: z.string().trim().min(1).max(4000),
});

export type Faq = z.infer<typeof FaqSchema>;

export function cargarFaqs(): Faq[] {
  const datos = JSON.parse(readFileSync(ruta, "utf-8"));
  return z.array(FaqSchema).min(1).parse(datos);
}

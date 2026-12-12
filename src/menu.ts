import { InlineKeyboard } from "grammy";
import type { Faq } from "./faqs.js";

export function crearMenu(faqs: Faq[]): InlineKeyboard {
  const teclado = new InlineKeyboard();
  for (const faq of faqs) {
    teclado.text(faq.titulo, `faq:${faq.id}`).row();
  }
  teclado.row().text("🙋 Hablar con un asesor", "asesor");
  return teclado;
}

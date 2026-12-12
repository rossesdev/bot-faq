import "dotenv/config";
import { createServer } from "node:http";
import { Bot, InlineKeyboard, webhookCallback, type Context } from "grammy";

import { cargarFaqs, type Faq } from "./faqs.js";
import { buscarFaq } from "./search.js";
import { crearMenu } from "./menu.js";
import { responderConIA } from "./ai.js";
import { cargarNegocio } from "./business.js";
import { construirSistema, NO_SE } from "./prompt.js";
import { recuperarFaqs } from "./recovery.js";
import { crearAsesores } from "./advisor-bot.js";

const ASESORES_CHAT_ID = Number(process.env.ASESORES_CHAT_ID);
if (!ASESORES_CHAT_ID) {
  throw new Error("Falta ASESORES_CHAT_ID");
}

const bot = new Bot(process.env.TELEGRAM_BOT_TOKEN!);

const yo = await bot.api.getMe();
const miembro = await bot.api.getChatMember(ASESORES_CHAT_ID, yo.id);

if (miembro.status !== "administrator" || !miembro.can_manage_topics) {
  console.warn(
    "⚠️ El bot no puede crear temas en el grupo de asesores: hazlo admin con 'Gestionar temas'.",
  );
}

const faqs = cargarFaqs();
const menu = crearMenu(faqs);

const negocio = cargarNegocio();

const volver = new InlineKeyboard().text("📋 Ver menú", "menu");
console.log(`Cargadas ${faqs.length} preguntas frecuentes`);

// --- Funciones reutilizables ---
function mostrarMenu(ctx: Context, texto = "¿En qué te puedo ayudar?") {
  return ctx.reply(texto, { reply_markup: menu });
}

function responderFaq(ctx: Context, faq: Faq) {
  return ctx.reply(faq.respuesta, { reply_markup: volver });
}

// --- Comandos (primero, porque también son texto) ---
bot.command("start", (ctx) => {
  const faq = faqs.find((f) => f.id === ctx.match);
  if (faq) return responderFaq(ctx, faq);
  return mostrarMenu(
    ctx,
    "¡Hola! 👋 Soy el asistente virtual. ¿En qué te puedo ayudar?",
  );
});

bot.command("menu", (ctx) => mostrarMenu(ctx));

// --- Botones ---
bot.callbackQuery("menu", async (ctx) => {
  await ctx.answerCallbackQuery();
  return mostrarMenu(ctx);
});

bot.callbackQuery(/^faq:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const faq = faqs.find((f) => f.id === ctx.match[1]);
  if (!faq) return mostrarMenu(ctx, "Esa pregunta ya no existe 🤔");
  return responderFaq(ctx, faq);
});

bot.use(crearAsesores(ASESORES_CHAT_ID, menu, negocio.horario));

// --- Texto libre y casos borde ---
bot.chatType("private").on("message:text", async (ctx) => {
  // 1. Palabras clave
  const faq = buscarFaq(ctx.message.text, faqs);
  if (faq) return responderFaq(ctx, faq);

  // 2. IA
  await ctx.replyWithChatAction("typing");
  const relevantes = recuperarFaqs(ctx.message.text, faqs);
  console.log(
    "FAQs enviadas a la IA:",
    relevantes.map((f) => f.id),
  );
  const sistema = construirSistema(negocio, relevantes);
  const texto = await responderConIA(sistema, ctx.message.text);

  if (texto && !texto.includes(NO_SE)) {
    return ctx.reply(texto, { reply_markup: volver });
  }

  // 3. Menú
  return mostrarMenu(
    ctx,
    "No encontré una respuesta para eso 😅\nPrueba con una de estas opciones:",
  );
});

bot
  .chatType("private")
  .on("message", (ctx) =>
    mostrarMenu(ctx, "Por ahora solo entiendo mensajes de texto ✍️"),
  );

bot.catch((err) => {
  console.error(`Error en el update ${err.ctx.update.update_id}:`, err.error);
});

// --- Arranque ---
await bot.api.setMyCommands([
  { command: "start", description: "Empezar de nuevo" },
  { command: "menu", description: "Ver las preguntas frecuentes" },
  { command: "asesor", description: "Hablar con un asesor" },
]);

// Render define RENDER_EXTERNAL_URL: allá usamos webhook; en local, polling
const urlPublica = process.env.RENDER_EXTERNAL_URL;

if (urlPublica) {
  const secreto = process.env.WEBHOOK_SECRET;
  if (!secreto) throw new Error("Falta WEBHOOK_SECRET");

  // Telegram manda el secreto en cada POST; grammY rechaza los que no lo traen
  const manejar = webhookCallback(bot, "http", { secretToken: secreto });

  createServer((req, res) => {
    if (req.method === "POST" && req.url === "/webhook") {
      manejar(req, res).catch((err) => console.error("Error en webhook:", err));
      return;
    }
    res.end("ok"); // Render revisa que el servicio responda
  }).listen(Number(process.env.PORT ?? 3000));

  await bot.api.setWebhook(`${urlPublica}/webhook`, { secret_token: secreto });
  console.log("Bot corriendo con webhook en", urlPublica);
} else {
  bot.start(); // ojo: borra el webhook de este token si existía
  console.log("Bot corriendo con polling...");
}

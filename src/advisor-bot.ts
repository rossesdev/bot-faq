import { Composer, InlineKeyboard, type Context } from "grammy";

import {
  asignarAsesor,
  asignarTema,
  cerrarAtencion,
  clienteDeTema,
  iniciarEspera,
  obtenerAtencion,
} from "./advisor.js";
import type { Horario } from "./business.js";
import { describirHorario, estaAbierto } from "./schedule.js";

// Todo lo del asesor humano. Se monta con bot.use() ANTES del handler de texto,
// porque el puente cliente → tema tiene que ver los mensajes primero.
export function crearAsesores(
  asesoresChatId: number,
  menu: InlineKeyboard,
  horario: Horario,
) {
  const asesores = new Composer<Context>();

  async function pedirAsesor(ctx: Context) {
    const chatId = ctx.chat?.id;
    if (!chatId) return;

    if (obtenerAtencion(chatId)) {
      return ctx.reply("Ya avisamos a un asesor, en breve te escribe 🙌");
    }

    if (!estaAbierto(horario)) {
      return ctx.reply(
        `Ahora no hay asesores disponibles 🌙 Atendemos en este horario:\n\n${describirHorario(horario)}\n\nEscríbenos en ese horario y con gusto te ayudamos. Mientras tanto, puedo responder tus preguntas 👇`,
        { reply_markup: menu },
      );
    }

    const nombre = ctx.from?.first_name ?? "Cliente";
    const usuario = ctx.from?.username ? ` (@${ctx.from.username})` : "";
    iniciarEspera(chatId, nombre); // ANTES de cualquier await

    try {
      const tema = await ctx.api.createForumTopic(
        asesoresChatId,
        `${nombre}${usuario}`.slice(0, 128),
      );
      asignarTema(chatId, tema.message_thread_id);

      await ctx.api.sendMessage(
        asesoresChatId,
        `🙋 ${nombre}${usuario} quiere hablar con un asesor.`,
        {
          message_thread_id: tema.message_thread_id,
          reply_markup: new InlineKeyboard().text(
            "✋ Tomar chat",
            `tomar:${chatId}`,
          ),
        },
      );
    } catch (err) {
      console.error("No pude abrir el tema del asesor:", err);
      cerrarAtencion(chatId);
      return ctx.reply(
        "Ahora no pude contactar a un asesor 😕 Intenta en unos minutos.",
      );
    }

    await ctx.reply(
      "Listo, avisé a un asesor. Te escribirá por aquí en breve. Mientras tanto, puedes contarme tu consulta 👇",
    );
  }

  asesores.chatType("private").command("asesor", (ctx) => pedirAsesor(ctx));

  asesores.callbackQuery("asesor", async (ctx) => {
    await ctx.answerCallbackQuery();
    await pedirAsesor(ctx);
  });

  asesores.callbackQuery(/^tomar:(-?\d+)$/, async (ctx) => {
    // Solo se puede tomar desde el grupo de asesores
    if (ctx.chat?.id !== asesoresChatId) return ctx.answerCallbackQuery();

    const clienteId = Number(ctx.match[1]);
    const asesorNombre = ctx.from.first_name;

    if (!asignarAsesor(clienteId, ctx.from.id, asesorNombre)) {
      return ctx.answerCallbackQuery({
        text: "Esta solicitud ya fue tomada o se cerró.",
        show_alert: true,
      });
    }

    const { nombre } = obtenerAtencion(clienteId)!;
    await ctx.answerCallbackQuery({
      text: `¡Es tuyo! Escríbele a ${nombre} aquí en el tema.`,
    });

    const original = ctx.callbackQuery.message?.text ?? "";
    await ctx.editMessageText(
      `${original}\n\n✅ Atendido por ${asesorNombre}. Escribe aquí en el tema para responderle.`,
    );

    await ctx.api.sendMessage(
      clienteId,
      `👋 Hola ${nombre}, soy ${asesorNombre} del equipo de Café Montaña. ¿En qué te puedo ayudar?`,
    );
  });

  // --- Puente tema → cliente ---
  // Solo contenido real: los mensajes de servicio (tema creado/cerrado, etc.) no se pueden copiar
  asesores.on(
    [
      "message:text",
      "message:photo",
      "message:voice",
      "message:audio",
      "message:video",
      "message:video_note",
      "message:document",
      "message:sticker",
      "message:animation",
      "message:location",
      "message:contact",
    ],
    async (ctx, next) => {
      if (ctx.chat.id !== asesoresChatId) return next();
      if (ctx.msg.text?.startsWith("/")) return next(); // comandos del grupo (/cerrar) no van al cliente

      const temaId = ctx.msg.message_thread_id;
      const clienteId = temaId ? clienteDeTema(temaId) : undefined;
      if (!clienteId) return; // tema General o tema sin cliente

      const atencion = obtenerAtencion(clienteId);
      if (!atencion) return;

      if (atencion.modo !== "humano") {
        return ctx.reply(
          "Primero pulsa ✋ Tomar chat para hablar con el cliente.",
        );
      }

      // Mensajes de otros asesores quedan como notas internas
      if (ctx.from?.id !== atencion.asesorId) return;

      try {
        await ctx.copyMessage(clienteId);
      } catch (err) {
        console.error("No pude entregar el mensaje al cliente:", err);
        await ctx.reply(
          "⚠️ No pude entregarle el mensaje al cliente (¿bloqueó al bot?).",
        );
      }
    },
  );

  // --- /cerrar: cualquier asesor cierra el tema y el cliente vuelve al bot ---
  asesores.chatType("supergroup").command("cerrar", async (ctx) => {
    if (ctx.chat.id !== asesoresChatId) return;

    const temaId = ctx.msg.message_thread_id;
    if (!temaId) return ctx.reply("Usa /cerrar dentro del tema del cliente.");

    const clienteId = clienteDeTema(temaId);
    const atencion = clienteId ? obtenerAtencion(clienteId) : undefined;

    if (!clienteId || !atencion) {
      // Estado perdido (reinicio del bot): igual cerramos el tema para que no quede abierto
      await ctx.reply("Este tema ya no está activo.");
      return ctx.api.closeForumTopic(asesoresChatId, temaId);
    }

    cerrarAtencion(clienteId); // ANTES de cualquier await: el cliente vuelve al bot ya

    const despedida =
      atencion.modo === "humano"
        ? `La conversación con ${atencion.asesorNombre} terminó. ¡Gracias por escribirnos! Si necesitas algo más, aquí estoy 👇`
        : "Cerramos tu solicitud de asesor. Si necesitas algo más, aquí estoy 👇";

    try {
      await ctx.api.sendMessage(clienteId, despedida, { reply_markup: menu });
    } catch (err) {
      console.error("No pude avisar al cliente del cierre:", err);
    }

    await ctx.reply(
      `✅ Chat cerrado por ${ctx.from?.first_name ?? "un asesor"}.`,
    );
    // shortcut: el nombre pierde el @usuario del tema original; guardarlo en Atencion si hace falta
    await ctx.api.editForumTopic(asesoresChatId, temaId, {
      name: `✅ ${atencion.nombre}`.slice(0, 128),
    });
    await ctx.api.closeForumTopic(asesoresChatId, temaId);
  });

  // --- Puente cliente → tema: si hay asesor, el bot se calla y reenvía todo ---
  asesores.chatType("private").on("message", async (ctx, next) => {
    const atencion = obtenerAtencion(ctx.chat.id);
    if (!atencion?.temaId) return next();

    try {
      await ctx.copyMessage(asesoresChatId, {
        message_thread_id: atencion.temaId,
      });
    } catch (err) {
      console.error("No pude reenviar al tema del asesor:", err);
      await ctx.reply(
        "No pude enviar tu mensaje al asesor 😕 Intenta de nuevo.",
      );
    }
  });

  return asesores;
}

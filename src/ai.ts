import Groq from "groq-sdk";

const groq = new Groq({
  timeout: 10_000, // 10 s máximo por intento
  maxRetries: 1, // reintenta 1 vez si falla la red o hay error 429
});

const MODELO = "openai/gpt-oss-20b";

export async function responderConIA(
  sistema: string,
  pregunta: string,
): Promise<string | null> {
  try {
    const respuesta = await groq.chat.completions.create({
      model: MODELO,
      reasoning_effort: "low",
      max_completion_tokens: 1000,
      messages: [
        { role: "system", content: sistema },
        { role: "user", content: pregunta },
      ],
    });

    const texto = respuesta.choices[0]?.message.content?.trim();
    return texto || null;
  } catch (error) {
    console.error("Error llamando a Groq:", error);
    return null;
  }
}

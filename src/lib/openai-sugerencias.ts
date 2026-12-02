import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import {
  respuestaModeloSchema,
  TIMEOUT_MODELO_MS,
  type ClienteSugerencias,
} from "./sugerencias";

const formato = zodResponseFormat(respuestaModeloSchema, "sugerencias");

/**
 * La clave entra por argumento. Quien la lee del entorno es el servidor,
 * y este módulo no se importa desde componentes de cliente.
 */
export function crearClienteSugerencias(
  apiKey: string,
  options?: { fetch?: typeof fetch; timeoutMs?: number; baseURL?: string },
): ClienteSugerencias {
  const client = new OpenAI({
    apiKey,
    ...(options?.baseURL ? { baseURL: options.baseURL } : {}),
    timeout: options?.timeoutMs ?? TIMEOUT_MODELO_MS,
    maxRetries: 0,
    fetch: options?.fetch,
  });

  return {
    async generar({ model, system, user }) {
      const completion = await client.chat.completions.parse({
        model,
        temperature: 0.7,
        max_completion_tokens: 2500,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: formato,
      });
      const message = completion.choices[0]?.message;
      if (message?.refusal) {
        throw Object.assign(new Error("El modelo se negó a responder."), { name: "RefusalError" });
      }
      return message?.parsed ?? null;
    },
  };
}

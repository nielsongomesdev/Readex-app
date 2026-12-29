import { GoogleGenAI } from "@google/genai";
import { AiProviderError, type AiProvider, type StructuredRequest } from "./provider.js";

const REQUEST_TIMEOUT_MS = 30000;
const QUOTA_STATUS = 429;
const QUOTA_MESSAGE = /\b429\b|quota|rate limit|resource_exhausted/i;

export function isQuotaError(error: unknown, message: string): boolean {
  const status = typeof error === "object" && error !== null ? (error as { status?: unknown }).status : undefined;
  return status === QUOTA_STATUS || QUOTA_MESSAGE.test(message);
}

export class GeminiProvider implements AiProvider {
  readonly name = "gemini";
  readonly model: string;
  private client: GoogleGenAI;

  constructor(apiKey: string, model: string) {
    this.client = new GoogleGenAI({ apiKey, httpOptions: { timeout: REQUEST_TIMEOUT_MS } });
    this.model = model;
  }

  async generateJson(request: StructuredRequest): Promise<unknown> {
    let outputText: string | undefined;

    try {
      const interaction = await this.client.interactions.create({
        model: this.model,
        system_instruction: request.systemInstruction,
        input: request.prompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: request.schema,
        },
      });
      outputText = interaction.output_text;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const name = error instanceof Error ? error.name : "";
      if (/timeout|timed out|aborted|AbortError|TimeoutError/i.test(`${name} ${message}`)) {
        throw new AiProviderError("A IA demorou demais para responder. Tente novamente.", 504);
      }
      if (isQuotaError(error, message)) {
        throw new AiProviderError("Limite de uso da IA atingido. Tente novamente mais tarde.", 429);
      }
      console.error("[ai] Falha ao consultar o provedor", { name, message: message.replace(/key=[^&\s]+/gi, "key=<oculta>") });
      throw new AiProviderError("O serviço de IA está indisponível no momento. Tente novamente em instantes.");
    }

    if (!outputText) {
      throw new AiProviderError("O provedor de IA não retornou conteúdo.");
    }

    try {
      return JSON.parse(outputText) as unknown;
    } catch {
      throw new AiProviderError("O provedor de IA retornou uma resposta em formato inesperado.");
    }
  }
}

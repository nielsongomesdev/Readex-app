import { env } from "../env.js";
import type { AiProvider } from "./provider.js";
import { GeminiProvider } from "./gemini.provider.js";

function createProvider(): AiProvider | null {
  if (env.aiProvider === "gemini" && env.geminiApiKey) {
    return new GeminiProvider(env.geminiApiKey, env.geminiModel);
  }
  return null;
}

export const aiProvider: AiProvider | null = createProvider();

export const isAiEnabled = aiProvider !== null;

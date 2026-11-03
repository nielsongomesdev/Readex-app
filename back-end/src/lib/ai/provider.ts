export interface JsonSchema {
  type: "object";
  properties: Record<string, unknown>;
  required: string[];
  additionalProperties?: boolean;
}

export interface StructuredRequest {
  systemInstruction: string;
  prompt: string;
  schema: JsonSchema;
}

export interface AiProvider {
  readonly name: string;
  readonly model: string;
  generateJson(request: StructuredRequest): Promise<unknown>;
}

export class AiProviderError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = "AiProviderError";
    this.statusCode = statusCode;
  }
}

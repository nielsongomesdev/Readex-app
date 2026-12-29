import { afterEach, describe, expect, it, vi } from "vitest";
import { buildMimeMessage, createGmailSender, GOOGLE_TOKEN_URL } from "./gmail.js";

const CREDENTIALS = { clientId: "client-id", clientSecret: "client-secret", refreshToken: "refresh-token" };
const FROM = "Readex <readex@example.com>";
const MESSAGE = {
  to: "leitora@example.com",
  subject: "Redefinição de senha - Readex",
  html: "<p>Olá, <strong>Capitu</strong>!</p>",
};
const ACCESS_TOKEN = "access-token";
const ONE_HOUR_IN_SECONDS = 3600;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

function stubGoogle(responses: { token?: Response; send?: Response } = {}) {
  const fetchMock = vi.fn(async (url: string | URL | Request, _init?: RequestInit) => {
    if (String(url) === GOOGLE_TOKEN_URL) {
      return responses.token ?? jsonResponse({ access_token: ACCESS_TOKEN, expires_in: ONE_HOUR_IN_SECONDS });
    }
    return responses.send ?? jsonResponse({ id: "mensagem" });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function callsTo(fetchMock: ReturnType<typeof stubGoogle>, url: string) {
  return fetchMock.mock.calls.filter(([calledUrl]) => String(calledUrl) === url);
}

function decodedBody(mime: string): string {
  const [, body = ""] = mime.split("\r\n\r\n");
  return Buffer.from(body.replace(/\r\n/g, ""), "base64").toString("utf8");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("mensagem MIME", () => {
  it("codifica assunto com acentos e preserva o corpo em UTF-8", () => {
    const mime = buildMimeMessage(FROM, MESSAGE);
    const encodedSubject = Buffer.from(MESSAGE.subject, "utf8").toString("base64");

    expect(mime).toContain(`Subject: =?UTF-8?B?${encodedSubject}?=`);
    expect(mime).toContain("From: Readex <readex@example.com>");
    expect(mime).toContain("To: leitora@example.com");
    expect(decodedBody(mime)).toBe(MESSAGE.html);
  });

  it("impede a injeção de cabeçalhos por quebra de linha", () => {
    const mime = buildMimeMessage(FROM, { ...MESSAGE, subject: "Oi\r\nBcc: intruso@example.com" });
    const headers = mime.split("\r\n\r\n")[0] ?? "";

    expect(headers.split("\r\n").some((line) => line.startsWith("Bcc:"))).toBe(false);
  });

  it("quebra o corpo em linhas de até 76 caracteres", () => {
    const mime = buildMimeMessage(FROM, { ...MESSAGE, html: "<p>texto longo</p>".repeat(40) });
    const [, body = ""] = mime.split("\r\n\r\n");

    expect(body.split("\r\n").every((line) => line.length <= 76)).toBe(true);
  });
});

describe("envio pelo Gmail", () => {
  it("troca o refresh token por um access token e envia a mensagem", async () => {
    const fetchMock = stubGoogle();

    await createGmailSender(CREDENTIALS, FROM)(MESSAGE);

    const [tokenCall] = callsTo(fetchMock, GOOGLE_TOKEN_URL);
    expect(String(tokenCall?.[1]?.body)).toContain("grant_type=refresh_token");

    const sendCall = fetchMock.mock.calls.find(([url]) => String(url) !== GOOGLE_TOKEN_URL);
    const headers = sendCall?.[1]?.headers as Record<string, string>;
    const { raw } = JSON.parse(String(sendCall?.[1]?.body)) as { raw: string };

    expect(headers.Authorization).toBe(`Bearer ${ACCESS_TOKEN}`);
    expect(decodedBody(Buffer.from(raw, "base64url").toString("utf8"))).toBe(MESSAGE.html);
  });

  it("reaproveita o access token enquanto ele é válido", async () => {
    const fetchMock = stubGoogle();
    const send = createGmailSender(CREDENTIALS, FROM);

    await send(MESSAGE);
    await send(MESSAGE);

    expect(callsTo(fetchMock, GOOGLE_TOKEN_URL)).toHaveLength(1);
  });

  it("pede novo access token quando o anterior já expirou", async () => {
    const fetchMock = stubGoogle({ token: jsonResponse({ access_token: ACCESS_TOKEN, expires_in: 0 }) });
    const send = createGmailSender(CREDENTIALS, FROM);

    await send(MESSAGE);
    fetchMock.mockImplementationOnce(async () => jsonResponse({ access_token: ACCESS_TOKEN, expires_in: 0 }));
    await send(MESSAGE);

    expect(callsTo(fetchMock, GOOGLE_TOKEN_URL)).toHaveLength(2);
  });

  it("avisa que é preciso autorizar de novo quando o Google recusa o refresh token", async () => {
    stubGoogle({ token: jsonResponse({ error: "invalid_grant" }, 400) });

    await expect(createGmailSender(CREDENTIALS, FROM)(MESSAGE)).rejects.toThrow(/invalid_grant.*gmail:authorize/);
  });

  it("falha quando o Gmail rejeita o envio", async () => {
    stubGoogle({ send: jsonResponse({ error: "forbidden" }, 403) });

    await expect(createGmailSender(CREDENTIALS, FROM)(MESSAGE)).rejects.toThrow("HTTP 403");
  });
});

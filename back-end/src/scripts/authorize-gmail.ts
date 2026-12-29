import "dotenv/config";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { GOOGLE_TOKEN_URL } from "../lib/gmail.js";

const CONSENT_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
const LOOPBACK_HOST = "127.0.0.1";
const CONSENT_TIMEOUT_MS = 5 * 60 * 1000;

interface TokenResponse {
  refresh_token?: string;
  error?: string;
  error_description?: string;
}

function requiredVariable(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Defina ${name} em back-end/.env antes de autorizar.`);
  }
  return value;
}

function consentUrl(clientId: string, redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GMAIL_SEND_SCOPE,
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `${CONSENT_URL}?${params}`;
}

function waitForAuthorizationCode(clientId: string): Promise<{ code: string; redirectUri: string }> {
  return new Promise((resolve, reject) => {
    const state = randomBytes(16).toString("hex");
    const server = createServer();
    const timeout = setTimeout(() => finish(new Error("Tempo esgotado aguardando a autorização.")), CONSENT_TIMEOUT_MS);
    let redirectUri = "";

    function finish(error: Error | null, code = "") {
      clearTimeout(timeout);
      server.close();
      server.closeAllConnections();
      if (error) reject(error);
      else resolve({ code, redirectUri });
    }

    server.on("request", (request, response) => {
      const params = new URL(request.url ?? "/", redirectUri).searchParams;
      const code = params.get("code");
      const authorized = Boolean(code) && params.get("state") === state;

      const failure = authorized ? null : new Error(`Autorização não concluída: ${params.get("error") ?? "resposta inválida"}.`);
      const page = authorized ? "Autorizado. Pode fechar esta aba e voltar ao terminal." : "Autorização recusada ou inválida.";

      response.writeHead(authorized ? 200 : 400, { "Content-Type": "text/plain; charset=utf-8", Connection: "close" });
      response.end(page, () => finish(failure, code ?? ""));
    });

    server.on("error", (error) => finish(error));

    server.listen(0, LOOPBACK_HOST, () => {
      const { port } = server.address() as AddressInfo;
      redirectUri = `http://${LOOPBACK_HOST}:${port}`;
      console.error("Abra este endereço no navegador e autorize com a conta que enviará os e-mails:\n");
      console.error(`${consentUrl(clientId, redirectUri, state)}\n`);
    });
  });
}

async function exchangeCodeForRefreshToken(
  clientId: string,
  clientSecret: string,
  code: string,
  redirectUri: string
): Promise<string> {
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const data = (await response.json().catch(() => ({}))) as TokenResponse;

  if (!response.ok || !data.refresh_token) {
    throw new Error(`O Google não devolveu o refresh token: ${data.error_description ?? data.error ?? response.status}.`);
  }
  return data.refresh_token;
}

async function main() {
  const clientId = requiredVariable("GMAIL_CLIENT_ID");
  const clientSecret = requiredVariable("GMAIL_CLIENT_SECRET");

  const { code, redirectUri } = await waitForAuthorizationCode(clientId);
  const refreshToken = await exchangeCodeForRefreshToken(clientId, clientSecret, code, redirectUri);

  process.stdout.write(refreshToken);
  console.error("\nAutorizado. O valor impresso é o GMAIL_REFRESH_TOKEN: guarde-o como segredo.");
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});

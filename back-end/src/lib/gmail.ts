export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
const REQUEST_TIMEOUT_MS = 10_000;
const TOKEN_EXPIRY_MARGIN_MS = 60_000;
const BASE64_LINE_LENGTH = 76;
const LINE_BREAK = "\r\n";

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
}

export interface GmailCredentials {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

export type MailSender = (message: MailMessage) => Promise<void>;

interface AccessToken {
  value: string;
  expiresAt: number;
}

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}

function singleLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function encodeHeaderText(value: string): string {
  const text = singleLine(value);
  if (/^[\x20-\x7e]*$/.test(text)) return text;
  return `=?UTF-8?B?${Buffer.from(text, "utf8").toString("base64")}?=`;
}

function formatAddress(address: string): string {
  const named = singleLine(address).match(/^(.*)<([^<>]+)>$/);
  if (!named) return singleLine(address);
  const [, name = "", email = ""] = named;
  return `${encodeHeaderText(name)} <${email.trim()}>`;
}

function wrapBase64(value: string): string {
  const lines = value.match(new RegExp(`.{1,${BASE64_LINE_LENGTH}}`, "g")) ?? [];
  return lines.join(LINE_BREAK);
}

export function buildMimeMessage(from: string, message: MailMessage): string {
  return [
    `From: ${formatAddress(from)}`,
    `To: ${singleLine(message.to)}`,
    `Subject: ${encodeHeaderText(message.subject)}`,
    "MIME-Version: 1.0",
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrapBase64(Buffer.from(message.html, "utf8").toString("base64")),
  ].join(LINE_BREAK);
}

async function requestAccessToken(credentials: GmailCredentials): Promise<AccessToken> {
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      refresh_token: credentials.refreshToken,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const data = (await response.json().catch(() => ({}))) as TokenResponse;

  if (!response.ok || !data.access_token) {
    throw new Error(
      `Gmail recusou a autorização (${data.error ?? response.status}). Rode "npm run gmail:authorize" e atualize GMAIL_REFRESH_TOKEN.`
    );
  }

  const lifetimeMs = (data.expires_in ?? 0) * 1000;
  return { value: data.access_token, expiresAt: Date.now() + lifetimeMs - TOKEN_EXPIRY_MARGIN_MS };
}

export function createGmailSender(credentials: GmailCredentials, from: string): MailSender {
  let cachedToken: AccessToken | null = null;

  async function accessToken(): Promise<string> {
    if (!cachedToken || cachedToken.expiresAt <= Date.now()) {
      cachedToken = await requestAccessToken(credentials);
    }
    return cachedToken.value;
  }

  return async function sendWithGmail(message) {
    const raw = Buffer.from(buildMimeMessage(from, message), "utf8").toString("base64url");
    const response = await fetch(SEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ raw }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`Falha ao enviar e-mail pelo Gmail: HTTP ${response.status}.`);
    }
  };
}

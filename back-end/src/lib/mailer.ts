import { Resend } from "resend";
import { env } from "./env.js";
import { createGmailSender, type MailMessage, type MailSender } from "./gmail.js";

function createResendSender(apiKey: string, from: string): MailSender {
  const client = new Resend(apiKey);

  return async function sendWithResend(message) {
    const { error } = await client.emails.send({ from, ...message });
    if (error) {
      throw new Error(`Falha ao enviar e-mail: ${error.message}`);
    }
  };
}

function selectSender(): MailSender | null {
  if (env.gmail) return createGmailSender(env.gmail, env.mailFrom);
  if (env.resendApiKey) return createResendSender(env.resendApiKey, env.mailFrom);
  return null;
}

const sender = selectSender();

export const isMailConfigured = sender !== null;

export async function sendMail(message: MailMessage): Promise<void> {
  if (sender) {
    await sender(message);
    return;
  }

  if (env.isProduction) {
    throw new Error("Envio de e-mail não configurado: defina as variáveis GMAIL_* ou RESEND_API_KEY.");
  }
  console.info(`[mailer] Envio de e-mail não configurado. E-mail não enviado para ${message.to}: ${message.subject}`);
}

import { Resend } from "resend";
import { env } from "./env.js";

interface MailMessage {
  to: string;
  subject: string;
  html: string;
}

const resendClient = env.resendApiKey ? new Resend(env.resendApiKey) : null;

export const isMailConfigured = resendClient !== null;

export async function sendMail(message: MailMessage): Promise<void> {
  if (!resendClient) {
    if (env.isProduction) {
      throw new Error("Envio de e-mail não configurado: defina RESEND_API_KEY.");
    }
    console.info(`[mailer] RESEND_API_KEY ausente. E-mail não enviado para ${message.to}: ${message.subject}`);
    return;
  }

  const { error } = await resendClient.emails.send({
    from: env.mailFrom,
    to: message.to,
    subject: message.subject,
    html: message.html,
  });

  if (error) {
    throw new Error(`Falha ao enviar e-mail: ${error.message}`);
  }
}

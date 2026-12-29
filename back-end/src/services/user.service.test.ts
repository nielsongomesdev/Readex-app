import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UserRepository } from "../repositories/user.repository.js";

const sendMail = vi.hoisted(() => vi.fn());
vi.mock("../lib/mailer.js", () => ({ sendMail, isMailConfigured: true }));

const { UserService } = await import("./user.service.js");

const ONE_HOUR_MS = 60 * 60 * 1000;
const USER = { id: "u1", name: "Capitu", email: "capitu@readex.test", password: "hash", passwordResetExpiresAt: null };

function repositoryWith(user: object | null) {
  return {
    findByEmail: vi.fn().mockResolvedValue(user),
    create: vi.fn(async (data: object) => ({ id: "novo", createdAt: new Date(), ...data })),
    setPasswordResetToken: vi.fn().mockResolvedValue(undefined),
    findByPasswordResetToken: vi.fn(),
    completePasswordReset: vi.fn().mockResolvedValue(undefined),
  };
}

function serviceWith(repository: ReturnType<typeof repositoryWith>) {
  return new UserService(repository as unknown as UserRepository);
}

beforeEach(() => {
  sendMail.mockReset().mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

describe("cadastro por senha", () => {
  it("cria a conta sem marcar o e-mail como comprovado", async () => {
    const repository = repositoryWith(null);
    await serviceWith(repository).createUser({ name: "Capitu", email: " Capitu@Readex.test ", password: "senha-segura-1" });
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ email: "capitu@readex.test", isVerified: false })
    );
  });
});

describe("pedido de redefinição de senha", () => {
  it("envia o link e grava só o hash do token", async () => {
    const repository = repositoryWith(USER);
    await serviceWith(repository).requestPasswordReset(USER.email);

    const [, storedHash] = repository.setPasswordResetToken.mock.calls[0]!;
    const html = sendMail.mock.calls[0]![0].html as string;
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(html).not.toContain(storedHash as string);
  });

  it("não falha nem revela a conta quando o provedor de e-mail cai", async () => {
    sendMail.mockRejectedValue(new Error("Falha ao enviar e-mail pelo Gmail: HTTP 500."));
    const repository = repositoryWith(USER);

    await expect(serviceWith(repository).requestPasswordReset(USER.email)).resolves.toBeUndefined();
    await vi.waitFor(() => expect(console.error).toHaveBeenCalledTimes(1));
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("reset-password?token=");
  });

  it("não espera o envio para responder", async () => {
    sendMail.mockReturnValue(new Promise(() => undefined));
    await expect(serviceWith(repositoryWith(USER)).requestPasswordReset(USER.email)).resolves.toBeUndefined();
  });

  it("não reenvia nem troca o token se já houve um pedido há instantes", async () => {
    const justRequested = { ...USER, passwordResetExpiresAt: new Date(Date.now() + ONE_HOUR_MS - 1000) };
    const repository = repositoryWith(justRequested);

    await serviceWith(repository).requestPasswordReset(USER.email);

    expect(repository.setPasswordResetToken).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("reenvia quando o pedido anterior já tem alguns minutos", async () => {
    const requestedTenMinutesAgo = { ...USER, passwordResetExpiresAt: new Date(Date.now() + ONE_HOUR_MS - 10 * 60 * 1000) };
    await serviceWith(repositoryWith(requestedTenMinutesAgo)).requestPasswordReset(USER.email);
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it("ignora e-mail sem conta", async () => {
    const repository = repositoryWith(null);
    await serviceWith(repository).requestPasswordReset("ninguem@readex.test");
    expect(sendMail).not.toHaveBeenCalled();
  });
});

describe("redefinição de senha", () => {
  it("marca o e-mail como comprovado ao concluir", async () => {
    const repository = repositoryWith(USER);
    repository.findByPasswordResetToken.mockResolvedValue({ ...USER, passwordResetExpiresAt: new Date(Date.now() + ONE_HOUR_MS) });

    await serviceWith(repository).resetPassword("token-recebido-por-email", "nova-senha-segura");

    expect(repository.completePasswordReset).toHaveBeenCalledWith(USER.id, expect.any(String));
  });

  it("recusa link vencido", async () => {
    const repository = repositoryWith(USER);
    repository.findByPasswordResetToken.mockResolvedValue({ ...USER, passwordResetExpiresAt: new Date(Date.now() - 1000) });

    await expect(serviceWith(repository).resetPassword("token-vencido", "nova-senha-segura")).rejects.toThrow("expirado");
    expect(repository.completePasswordReset).not.toHaveBeenCalled();
  });
});

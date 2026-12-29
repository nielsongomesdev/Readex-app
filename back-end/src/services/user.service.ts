import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { UserRepository } from "../repositories/user.repository.js";
import { AppError } from "../lib/errors.js";
import { env } from "../lib/env.js";
import { sendMail } from "../lib/mailer.js";
import { monthKey, monthNumber, recentMonthKeys } from "../lib/app-time.js";
import { decodeInlineAvatar, withAvatarReference } from "../lib/avatar.js";

const PASSWORD_MIN_LENGTH = 8;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const RESET_RESEND_INTERVAL_MS = 2 * 60 * 1000;
const BCRYPT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HANDLE_REGEX = /^[a-z0-9_.]{3,30}$/;
const AVATAR_URL_REGEX = /^(preset:[a-z0-9-]{1,30}|data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+)$/;
const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char);
}
const STATS_MONTHS = 6;
const MONTH_LABELS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
}

export interface UpdateProfileInput {
  name?: string;
  handle?: string;
  bio?: string;
  avatarUrl?: string;
  monthlyGoal?: number;
  favoriteGenres?: string[];
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function resetRequestedRecently(expiresAt: Date | null): boolean {
  if (!expiresAt) return false;
  const requestedAt = expiresAt.getTime() - RESET_TOKEN_TTL_MS;
  return Date.now() - requestedAt < RESET_RESEND_INTERVAL_MS;
}

function passwordResetEmail(name: string, resetUrl: string): string {
  return `
        <p>Olá, <strong>${escapeHtml(name)}</strong>!</p>
        <p>Recebemos um pedido para redefinir a senha da sua conta no Readex.</p>
        <p><a href="${resetUrl}">Clique aqui para criar uma nova senha</a>. O link vale por 1 hora.</p>
        <p>Se você não fez este pedido, ignore este e-mail.</p>
      `;
}

export function normalizeHandle(value: string): string {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

export function normalizeGenres(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const genre = value.trim().replace(/\s+/g, " ");
    const key = genre.toLowerCase();
    if (genre.length < 2 || genre.length > 40 || seen.has(key)) continue;
    seen.add(key);
    result.push(genre);
    if (result.length === 10) break;
  }
  return result;
}

export class UserService {
  constructor(private userRepository: UserRepository = new UserRepository()) {}

  private assertValidPassword(password: string) {
    if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
      throw new AppError(`A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`);
    }
    if (password.length > 128) {
      throw new AppError("A senha deve ter no máximo 128 caracteres.");
    }
  }

  async createUser(data: SignUpInput) {
    const name = data.name.trim();
    const email = data.email.trim().toLowerCase();

    if (name.length < 2) {
      throw new AppError("Informe seu nome.");
    }

    if (!EMAIL_REGEX.test(email)) {
      throw new AppError("E-mail inválido.");
    }

    this.assertValidPassword(data.password);

    const userExists = await this.userRepository.findByEmail(email);
    if (userExists) {
      throw new AppError("Este e-mail já está em uso.", 409);
    }

    const hashedPassword = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
    const user = await this.userRepository.create({ name, email, password: hashedPassword, isVerified: false });

    return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
  }

  async getAllUsers() {
    const users = await this.userRepository.findAllPublic();
    return users.map(withAvatarReference);
  }

  async getAvatarImage(id: string) {
    const image = decodeInlineAvatar(await this.userRepository.findAvatarUrl(id));
    if (!image) {
      throw new AppError("Avatar não encontrado.", 404);
    }
    return image;
  }

  async getPublicUser(id: string) {
    const user = await this.userRepository.findPublicById(id);
    if (!user) {
      throw new AppError("Usuário não encontrado.", 404);
    }
    const { _count, ...publicFields } = user;
    return {
      ...withAvatarReference(publicFields),
      followersCount: _count.followers,
      followingCount: _count.following,
      reviewsCount: _count.reviews,
    };
  }

  async login(email: string, password: string) {
    const user = await this.userRepository.findByEmail(email.trim().toLowerCase());

    if (!user) {
      throw new AppError("E-mail ou senha incorretos.", 401);
    }

    const isValidPassword = await bcrypt.compare(password, user.password);

    if (!isValidPassword) {
      throw new AppError("E-mail ou senha incorretos.", 401);
    }

    return user;
  }

  async requestPasswordReset(email: string) {
    const user = await this.userRepository.findByEmail(email.trim().toLowerCase());
    if (!user || resetRequestedRecently(user.passwordResetExpiresAt)) return;

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    await this.userRepository.setPasswordResetToken(user.id, hashToken(token), expiresAt);

    const resetUrl = `${env.appUrl}/reset-password?token=${token}`;

    if (!env.isProduction) {
      console.info(`[auth] Link de redefinição de senha para ${user.email}: ${resetUrl}`);
    }

    void sendMail({
      to: user.email,
      subject: "Redefinição de senha - Readex",
      html: passwordResetEmail(user.name, resetUrl),
    }).catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : String(error);
      console.error("[auth] Falha ao enviar o e-mail de redefinição de senha", { userId: user.id, reason });
    });
  }

  async resetPassword(token: string, newPassword: string) {
    this.assertValidPassword(newPassword);

    const user = await this.userRepository.findByPasswordResetToken(hashToken(token));
    if (!user || !user.passwordResetExpiresAt || user.passwordResetExpiresAt < new Date()) {
      throw new AppError("Link de redefinição inválido ou expirado. Solicite um novo.", 400);
    }

    const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await this.userRepository.completePasswordReset(user.id, hashedPassword);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.userRepository.findWithPassword(userId);
    if (!user) {
      throw new AppError("Usuário não encontrado.", 404);
    }

    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      throw new AppError("Senha atual incorreta.", 400);
    }

    this.assertValidPassword(newPassword);
    if (currentPassword === newPassword) {
      throw new AppError("A nova senha deve ser diferente da atual.");
    }

    const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    return this.userRepository.updatePassword(userId, hashedPassword);
  }

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const data: Parameters<UserRepository["updateProfile"]>[1] = {};

    if (input.name !== undefined) {
      const name = input.name.trim().replace(/\s+/g, " ");
      if (name.length < 2) throw new AppError("Informe seu nome.");
      data.name = name;
    }

    if (input.handle !== undefined) {
      const handle = normalizeHandle(input.handle);
      if (!handle) {
        data.handle = null;
      } else {
        if (!HANDLE_REGEX.test(handle)) {
          throw new AppError("O nome de usuário deve ter de 3 a 30 caracteres: letras minúsculas, números, ponto ou sublinhado.");
        }
        const existing = await this.userRepository.findByHandle(handle);
        if (existing && existing.id !== userId) {
          throw new AppError("Este nome de usuário já está em uso.", 409);
        }
        data.handle = handle;
      }
    }

    if (input.bio !== undefined) {
      const bio = input.bio.trim();
      if (bio.length > 280) throw new AppError("A biografia deve ter no máximo 280 caracteres.");
      data.bio = bio || null;
    }

    if (input.avatarUrl !== undefined) {
      const avatarUrl = input.avatarUrl.trim();
      if (avatarUrl && !AVATAR_URL_REGEX.test(avatarUrl)) {
        throw new AppError("Foto de perfil inválida. Use uma imagem PNG, JPEG ou WebP.");
      }
      data.avatarUrl = avatarUrl || null;
    }

    if (input.monthlyGoal !== undefined) {
      if (!Number.isInteger(input.monthlyGoal) || input.monthlyGoal < 1 || input.monthlyGoal > 100) {
        throw new AppError("A meta mensal deve ser um número entre 1 e 100 livros.");
      }
      data.monthlyGoal = input.monthlyGoal;
    }

    if (input.favoriteGenres !== undefined) {
      data.favoriteGenres = normalizeGenres(input.favoriteGenres);
    }

    return this.userRepository.updateProfile(userId, data);
  }

  async getDashboard(userId: string) {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const totalBooksReadInMonth = await this.userRepository.countReviewsInPeriod(userId, startOfMonth, startOfNextMonth);
    const reviews = await this.userRepository.findReviewsInPeriod(userId, startOfMonth, startOfNextMonth);

    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const monthlyRead = Array.from({ length: daysInMonth }, (_, i) => ({ day: i + 1, count: 0 }));

    for (const review of reviews) {
      const day = monthlyRead[new Date(review.createdAt).getDate() - 1];
      if (day) day.count += 1;
    }

    const userBooks = await this.userRepository.findUserBooksWithBook(userId);
    const progressList = userBooks.map((userBook) => ({
      bookId: userBook.book.id,
      title: userBook.book.title,
      author: userBook.book.author,
      status: userBook.status,
      pagesRead: userBook.pagesRead,
      updatedAt: userBook.updatedAt,
    }));

    return {
      totalBooksReadInMonth,
      charts: {
        monthlyRead,
        progress: progressList,
      },
    };
  }

  async getStats(userId: string) {
    const [user, userBooks, reviewsCount] = await Promise.all([
      this.userRepository.findById(userId),
      this.userRepository.findUserBooksWithBook(userId),
      this.userRepository.countReviews(userId),
    ]);

    if (!user) {
      throw new AppError("Usuário não encontrado.", 404);
    }

    const now = new Date();
    const read = userBooks.filter((item) => item.status === "Lido");
    const reading = userBooks.filter((item) => item.status === "Lendo");
    const wantToRead = userBooks.filter((item) => item.status === "Quero Ler");

    const finishedMonths = read.map((item) => monthKey(item.finishedAt ?? item.updatedAt));
    const finishedIn = (month: string) => finishedMonths.filter((finished) => finished === month).length;

    const readByMonth = recentMonthKeys(STATS_MONTHS, now).map((month) => ({
      month,
      label: MONTH_LABELS[monthNumber(month) - 1] ?? "",
      count: finishedIn(month),
    }));

    const current = reading[0];

    return {
      booksRead: read.length,
      booksReading: reading.length,
      wantToRead: wantToRead.length,
      pagesRead: userBooks.reduce((sum, item) => sum + item.pagesRead, 0),
      reviewsCount,
      readThisMonth: finishedIn(monthKey(now)),
      monthlyGoal: user.monthlyGoal,
      readByMonth,
      currentlyReading: current
        ? {
            bookId: current.book.id,
            title: current.book.title,
            author: current.book.author,
            coverUrl: current.book.coverUrl,
            pagesRead: current.pagesRead,
            pageCount: current.book.pageCount,
          }
        : null,
    };
  }

  async getUserProfile(userId: string) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new AppError("Usuário não encontrado.", 404);
    }
    return user;
  }

  async deleteAccount(userId: string) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new AppError("Usuário não encontrado.", 404);
    }
    await this.userRepository.deleteWithRelations(userId);
  }
}

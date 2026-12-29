import { prisma } from "../lib/prisma.js";
import { AppError } from "../lib/errors.js";

export const SHELF_STATUSES = ["Quero Ler", "Lendo", "Lido"] as const;
export type ShelfStatus = (typeof SHELF_STATUSES)[number];

export function isShelfStatus(value: unknown): value is ShelfStatus {
  return typeof value === "string" && (SHELF_STATUSES as readonly string[]).includes(value);
}

const shelfBookSelect = {
  id: true,
  title: true,
  author: true,
  coverUrl: true,
  pageCount: true,
  publisher: true,
  publishedYear: true,
  categories: true,
} as const;

function clampPagesRead(pagesRead: number, status: ShelfStatus, pageCount: number | null): number {
  if (status === "Quero Ler") return 0;
  if (!pageCount) return Math.max(0, pagesRead);
  if (status === "Lido") return pageCount;
  return Math.min(Math.max(0, pagesRead), pageCount);
}

interface PreviousShelfEntry {
  status: string;
  finishedAt: Date | null;
}

export function finishedAtFor(status: ShelfStatus, previous: PreviousShelfEntry | null, now: Date): Date | null {
  if (status !== "Lido") return null;
  const alreadyFinished = previous?.status === "Lido" && previous.finishedAt;
  return alreadyFinished ? previous.finishedAt : now;
}

export async function addBookToShelf(userId: string, bookId: string, status: ShelfStatus, pagesRead = 0) {
  const book = await prisma.book.findUnique({ where: { id: bookId }, select: { id: true, pageCount: true } });
  if (!book) {
    throw new AppError("Livro não encontrado. Cadastre o livro antes de adicioná-lo à estante.", 404);
  }

  const previous = await prisma.userBook.findUnique({
    where: { userId_bookId: { userId, bookId } },
    select: { status: true, finishedAt: true },
  });
  const pages = clampPagesRead(pagesRead, status, book.pageCount);
  const finishedAt = finishedAtFor(status, previous, new Date());
  return prisma.userBook.upsert({
    where: { userId_bookId: { userId, bookId } },
    update: { status, pagesRead: pages, finishedAt },
    create: { userId, bookId, status, pagesRead: pages, finishedAt },
    include: { book: { select: shelfBookSelect } },
  });
}

export async function getUserShelf(userId: string) {
  return prisma.userBook.findMany({
    where: { userId },
    include: { book: { select: shelfBookSelect } },
    orderBy: { updatedAt: "desc" },
  });
}

export async function removeBookFromShelf(userId: string, bookId: string) {
  const existing = await prisma.userBook.findUnique({ where: { userId_bookId: { userId, bookId } } });
  if (!existing) {
    throw new AppError("Este livro não está na sua estante.", 404);
  }
  await prisma.userBook.delete({ where: { userId_bookId: { userId, bookId } } });
}

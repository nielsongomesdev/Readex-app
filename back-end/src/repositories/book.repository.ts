import { prisma } from "../lib/prisma.js";

export interface UpsertBookData {
  id?: string | undefined;
  title: string;
  author: string;
  description?: string | null | undefined;
  coverUrl?: string | null | undefined;
  pageCount?: number | null | undefined;
  publisher?: string | null | undefined;
  publishedYear?: number | null | undefined;
  categories?: string[] | undefined;
}

export interface BookFields {
  title: string;
  author: string;
  description: string | null;
  coverUrl: string | null;
  pageCount: number | null;
  publisher: string | null;
  publishedYear: number | null;
  categories: string[];
}

export class BookRepository {
  async create(id: string | undefined, fields: BookFields) {
    return prisma.book.create({ data: id ? { id, ...fields } : fields });
  }

  async fillMissing(id: string, fields: Partial<BookFields>) {
    return prisma.book.update({ where: { id }, data: fields });
  }

  async findAll(limit = 60) {
    return prisma.book.findMany({ orderBy: { createdAt: "desc" }, take: limit });
  }

  async findById(id: string) {
    return prisma.book.findUnique({ where: { id } });
  }

  async search(query: string) {
    return prisma.book.findMany({
      where: {
        OR: [
          { title: { contains: query, mode: "insensitive" } },
          { author: { contains: query, mode: "insensitive" } },
        ],
      },
      take: 50,
    });
  }
}

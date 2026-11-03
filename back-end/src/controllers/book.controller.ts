import type { FastifyRequest, FastifyReply } from "fastify";
import { BookService } from "../services/book.service.js";
import type { UpsertBookData } from "../repositories/book.repository.js";

export class BookController {
  private bookService: BookService;

  constructor() {
    this.bookService = new BookService();
  }

  create = async (request: FastifyRequest<{ Body: UpsertBookData }>, reply: FastifyReply) => {
    const { book, created } = await this.bookService.upsertBook(request.body);
    return reply.status(created ? 201 : 200).send(book);
  };

  list = async (_request: FastifyRequest, reply: FastifyReply) => {
    const books = await this.bookService.getAllBooks();
    return reply.status(200).send(books);
  };

  getById = async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const book = await this.bookService.getBookById(request.params.id);
    return reply.status(200).send(book);
  };

  search = async (request: FastifyRequest<{ Querystring: { q?: string } }>, reply: FastifyReply) => {
    const books = await this.bookService.searchBooks(request.query.q ?? "");
    return reply.status(200).send(books);
  };
}

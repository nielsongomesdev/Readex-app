import type { FastifyRequest, FastifyReply } from "fastify";
import { UserService, type UpdateProfileInput } from "../services/user.service.js";

interface CreateUserBody {
  name: string;
  email: string;
  password: string;
}

interface LoginBody {
  email: string;
  password: string;
}

interface VerifyBody {
  email: string;
  code: string;
}

interface ChangePasswordBody {
  currentPassword: string;
  newPassword: string;
}

export class UserController {
  private userService: UserService;

  constructor() {
    this.userService = new UserService();
  }

  create = async (request: FastifyRequest<{ Body: CreateUserBody }>, reply: FastifyReply) => {
    const user = await this.userService.createUser(request.body);
    return reply.status(201).send(user);
  };

  verify = async (request: FastifyRequest<{ Body: VerifyBody }>, reply: FastifyReply) => {
    await this.userService.verifyUser(request.body.email, request.body.code);
    return reply.status(200).send({ message: "E-mail verificado com sucesso!" });
  };

  list = async (_request: FastifyRequest, reply: FastifyReply) => {
    const users = await this.userService.getAllUsers();
    return reply.status(200).send(users);
  };

  getPublic = async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const user = await this.userService.getPublicUser(request.params.id);
    return reply.status(200).send(user);
  };

  login = async (request: FastifyRequest<{ Body: LoginBody }>, reply: FastifyReply) => {
    const user = await this.userService.login(request.body.email, request.body.password);
    const token = await reply.jwtSign(
      { name: user.name, email: user.email },
      { sign: { sub: user.id, expiresIn: "7d" } }
    );

    return reply.status(200).send({
      user: { id: user.id, name: user.name, email: user.email },
      token,
    });
  };

  getDashboard = async (request: FastifyRequest, reply: FastifyReply) => {
    const data = await this.userService.getDashboard(request.user.sub);
    return reply.status(200).send(data);
  };

  getStats = async (request: FastifyRequest, reply: FastifyReply) => {
    const stats = await this.userService.getStats(request.user.sub);
    return reply.status(200).send(stats);
  };

  getProfile = async (request: FastifyRequest, reply: FastifyReply) => {
    const user = await this.userService.getUserProfile(request.user.sub);
    return reply.status(200).send(user);
  };

  updateProfile = async (request: FastifyRequest<{ Body: UpdateProfileInput }>, reply: FastifyReply) => {
    const user = await this.userService.updateProfile(request.user.sub, request.body);
    return reply.status(200).send(user);
  };

  changePassword = async (request: FastifyRequest<{ Body: ChangePasswordBody }>, reply: FastifyReply) => {
    await this.userService.changePassword(request.user.sub, request.body.currentPassword, request.body.newPassword);
    return reply.status(204).send();
  };

  deleteAccount = async (request: FastifyRequest, reply: FastifyReply) => {
    await this.userService.deleteAccount(request.user.sub);
    return reply.status(204).send();
  };
}

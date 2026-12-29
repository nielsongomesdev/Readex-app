import type { FastifyRequest, FastifyReply } from "fastify";
import { UserService, type UpdateProfileInput } from "../services/user.service.js";
import { signSession } from "../lib/session.js";

const AVATAR_CACHE_CONTROL = "public, max-age=86400";

interface CreateUserBody {
  name: string;
  email: string;
  password: string;
}

interface LoginBody {
  email: string;
  password: string;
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

  list = async (_request: FastifyRequest, reply: FastifyReply) => {
    const users = await this.userService.getAllUsers();
    return reply.status(200).send(users);
  };

  getPublic = async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const user = await this.userService.getPublicUser(request.params.id);
    return reply.status(200).send(user);
  };

  getAvatar = async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const image = await this.userService.getAvatarImage(request.params.id);
    return reply
      .header("Content-Type", image.contentType)
      .header("Cache-Control", AVATAR_CACHE_CONTROL)
      .header("Cross-Origin-Resource-Policy", "cross-origin")
      .send(image.bytes);
  };

  login = async (request: FastifyRequest<{ Body: LoginBody }>, reply: FastifyReply) => {
    const user = await this.userService.login(request.body.email, request.body.password);
    const token = await signSession(reply, user);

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
    const user = await this.userService.changePassword(
      request.user.sub,
      request.body.currentPassword,
      request.body.newPassword
    );
    return reply.status(200).send({ token: await signSession(reply, user) });
  };

  deleteAccount = async (request: FastifyRequest, reply: FastifyReply) => {
    await this.userService.deleteAccount(request.user.sub);
    return reply.status(204).send();
  };
}

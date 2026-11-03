import type { FastifyRequest, FastifyReply } from "fastify";
import { SocialService } from "../services/social.service.js";
import { UserService } from "../services/user.service.js";
import { GoogleAuthService } from "../services/google-auth.service.js";

interface SocialBody {
  access_token: string;
}

interface ForgotPasswordBody {
  email: string;
}

interface ResetPasswordBody {
  token: string;
  password: string;
}

export class AuthController {
  private socialService: SocialService;
  private userService: UserService;
  private googleAuthService: GoogleAuthService;

  constructor() {
    this.socialService = new SocialService();
    this.userService = new UserService();
    this.googleAuthService = new GoogleAuthService();
  }

  google = async (request: FastifyRequest<{ Body: SocialBody }>, reply: FastifyReply) => {
    const user = await this.googleAuthService.authenticate(request.body.access_token);

    const token = await reply.jwtSign(
      { name: user.name, email: user.email },
      { sign: { sub: user.id, expiresIn: "7d" } }
    );

    return reply.status(200).send({ user: { id: user.id, name: user.name, email: user.email }, token });
  };

  social = async (request: FastifyRequest<{ Body: SocialBody }>, reply: FastifyReply) => {
    const user = await this.socialService.handleSupabaseAccessToken(request.body.access_token);

    const token = await reply.jwtSign(
      { name: user.name, email: user.email },
      { sign: { sub: user.id, expiresIn: "7d" } }
    );

    return reply.status(200).send({ user: { id: user.id, name: user.name, email: user.email }, token });
  };

  forgotPassword = async (request: FastifyRequest<{ Body: ForgotPasswordBody }>, reply: FastifyReply) => {
    await this.userService.requestPasswordReset(request.body.email);
    return reply.status(200).send({
      message: "Se este e-mail estiver cadastrado, você receberá um link para redefinir a senha.",
    });
  };

  resetPassword = async (request: FastifyRequest<{ Body: ResetPasswordBody }>, reply: FastifyReply) => {
    await this.userService.resetPassword(request.body.token, request.body.password);
    return reply.status(200).send({ message: "Senha redefinida com sucesso. Faça login com a nova senha." });
  };
}

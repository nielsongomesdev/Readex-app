import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import type { UserRepository } from "../repositories/user.repository.js";

const BCRYPT_ROUNDS = 10;

interface VerifiedIdentity {
  email: string;
  name: string;
}

function unguessablePasswordHash(): Promise<string> {
  return bcrypt.hash(crypto.randomBytes(32).toString("hex"), BCRYPT_ROUNDS);
}

export async function findOrCreateVerifiedUser(userRepository: UserRepository, identity: VerifiedIdentity) {
  const existing = await userRepository.findByEmail(identity.email);
  if (!existing) {
    return userRepository.create({
      name: identity.name,
      email: identity.email,
      password: await unguessablePasswordHash(),
      isVerified: true,
    });
  }
  if (existing.isVerified) return existing;
  return userRepository.claimUnverifiedAccount(existing.id, await unguessablePasswordHash());
}

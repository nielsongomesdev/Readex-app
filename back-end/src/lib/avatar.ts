const INLINE_AVATAR = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;
const VERSION_RADIX = 36;

export interface AvatarOwner {
  id: string;
  avatarUrl: string | null;
  updatedAt: Date;
}

export interface AvatarImage {
  contentType: string;
  bytes: Buffer;
}

export function avatarReference(owner: AvatarOwner): string | null {
  if (!owner.avatarUrl || !INLINE_AVATAR.test(owner.avatarUrl)) return owner.avatarUrl;
  const version = owner.updatedAt.getTime().toString(VERSION_RADIX);
  return `/users/${owner.id}/avatar?v=${version}`;
}

export function withAvatarReference<T extends AvatarOwner>(owner: T): Omit<T, "updatedAt"> {
  const { updatedAt: _updatedAt, ...publicFields } = owner;
  return { ...publicFields, avatarUrl: avatarReference(owner) };
}

export function decodeInlineAvatar(avatarUrl: string | null): AvatarImage | null {
  const match = avatarUrl ? INLINE_AVATAR.exec(avatarUrl) : null;
  if (!match?.[1] || !match[2]) return null;
  return { contentType: match[1], bytes: Buffer.from(match[2], "base64") };
}

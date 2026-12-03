import type { User } from "firebase/auth";
import { getBlob, ref, updateMetadata, uploadBytes } from "firebase/storage";
import { storage } from "./client";

export type PhotoVisibility = "everyone" | "nobody";

export async function uploadProfileAvatar(user: User, file: File, visibility: PhotoVisibility): Promise<string> {
  if (!storage) throw new Error("Firebase Storage не настроен.");
  if (!user.emailVerified) throw new Error("Сначала подтвердите email.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Выберите изображение JPG, PNG или WebP.");
  }
  if (file.size > 5 * 1024 * 1024) throw new Error("Размер изображения не должен превышать 5 МБ.");
  const avatarRef = ref(storage, `avatars/${user.uid}/profile`);
  await uploadBytes(avatarRef, file, {
    contentType: file.type,
    customMetadata: { visibility },
  });
  return avatarRef.fullPath;
}

export async function loadProfileAvatar(path: string): Promise<Blob> {
  if (!storage) throw new Error("Firebase Storage не настроен.");
  return getBlob(ref(storage, path));
}

export async function updateProfileAvatarVisibility(user: User, path: string, visibility: PhotoVisibility): Promise<void> {
  if (!storage || !path.startsWith(`avatars/${user.uid}/`)) return;
  await updateMetadata(ref(storage, path), { customMetadata: { visibility } });
}

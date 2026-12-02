import { FirebaseError } from "firebase/app";
import type { User } from "firebase/auth";
import { doc, getDoc, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { db } from "./client";

export class UsernameTakenError extends Error {
  constructor() {
    super("Этот никнейм уже занят.");
    this.name = "UsernameTakenError";
  }
}

function generateCentroId() {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const suffix = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return "CTR-" + suffix;
}

export async function createCentroProfile(
  user: User,
  input: { displayName: string; username: string },
) {
  if (!db) throw new Error("Firebase is not configured.");
  if (!user.email) throw new Error("Для аккаунта нужен email.");
  const email = user.email;
  const username = input.username.trim().toLowerCase();
  const usernameRef = doc(db, "usernames", username);
  const privateRef = doc(db, "users_private", user.uid);

  if ((await getDoc(usernameRef)).exists()) throw new UsernameTakenError();

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const centroId = generateCentroId();
    const centroIdRef = doc(db, "centroIds", centroId);
    const publicRef = doc(db, "users_public", centroId);
    const batch = writeBatch(db);

    batch.set(centroIdRef, {
      uid: user.uid,
      createdAt: serverTimestamp(),
    });
    batch.set(usernameRef, {
      centroId,
      createdAt: serverTimestamp(),
    });
    batch.set(publicRef, {
      centroId,
      username,
      displayName: input.displayName.trim(),
      bio: "",
      photoUrl: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(privateRef, {
      uid: user.uid,
      centroId,
      email,
      emailVerified: user.emailVerified,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      return centroId;
    } catch (error) {
      if (error instanceof FirebaseError && error.code === "permission-denied") {
        const nameConflict = await getDoc(usernameRef).catch(() => null);
        if (nameConflict?.exists()) throw new UsernameTakenError();
        continue;
      }
      throw error;
    }
  }

  throw new Error("Не получилось назначить CENTRO ID. Повторите регистрацию.");
}

export async function markPrivateEmailVerified(user: User) {
  if (!db || !user.email || !user.emailVerified) return;
  await updateDoc(doc(db, "users_private", user.uid), {
    email: user.email,
    emailVerified: true,
    updatedAt: serverTimestamp(),
  });
}

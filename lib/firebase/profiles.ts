import type { User } from "firebase/auth";
import { doc, runTransaction, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "./client";

export class UsernameTakenError extends Error {
  constructor() {
    super("Этот никнейм уже занят.");
    this.name = "UsernameTakenError";
  }
}

class CentroIdCollisionError extends Error {}

function generateCentroId() {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const suffix = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return "CTR-" + suffix;
}

export async function createCentroProfile(user: User, input: { displayName: string; username: string }) {
  if (!db) throw new Error("Firebase is not configured.");
  if (!user.email) throw new Error("Для аккаунта нужен email.");
  const email = user.email;

  const publicRef = doc(db, "users_public", user.uid);
  const privateRef = doc(db, "users_private", user.uid);
  const username = input.username.trim().toLowerCase();
  const usernameRef = doc(db, "usernames", username);

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const centroId = generateCentroId();
    const centroIdRef = doc(db, "centroIds", centroId);

    try {
      return await runTransaction(db, async (transaction) => {
        const centroIdSnapshot = await transaction.get(centroIdRef);
        const usernameSnapshot = await transaction.get(usernameRef);
        const profileSnapshot = await transaction.get(publicRef);

        if (profileSnapshot.exists()) return profileSnapshot.data().centroId as string;
        if (usernameSnapshot.exists()) throw new UsernameTakenError();
        if (centroIdSnapshot.exists()) throw new CentroIdCollisionError();

        transaction.set(centroIdRef, { uid: user.uid, createdAt: serverTimestamp() });
        transaction.set(usernameRef, { uid: user.uid, createdAt: serverTimestamp() });
        transaction.set(publicRef, {
          uid: user.uid,
          centroId,
          username,
          displayName: input.displayName.trim(),
          bio: "",
          photoUrl: "",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        transaction.set(privateRef, {
          uid: user.uid,
          email,
          emailVerified: user.emailVerified,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        return centroId;
      });
    } catch (error) {
      if (error instanceof CentroIdCollisionError) continue;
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

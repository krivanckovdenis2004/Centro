import { FirebaseError } from "firebase/app";
import type { User } from "firebase/auth";
import {
  collection, doc, getCountFromServer, getDoc, limit, onSnapshot, orderBy, query,
  runTransaction, serverTimestamp, updateDoc, where, writeBatch,
  type Timestamp, type Unsubscribe,
} from "firebase/firestore";
import { db } from "./client";

export class UsernameTakenError extends Error {
  constructor() {
    super("Этот никнейм уже занят.");
    this.name = "UsernameTakenError";
  }
}

export type CentroProfile = {
  centroId: string;
  username: string;
  displayName: string;
  bio: string;
  photoUrl: string;
  createdAt: Timestamp | null;
};

export type AppearancePreference = "system" | "light" | "dark";

export function generateCentroId() {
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

    batch.set(centroIdRef, { uid: user.uid, createdAt: serverTimestamp() });
    batch.set(usernameRef, { centroId, createdAt: serverTimestamp() });
    batch.set(publicRef, {
      centroId, username, displayName: input.displayName.trim(), bio: "", photoUrl: "",
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    batch.set(privateRef, {
      uid: user.uid, centroId, email, emailVerified: user.emailVerified,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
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
    email: user.email, emailVerified: true, updatedAt: serverTimestamp(),
  });
}

export async function getCentroProfile(user: User): Promise<CentroProfile> {
  if (!db) throw new Error("Firebase не настроен.");
  if (!user.emailVerified) throw new Error("Сначала подтвердите email.");
  const privateSnapshot = await getDoc(doc(db, "users_private", user.uid));
  const centroId = privateSnapshot.data()?.centroId as string | undefined;
  if (!privateSnapshot.exists() || !centroId) throw new Error("Профиль CENTRO не найден.");
  const publicSnapshot = await getDoc(doc(db, "users_public", centroId));
  const data = publicSnapshot.data();
  if (!publicSnapshot.exists() || !data) throw new Error("Публичный профиль не найден.");
  return {
    centroId, username: data.username as string, displayName: data.displayName as string,
    bio: data.bio as string, photoUrl: data.photoUrl as string,
    createdAt: (data.createdAt as Timestamp | undefined) ?? null,
  };
}

export async function updateCentroProfile(
  user: User,
  input: { username: string; displayName: string; bio: string; photoUrl: string },
): Promise<void> {
  if (!db) throw new Error("Firebase не настроен.");
  if (!user.emailVerified) throw new Error("Сначала подтвердите email.");
  const username = input.username.trim().toLowerCase();
  const displayName = input.displayName.trim();
  const bio = input.bio.trim();
  const photoUrl = input.photoUrl.trim();
  if (!/^[a-z0-9_]{3,24}$/.test(username)) throw new Error("Ник: 3–24 символа, латинские буквы, цифры и _.");
  if (displayName.length < 1 || displayName.length > 50) throw new Error("Имя должно быть длиной от 1 до 50 символов.");
  if (bio.length > 160) throw new Error("Описание может содержать не более 160 символов.");
  if (photoUrl.length > 2048 || (photoUrl && !/^https?:\/\//i.test(photoUrl))) {
    throw new Error("Ссылка на фото должна начинаться с https:// или http://.");
  }

  await runTransaction(db, async (transaction) => {
    const privateRef = doc(db!, "users_private", user.uid);
    const privateSnapshot = await transaction.get(privateRef);
    const centroId = privateSnapshot.data()?.centroId as string | undefined;
    if (!privateSnapshot.exists() || !centroId) throw new Error("Профиль CENTRO не найден.");

    const profileRef = doc(db!, "users_public", centroId);
    const currentProfile = await transaction.get(profileRef);
    if (!currentProfile.exists()) throw new Error("Публичный профиль не найден.");
    const oldUsername = currentProfile.data().username as string;
    const oldUsernameRef = doc(db!, "usernames", oldUsername);
    const newUsernameRef = doc(db!, "usernames", username);
    const usernameChanged = username !== oldUsername;
    const usernameSnapshots = usernameChanged
      ? await Promise.all([transaction.get(oldUsernameRef), transaction.get(newUsernameRef)])
      : [];

    if (usernameChanged && usernameSnapshots[1].exists()) throw new UsernameTakenError();

    transaction.update(profileRef, {
      username, displayName, bio, photoUrl, updatedAt: serverTimestamp(),
    });
    if (usernameChanged) {
      transaction.delete(oldUsernameRef);
      transaction.set(newUsernameRef, { centroId, createdAt: serverTimestamp() });
    }
  });
}

export async function getAppearancePreference(user: User): Promise<AppearancePreference> {
  if (!db) return "system";
  const snapshot = await getDoc(doc(db, "users_private", user.uid, "preferences", "app"));
  const value = snapshot.data()?.appearance;
  return value === "light" || value === "dark" ? value : "system";
}

export async function saveAppearancePreference(user: User, appearance: AppearancePreference): Promise<void> {
  if (!db) throw new Error("Firebase не настроен.");
  const ref = doc(db, "users_private", user.uid, "preferences", "app");
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (snapshot.exists()) {
      transaction.update(ref, { appearance, updatedAt: serverTimestamp() });
    } else {
      transaction.set(ref, {
        appearance, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
    }
  });
}

export function subscribeToCentroPosts(
  centroId: string, onPosts: (posts: Array<{id:string;text:string;createdAt:Timestamp|null;likesCount:number;commentsCount:number}>)=>void,
  onError: (error: unknown) => void,
): Unsubscribe {
  if (!db) throw new Error("Firebase не настроен.");
  const postsQuery = query(
    collection(db, "posts"), where("authorCentroId", "==", centroId),
    orderBy("createdAt", "desc"), limit(50),
  );
  return onSnapshot(postsQuery, (snapshot) => onPosts(snapshot.docs.map((post) => {
    const data = post.data();
    return {
      id: post.id, text: data.text as string,
      createdAt: (data.createdAt as Timestamp | undefined) ?? null,
      likesCount: data.likesCount as number, commentsCount: data.commentsCount as number,
    };
  })), onError);
}

export async function countCentroPosts(user: User, centroId: string): Promise<number> {
  if (!db) return 0;
  const privateSnapshot = await getDoc(doc(db, "users_private", user.uid));
  if (privateSnapshot.data()?.centroId !== centroId) throw new Error("Недостаточно прав.");
  const result = await getCountFromServer(query(collection(db, "posts"), where("authorCentroId", "==", centroId)));
  return result.data().count;
}

import { FirebaseError } from "firebase/app";
import type { User } from "firebase/auth";
import {
  doc, getDoc, runTransaction, serverTimestamp, updateDoc, writeBatch,
  type Timestamp,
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
  photoData: string;
  birthday: string;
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
      uid: user.uid, centroId, email, emailVerified: user.emailVerified, birthday: "",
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
  const privateData = privateSnapshot.data();
  const centroId = privateData?.centroId as string | undefined;
  if (!privateSnapshot.exists() || !centroId) throw new Error("Профиль CENTRO не найден.");
  const publicSnapshot = await getDoc(doc(db, "users_public", centroId));
  const data = publicSnapshot.data();
  if (!publicSnapshot.exists() || !data) throw new Error("Публичный профиль не найден.");
  const avatarSnapshot = await getDoc(doc(db, "profile_avatars", centroId));
  return {
    centroId, username: data.username as string, displayName: data.displayName as string,
    bio: data.bio as string, photoUrl: data.photoUrl as string,
    photoData: (avatarSnapshot.data()?.data as string | undefined) ?? "",
    birthday: (privateData?.birthday as string | undefined) ?? "",
    createdAt: (data.createdAt as Timestamp | undefined) ?? null,
  };
}

export async function updateCentroProfile(
  user: User,
  input: { username: string; displayName: string; bio: string; photoUrl: string; photoData: string; birthday: string },
): Promise<void> {
  if (!db) throw new Error("Firebase не настроен.");
  if (!user.emailVerified) throw new Error("Сначала подтвердите email.");
  const username = input.username.trim().toLowerCase();
  const displayName = input.displayName.trim();
  const bio = input.bio.trim();
  const photoUrl = input.photoUrl.trim();
  const photoData = input.photoData.trim();
  const birthday = input.birthday.trim();
  if (!/^[a-z0-9_]{3,24}$/.test(username)) throw new Error("Ник: 3–24 символа, латинские буквы, цифры и _.");
  if (displayName.length < 1 || displayName.length > 50) throw new Error("Имя должно быть длиной от 1 до 50 символов.");
  if (bio.length > 200) throw new Error("Описание может содержать не более 200 символов.");
  if (birthday) {
    const parsedBirthday = new Date(`${birthday}T00:00:00.000Z`);
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(birthday) || Number.isNaN(parsedBirthday.getTime()) || parsedBirthday.toISOString().slice(0, 10) !== birthday || birthday > new Date().toISOString().slice(0, 10)) {
      throw new Error("Укажите корректную дату рождения.");
    }
  }
  if (photoData.length > 440_000) throw new Error("Сожмите фотографию и попробуйте ещё раз.");
  if (photoData && !photoData.startsWith("data:image/jpeg;base64,")) throw new Error("Не удалось подготовить фотографию.");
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
    const avatarRef = doc(db!, "profile_avatars", centroId);
    const avatarSnapshot = await transaction.get(avatarRef);
    const oldUsername = currentProfile.data().username as string;
    const oldUsernameRef = doc(db!, "usernames", oldUsername);
    const newUsernameRef = doc(db!, "usernames", username);
    const usernameChanged = username !== oldUsername;
    const newUsernameSnapshot = usernameChanged ? await transaction.get(newUsernameRef) : null;

    if (newUsernameSnapshot?.exists()) throw new UsernameTakenError();

    transaction.update(profileRef, {
      username, displayName, bio, photoUrl, updatedAt: serverTimestamp(),
    });
    transaction.update(privateRef, { birthday, updatedAt: serverTimestamp() });
    transaction.set(avatarRef, {
      data: photoData,
      createdAt: avatarSnapshot.data()?.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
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


export type PrivacyPreferences = {
  onlineVisibility: "everyone" | "nobody";
  lastSeenVisibility: "everyone" | "nobody";
  profilePhotoVisibility: "everyone" | "nobody";
  autoDeleteMessagesDays: 0 | 1 | 7 | 30;
  blockedUsernames: string[];
};

export const defaultPrivacyPreferences: PrivacyPreferences = {
  onlineVisibility: "nobody",
  lastSeenVisibility: "nobody",
  profilePhotoVisibility: "everyone",
  autoDeleteMessagesDays: 0,
  blockedUsernames: [],
};

export async function getPrivacyPreferences(user: User): Promise<PrivacyPreferences> {
  if (!db) return defaultPrivacyPreferences;
  const snapshot = await getDoc(doc(db, "users_private", user.uid, "preferences", "privacy"));
  const value = snapshot.data();
  if (!value) return defaultPrivacyPreferences;
  return {
    onlineVisibility: value.onlineVisibility === "everyone" ? "everyone" : "nobody",
    lastSeenVisibility: value.lastSeenVisibility === "everyone" ? "everyone" : "nobody",
    profilePhotoVisibility: value.profilePhotoVisibility === "nobody" ? "nobody" : "everyone",
    autoDeleteMessagesDays: [1, 7, 30].includes(value.autoDeleteMessagesDays) ? value.autoDeleteMessagesDays : 0,
    blockedUsernames: Array.isArray(value.blockedUsernames) ? value.blockedUsernames.filter((name): name is string => typeof name === "string") : [],
  };
}

export async function savePrivacyPreferences(user: User, preferences: PrivacyPreferences): Promise<void> {
  if (!db) throw new Error("Firebase не настроен.");
  if (!user.emailVerified) throw new Error("Сначала подтвердите email.");
  const ref = doc(db, "users_private", user.uid, "preferences", "privacy");
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    transaction.set(ref, {
      ...preferences,
      createdAt: snapshot.data()?.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function blockUsername(user: User, rawUsername: string): Promise<string[]> {
  if (!db) throw new Error("Firebase не настроен.");
  const username = rawUsername.trim().replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9_]{3,24}$/.test(username)) throw new Error("Введите никнейм длиной от 3 до 24 символов.");
  const privateRef = doc(db, "users_private", user.uid);
  const usernameRef = doc(db, "usernames", username);
  const prefsRef = doc(db, "users_private", user.uid, "preferences", "privacy");
  return runTransaction(db, async (transaction) => {
    const [privateSnapshot, usernameSnapshot, prefsSnapshot] = await Promise.all([
      transaction.get(privateRef), transaction.get(usernameRef), transaction.get(prefsRef),
    ]);
    if (!usernameSnapshot.exists()) throw new Error("Пользователь с таким никнеймом не найден.");
    if (usernameSnapshot.data().centroId === privateSnapshot.data()?.centroId) throw new Error("Нельзя добавить себя в чёрный список.");
    const current = Array.isArray(prefsSnapshot.data()?.blockedUsernames) ? prefsSnapshot.data()!.blockedUsernames as string[] : [];
    const blockedUsernames = Array.from(new Set([...current, username])).slice(0, 100);
    const defaults = prefsSnapshot.data() ?? {
      ...defaultPrivacyPreferences, createdAt: serverTimestamp(),
    };
    transaction.set(prefsRef, { ...defaults, blockedUsernames, updatedAt: serverTimestamp() });
    return blockedUsernames;
  });
}

export async function unblockUsername(user: User, username: string): Promise<string[]> {
  const preferences = await getPrivacyPreferences(user);
  const blockedUsernames = preferences.blockedUsernames.filter((name) => name !== username);
  await savePrivacyPreferences(user, { ...preferences, blockedUsernames });
  return blockedUsernames;
}

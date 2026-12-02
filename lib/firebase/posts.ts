import type { User } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./client";

export type PostAuthor = {
  centroId: string;
  username: string;
  displayName: string;
  photoUrl: string;
};

export type CentroPost = {
  id: string;
  authorCentroId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorPhotoUrl: string;
  text: string;
  createdAt: Timestamp | null;
  likesCount: number;
  commentsCount: number;
};

export async function getPostAuthor(user: User): Promise<PostAuthor> {
  if (!db) throw new Error("Firebase не настроен.");
  if (!user.emailVerified) throw new Error("Сначала подтвердите email.");

  const privateSnapshot = await getDoc(doc(db, "users_private", user.uid));
  const centroId = privateSnapshot.data()?.centroId as string | undefined;
  if (!privateSnapshot.exists() || !centroId) throw new Error("Профиль CENTRO не найден.");

  const publicSnapshot = await getDoc(doc(db, "users_public", centroId));
  const profile = publicSnapshot.data();
  if (!publicSnapshot.exists() || !profile) throw new Error("Публичный профиль не найден.");

  return {
    centroId,
    username: profile.username as string,
    displayName: profile.displayName as string,
    photoUrl: profile.photoUrl as string,
  };
}

export async function createPost(user: User, content: string): Promise<void> {
  if (!db) throw new Error("Firebase не настроен.");
  const text = content.trim();
  if (text.length < 1 || text.length > 1000) throw new Error("Текст публикации должен быть длиной от 1 до 1000 символов.");

  const author = await getPostAuthor(user);
  await addDoc(collection(db, "posts"), {
    authorCentroId: author.centroId,
    authorUsername: author.username,
    authorDisplayName: author.displayName,
    authorPhotoUrl: author.photoUrl,
    text,
    createdAt: serverTimestamp(),
    likesCount: 0,
    commentsCount: 0,
  });
}

export function subscribeToPosts(
  onPosts: (posts: CentroPost[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  if (!db) throw new Error("Firebase не настроен.");
  const postsQuery = query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(50));
  return onSnapshot(
    postsQuery,
    (snapshot) => onPosts(snapshot.docs.map((post) => {
      const data = post.data();
      return {
        id: post.id,
        authorCentroId: data.authorCentroId as string,
        authorUsername: data.authorUsername as string,
        authorDisplayName: data.authorDisplayName as string,
        authorPhotoUrl: data.authorPhotoUrl as string,
        text: data.text as string,
        createdAt: (data.createdAt as Timestamp | undefined) ?? null,
        likesCount: data.likesCount as number,
        commentsCount: data.commentsCount as number,
      };
    })),
    onError,
  );
}

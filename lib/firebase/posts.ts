import type { User } from "firebase/auth";
import {
  addDoc, collection, doc, getDoc, increment, limit, onSnapshot, orderBy,
  query, runTransaction, serverTimestamp, type Timestamp, type Unsubscribe, writeBatch,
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

export type CentroComment = {
  id: string;
  authorCentroId: string;
  authorUsername: string;
  authorDisplayName: string;
  text: string;
  createdAt: Timestamp | null;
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
    centroId, username: profile.username as string, displayName: profile.displayName as string,
    photoUrl: profile.photoUrl as string,
  };
}

export async function createPost(user: User, content: string): Promise<void> {
  if (!db) throw new Error("Firebase не настроен.");
  const text = content.trim();
  if (text.length < 1 || text.length > 1000) throw new Error("Текст публикации должен быть длиной от 1 до 1000 символов.");
  const author = await getPostAuthor(user);
  await addDoc(collection(db, "posts"), {
    authorCentroId: author.centroId, authorUsername: author.username,
    authorDisplayName: author.displayName, authorPhotoUrl: author.photoUrl,
    text, createdAt: serverTimestamp(), likesCount: 0, commentsCount: 0,
  });
}

export function subscribeToPosts(onPosts: (posts: CentroPost[]) => void, onError: (error: unknown) => void): Unsubscribe {
  if (!db) throw new Error("Firebase не настроен.");
  const postsQuery = query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(50));
  return onSnapshot(postsQuery, (snapshot) => onPosts(snapshot.docs.map((post) => {
    const data = post.data();
    return {
      id: post.id, authorCentroId: data.authorCentroId as string,
      authorUsername: data.authorUsername as string, authorDisplayName: data.authorDisplayName as string,
      authorPhotoUrl: data.authorPhotoUrl as string, text: data.text as string,
      createdAt: (data.createdAt as Timestamp | undefined) ?? null,
      likesCount: data.likesCount as number, commentsCount: data.commentsCount as number,
    };
  })), onError);
}

export function subscribeToPostLike(
  postId: string, centroId: string, onLiked: (liked: boolean) => void, onError: (error: unknown) => void,
): Unsubscribe {
  if (!db) throw new Error("Firebase не настроен.");
  return onSnapshot(doc(db, "posts", postId, "likes", centroId), (snapshot) => onLiked(snapshot.exists()), onError);
}

export async function togglePostLike(user: User, author: PostAuthor, postId: string, currentlyLiked: boolean): Promise<boolean> {
  if (!db) throw new Error("Firebase не настроен.");
  if (!user.emailVerified) throw new Error("Сначала подтвердите email.");
  const postRef = doc(db, "posts", postId);
  const likeRef = doc(db, "posts", postId, "likes", author.centroId);
  return runTransaction(db, async (transaction) => {
    const [postSnapshot, likeSnapshot] = await Promise.all([transaction.get(postRef), transaction.get(likeRef)]);
    if (!postSnapshot.exists()) throw new Error("Публикация больше недоступна.");
    const shouldLike = !currentlyLiked;
    if (shouldLike && !likeSnapshot.exists()) {
      transaction.set(likeRef, { authorCentroId: author.centroId, createdAt: serverTimestamp() });
      transaction.update(postRef, { likesCount: increment(1) });
      return true;
    }
    if (!shouldLike && likeSnapshot.exists()) {
      transaction.delete(likeRef);
      transaction.update(postRef, { likesCount: increment(-1) });
      return false;
    }
    return likeSnapshot.exists();
  });
}

export function subscribeToComments(
  postId: string, onComments: (comments: CentroComment[]) => void, onError: (error: unknown) => void,
): Unsubscribe {
  if (!db) throw new Error("Firebase не настроен.");
  const commentsQuery = query(collection(db, "posts", postId, "comments"), orderBy("createdAt", "asc"), limit(100));
  return onSnapshot(commentsQuery, (snapshot) => onComments(snapshot.docs.map((comment) => {
    const data = comment.data();
    return {
      id: comment.id, authorCentroId: data.authorCentroId as string,
      authorUsername: data.authorUsername as string, authorDisplayName: data.authorDisplayName as string,
      text: data.text as string, createdAt: (data.createdAt as Timestamp | undefined) ?? null,
    };
  })), onError);
}

export async function createComment(user: User, postId: string, content: string): Promise<void> {
  if (!db) throw new Error("Firebase не настроен.");
  if (!user.emailVerified) throw new Error("Сначала подтвердите email.");
  const text = content.trim();
  if (text.length < 1 || text.length > 1000) throw new Error("Комментарий должен быть длиной от 1 до 1000 символов.");
  const author = await getPostAuthor(user);
  const postRef = doc(db, "posts", postId);
  const commentRef = doc(collection(db, "posts", postId, "comments"));
  const batch = writeBatch(db);
  batch.set(commentRef, {
    authorCentroId: author.centroId, authorUsername: author.username,
    authorDisplayName: author.displayName, text, createdAt: serverTimestamp(),
  });
  batch.update(postRef, { commentsCount: increment(1), lastCommentId: commentRef.id });
  await batch.commit();
}

import type { User } from "firebase/auth";
import { collection, limit, onSnapshot, orderBy, query, where, type Timestamp, type Unsubscribe } from "firebase/firestore";
import { db } from "./client";

export type CentroPostSummary = {
  id: string;
  text: string;
  createdAt: Timestamp | null;
  likesCount: number;
  commentsCount: number;
};

export function subscribeToOwnPosts(
  user: User,
  centroId: string,
  onPosts: (posts: CentroPostSummary[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  if (!db) throw new Error("Firebase не настроен.");
  if (!user.emailVerified) throw new Error("Сначала подтвердите email.");
  const postsQuery = query(
    collection(db, "posts"),
    where("authorCentroId", "==", centroId),
    orderBy("createdAt", "desc"),
    limit(50),
  );
  return onSnapshot(postsQuery, (snapshot) => {
    onPosts(snapshot.docs.map((post) => {
      const data = post.data();
      return {
        id: post.id,
        text: data.text as string,
        createdAt: (data.createdAt as Timestamp | undefined) ?? null,
        likesCount: data.likesCount as number,
        commentsCount: data.commentsCount as number,
      };
    }));
  }, onError);
}

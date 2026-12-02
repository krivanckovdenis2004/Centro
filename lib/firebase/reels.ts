import { collection, limit, onSnapshot, orderBy, query, where, type Timestamp, type Unsubscribe } from "firebase/firestore";
import { db } from "./client";

export type CentroReel = {
  id: string;
  caption: string;
  thumbnailUrl: string;
  createdAt: Timestamp | null;
  viewsCount: number;
  likesCount: number;
  commentsCount: number;
};

export function subscribeToCentroReels(
  centroId: string,
  onReels: (reels: CentroReel[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  if (!db) throw new Error("Firebase не настроен.");
  const reelsQuery = query(
    collection(db, "reels"),
    where("authorCentroId", "==", centroId),
    orderBy("createdAt", "desc"),
    limit(50),
  );
  return onSnapshot(reelsQuery, (snapshot) => onReels(snapshot.docs.map((reel) => {
    const data = reel.data();
    return {
      id: reel.id,
      caption: data.caption as string,
      thumbnailUrl: data.thumbnailUrl as string,
      createdAt: (data.createdAt as Timestamp | undefined) ?? null,
      viewsCount: data.viewsCount as number,
      likesCount: data.likesCount as number,
      commentsCount: data.commentsCount as number,
    };
  })), onError);
}

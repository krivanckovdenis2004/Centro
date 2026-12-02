"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import type { Timestamp } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { auth } from "@/lib/firebase/client";
import {
  countCentroPosts, getCentroProfile, subscribeToCentroPosts, updateCentroProfile,
  type CentroProfile,
} from "@/lib/firebase/profiles";
import { subscribeToCentroReels, type CentroReel } from "@/lib/firebase/reels";

type ProfilePost = {
  id: string;
  text: string;
  createdAt: Timestamp | null;
  likesCount: number;
  commentsCount: number;
};
type ProfileTab = "posts" | "reels";

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "?";
}
function timeLabel(value: Timestamp | null) {
  if (!value) return "только что";
  return value.toDate().toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}
function errorLabel(error: unknown) {
  if (error && typeof error === "object" && "code" in error && (error as {code?:string}).code === "permission-denied") {
    return "Проверьте вход и подтверждение email.";
  }
  return error instanceof Error ? error.message : "Не удалось загрузить данные. Попробуйте ещё раз.";
}

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<CentroProfile | null>(null);
  const [posts, setPosts] = useState<ProfilePost[]>([]);
  const [postCount, setPostCount] = useState(0);
  const [reels, setReels] = useState<CentroReel[]>([]);
  const [tab, setTab] = useState<ProfileTab>("posts");
  const [loading, setLoading] = useState(true);
  const [postsLoading, setPostsLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      setLoading(false);
      return;
    }
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "reels") setTab("reels");
  }, []);

  useEffect(() => {
    if (!profile) return;
    setUsername(profile.username);
    setDisplayName(profile.displayName);
    setBio(profile.bio);
    setPhotoUrl(profile.photoUrl);
  }, [profile]);

  useEffect(() => {
    if (!authReady) return;
    if (!user?.emailVerified) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    getCentroProfile(user)
      .then((data) => {
        if (!active) return;
        setProfile(data);
        void countCentroPosts(user, data.centroId).then((count) => {
          if (active) setPostCount(count);
        }).catch((countError) => { if (active) setError(errorLabel(countError)); });
        setLoading(false);
      })
      .catch((loadError) => {
        if (active) {
          setError(errorLabel(loadError));
          setLoading(false);
        }
      });
    return () => { active = false; };
  }, [authReady, user]);

  useEffect(() => {
    if (!profile || !user?.emailVerified) return;
    setPostsLoading(true);
    return subscribeToCentroPosts(
      profile.centroId,
      (nextPosts) => { setPosts(nextPosts); setPostsLoading(false); },
      (subscriptionError) => { setError(errorLabel(subscriptionError)); setPostsLoading(false); },
    );
  }, [profile, user]);

  useEffect(() => {
    if (!profile) return;
    return subscribeToCentroReels(
      profile.centroId,
      setReels,
      (subscriptionError) => setError(errorLabel(subscriptionError)),
    );
  }, [profile]);

  const totalViews = useMemo(() => reels.reduce((total, reel) => total + (reel.viewsCount || 0), 0), [reels]);
  const totalLikes = useMemo(() => reels.reduce((total, reel) => total + (reel.likesCount || 0), 0), [reels]);
  const totalComments = useMemo(() => reels.reduce((total, reel) => total + (reel.commentsCount || 0), 0), [reels]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await updateCentroProfile(user, { username, displayName, bio, photoUrl });
      const freshProfile = await getCentroProfile(user);
      setProfile(freshProfile);
      setEditing(false);
      setNotice("Профиль обновлён.");
    } catch (saveError) {
      setError(errorLabel(saveError));
    } finally {
      setSaving(false);
    }
  }

  if (!authReady || loading) {
    return <main className="workspace-page"><div className="workspace-loading">Загружаем профиль…</div></main>;
  }
  if (!user?.emailVerified) {
    return (
      <main className="workspace-page">
        <section className="workspace-card auth-required">
          <a className="brand" href="/"><span className="brand-mark">C</span><span>CENTRO</span></a>
          <h1>Профиль</h1>
          <p>Войдите и подтвердите email, чтобы открыть свой профиль.</p>
          <a className="publish-button" href="/auth">Войти в CENTRO</a>
        </section>
      </main>
    );
  }

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <a className="brand" href="/"><span className="brand-mark">C</span><span>CENTRO</span></a>
        <div className="workspace-header-actions">
          <a className="workspace-link" href="/">Лента</a>
          <a className="workspace-link" href="/settings">Настройки</a>
        </div>
      </header>
      <div className="workspace-content">
        <div className="workspace-title-row">
          <div><p className="eyebrow">ВАШЕ ПРОСТРАНСТВО</p><h1>Мой профиль</h1></div>
          <button className="publish-button" onClick={() => { setEditing((value) => !value); setError(""); setNotice(""); }}>
            {editing ? "Закрыть редактирование" : "Редактировать профиль"}
          </button>
        </div>

        {error && <p className="workspace-error" role="alert">{error}</p>}
        {notice && <p className="workspace-notice" role="status">{notice}</p>}

        <section className="profile-hero workspace-card">
          {profile?.photoUrl
            ? <img className="profile-large-avatar" src={profile.photoUrl} alt="" />
            : <div className="profile-large-avatar profile-avatar-placeholder">{initials(profile?.displayName ?? user.displayName ?? "CENTRO")}</div>}
          <div className="profile-identity">
            <h2>{profile?.displayName ?? "Профиль CENTRO"}</h2>
            <p className="profile-handle">@{profile?.username ?? "—"}</p>
            <p className="profile-bio">{profile?.bio || "Добавьте короткое описание о себе."}</p>
            <p className="profile-id">CENTRO ID <strong>{profile?.centroId ?? "—"}</strong></p>
          </div>
          <div className="profile-hero-actions">
            <a className="quiet-button" href="/settings">Открыть настройки</a>
          </div>
        </section>

        {editing && profile && (
          <form className="workspace-card profile-edit-form" onSubmit={saveProfile}>
            <div className="workspace-section-heading"><div><h2>Редактирование профиля</h2><p>Эти сведения видны другим пользователям CENTRO.</p></div></div>
            <div className="profile-fields">
              <label>Имя
                <input required minLength={1} maxLength={50} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
              </label>
              <label>Никнейм
                <div className="username-input"><span>@</span><input required minLength={3} maxLength={24} pattern="[a-z0-9_]{3,24}" value={username} onChange={(event) => setUsername(event.target.value.toLowerCase())} /></div>
                <small>3–24 символа: латинские буквы, цифры и подчёркивание.</small>
              </label>
              <label>О себе
                <textarea maxLength={160} rows={3} value={bio} onChange={(event) => setBio(event.target.value)} placeholder="Пара слов о себе" />
                <small>{bio.length}/160</small>
              </label>
              <label>Ссылка на фото профиля
                <input type="url" maxLength={2048} value={photoUrl} onChange={(event) => setPhotoUrl(event.target.value)} placeholder="https://…" />
                <small>Загрузку фотографии добавим отдельным шагом.</small>
              </label>
            </div>
            <div className="profile-edit-actions">
              <button type="button" className="quiet-button" onClick={() => setEditing(false)}>Отмена</button>
              <button className="publish-button" type="submit" disabled={saving}>{saving ? "Сохраняем…" : "Сохранить изменения"}</button>
            </div>
          </form>
        )}

        <section className="profile-stats">
          <div className="workspace-card profile-stat"><strong>{postCount}</strong><span>Публикации</span></div>
          <div className="workspace-card profile-stat"><strong>{reels.length}</strong><span>Reels в последних 50</span></div>
          <div className="workspace-card profile-stat"><strong>{totalViews.toLocaleString("ru-RU")}</strong><span>Просмотры Reels</span></div>
          <div className="workspace-card profile-stat"><strong>{profile?.createdAt ? timeLabel(profile.createdAt) : "—"}</strong><span>В CENTRO с</span></div>
        </section>

        <section className="workspace-card profile-content-card">
          <div className="profile-tabs" role="tablist" aria-label="Материалы профиля">
            <button type="button" role="tab" aria-selected={tab === "posts"} className={tab === "posts" ? "selected" : ""} onClick={() => setTab("posts")}>Публикации</button>
            <button type="button" role="tab" aria-selected={tab === "reels"} className={tab === "reels" ? "selected" : ""} onClick={() => setTab("reels")}>Reels и статистика</button>
          </div>
          {tab === "posts" ? (
            postsLoading ? <div className="profile-empty"><p>Загружаем публикации…</p></div> : posts.length ? <div className="profile-post-list">
              {posts.map((post) => (
                <article className="profile-post" key={post.id}>
                  <p>{post.text}</p>
                  <div className="profile-post-meta"><span>{timeLabel(post.createdAt)}</span><span>♥ {post.likesCount}</span><span>Комментарии {post.commentsCount}</span></div>
                </article>
              ))}
            </div> : <div className="profile-empty"><h3>Публикаций пока нет</h3><p>Ваши записи появятся здесь после публикации в ленте.</p><a className="quiet-button" href="/">Перейти в ленту</a></div>
          ) : (
            <div className="reels-dashboard">
              <div className="reels-summary">
                <div className="reels-metric"><strong>{reels.length}</strong><span>Reels</span></div>
                <div className="reels-metric"><strong>{totalViews.toLocaleString("ru-RU")}</strong><span>Просмотры</span></div>
                <div className="reels-metric"><strong>{totalLikes.toLocaleString("ru-RU")}</strong><span>Нравится</span></div>
                <div className="reels-metric"><strong>{totalComments.toLocaleString("ru-RU")}</strong><span>Комментарии</span></div>
              </div>
              <p className="reels-caption-note">Показатели суммируются по последним 50 Reels.</p>
              {reels.length ? <div className="reels-grid">
                {reels.map((reel) => (
                  <article className="reel-stat-card" key={reel.id}>
                    <div className="reel-thumbnail" style={reel.thumbnailUrl ? { backgroundImage: `url("${reel.thumbnailUrl.replaceAll('"', "%22")}")` } : undefined}>
                      <span>▶</span>
                    </div>
                    <div className="reel-stat-copy">
                      <p>{reel.caption || "Без описания"}</p>
                      <span>{timeLabel(reel.createdAt)}</span>
                      <div><span>◉ {reel.viewsCount}</span><span>♥ {reel.likesCount}</span><span>Комментарии {reel.commentsCount}</span></div>
                    </div>
                  </article>
                ))}
              </div> : <div className="profile-empty">
                <h3>Здесь появятся ваши Reels</h3>
                <p>После добавления видео в CENTRO здесь будут просмотры, лайки и комментарии по каждому ролику.</p>
                <span className="coming-soon-badge">Публикация Reels — следующий этап</span>
              </div>}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

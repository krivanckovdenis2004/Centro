'use client';

import { onAuthStateChanged, type User } from "firebase/auth";
import { type Timestamp } from "firebase/firestore";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { auth } from "@/lib/firebase/client";
import { getAppearancePreference, saveAppearancePreference } from "@/lib/firebase/profiles";
import { createComment, createPost, getPostAuthor, subscribeToComments, subscribeToPostLike, subscribeToPosts, togglePostLike, type CentroComment, type CentroPost, type PostAuthor } from "@/lib/firebase/posts";

type IconName =
  | "home" | "play" | "message" | "bell" | "bookmark" | "users"
  | "user" | "settings" | "plus" | "search" | "sun" | "moon"
  | "image" | "smile" | "heart" | "comment" | "share" | "more"
  | "send" | "hash" | "sparkles" | "menu";

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const common = {
    width: size, height: size, viewBox: "0 0 24 24", fill: "none",
    stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const, "aria-hidden": true as const,
  };
  const paths: Record<IconName, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    play: <><rect x="3" y="3" width="18" height="18" rx="5" /><path d="m10 8 6 4-6 4z" /></>,
    message: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    bookmark: <><path d="M6 4h12v17l-6-4-6 4z" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.9Z" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
    moon: <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />,
    image: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
    smile: <><circle cx="12" cy="12" r="9" /><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" /></>,
    heart: <path d="M20.8 8.6c0 4.2-8.8 10-8.8 10s-8.8-5.8-8.8-10a4.6 4.6 0 0 1 8.8-1.8 4.6 4.6 0 0 1 8.8 1.8Z" />,
    comment: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" /></>,
    share: <><path d="M12 16V3m-5 5 5-5 5 5" /><path d="M5 13v7h14v-7" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    hash: <><path d="M4 9h16M4 15h16M10 3 8 21m8-18-2 18" /></>,
    sparkles: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-2-5.8L4 11l6-2.2L12 3Z" /><path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

const navigation: { label: string; icon: IconName; badge?: string }[] = [
  { label: "Главная", icon: "home" },
  { label: "Сообщения", icon: "message", badge: "3" },
  { label: "Reels", icon: "play" },
  { label: "Уведомления", icon: "bell" },
  { label: "Закладки", icon: "bookmark" },
  { label: "Сообщества", icon: "users" },
  { label: "Мой профиль", icon: "user" },
];

const stories = [
  { name: "Ваша история", initials: "+", own: true },
  { name: "Александр", initials: "А" },
  { name: "Мария", initials: "М" },
  { name: "Дмитрий", initials: "Д" },
  { name: "Анастасия", initials: "А" },
  { name: "Михаил", initials: "М" },
];

function initials(name: string) {
  return name.trim().split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
}

function formatPostTime(timestamp: Timestamp | null) {
  if (!timestamp) return "только что";
  const elapsed = Math.max(0, Date.now() - timestamp.toMillis());
  if (elapsed < 60_000) return "только что";
  if (elapsed < 3_600_000) return Math.floor(elapsed / 60_000) + " мин. назад";
  if (elapsed < 86_400_000) return Math.floor(elapsed / 3_600_000) + " ч. назад";
  return timestamp.toDate().toLocaleDateString("ru-RU");
}

function postErrorText(error: unknown) {
  const code = error && typeof error === "object" && "code" in error
    ? String((error as { code?: string }).code)
    : "";
  if (code === "permission-denied") return "Войдите и подтвердите email, чтобы публиковать записи.";
  if (code === "unavailable") return "Firebase временно недоступен. Попробуйте ещё раз.";
  return error instanceof Error ? error.message : "Не удалось выполнить действие. Попробуйте ещё раз.";
}

function PostCard({ post, user, author }: { post: CentroPost; user: User; author: PostAuthor | null }) {
  const [liked, setLiked] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<CentroComment[]>([]);
  const [commentText, setCommentText] = useState("");
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const [commentBusy, setCommentBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (!user.emailVerified || !author) {
      setLiked(false);
      return;
    }
    return subscribeToPostLike(post.id, author.centroId, setLiked, (error) => setActionError(postErrorText(error)));
  }, [author, post.id, user]);

  useEffect(() => {
    if (!commentsOpen) return;
    setCommentsLoading(true);
    return subscribeToComments(
      post.id,
      (nextComments) => {
        setComments(nextComments);
        setCommentsLoading(false);
      },
      (error) => {
        setActionError(postErrorText(error));
        setCommentsLoading(false);
      },
    );
  }, [commentsOpen, post.id]);

  async function handleLike() {
    if (!author || likeBusy) return;
    setLikeBusy(true);
    setActionError("");
    try {
      await togglePostLike(user, author, post.id, liked);
    } catch (error) {
      setActionError(postErrorText(error));
    } finally {
      setLikeBusy(false);
    }
  }

  async function handleComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!commentText.trim() || commentBusy) return;
    setCommentBusy(true);
    setActionError("");
    try {
      await createComment(user, post.id, commentText);
      setCommentText("");
    } catch (error) {
      setActionError(postErrorText(error));
    } finally {
      setCommentBusy(false);
    }
  }

  return (
    <article className="post card">
      <div className="post-header">
        <div className="avatar avatar-soft">{initials(post.authorDisplayName)}</div>
        <div className="post-author"><strong>{post.authorDisplayName}</strong><span>@{post.authorUsername} · {formatPostTime(post.createdAt)}</span></div>
        <button className="icon-button more-button" aria-label="Дополнительно"><Icon name="more" /></button>
      </div>
      <p className="post-text">{post.text}</p>
      <div className="post-actions">
        <button className={liked ? "liked" : ""} aria-pressed={liked} onClick={handleLike} disabled={likeBusy || !author} title={liked ? "Убрать отметку «Нравится»" : "Нравится"}>
          <Icon name="heart" /> <span>{post.likesCount}</span>
        </button>
        <button aria-expanded={commentsOpen} onClick={() => setCommentsOpen((open) => !open)} title="Комментарии">
          <Icon name="comment" /> <span>{post.commentsCount}</span>
        </button>
        <button disabled title="Поделиться можно будет позже"><Icon name="share" /> <span>Поделиться</span></button>
        <button className="save-action" aria-label="Сохранить" disabled title="Закладки будут добавлены позже"><Icon name="bookmark" /></button>
      </div>
      {actionError && <p className="feed-error post-action-error" role="alert">{actionError}</p>}
      {commentsOpen && (
        <section className="comments-panel" aria-label="Комментарии к публикации">
          {commentsLoading ? <p className="comments-empty">Загружаем комментарии…</p>
            : comments.length === 0 ? <p className="comments-empty">Пока нет комментариев.</p>
            : <div className="comments-list">
              {comments.map((comment) => (
                <div className="comment-item" key={comment.id}>
                  <div className="avatar avatar-soft comment-avatar">{initials(comment.authorDisplayName)}</div>
                  <div className="comment-content">
                    <p><strong>{comment.authorDisplayName}</strong> <span>@{comment.authorUsername} · {formatPostTime(comment.createdAt)}</span></p>
                    <div>{comment.text}</div>
                  </div>
                </div>
              ))}
            </div>}
          <form className="comment-form" onSubmit={handleComment}>
            <textarea value={commentText} onChange={(event) => setCommentText(event.target.value)} maxLength={1000} rows={2} placeholder="Написать комментарий…" aria-label="Текст комментария" />
            <button className="publish-button" type="submit" disabled={!commentText.trim() || commentBusy}>
              <Icon name="send" size={15} /> {commentBusy ? "Отправляем…" : "Ответить"}
            </button>
          </form>
        </section>
      )}
    </article>
  );
}

export default function HomePage() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [tab, setTab] = useState<"for-you" | "following">("for-you");
  const [message, setMessage] = useState("");
  const [posts, setPosts] = useState<CentroPost[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [postAuthor, setPostAuthor] = useState<PostAuthor | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [posting, setPosting] = useState(false);
  const [feedError, setFeedError] = useState("");
  const [composerError, setComposerError] = useState("");
  const [activeNav, setActiveNav] = useState("Главная");
  const isVerified = Boolean(currentUser?.emailVerified);

  useEffect(() => {
    const saved = window.localStorage.getItem("centro-theme");
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    setTheme(saved === "dark" || saved === "light" ? saved : systemDark ? "dark" : "light");
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    return onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    if (!authReady || !currentUser?.emailVerified) return;
    let active = true;
    getAppearancePreference(currentUser).then((preference) => {
      if (!active) return;
      if (preference === "system") {
        const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        setTheme(systemDark ? "dark" : "light");
        window.localStorage.removeItem("centro-theme");
      } else {
        setTheme(preference);
        window.localStorage.setItem("centro-theme", preference);
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, [authReady, currentUser]);

  useEffect(() => {
    if (!authReady || !currentUser?.emailVerified) {
      setPostAuthor(null);
      return;
    }
    let active = true;
    getPostAuthor(currentUser)
      .then((profile) => { if (active) setPostAuthor(profile); })
      .catch(() => { if (active) setPostAuthor(null); });
    return () => { active = false; };
  }, [authReady, currentUser]);

  useEffect(() => {
    if (!authReady) return;
    if (!currentUser?.emailVerified) {
      setPosts([]);
      setLoadingPosts(false);
      return;
    }
    setFeedError("");
    setLoadingPosts(true);
    return subscribeToPosts(
      (nextPosts) => {
        setPosts(nextPosts);
        setLoadingPosts(false);
      },
      (error) => {
        setFeedError(postErrorText(error));
        setLoadingPosts(false);
      },
    );
  }, [authReady, currentUser]);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    window.localStorage.setItem("centro-theme", next);
    if (currentUser?.emailVerified) void saveAppearancePreference(currentUser, next).catch(() => undefined);
  }

  async function publishPost() {
    const text = message.trim();
    if (!text || !currentUser || !isVerified || posting) return;
    setPosting(true);
    setComposerError("");
    try {
      await createPost(currentUser, text);
      setMessage("");
    } catch (error) {
      setComposerError(postErrorText(error));
    } finally {
      setPosting(false);
    }
  }

  return (
    <main className="app-shell">
      <aside className="left-sidebar">
        <a className="brand" href="#" aria-label="CENTRO — главная"><span className="brand-mark">C</span><span>CENTRO</span></a>
        <button className="create-button" onClick={() => document.getElementById("post-composer")?.focus()}><Icon name="plus" size={19} /> Создать публикацию</button>
        <nav className="main-nav" aria-label="Главная навигация">
          <div className="nav-caption">МЕНЮ</div>
          {navigation.map((item) => (item.label === "Мой профиль" || item.label === "Reels") ? (
            <a key={item.label} className={`nav-item ${activeNav === item.label ? "active" : ""}`} href={item.label === "Reels" ? "/profile?tab=reels" : "/profile"}>
              <Icon name={item.icon} /><span>{item.label}</span>
            </a>
          ) : (
            <button key={item.label} className={`nav-item ${activeNav === item.label ? "active" : ""}`} onClick={() => setActiveNav(item.label)}>
              <Icon name={item.icon} /><span>{item.label}</span>{item.badge && <span className="nav-badge">{item.badge}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <a className="nav-item" href={currentUser ? "/profile" : "/auth"}><Icon name="user" /><span>{currentUser ? "Мой профиль" : "Войти / создать аккаунт"}</span></a>
          <button className="nav-item" onClick={toggleTheme}><Icon name={theme === "light" ? "moon" : "sun"} /><span>{theme === "light" ? "Тёмная тема" : "Светлая тема"}</span></button>
          <a className="nav-item" href="/settings"><Icon name="settings" /><span>Настройки</span></a>
          <a className="mini-profile" href="/profile"><div className="avatar avatar-dark">{postAuthor ? initials(postAuthor.displayName) : "?"}</div><div className="profile-copy"><strong>{postAuthor?.displayName ?? "Ваш профиль"}</strong><span>@{postAuthor?.username ?? "your.username"}</span></div><Icon name="more" size={18} /></a>
        </div>
      </aside>

      <section className="feed-column">
        <header className="mobile-header">
          <a className="brand" href="#"><span className="brand-mark">C</span><span>CENTRO</span></a>
          <div className="mobile-actions"><a className="icon-button" href="/auth" aria-label="Войти"><Icon name="user" /></a><button className="icon-button" aria-label="Поиск"><Icon name="search" /></button><button className="icon-button" onClick={toggleTheme} aria-label="Сменить тему"><Icon name={theme === "light" ? "moon" : "sun"} /></button></div>
        </header>
        <div className="feed-heading">
          <div><p className="eyebrow">ВАШЕ ПРОСТРАНСТВО</p><h1>Главная</h1></div>
          <button className="icon-button desktop-search" aria-label="Поиск"><Icon name="search" /></button>
        </div>

        <div className="feed-tabs" role="tablist" aria-label="Тип ленты">
          <button role="tab" aria-selected={tab === "for-you"} className={tab === "for-you" ? "selected" : ""} onClick={() => setTab("for-you")}><Icon name="sparkles" size={17} /> Для вас</button>
          <button role="tab" aria-selected={tab === "following"} className={tab === "following" ? "selected" : ""} onClick={() => setTab("following")}>Подписки</button>
        </div>

        <section className="stories-section">
          <div className="section-title"><h2>Истории</h2><button className="text-link">Смотреть все</button></div>
          <div className="stories-list">
            {stories.map((story, i) => <button className="story" key={story.name}><span className={`story-ring ${story.own ? "own" : ""} story-${i}`}><span>{story.initials}</span></span><span>{story.name}</span></button>)}
          </div>
        </section>

        <section className="composer card">
          <div className="avatar avatar-dark">{postAuthor ? initials(postAuthor.displayName) : currentUser ? "ВЫ" : "?"}</div>
          <div className="composer-main">
            <textarea id="post-composer" value={message} onChange={(event) => setMessage(event.target.value)}
              placeholder={isVerified ? "О чём хотите рассказать?" : "Войдите, чтобы написать публикацию"}
              maxLength={1000} rows={2} disabled={!isVerified || posting} />
            <div className="composer-footer">
              <div className="composer-tools">
                <button aria-label="Добавить фото" disabled title="Фото появятся в следующем обновлении"><Icon name="image" /></button>
                <button aria-label="Добавить эмоцию" disabled title="Эмодзи появятся в следующем обновлении"><Icon name="smile" /></button>
              </div>
              <button className="publish-button" onClick={publishPost} disabled={!isVerified || !message.trim() || posting}>
                <Icon name="send" size={16} /> {posting ? "Сохраняем…" : "Опубликовать"}
              </button>
            </div>
            {!isVerified && <p className="feed-state">Для публикаций войдите в аккаунт и подтвердите email. <a href="/auth">Войти или зарегистрироваться</a></p>}
            {composerError && <p className="feed-error" role="alert">{composerError}</p>}
            <p className="character-count">{message.length}/1000</p>
          </div>
        </section>

        <div className="posts-heading"><h2>Лента публикаций</h2><span>{tab === "for-you" ? "Подобрано для вас" : "От ваших подписок"}</span></div>
        <div className="posts-list" aria-live="polite">
          {loadingPosts ? <div className="feed-state">Загружаем публикации…</div>
            : feedError ? <div className="feed-error" role="alert">{feedError}</div>
            : !isVerified ? <div className="feed-state">Войдите и подтвердите email, чтобы читать ленту.</div>
            : posts.length === 0 ? <div className="feed-state">Пока нет публикаций. Расскажите о себе первым.</div>
: posts.map((post) => currentUser && <PostCard key={post.id} post={post} user={currentUser} author={postAuthor} />)}
        </div>
        <div className="demo-note">Публикации, лайки и комментарии сохраняются в Firestore. Загрузка медиа появится позже.</div>
      </section>

      <aside className="right-sidebar">
        <label className="search-box"><Icon name="search" size={18} /><input placeholder="Поиск в CENTRO" /></label>
        <section className="side-card">
          <div className="side-title"><h2>Популярное</h2><button className="icon-button"><Icon name="more" size={18} /></button></div>
          {["#новости", "#технологии", "#путешествия"].map((tag, i) => <button className="trend" key={tag}><span className="trend-number">0{i + 1}</span><span><strong>{tag}</strong><small>{[1240, 856, 542][i].toLocaleString("ru-RU")} публикаций</small></span><Icon name="more" size={17} /></button>)}
          <button className="text-link side-link">Показать больше</button>
        </section>
        <section className="side-card suggestions">
          <div className="side-title"><h2>Кого читать</h2><button className="text-link">Все</button></div>
          {[["АК","Алексей К.","@alex.k"],["МС","Мария С.","@maria_s"],["ДП","Дмитрий П.","@dmitry.p"]].map((person, i) => <div className="suggestion" key={person[2]}><div className={`avatar suggestion-avatar suggestion-${i}`}>{person[0]}</div><div className="suggestion-copy"><strong>{person[1]}</strong><span>{person[2]}</span></div><button className="follow-button">Читать</button></div>)}
        </section>
        <footer className="site-footer"><span>О CENTRO</span><span>Правила</span><span>Конфиденциальность</span><p>© 2026 CENTRO</p></footer>
      </aside>

      <nav className="mobile-nav" aria-label="Мобильная навигация">
        <button className="active" aria-label="Главная"><Icon name="home" /></button><a className="mobile-nav-link" aria-label="Reels" href="/profile?tab=reels"><Icon name="play" /></a><button aria-label="Создать"><Icon name="plus" /></button><button aria-label="Сообщения"><Icon name="message" /></button><a className="mobile-nav-link" aria-label="Профиль" href="/profile"><Icon name="user" /></a>
      </nav>
    </main>
  );
}

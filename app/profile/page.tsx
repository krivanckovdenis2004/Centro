"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { auth } from "@/lib/firebase/client";
import { getPrivacyPreferences, getCentroProfile, updateCentroProfile, type CentroProfile } from "@/lib/firebase/profiles";
import { subscribeToOwnPosts, type CentroPostSummary } from "@/lib/firebase/posts";
import { loadProfileAvatar, uploadProfileAvatar } from "@/lib/firebase/avatar";
import BottomNav from "@/app/components/BottomNav";

function initials(name: string) {
  return name.trim().split(" ").filter(Boolean).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "?";
}
function errorLabel(error: unknown) {
  if (error && typeof error === "object" && "code" in error && (error as {code?:string}).code === "permission-denied") {
    return "Проверьте вход и подтверждение email.";
  }
  return error instanceof Error ? error.message : "Не удалось выполнить действие. Попробуйте ещё раз.";
}
function postDate(value: CentroPostSummary["createdAt"]) {
  return value ? value.toDate().toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "Недавно";
}

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<CentroProfile | null>(null);
  const [posts, setPosts] = useState<CentroPostSummary[]>([]);
  const [avatarSrc, setAvatarSrc] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [postsLoading, setPostsLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [birthday, setBirthday] = useState("");
  const avatarInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!auth) { setAuthReady(true); setLoading(false); return; }
    return onAuthStateChanged(auth, (nextUser) => { setUser(nextUser); setAuthReady(true); });
  }, []);

  useEffect(() => {
    if (!profile) return;
    setUsername(profile.username);
    setDisplayName(profile.displayName);
    setBio(profile.bio);
    setBirthday(profile.birthday);
  }, [profile]);

  useEffect(() => {
    if (!authReady) return;
    if (!user?.emailVerified) { setLoading(false); return; }
    let active = true;
    setLoading(true);
    setError("");
    getCentroProfile(user).then((data) => {
      if (active) { setProfile(data); setLoading(false); }
    }).catch((loadError) => {
      if (active) { setError(errorLabel(loadError)); setLoading(false); }
    });
    return () => { active = false; };
  }, [authReady, user]);

  useEffect(() => {
    if (!user?.emailVerified || !profile) { setPosts([]); setPostsLoading(false); return; }
    setPostsLoading(true);
    return subscribeToOwnPosts(user, profile.centroId, (nextPosts) => {
      setPosts(nextPosts);
      setPostsLoading(false);
    }, (postsError) => {
      setError(errorLabel(postsError));
      setPostsLoading(false);
    });
  }, [user, profile]);

  useEffect(() => {
    if (!profile?.photoUrl) { setAvatarSrc(""); return; }
    if (profile.photoUrl.startsWith("https://") || profile.photoUrl.startsWith("http://")) { setAvatarSrc(profile.photoUrl); return; }
    let active = true;
    let objectUrl = "";
    loadProfileAvatar(profile.photoUrl).then((blob) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setAvatarSrc(objectUrl);
    }).catch(() => { if (active) setAvatarSrc(""); });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [profile?.photoUrl]);

  useEffect(() => {
    if (!avatarFile) return;
    const url = URL.createObjectURL(avatarFile);
    setAvatarSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !profile) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const privacy = await getPrivacyPreferences(user);
      const photoUrl = avatarFile
        ? await uploadProfileAvatar(user, avatarFile, privacy.profilePhotoVisibility)
        : profile.photoUrl;
      await updateCentroProfile(user, { username, displayName, bio, photoUrl, birthday });
      setProfile(await getCentroProfile(user));
      setAvatarFile(null);
      setEditing(false);
      setNotice("Изменения сохранены.");
    } catch (saveError) { setError(errorLabel(saveError)); }
    finally { setSaving(false); }
  }

  if (!authReady || loading) return <main className="workspace-page"><div className="workspace-loading">Загружаем профиль…</div></main>;
  if (!user?.emailVerified) return (
    <main className="workspace-page"><section className="workspace-card auth-required">
      <a className="brand" href="/"><span className="brand-mark">C</span><span>CENTRO</span></a>
      <h1>Мой профиль</h1><p>Войдите и подтвердите email, чтобы открыть профиль.</p>
      <a className="publish-button" href="/auth">Войти в CENTRO</a>
    </section></main>
  );

  return (
    <main className="workspace-page with-bottom-nav">
      <header className="workspace-header">
        <a className="brand" href="/"><span className="brand-mark">C</span><span>CENTRO</span></a>
        <div className="workspace-header-actions"><span className="workspace-link">Мой профиль</span></div>
      </header>
      <div className="workspace-content profile-page-content">
        <div className="workspace-title-row">
          <div><p className="eyebrow">ВАШЕ ПРОСТРАНСТВО</p><h1>Мой профиль</h1></div>
          <button className="publish-button" type="button" onClick={() => {
            setEditing((value) => !value);
            setAvatarFile(null); setError(""); setNotice("");
          }}>{editing ? "Готово" : "Изменить"}</button>
        </div>
        {error && <p className="workspace-error" role="alert">{error}</p>}
        {notice && <p className="workspace-notice" role="status">{notice}</p>}
        <section className="profile-hero workspace-card">
          <button type="button" className={"profile-avatar-control" + (editing ? " is-editable" : "")}
            disabled={!editing} onClick={() => avatarInput.current?.click()} aria-label={editing ? "Изменить фотографию профиля" : "Фотография профиля"}>
            {avatarSrc ? <img className="profile-large-avatar" src={avatarSrc} alt="" />
              : <span className="profile-large-avatar profile-avatar-placeholder">{initials(profile?.displayName ?? user.displayName ?? "CENTRO")}</span>}
            {editing && <span className="profile-avatar-hint">＋ Изменить фото</span>}
          </button>
          <input ref={avatarInput} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setAvatarFile(event.target.files?.[0] ?? null)} />
          <div className="profile-identity">
            <h2>{profile?.displayName ?? "Профиль CENTRO"}</h2>
            <p className="profile-handle">@{profile?.username ?? "—"}</p>
            <p className="profile-bio">{profile?.bio || "Расскажите немного о себе."}</p>
          </div>
        </section>

        {editing && profile && <form className="workspace-card profile-edit-form" onSubmit={saveProfile}>
          <div className="workspace-section-heading"><div><h2>Редактирование профиля</h2><p>Нажмите на аватар, чтобы выбрать новое фото.</p></div></div>
          <div className="profile-fields">
            <label>Имя<input required minLength={1} maxLength={50} value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></label>
            <label>Никнейм<div className="username-input"><span>@</span><input required minLength={3} maxLength={24} pattern="[a-z0-9_]{3,24}" value={username} onChange={(event) => setUsername(event.target.value.toLowerCase())} /></div><small>3–24 символа: латинские буквы, цифры и подчёркивание.</small></label>
            <label>Описание<textarea maxLength={200} rows={3} value={bio} onChange={(event) => setBio(event.target.value)} placeholder="Пара слов о себе" /><small>{bio.length}/200</small></label>
            <label>Дата рождения<input type="date" max={new Date().toISOString().slice(0, 10)} value={birthday} onChange={(event) => setBirthday(event.target.value)} /><small>Дата хранится в закрытых данных аккаунта.</small></label>
          </div>
          <div className="profile-edit-actions">
            <button type="button" className="quiet-button" onClick={() => { setEditing(false); setAvatarFile(null); }}>Отмена</button>
            <button className="publish-button" type="submit" disabled={saving}>{saving ? "Сохраняем…" : "✓ Готово"}</button>
          </div>
        </form>}

        <section className="workspace-card profile-posts-card">
          <div className="workspace-section-heading"><div><h2>Мои публикации</h2><p>Ваши записи в CENTRO</p></div></div>
          {postsLoading ? <p className="profile-empty">Загружаем публикации…</p>
            : posts.length ? <div className="profile-post-list">{posts.map((post) => <article className="profile-post" key={post.id}>
              <p>{post.text}</p><div className="profile-post-meta"><span>{postDate(post.createdAt)}</span><span>♥ {post.likesCount}</span><span>Комментарии {post.commentsCount}</span></div>
            </article>)}</div>
            : <div className="profile-empty"><h3>Публикаций пока нет</h3><p>Здесь появятся ваши записи.</p></div>}
        </section>

        <section className="workspace-card profile-settings-link">
          <div><h2>Настройки аккаунта</h2><p>Конфиденциальность, устройства и безопасность</p></div>
          <a className="quiet-button" href="/settings">Открыть настройки</a>
        </section>
      </div>
      <BottomNav />
    </main>
  );
}

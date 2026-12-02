"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { useEffect, useState, type FormEvent } from "react";
import { auth } from "@/lib/firebase/client";
import { getCentroProfile, updateCentroProfile, type CentroProfile } from "@/lib/firebase/profiles";

function initials(name: string) {
  return name.trim().split(/\\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase() || "?";
}
function errorLabel(error: unknown) {
  if (error && typeof error === "object" && "code" in error && (error as {code?:string}).code === "permission-denied") {
    return "Проверьте вход и подтверждение email.";
  }
  return error instanceof Error ? error.message : "Не удалось загрузить данные. Попробуйте ещё раз.";
}

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<CentroProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");

  useEffect(() => {
    if (!auth) { setAuthReady(true); setLoading(false); return; }
    return onAuthStateChanged(auth, (nextUser) => { setUser(nextUser); setAuthReady(true); });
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

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await updateCentroProfile(user, { username, displayName, bio, photoUrl });
      setProfile(await getCentroProfile(user));
      setEditing(false);
      setNotice("Профиль обновлён.");
    } catch (saveError) { setError(errorLabel(saveError)); }
    finally { setSaving(false); }
  }

  if (!authReady || loading) return <main className="workspace-page"><div className="workspace-loading">Загружаем профиль…</div></main>;
  if (!user?.emailVerified) return (
    <main className="workspace-page"><section className="workspace-card auth-required">
      <a className="brand" href="/"><span className="brand-mark">C</span><span>CENTRO</span></a>
      <h1>Профиль</h1><p>Войдите и подтвердите email, чтобы открыть свой профиль.</p>
      <a className="publish-button" href="/auth">Войти в CENTRO</a>
    </section></main>
  );

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <a className="brand" href="/"><span className="brand-mark">C</span><span>CENTRO</span></a>
        <div className="workspace-header-actions"><a className="workspace-link" href="/">Главная</a><a className="workspace-link" href="/settings">Настройки</a></div>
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
          {profile?.photoUrl ? <img className="profile-large-avatar" src={profile.photoUrl} alt="" />
            : <div className="profile-large-avatar profile-avatar-placeholder">{initials(profile?.displayName ?? user.displayName ?? "CENTRO")}</div>}
          <div className="profile-identity">
            <h2>{profile?.displayName ?? "Профиль CENTRO"}</h2>
            <p className="profile-handle">@{profile?.username ?? "—"}</p>
            <p className="profile-bio">{profile?.bio || "Добавьте короткое описание о себе."}</p>
            <p className="profile-id">CENTRO ID <strong>{profile?.centroId ?? "—"}</strong></p>
          </div>
          <div className="profile-hero-actions"><a className="quiet-button" href="/settings">Открыть настройки</a></div>
        </section>
        {editing && profile && <form className="workspace-card profile-edit-form" onSubmit={saveProfile}>
          <div className="workspace-section-heading"><div><h2>Редактирование профиля</h2><p>Эти сведения видны другим пользователям CENTRO.</p></div></div>
          <div className="profile-fields">
            <label>Имя<input required minLength={1} maxLength={50} value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></label>
            <label>Никнейм<div className="username-input"><span>@</span><input required minLength={3} maxLength={24} pattern="[a-z0-9_]{3,24}" value={username} onChange={(event) => setUsername(event.target.value.toLowerCase())} /></div><small>3–24 символа: латинские буквы, цифры и подчёркивание.</small></label>
            <label>О себе<textarea maxLength={160} rows={3} value={bio} onChange={(event) => setBio(event.target.value)} placeholder="Пара слов о себе" /><small>{bio.length}/160</small></label>
            <label>Ссылка на фото профиля<input type="url" maxLength={2048} value={photoUrl} onChange={(event) => setPhotoUrl(event.target.value)} placeholder="https://…" /><small>Загрузку фотографии добавим отдельным шагом.</small></label>
          </div>
          <div className="profile-edit-actions">
            <button type="button" className="quiet-button" onClick={() => setEditing(false)}>Отмена</button>
            <button className="publish-button" type="submit" disabled={saving}>{saving ? "Сохраняем…" : "Сохранить изменения"}</button>
          </div>
        </form>}
        <section className="profile-stats">
          <div className="workspace-card profile-stat"><strong>{profile?.createdAt ? profile.createdAt.toDate().toLocaleDateString("ru-RU") : "—"}</strong><span>В CENTRO с</span></div>
          <div className="workspace-card profile-stat"><strong>{user.emailVerified ? "Подтверждён" : "Не подтверждён"}</strong><span>Email</span></div>
        </section>
      </div>
    </main>
  );
}

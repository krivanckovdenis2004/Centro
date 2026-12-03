"use client";

import { onAuthStateChanged, sendPasswordResetEmail, signOut, type User } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { auth } from "@/lib/firebase/client";
import {
  blockUsername, getCentroProfile, getAppearancePreference, getPrivacyPreferences,
  saveAppearancePreference, savePrivacyPreferences, unblockUsername,
  type AppearancePreference, type CentroProfile, type PrivacyPreferences,
} from "@/lib/firebase/profiles";
import { updateProfileAvatarVisibility } from "@/lib/firebase/avatar";
import BottomNav from "@/app/components/BottomNav";

type SettingsSection = "account" | "privacy" | "devices" | "appearance";
const sections: Array<{id:SettingsSection;title:string;description:string}> = [
  { id: "account", title: "Аккаунт", description: "Мой профиль и email" },
  { id: "privacy", title: "Конфиденциальность", description: "Видимость, блокировка, сообщения" },
  { id: "devices", title: "Устройства", description: "Активный вход и пароль" },
  { id: "appearance", title: "Оформление", description: "Тема приложения" },
];

function applyAppearance(value: AppearancePreference) {
  const resolved = value === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : value;
  document.documentElement.dataset.theme = resolved;
  if (value === "system") window.localStorage.removeItem("centro-theme");
  else window.localStorage.setItem("centro-theme", value);
}
function getErrorText(error: unknown) {
  if (error && typeof error === "object" && "code" in error) {
    const code = String((error as {code?:string}).code);
    if (code === "auth/too-many-requests") return "Слишком много попыток. Попробуйте позже.";
    if (code === "permission-denied") return "Не удалось сохранить настройку. Проверьте подключение и вход.";
  }
  return error instanceof Error ? error.message : "Не удалось выполнить действие.";
}

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<CentroProfile | null>(null);
  const [appearance, setAppearance] = useState<AppearancePreference>("system");
  const [privacy, setPrivacy] = useState<PrivacyPreferences>({
    onlineVisibility: "nobody", lastSeenVisibility: "nobody",
    profilePhotoVisibility: "everyone", autoDeleteMessagesDays: 0, blockedUsernames: [],
  });
  const [section, setSection] = useState<SettingsSection>("account");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [blockInput, setBlockInput] = useState("");
  const [deviceName, setDeviceName] = useState("Это устройство");

  useEffect(() => {
    if (!auth) { setAuthReady(true); setLoading(false); return; }
    return onAuthStateChanged(auth, (nextUser) => { setUser(nextUser); setAuthReady(true); });
  }, []);
  useEffect(() => {
    setDeviceName(/Mobi|Android/i.test(navigator.userAgent) ? "Телефон или планшет" : "Компьютер");
  }, []);
  useEffect(() => {
    if (!authReady) return;
    if (!user?.emailVerified) { setLoading(false); return; }
    let active = true;
    setLoading(true);
    Promise.all([getCentroProfile(user), getAppearancePreference(user), getPrivacyPreferences(user)])
      .then(([nextProfile, nextAppearance, nextPrivacy]) => {
        if (!active) return;
        setProfile(nextProfile); setAppearance(nextAppearance); setPrivacy(nextPrivacy); applyAppearance(nextAppearance);
      })
      .catch((loadError) => { if (active) setError(getErrorText(loadError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [authReady, user]);

  async function changeAppearance(next: AppearancePreference) {
    if (!user || busy) return;
    setBusy(true); setError(""); setNotice("");
    try { await saveAppearancePreference(user, next); setAppearance(next); applyAppearance(next); setNotice("Оформление сохранено."); }
    catch (saveError) { setError(getErrorText(saveError)); }
    finally { setBusy(false); }
  }
  async function savePrivacy(next: PrivacyPreferences) {
    if (!user || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (profile?.photoUrl.startsWith("avatars/") && next.profilePhotoVisibility !== privacy.profilePhotoVisibility) {
        await updateProfileAvatarVisibility(user, profile.photoUrl, next.profilePhotoVisibility);
      }
      await savePrivacyPreferences(user, next);
      setPrivacy(next); setNotice("Настройки конфиденциальности сохранены.");
    } catch (saveError) { setError(getErrorText(saveError)); }
    finally { setBusy(false); }
  }
  async function handleBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !blockInput.trim() || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const blockedUsernames = await blockUsername(user, blockInput);
      setPrivacy({ ...privacy, blockedUsernames }); setBlockInput(""); setNotice("Пользователь добавлен в чёрный список.");
    } catch (blockError) { setError(getErrorText(blockError)); }
    finally { setBusy(false); }
  }
  async function removeBlocked(username: string) {
    if (!user || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const blockedUsernames = await unblockUsername(user, username);
      setPrivacy({ ...privacy, blockedUsernames }); setNotice("Пользователь удалён из чёрного списка.");
    } catch (blockError) { setError(getErrorText(blockError)); }
    finally { setBusy(false); }
  }
  async function resetPassword() {
    if (!auth || !user?.email || busy) return;
    setBusy(true); setError(""); setNotice("");
    try { await sendPasswordResetEmail(auth, user.email); setNotice("Ссылка для смены пароля отправлена на " + user.email + "."); }
    catch (resetError) { setError(getErrorText(resetError)); }
    finally { setBusy(false); }
  }
  async function leaveAccount() {
    if (!auth || busy) return;
    setBusy(true);
    try { await signOut(auth); router.replace("/auth"); }
    catch (signOutError) { setError(getErrorText(signOutError)); setBusy(false); }
  }

  if (loading) return <main className="workspace-page"><div className="workspace-loading">Загружаем настройки…</div></main>;
  if (!user?.emailVerified) return <main className="workspace-page"><section className="workspace-card auth-required">
    <a className="brand" href="/"><span className="brand-mark">C</span><span>CENTRO</span></a>
    <h1>Настройки</h1><p>Войдите и подтвердите email, чтобы управлять аккаунтом.</p><a className="publish-button" href="/auth">Войти в CENTRO</a>
  </section></main>;

  const activeSection = sections.find((item) => item.id === section);
  return <main className="workspace-page with-bottom-nav">
    <header className="workspace-header">
      <a className="brand" href="/"><span className="brand-mark">C</span><span>CENTRO</span></a>
      <div className="workspace-header-actions"><a className="workspace-link" href="/profile">Мой профиль</a><span className="workspace-link">Настройки</span></div>
    </header>
    <div className="workspace-content settings-content">
      <div className="workspace-title-row"><div><p className="eyebrow">ВАШЕ ПРОСТРАНСТВО</p><h1>Настройки</h1></div></div>
      {error && <p className="workspace-error" role="alert">{error}</p>}
      {notice && <p className="workspace-notice" role="status">{notice}</p>}
      <div className="settings-layout">
        <nav className="workspace-card settings-nav" aria-label="Разделы настроек">
          {sections.map((item) => <button key={item.id} className={section === item.id ? "settings-nav-item selected" : "settings-nav-item"} onClick={() => setSection(item.id)}>
            <span className="settings-nav-icon">{item.title.slice(0,1)}</span><span><strong>{item.title}</strong><small>{item.description}</small></span><span className="settings-chevron">›</span>
          </button>)}
        </nav>
        <section className="workspace-card settings-panel">
          <div className="workspace-section-heading"><div><h2>{activeSection?.title}</h2><p>{activeSection?.description}</p></div></div>
          {section === "account" && <div className="settings-group">
            <a className="settings-profile-entry" href="/profile">
              <span className="settings-avatar settings-avatar-placeholder">{(profile?.displayName || "C").slice(0,1).toUpperCase()}</span>
              <span><strong>Мой профиль</strong><small>Профиль, никнейм и мои публикации</small></span><b>›</b>
            </a>
            <div className="settings-row"><div><strong>Электронная почта</strong><span>{user.email}</span></div><span className="settings-status">Подтверждена</span></div>
            <div className="settings-row"><div><strong>Дата регистрации</strong><span>{profile?.createdAt?.toDate().toLocaleDateString("ru-RU") ?? "—"}</span></div></div>
          </div>}
          {section === "privacy" && <div className="settings-group">
            <div className="settings-info-card"><strong>Ваш email скрыт</strong><p>Электронная почта хранится в закрытых данных аккаунта и не входит в профиль.</p></div>
            <div className="settings-control-row"><div><strong>Кто видит статус онлайн</strong><small>Сохранённое правило для статуса CENTRO.</small></div>
              <select value={privacy.onlineVisibility} disabled={busy} onChange={(e) => void savePrivacy({ ...privacy, onlineVisibility: e.target.value as PrivacyPreferences["onlineVisibility"] })}>
                <option value="nobody">Никто</option><option value="everyone">Все</option></select></div>
            <div className="settings-control-row"><div><strong>Кто видит время последнего входа</strong><small>Сохранённое правило для статуса CENTRO.</small></div>
              <select value={privacy.lastSeenVisibility} disabled={busy} onChange={(e) => void savePrivacy({ ...privacy, lastSeenVisibility: e.target.value as PrivacyPreferences["lastSeenVisibility"] })}>
                <option value="nobody">Никто</option><option value="everyone">Все</option></select></div>
            <div className="settings-control-row"><div><strong>Кто видит фотографию профиля</strong><small>Применяется к аватару, загруженному в CENTRO.</small></div>
              <select value={privacy.profilePhotoVisibility} disabled={busy} onChange={(e) => void savePrivacy({ ...privacy, profilePhotoVisibility: e.target.value as PrivacyPreferences["profilePhotoVisibility"] })}>
                <option value="everyone">Все пользователи</option><option value="nobody">Только я</option></select></div>
            <div className="settings-control-row"><div><strong>Автоудаление сообщений</strong><small>Срок сохранится и будет применён в будущих чатах.</small></div>
              <select value={privacy.autoDeleteMessagesDays} disabled={busy} onChange={(e) => void savePrivacy({ ...privacy, autoDeleteMessagesDays: Number(e.target.value) as PrivacyPreferences["autoDeleteMessagesDays"] })}>
                <option value={0}>Не удалять</option><option value={1}>Через 1 день</option><option value={7}>Через 7 дней</option><option value={30}>Через 30 дней</option></select></div>
            <div className="settings-blocklist">
              <div><h3>Чёрный список</h3><p>Список сохранится в закрытых настройках аккаунта.</p></div>
              <form className="blocklist-form" onSubmit={handleBlock}><input value={blockInput} onChange={(e) => setBlockInput(e.target.value)} placeholder="@username" maxLength={25} aria-label="Никнейм для блокировки" />
                <button className="quiet-button" disabled={busy || !blockInput.trim()} type="submit">Добавить</button></form>
              {privacy.blockedUsernames.length ? <ul>{privacy.blockedUsernames.map((name) => <li key={name}><span>@{name}</span><button type="button" className="text-link" disabled={busy} onClick={() => void removeBlocked(name)}>Убрать</button></li>)}
                </ul> : <p className="blocklist-empty">В списке пока никого нет.</p>}
            </div>
          </div>}
          {section === "devices" && <div className="settings-group">
            <div className="settings-row"><div><strong>{deviceName} · этот сеанс</strong><span>Последний вход: {user.metadata.lastSignInTime ? new Date(user.metadata.lastSignInTime).toLocaleString("ru-RU") : "сейчас"}</span></div><span className="settings-status">Активен</span></div>
            <div className="settings-info-card"><strong>Другие устройства</strong><p>Список сеансов появится после подключения серверного управления входами.</p></div>
            <div className="settings-row"><div><strong>Облачный пароль</strong><span>Сейчас вход защищён паролем и подтверждением email.</span></div><span className="coming-soon-badge">Дополнительный пароль позже</span></div>
            <div className="settings-row"><div><strong>Сменить пароль</strong><span>Ссылка придёт на {user.email}.</span></div><button className="quiet-button" onClick={resetPassword} disabled={busy}>{busy ? "Отправляем…" : "Отправить ссылку"}</button></div>
            <div className="settings-row"><div><strong>Завершить текущий сеанс</strong><span>Выйти из CENTRO на этом устройстве.</span></div><button className="danger-button" onClick={leaveAccount} disabled={busy}>Выйти</button></div>
          </div>}
          {section === "appearance" && <div className="settings-group">
            <p className="settings-intro">Выберите, как CENTRO будет выглядеть на этом устройстве.</p>
            <div className="appearance-options">
              {([
                ["system", "Как в системе", "Автоматически подстраиваться под устройство"],
                ["light", "Светлая", "Светлый фон и тёмный текст"],
                ["dark", "Тёмная", "Тёмный фон и светлый текст"],
              ] as Array<[AppearancePreference,string,string]>).map(([value,title,description]) =>
                <button type="button" key={value} className={appearance === value ? "appearance-option selected" : "appearance-option"} onClick={() => void changeAppearance(value)} disabled={busy}>
                  <span className={"appearance-preview appearance-" + value}><i /><i /><i /></span>
                  <span className="appearance-copy"><strong>{title}</strong><small>{description}</small></span>
                  <span className="radio-indicator">{appearance === value ? "●" : "○"}</span>
                </button>
              )}
            </div>
          </div>}
        </section>
      </div>
    </div>
    <BottomNav />
  </main>;
}

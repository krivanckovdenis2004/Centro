"use client";

import { onAuthStateChanged, sendPasswordResetEmail, signOut, type User } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase/client";
import {
  getCentroProfile, getAppearancePreference, saveAppearancePreference,
  type AppearancePreference, type CentroProfile,
} from "@/lib/firebase/profiles";

type SettingsSection = "account" | "privacy" | "notifications" | "appearance" | "devices" | "data" | "help";
const sections: Array<{id:SettingsSection;title:string;description:string}> = [
  { id: "account", title: "Аккаунт", description: "Профиль и данные входа" },
  { id: "privacy", title: "Конфиденциальность", description: "Видимость и безопасность" },
  { id: "notifications", title: "Уведомления", description: "Оповещения CENTRO" },
  { id: "appearance", title: "Оформление", description: "Тема приложения" },
  { id: "devices", title: "Устройства", description: "Пароль и активные входы" },
  { id: "data", title: "Данные и память", description: "Хранилище и загрузки" },
  { id: "help", title: "Помощь", description: "Поддержка и информация" },
];

function applyAppearance(value: AppearancePreference) {
  const resolved = value === "system"
    ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    : value;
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
  const [section, setSection] = useState<SettingsSection>("account");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      setAuthReady(true);
      return;
    }
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user?.emailVerified) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all([getCentroProfile(user), getAppearancePreference(user)])
      .then(([nextProfile, nextAppearance]) => {
        if (!active) return;
        setProfile(nextProfile);
        setAppearance(nextAppearance);
        applyAppearance(nextAppearance);
      })
      .catch((loadError) => { if (active) setError(getErrorText(loadError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [authReady, user]);

  async function changeAppearance(next: AppearancePreference) {
    if (!user || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    setAppearance(next);
    applyAppearance(next);
    try {
      await saveAppearancePreference(user, next);
      setNotice("Оформление сохранено.");
    } catch (saveError) {
      setError(getErrorText(saveError));
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    if (!auth || !user?.email || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await sendPasswordResetEmail(auth, user.email);
      setNotice("Ссылка для смены пароля отправлена на " + user.email + ".");
    } catch (resetError) {
      setError(getErrorText(resetError));
    } finally {
      setBusy(false);
    }
  }

  async function leaveAccount() {
    if (!auth || busy) return;
    setBusy(true);
    try {
      await signOut(auth);
      router.replace("/auth");
    } catch (signOutError) {
      setError(getErrorText(signOutError));
      setBusy(false);
    }
  }

  if (loading) return <main className="workspace-page"><div className="workspace-loading">Загружаем настройки…</div></main>;
  if (!user?.emailVerified) {
    return <main className="workspace-page"><section className="workspace-card auth-required">
      <a className="brand" href="/"><span className="brand-mark">C</span><span>CENTRO</span></a>
      <h1>Настройки</h1><p>Войдите и подтвердите email, чтобы управлять аккаунтом.</p><a className="publish-button" href="/auth">Войти в CENTRO</a>
    </section></main>;
  }

  const activeSection = sections.find((item) => item.id === section);
  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <a className="brand" href="/"><span className="brand-mark">C</span><span>CENTRO</span></a>
        <div className="workspace-header-actions"><a className="workspace-link" href="/profile">Мой профиль</a><a className="workspace-link" href="/">Лента</a></div>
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
              <div className="settings-account-summary">
                {profile?.photoUrl ? <img className="settings-avatar" src={profile.photoUrl} alt="" /> : <div className="settings-avatar settings-avatar-placeholder">{(profile?.displayName || "C").slice(0,1).toUpperCase()}</div>}
                <div><strong>{profile?.displayName}</strong><span>@{profile?.username}</span><small>{profile?.centroId}</small></div>
                <a className="quiet-button" href="/profile">Изменить профиль</a>
              </div>
              <div className="settings-row"><div><strong>Электронная почта</strong><span>{user.email}</span></div><span className="settings-status">Подтверждена</span></div>
              <div className="settings-row"><div><strong>Язык</strong><span>Русский</span></div><span className="coming-soon-badge">Другие языки позже</span></div>
            </div>}
            {section === "appearance" && <div className="settings-group">
              <p className="settings-intro">Выберите, как CENTRO будет выглядеть на этом устройстве.</p>
              <div className="appearance-options">
                {([
                  ["system", "Как в системе", "Автоматически подстраиваться под устройство"],
                  ["light", "Светлая", "Светлый фон и тёмный текст"],
                  ["dark", "Тёмная", "Тёмный фон и светлый текст"],
                ] as Array<[AppearancePreference,string,string]>).map(([value,title,description]) =>
                  <button type="button" key={value} className={appearance === value ? "appearance-option selected" : "appearance-option"} onClick={() => changeAppearance(value)} disabled={busy}>
                    <span className={"appearance-preview appearance-" + value}><i /><i /><i /></span>
                    <span className="appearance-copy"><strong>{title}</strong><small>{description}</small></span>
                    <span className="radio-indicator">{appearance === value ? "●" : "○"}</span>
                  </button>
                )}
              </div>
            </div>}
            {section === "privacy" && <div className="settings-group">
              <div className="settings-info-card"><strong>Ваш email скрыт</strong><p>Электронная почта хранится в закрытых данных аккаунта и не входит в публичный профиль.</p></div>
              <div className="settings-info-card"><strong>Лента доступна подтверждённым аккаунтам</strong><p>Профили, публикации, реакции и комментарии доступны пользователям с подтверждённым email.</p></div>
              <div className="settings-placeholder">Настройки видимости профиля, блокировки и приватных сообщений добавим по мере появления этих функций.</div>
            </div>}
            {section === "notifications" && <div className="settings-placeholder">Уведомления ещё не подключены. Когда появятся ответы, подписки и сообщения, здесь можно будет выбрать, о чём CENTRO сообщает.</div>}
            {section === "devices" && <div className="settings-group">
              <div className="settings-row"><div><strong>Сменить пароль</strong><span>Мы отправим ссылку на {user.email}.</span></div><button className="quiet-button" onClick={resetPassword} disabled={busy}>{busy ? "Отправляем…" : "Отправить ссылку"}</button></div>
              <div className="settings-info-card"><strong>Защита аккаунта</strong><p>Для публикаций и настроек требуется подтверждённый email.</p></div>
              <div className="settings-row"><div><strong>Выйти из аккаунта</strong><span>На этом устройстве.</span></div><button className="danger-button" onClick={leaveAccount} disabled={busy}>Выйти</button></div>
            </div>}
            {section === "data" && <div className="settings-placeholder">Управление медиа и памятью появится вместе с загрузкой фото и видео. Сейчас CENTRO хранит текстовые публикации и настройки аккаунта.</div>}
            {section === "help" && <div className="settings-placeholder">Раздел помощи добавим позже. Пока можно вернуться в ленту или продолжить настройку профиля.</div>}
          </section>
        </div>
      </div>
    </main>
  );
}

"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase/client";

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    if (!auth) { setReady(true); return; }
    return onAuthStateChanged(auth, (next) => { setUser(next); setReady(true); });
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem("centro-theme");
    const next = saved === "light" || saved === "dark" ? saved :
      window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
  }, []);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem("centro-theme", next);
  }

  return (
    <main className="workspace-page">
      <header className="workspace-header">
        <a className="brand" href="/" aria-label="CENTRO — главная"><span className="brand-mark">C</span><span>CENTRO</span></a>
        <div className="workspace-header-actions">
          <button className="quiet-button" onClick={toggleTheme}>{theme === "light" ? "Тёмная тема" : "Светлая тема"}</button>
          {user?.emailVerified
            ? <a className="workspace-link" href="/profile">Мой профиль</a>
            : <a className="workspace-link" href="/auth">Войти</a>}
          <a className="workspace-link" href="/settings">Настройки</a>
        </div>
      </header>
      <section className="workspace-content home-welcome">
        <div className="workspace-card">
          <p className="eyebrow">ВАШЕ ПРОСТРАНСТВО</p>
          <h1>Добро пожаловать в CENTRO</h1>
          <p>{!ready ? "Проверяем вход…" : user?.emailVerified
            ? `Вы вошли как ${user.displayName || user.email}. Здесь можно управлять своим профилем и настройками аккаунта.`
            : "Создайте аккаунт или войдите, чтобы настроить профиль и параметры аккаунта."}</p>
          <div className="home-actions">
            {user?.emailVerified
              ? <a className="publish-button" href="/profile">Открыть профиль</a>
              : <a className="publish-button" href="/auth">Войти или зарегистрироваться</a>}
            <a className="quiet-button" href="/settings">Настройки</a>
          </div>
        </div>
      </section>
    </main>
  );
}

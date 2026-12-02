"use client";

import { FirebaseError } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { auth, firebaseConfigured } from "@/lib/firebase/client";
import { createCentroProfile, markPrivateEmailVerified } from "@/lib/firebase/profiles";

function errorText(error: unknown) {
  if (error instanceof FirebaseError) {
    if (error.code === "auth/email-already-in-use") return "Этот email уже зарегистрирован. Войдите в аккаунт.";
    if (error.code === "auth/invalid-email") return "Проверьте адрес электронной почты.";
    if (error.code === "auth/weak-password") return "Пароль должен содержать не менее 8 символов.";
    if (error.code === "auth/invalid-credential") return "Email или пароль указаны неверно.";
    if (error.code === "permission-denied") return "Firebase пока не принял настройки базы. Попробуйте позже.";
  }
  return error instanceof Error ? error.message : "Не удалось выполнить запрос. Попробуйте ещё раз.";
}

export default function AuthPage() {
  const router = useRouter();
  const [registering, setRegistering] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [centroId, setCentroId] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    setError("");
    setCentroId("");
    if (!firebaseConfigured || !auth) {
      setError("Firebase не настроен. Добавьте NEXT_PUBLIC_FIREBASE_* переменные в Vercel.");
      return;
    }

    setBusy(true);
    try {
      if (registering) {
        const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
        let id: string;
        try {
          id = await createCentroProfile(user, { displayName: displayName.trim(), username: username.trim().toLowerCase() });
        } catch (profileError) {
          await deleteUser(user).catch(() => undefined);
          throw profileError;
        }
        let sent = true;
        try {
          await sendEmailVerification(user);
        } catch {
          sent = false;
        }
        await signOut(auth);
        setCentroId(id);
        setNotice(sent
          ? "Письмо для подтверждения отправлено на " + email.trim() + ". Подтвердите адрес, затем войдите."
          : "Аккаунт создан, но письмо не отправлено. Войдите и запросите его повторно.");
        setRegistering(false);
      } else {
        const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
        await reload(user);
        await user.getIdToken(true);
        if (!user.emailVerified) {
          await sendEmailVerification(user).catch(() => undefined);
          await signOut(auth);
          setNotice("Подтвердите email по ссылке из письма, затем войдите снова.");
          return;
        }
        await markPrivateEmailVerified(user);
        router.replace("/");
      }
    } catch (submitError) {
      setError(errorText(submitError));
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    setNotice("");
    setError("");
    if (!auth || !email.trim()) {
      setError("Сначала введите email.");
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice("Если аккаунт существует, письмо для восстановления пароля отправлено.");
    } catch (resetError) {
      setError(errorText(resetError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <a className="brand auth-brand" href="/" aria-label="CENTRO — главная">
          <span className="brand-mark">C</span><span>CENTRO</span>
        </a>
        <p className="eyebrow">ВАШЕ ПРОСТРАНСТВО</p>
        <h1>{registering ? "Создать аккаунт" : "Войти в CENTRO"}</h1>
        <p className="auth-description">Email и пароль защищают вход. CENTRO ID назначается автоматически и остаётся постоянным.</p>

        <div className="auth-mode" role="tablist" aria-label="Вход или регистрация">
          <button type="button" role="tab" aria-selected={!registering} className={!registering ? "selected" : ""}
            onClick={() => { setRegistering(false); setNotice(""); setError(""); }}>Войти</button>
          <button type="button" role="tab" aria-selected={registering} className={registering ? "selected" : ""}
            onClick={() => { setRegistering(true); setNotice(""); setError(""); }}>Регистрация</button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          {registering && <>
            <label>Имя
              <input autoComplete="name" maxLength={50} minLength={1} required value={displayName}
                onChange={(event) => setDisplayName(event.target.value)} />
            </label>
            <label>Никнейм
              <input autoComplete="username" maxLength={24} minLength={3} pattern="[a-zA-Z0-9_]{3,24}" required
                value={username} onChange={(event) => setUsername(event.target.value.toLowerCase())} />
              <small>3–24 символа: латинские буквы, цифры и подчёркивание.</small>
            </label>
          </>}
          <label>Email
            <input autoComplete="email" required type="email" value={email}
              onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label>Пароль
            <input autoComplete={registering ? "new-password" : "current-password"} minLength={8} required
              type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
            {registering && <small>Не менее 8 символов.</small>}
          </label>
          <button className="publish-button auth-submit" disabled={busy} type="submit">
            {busy ? "Подождите…" : registering ? "Создать аккаунт" : "Войти"}
          </button>
          {!registering && <button className="text-link auth-reset" disabled={busy} type="button" onClick={resetPassword}>Забыли пароль?</button>}
        </form>

        <p className="auth-note">Вход по CENTRO ID подключим отдельным защищённым серверным этапом. Пока используйте email.</p>
        {centroId && <p className="auth-id">Ваш CENTRO ID: <strong>{centroId}</strong></p>}
        {notice && <p className="auth-notice" role="status">{notice}</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <a className="auth-back" href="/">Вернуться на главную</a>
      </section>
    </main>
  );
}

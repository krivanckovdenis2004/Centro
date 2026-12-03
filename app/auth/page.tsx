"use client";

import { FirebaseError } from "firebase/app";
import { useEffect, useState, type FormEvent } from "react";
import {
  createUserWithEmailAndPassword, deleteUser, onAuthStateChanged, reload,
  sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
} from "firebase/auth";
import { useRouter } from "next/navigation";
import { auth, firebaseConfigured } from "@/lib/firebase/client";
import { createCentroProfile, markPrivateEmailVerified, UsernameTakenError } from "@/lib/firebase/profiles";

function errorText(error: unknown) {
  if (error instanceof FirebaseError) {
    if (error.code === "auth/invalid-email") return "Проверьте адрес электронной почты.";
    if (error.code === "auth/weak-password") return "Пароль должен содержать не менее 8 символов.";
    if (error.code === "auth/invalid-credential") return "Email или пароль указаны неверно.";
    if (error.code === "permission-denied") return "Не удалось создать профиль. Попробуйте ещё раз.";
  }
  return error instanceof Error ? error.message : "Не удалось выполнить запрос. Попробуйте ещё раз.";
}

function usernameSeed(email: string) {
  const raw = (email.split("@")[0] || "centro").toLowerCase()
    .replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, "");
  return raw.length >= 3 ? raw.slice(0, 20) : "user_" + raw;
}
function displayNameSeed(email: string) {
  const raw = email.split("@")[0] || "Пользователь";
  return raw.replace(/[._-]+/g, " ").slice(0, 50);
}

export default function AuthPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (user) => {
      if (user?.emailVerified) router.replace("/profile");
    });
  }, [router]);

  async function createAccount(address: string, secret: string) {
    if (!auth) throw new Error("Firebase не настроен.");
    const { user } = await createUserWithEmailAndPassword(auth, address, secret);
    const seed = usernameSeed(address);
    let created = false;
    try {
      for (let attempt = 0; attempt < 20 && !created; attempt += 1) {
        const suffix = attempt === 0 ? "" : "_" + String(attempt);
        const username = seed.slice(0, 24 - suffix.length) + suffix;
        try {
          await createCentroProfile(user, { displayName: displayNameSeed(address), username });
          created = true;
        } catch (profileError) {
          if (!(profileError instanceof UsernameTakenError)) throw profileError;
        }
      }
      if (!created) throw new Error("Не удалось подобрать свободный никнейм. Попробуйте позже.");
    } catch (profileError) {
      await deleteUser(user).catch(() => undefined);
      throw profileError;
    }
    let sent = true;
    try {
      await sendEmailVerification(user);
    } catch { sent = false; }
    await signOut(auth);
    setNotice(sent
      ? "Проверьте почту и подтвердите адрес. После этого введите email и пароль здесь, чтобы открыть профиль."
      : "Аккаунт создан. Не удалось отправить письмо сейчас; попробуйте войти позже, чтобы отправить подтверждение повторно.");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(""); setError("");
    if (!firebaseConfigured || !auth) {
      setError("Сервис входа пока не настроен.");
      return;
    }
    const address = email.trim().toLowerCase();
    setBusy(true);
    try {
      let existingAccount = false;
      try {
        await createAccount(address, password);
      } catch (creationError) {
        if (creationError instanceof FirebaseError && creationError.code === "auth/email-already-in-use") {
          existingAccount = true;
        } else {
          throw creationError;
        }
      }
      if (existingAccount) {
        const { user } = await signInWithEmailAndPassword(auth, address, password);
        await reload(user);
        await user.getIdToken(true);
        if (!user.emailVerified) {
          await sendEmailVerification(user).catch(() => undefined);
          await signOut(auth);
          setNotice("Подтвердите email по ссылке из письма. Мы отправили письмо повторно.");
          return;
        }
        await markPrivateEmailVerified(user);
        router.replace("/profile");
      }
    } catch (submitError) {
      setError(errorText(submitError));
    } finally { setBusy(false); }
  }

  async function resetPassword() {
    setNotice(""); setError("");
    if (!auth || !email.trim()) { setError("Сначала введите email."); return; }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice("Если аккаунт существует, письмо для смены пароля отправлено.");
    } catch (resetError) { setError(errorText(resetError)); }
    finally { setBusy(false); }
  }

  return <main className="auth-page">
    <section className="auth-card">
      <a className="brand auth-brand" href="/" aria-label="CENTRO"><span className="brand-mark">C</span><span>CENTRO</span></a>
      <p className="eyebrow">ВАШЕ ПРОСТРАНСТВО</p>
      <h1>Войти в CENTRO</h1>
      <p className="auth-description">Введите email и пароль. Если аккаунт новый, мы создадим его и отправим письмо для подтверждения.</p>
      <form className="auth-form" onSubmit={submit}>
        <label>Email<input autoComplete="email" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>Пароль<input autoComplete="current-password" minLength={8} required type="password" value={password} onChange={(event) => setPassword(event.target.value)} /><small>Не менее 8 символов.</small></label>
        <button className="publish-button auth-submit" disabled={busy} type="submit">{busy ? "Подождите…" : "Продолжить"}</button>
        <button className="text-link auth-reset" disabled={busy} type="button" onClick={resetPassword}>Забыли пароль?</button>
      </form>
      {notice && <p className="auth-notice" role="status">{notice}</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
    </section>
  </main>;
}

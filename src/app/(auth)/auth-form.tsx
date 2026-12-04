"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

type AuthFormProps = { mode: "login" | "register"; returnTo?: string };

export default function AuthForm({ mode, returnTo }: AuthFormProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const isRegister = mode === "register";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);

    const formData = new FormData(event.currentTarget);
    const payload: Record<string, string> = {
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
    };
    if (isRegister) payload.displayName = String(formData.get("displayName") ?? "");

    try {
      const response = await fetch(`/api/auth/${isRegister ? "register" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: { error?: string; workspaceHref?: string } = await response.json();

      if (!response.ok) {
        setError(result.error ?? "Please try again.");
        return;
      }

      if (isRegister) {
        const safeReturnTo = returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : undefined;
        router.push(safeReturnTo ?? "/onboarding?created=1");
      } else {
        const safeReturnTo = returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : undefined;
        router.push(safeReturnTo ?? result.workspaceHref ?? "/onboarding");
      }
      router.refresh();
    } catch {
      setError("We couldn’t reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <Link className="auth-back-link" href="/">← Back to wedding page</Link>
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-ornament" aria-hidden="true">✦</div>
        <p className="auth-eyebrow">Make My Marriage · Wedding Workspace</p>
        <h1 id="auth-title">{isRegister ? "Create your account" : "Welcome back"}</h1>
        <p className="auth-intro">{isRegister
          ? "Create an account to set up one wedding website. You’ll become its first Admin and can invite your partner and helpers."
          : "Sign in to continue to your wedding workspace."}</p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegister && (
            <label htmlFor="displayName">Full name
              <input id="displayName" name="displayName" type="text" autoComplete="name" minLength={2} maxLength={100} required />
            </label>
          )}
          <label htmlFor="email">Email address
            <input id="email" name="email" type="email" autoComplete="email" maxLength={254} required />
          </label>
          <label htmlFor="password">Password
            <div className="auth-password-field">
              <input className="auth-password-input" id="password" name="password" type={showPassword ? "text" : "password"} autoComplete={isRegister ? "new-password" : "current-password"} minLength={isRegister ? 12 : 1} maxLength={128} required />
              <button
                className="password-visibility-toggle"
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A10.7 10.7 0 0112 5c5.1 0 8.7 4.2 10 7-.4.9-1.1 1.8-2 2.7M6.2 6.2C3.9 7.5 2.5 9.7 2 12c1.3 2.8 4.9 7 10 7 1 0 1.9-.2 2.8-.5" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
                )}
              </button>
            </div>
            {isRegister && <span className="auth-help">Use at least 12 characters.</span>}
          </label>

          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>
            {busy ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? "Already have an account? " : "New to the workspace? "}
          <Link href={`${isRegister ? "/login" : "/signup"}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`}>{isRegister ? "Sign in" : "Create an account"}</Link>
        </p>
        <p className="auth-security-note">Your password is securely hashed and never stored as readable text.</p>
      </section>
    </main>
  );
}

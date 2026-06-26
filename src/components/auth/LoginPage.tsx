"use client";

import { FormEvent, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

export function LoginPage({
  client,
  isConfigured,
  error
}: {
  client: SupabaseClient | null;
  isConfigured: boolean;
  error: string;
}) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || !email.trim()) {
      return;
    }

    setIsSending(true);
    setMessage("");
    const { error: signInError } = await client.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: window.location.origin
      }
    });
    setIsSending(false);

    if (signInError) {
      setMessage(signInError.message);
      return;
    }

    setMessage("登录链接已发送，请打开邮箱里的 magic link。");
  }

  return (
    <main className="app-shell centered-shell">
      <form className="login-panel" onSubmit={handleSubmit}>
        <div>
          <p className="eyebrow">Supabase Free Sync</p>
          <h1>登录背单词</h1>
          <p className="muted">使用 Email Magic Link 登录后，词库和学习记录会同步到 Supabase。</p>
        </div>

        {!isConfigured ? (
          <div className="voice-warning">缺少 Supabase 环境变量：NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY。</div>
        ) : null}

        {error ? <div className="voice-warning">{error}</div> : null}

        <label>
          邮箱
          <input
            className="text-input"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            placeholder="you@example.com"
            disabled={!isConfigured || isSending}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <button className="primary-button" type="submit" disabled={!isConfigured || isSending}>
          {isSending ? "发送中..." : "发送登录链接"}
        </button>
        {message ? <p className="muted">{message}</p> : null}
      </form>
    </main>
  );
}

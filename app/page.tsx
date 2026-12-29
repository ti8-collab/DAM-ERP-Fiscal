"use client";

import { FormEvent, useState } from "react";
import ThemeToggle from "../components/ThemeToggle";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível entrar.");
      const requested = new URLSearchParams(window.location.search).get("next");
      const next = requested && requested.startsWith("/") && !requested.startsWith("//") ? requested : "/fretes";
      window.location.assign(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao autenticar.");
      setLoading(false);
    }
  }

  return (
    <main className="simple-login"><ThemeToggle/>
      <form className="simple-login-card" onSubmit={handleSubmit}>
        <img className="webler-login-logo" src="/logo-webler.svg" alt="Webler" />
        <div className="simple-login-brand"><strong>DΛM ERP Fiscal</strong></div>
        <p className="simple-login-description">Plataforma de gestão empresarial para centralizar informações, acompanhar operações e otimizar processos administrativos e fiscais.</p>
        <h1>Entrar</h1>
        <label htmlFor="username">Usuário</label>
        <input id="username" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} placeholder="Usuário" required />
        <label htmlFor="password">Senha</label>
        <input id="password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Senha" required />
        {error && <p className="simple-login-error" role="alert">{error}</p>}
        <button type="submit" disabled={loading}>{loading ? "Verificando..." : "Acessar"}</button>
        <footer><strong>Desenvolvido por Douglas Antunes M. Filho</strong><span>Tecnologia da Informação</span></footer>
      </form>
    </main>
  );
}

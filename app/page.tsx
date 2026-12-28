"use client";

import { type FormEvent, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
      const params = new URLSearchParams(window.location.search);
      const next = params.get("next");
      window.location.assign(next && next.startsWith("/") && !next.startsWith("//") ? next : "/fretes");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao autenticar.");
      setLoading(false);
    }
  }

  return (
    <main className="login-shell">
      <div className="login-glow glow-one" />
      <div className="login-glow glow-two" />
      <section className="login-card">
        <div className="login-brand">
          <div className="webler-mark" aria-label="Webler"><span>W</span></div>
          <div className="brand-divider" />
          <div className="login-brand-copy"><strong>DΛM <span>ERP FISCAL</span></strong><small>GESTÃO E CONTROLE LOGÍSTICO</small></div>
        </div>
        <div className="login-content">
          <div className="login-security"><ShieldCheck size={15} /> ACESSO CORPORATIVO SEGURO</div>
          <h1>Bem-vindo de volta.</h1>
          <p>Entre com suas credenciais para acessar o ambiente de gestão.</p>
          <form onSubmit={handleSubmit}>
            <label htmlFor="username">Usuário</label>
            <div className="login-input"><UserRound size={17}/><input id="username" autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Digite seu usuário" required /></div>
            <label htmlFor="password">Senha</label>
            <div className="login-input"><LockKeyhole size={17}/><input id="password" type={showPassword?"text":"password"} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Digite sua senha" required /><button type="button" className="password-toggle" aria-label={showPassword?"Ocultar senha":"Mostrar senha"} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>
            {error && <div className="login-error" role="alert">{error}</div>}
            <button className="login-submit" type="submit" disabled={loading}>{loading?"Validando acesso...":"Acessar sistema"} <ArrowRight size={17}/></button>
          </form>
          <div className="login-note"><LockKeyhole size={13}/> Sua sessão é protegida e expira automaticamente após 8 horas.</div>
        </div>
        <footer className="login-footer"><span>© 2026 DΛM ERP Fiscal · Grupo Webler</span><strong>Douglas Antunes M. Filho <i>· TI</i></strong></footer>
      </section>
      <div className="login-bottom-line"><span>TECNOLOGIA • CONTROLE • EFICIÊNCIA</span><span>AMBIENTE DE ACESSO RESTRITO</span></div>
    </main>
  );
}

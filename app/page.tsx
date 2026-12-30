"use client";

import { FormEvent, useState } from "react";
import { ArrowRight, Eye, EyeOff, Fingerprint, LockKeyhole, ShieldCheck, UserRound, Activity, Truck } from "lucide-react";
import ThemeToggle from "../components/ThemeToggle";


function WeblerLogo({ className = "" }: { className?: string }) {
  return <img className={className} src="/logo-webler.svg" alt="Logo oficial Webler" />;
}

export default function LoginPage() {
  const [username,setUsername]=useState("");
  const [password,setPassword]=useState("");
  const [showPassword,setShowPassword]=useState(false);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);

  async function handleSubmit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const response=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username,password})});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error||"Não foi possível entrar.");
      const requested=new URLSearchParams(window.location.search).get("next");
      const next=requested&&requested.startsWith("/")&&!requested.startsWith("//")?requested:"/fretes";
      window.location.assign(next);
    } catch(err) { setError(err instanceof Error?err.message:"Falha ao autenticar."); setLoading(false); }
  }

  return <main className="login-pro">
    <div className="login-pro-grid"/>
    <div className="login-pro-watermark" aria-hidden="true"><WeblerLogo/></div>
    <div className="login-pro-orbit orbit-a"/><div className="login-pro-orbit orbit-b"/>
    <ThemeToggle/>
    <div className="login-pro-layout">
      <section className="login-pro-intro">
        <div className="login-pro-kicker"><span/> CENTRAL DE OPERAÇÕES <span className="kicker-line"/></div>
        <div className="login-pro-logo-wrap"><WeblerLogo/></div>
        <div className="login-pro-title">WEBLER <span>CENTRAL DE OPERAÇÕES</span></div>
        <h1>Inteligência para<br/><em>cada decisão.</em></h1>
        <p>Uma visão integrada das operações, aprovações e informações estratégicas do Grupo Webler.</p>
        <div className="login-pro-signal"><Activity size={15}/><span>SISTEMA DE GESTÃO INTEGRADA</span><i>ONLINE</i></div>
      </section>
      <section className="login-pro-card">
        <div className="login-pro-card-top"><div className="login-pro-card-icon"><Fingerprint size={21}/></div><div><span>ACESSO SEGURO</span><small>IDENTIFICAÇÃO DO USUÁRIO</small></div><ShieldCheck size={18} className="login-pro-shield"/></div>
        <h2>Bem-vindo de volta.</h2>
        <p className="login-pro-subtitle">Entre com suas credenciais para acessar o ambiente.</p>
        <form method="post" onSubmit={handleSubmit}>
          <label htmlFor="username">USUÁRIO</label>
          <div className="login-pro-field"><UserRound size={17}/><input id="username" name="username" autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Informe seu usuário" required/></div>
          <label htmlFor="password">SENHA</label>
          <div className="login-pro-field"><LockKeyhole size={17}/><input id="password" name="password" type={showPassword?"text":"password"} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Informe sua senha" required/><button type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?"Ocultar senha":"Mostrar senha"}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div>
          {error&&<div className="login-pro-error" role="alert">{error}</div>}
          <button className="login-pro-submit" type="submit" disabled={loading}>{loading?"AUTENTICANDO...":"ACESSAR PLATAFORMA"} <ArrowRight size={17}/></button>
        </form>
        <div className="login-pro-secure"><LockKeyhole size={13}/> CONEXÃO PROTEGIDA · ACESSO MONITORADO</div>
      </section>
    </div>
    <footer className="login-pro-footer" style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:"7px",textAlign:"center",width:"100%",lineHeight:1.5,padding:"18px 16px"}}><span>© 2026 WEBLER · CENTRAL DE OPERAÇÕES</span><span>DESENVOLVIDO POR DOUGLAS ANTUNES M. FILHO</span><span>TECNOLOGIA DA INFORMAÇÃO</span></footer>
  </main>;
}

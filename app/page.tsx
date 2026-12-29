"use client";

import { FormEvent, useState } from "react";
import { ArrowRight, Eye, EyeOff, Fingerprint, LockKeyhole, ShieldCheck, UserRound, Activity, Truck } from "lucide-react";
import ThemeToggle from "../components/ThemeToggle";


function WeblerLogo({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 440 450" width="440" height="450" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Logo Webler" xmlns="http://www.w3.org/2000/svg">
    <g fill="#5CBA57">
      <path d="M160 64c-16 18-15 43 1 61 12 13 28 19 51 19-1-26-7-43-26-54-11-7-19-14-26-26Z"/>
      <path d="M332 7c-22 27-46 50-82 79-12 10-13 32-1 55 31 8 68-4 91-29 31-33 38-73-8-105Z"/>
      <path d="M7 172h100l39 147 52-107 61-53-41 235H94L7 172Z"/>
      <path d="M339 172h90l-79 222H245l-28-82 32-114 54 120 36-144Z"/>
    </g>
    <text x="220" y="438" textAnchor="middle" fill="#5CBA57" fontSize="47" fontWeight="900" fontStyle="italic" letterSpacing="-2">WEBLER</text>
  </svg>;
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
        <div className="login-pro-title">DΛM <span>ERP FISCAL</span></div>
        <h1>Inteligência para<br/><em>cada decisão.</em></h1>
        <p>Uma visão integrada das operações, aprovações e informações estratégicas do Grupo Webler.</p>\n        <div className="login-truck-motion" aria-hidden="true"><Truck size={104} strokeWidth={1.35} /></div>
        <div className="login-pro-signal"><Activity size={15}/><span>SISTEMA DE GESTÃO INTEGRADA</span><i>ONLINE</i></div>
      </section>
      <section className="login-pro-card">
        <div className="login-pro-card-top"><div className="login-pro-card-icon"><Fingerprint size={21}/></div><div><span>ACESSO SEGURO</span><small>IDENTIFICAÇÃO DO USUÁRIO</small></div><ShieldCheck size={18} className="login-pro-shield"/></div>
        <h2>Bem-vindo de volta.</h2>
        <p className="login-pro-subtitle">Entre com suas credenciais para acessar o ambiente.</p>
        <form onSubmit={handleSubmit}>
          <label htmlFor="username">USUÁRIO</label>
          <div className="login-pro-field"><UserRound size={17}/><input id="username" autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Informe seu usuário" required/></div>
          <label htmlFor="password">SENHA</label>
          <div className="login-pro-field"><LockKeyhole size={17}/><input id="password" type={showPassword?"text":"password"} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Informe sua senha" required/><button type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?"Ocultar senha":"Mostrar senha"}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div>
          {error&&<div className="login-pro-error" role="alert">{error}</div>}
          <button className="login-pro-submit" type="submit" disabled={loading}>{loading?"AUTENTICANDO...":"ACESSAR PLATAFORMA"} <ArrowRight size={17}/></button>
        </form>
        <div className="login-pro-secure"><LockKeyhole size={13}/> CONEXÃO PROTEGIDA · ACESSO MONITORADO</div>
      </section>
    </div>
    <footer className="login-pro-footer" style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:"7px",textAlign:"center",width:"100%",lineHeight:1.5,padding:"18px 16px"}}><span>© 2026 DΛM ERP FISCAL · GRUPO WEBLER</span><span>DESENVOLVIDO POR DOUGLAS ANTUNES M. FILHO</span><span>TECNOLOGIA DA INFORMAÇÃO</span></footer>
  </main>;
}

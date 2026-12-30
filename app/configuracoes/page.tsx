"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ThemeToggle from "../../components/ThemeToggle";
import { ArrowLeft, Check, Monitor, Moon, Palette, Sun, Type, RotateCcw, ShieldCheck } from "lucide-react";

type Theme = "dark" | "light";
type Accent = "green" | "gold" | "blue";
type Density = "comfortable" | "compact";

export default function SettingsPage() {
  const [theme, setTheme] = useState<Theme>("dark");
  const [accent, setAccent] = useState<Accent>("green");
  const [density, setDensity] = useState<Density>("comfortable");
  const [motion, setMotion] = useState(true);
  const [saved, setSaved] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const storedTheme = localStorage.getItem("dam-theme");
    const storedAccent = localStorage.getItem("dam-accent");
    const storedDensity = localStorage.getItem("dam-density");
    const storedMotion = localStorage.getItem("dam-motion");
    const nextTheme = storedTheme === "light" ? "light" : "dark";
    const nextAccent = storedAccent === "gold" || storedAccent === "blue" ? storedAccent : "green";
    const nextDensity = storedDensity === "compact" ? "compact" : "comfortable";
    const nextMotion = storedMotion !== "false";
    setTheme(nextTheme); setAccent(nextAccent); setDensity(nextDensity); setMotion(nextMotion);
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.dataset.accent = nextAccent;
    document.documentElement.dataset.density = nextDensity;
    document.documentElement.dataset.motion = String(nextMotion);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  function previewTheme(value: Theme) { setTheme(value); }
  function previewAccent(value: Accent) { setAccent(value); }
  function previewDensity(value: Density) { setDensity(value); }
  function previewMotion(value: boolean) { setMotion(value); }

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.accent = accent;
    document.documentElement.dataset.density = density;
    document.documentElement.dataset.motion = String(motion);
  }, [theme, accent, density, motion]);

  function save() {
    localStorage.setItem("dam-theme", theme);
    localStorage.setItem("dam-accent", accent);
    localStorage.setItem("dam-density", density);
    localStorage.setItem("dam-motion", String(motion));
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.accent = accent;
    document.documentElement.dataset.density = density;
    document.documentElement.dataset.motion = String(motion);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2600);
  }

  function reset() {
    setTheme("dark"); setAccent("green"); setDensity("comfortable"); setMotion(true);
    localStorage.setItem("dam-theme", "dark"); localStorage.setItem("dam-accent", "green");
    localStorage.setItem("dam-density", "comfortable"); localStorage.setItem("dam-motion", "true");
    document.documentElement.dataset.theme = "dark"; document.documentElement.dataset.accent = "green";
    document.documentElement.dataset.density = "comfortable"; document.documentElement.dataset.motion = "true";
    setSaved(false);
  }

  return <main className="settings-shell">
    <ThemeToggle />
    <div className="settings-wrap">
      <header className="settings-header">
        <div className="settings-brand"><img src="/logo-webler.svg" alt="Webler"/><div><b>WEBLER</b><small>GRUPO WEBLER · CENTRAL DE PERSONALIZAÇÃO</small></div></div>
        <Link href="/fretes" className="settings-back"><ArrowLeft size={15}/> Voltar ao sistema</Link>
      </header>
      <div className="settings-heading"><span>AMBIENTE DE TRABALHO</span><h1>Personalização</h1><p>Configure a aparência e a experiência visual do seu ambiente. As preferências ficam salvas neste navegador.</p></div>
      <div className="settings-layout">
        <section className="settings-card">
          <div className="settings-card-title"><Monitor/><div><b>Aparência</b><small>Escolha como o sistema será exibido</small></div></div>
          <div className="settings-options">
            <button className={theme === "dark" ? "settings-choice selected" : "settings-choice"} onClick={() => previewTheme("dark")}><Moon/><span><b>Modo escuro</b><small>Visual escuro para ambientes com pouca luz</small></span>{theme === "dark" && <Check/>}</button>
            <button className={theme === "light" ? "settings-choice selected" : "settings-choice"} onClick={() => previewTheme("light")}><Sun/><span><b>Modo claro</b><small>Visual claro para ambientes iluminados</small></span>{theme === "light" && <Check/>}</button>
          </div>
        </section>
        <section className="settings-card">
          <div className="settings-card-title"><Palette/><div><b>Cor de destaque</b><small>Personalize os elementos de ação e seleção</small></div></div>
          <div className="settings-colors">
            {(["green","gold","blue"] as Accent[]).map((color) => <button key={color} className={accent === color ? "settings-color selected" : "settings-color"} onClick={() => previewAccent(color)}><i className={"swatch "+color}/><span>{color === "green" ? "Verde Webler" : color === "gold" ? "Dourado" : "Azul"}</span>{accent === color && <Check size={15}/>}</button>)}
          </div>
        </section>
        <section className="settings-card">
          <div className="settings-card-title"><Type/><div><b>Densidade da interface</b><small>Ajuste o espaçamento das informações</small></div></div>
          <div className="settings-segment"><button className={density === "comfortable" ? "active" : ""} onClick={() => previewDensity("comfortable")}>Confortável</button><button className={density === "compact" ? "active" : ""} onClick={() => previewDensity("compact")}>Compacta</button></div>
        </section>
        <section className="settings-card settings-preference">
          <div className="settings-card-title"><ShieldCheck/><div><b>Experiência</b><small>Preferências adicionais de navegação</small></div></div>
          <label className="settings-switch"><span><b>Animações da interface</b><small>Transições suaves em gráficos e elementos</small></span><input type="checkbox" checked={motion} onChange={e => previewMotion(e.target.checked)}/><i/></label>
        </section>
      </div>
      <div className="settings-actions"><button className="settings-reset" onClick={reset}><RotateCcw size={15}/> Restaurar padrão</button><button className="settings-save" onClick={save}>Salvar personalização <Check size={16}/></button></div>
      {saved && <div className="settings-saved"><Check size={16}/> Preferências salvas neste navegador.</div>}
      <footer className="settings-footer"><span>© 2026 WEBLER · Central de Operações</span><span>TECNOLOGIA DA INFORMAÇÃO</span></footer>
    </div>
  </main>;
}

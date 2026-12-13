import { useEffect, useState } from "react";
import { sb } from "../config.js";
import { Simbolo } from "./Logo.jsx";
import Garimpeiro from "./Garimpeiro.jsx";
import Ceu, { PERIODOS, periodoAgora } from "./Ceu.jsx";

export default function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState(false);   // "Criar conta" ainda nao existe: so avisa
  const [ver, setVer] = useState(false);   // olhinho: mostra a senha digitada
  // ceu conforme o horario local de quem acessa (para ver outro: ?ceu=<periodo> no endereco)
  const pedido = new URLSearchParams(location.search).get("ceu");
  const periodo = PERIODOS.includes(pedido) ? pedido : periodoAgora();

  async function entrar(e) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: senha });
    setEnviando(false);
    if (error) setErro(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
    else setSenha("");
  }

  // iPhone: a cor do "theme-color" (verde) aparecia no vao embaixo ao arrastar com o teclado aberto.
  // Na entrada, tira essa cor e deixa o navegador usar o fundo da propria pagina; volta ao sair.
  useEffect(() => {
    const m = document.querySelector('meta[name="theme-color"]');
    const cor = m?.getAttribute("content");
    m?.remove();
    return () => { if (m && cor) { m.setAttribute("content", cor); document.head.appendChild(m); } };
  }, []);

  // Celular: enquanto se digita (teclado aberto), a cena some e fica so o formulario; volta ao sair do campo.
  // So muda a classe; a pagina continua rolando normalmente (inclusive puxar para atualizar).
  const [digitando, setDigitando] = useState(false);

  return (
    <div className={"login" + (digitando ? " teclado" : "")}>
      <section className={"login-art" + (periodo ? " p-" + periodo : "")}>
        <Ceu periodo={periodo} />
        <div>
          {/* o simbolo e o proprio "g": logo + "arimpo" = garimpo */}
          <h1 className="login-marca" aria-label="garimpo"><Simbolo destaque /><span aria-hidden="true">arimpo</span></h1>
          <p>Encontre as vagas que <b>combinam com você</b>.</p>
        </div>
        <Garimpeiro />
      </section>
      <section className="login-form">
        <form onSubmit={entrar} onFocus={(e) => e.target.matches("input") && setDigitando(true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setDigitando(false)}>
          <h2>Entrar</h2>
          <label>
            E-mail
            <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Senha
            <span className="senha-campo">
              <input type={ver ? "text" : "password"} autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
              <button type="button" className="olho" onClick={() => setVer(!ver)} aria-label={ver ? "Esconder senha" : "Mostrar senha"} aria-pressed={ver} title={ver ? "Esconder senha" : "Mostrar senha"}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
                  {ver && <path d="M4 4l16 16" />}
                </svg>
              </button>
            </span>
          </label>
          <button className="btn pri" type="submit" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
          <div className="err" role="alert">{erro}</div>
          {aviso
            ? <p className="em-breve" role="status"><b>Em breve!</b> O cadastro ainda vai ser liberado.</p>
            : <p className="criar">Ainda não tem conta? <button type="button" onClick={() => setAviso(true)}>Criar conta</button></p>}
        </form>
      </section>
    </div>
  );
}

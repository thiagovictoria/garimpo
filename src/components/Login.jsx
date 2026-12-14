import { useEffect, useState } from "react";
import { sb } from "../config.js";
import { Simbolo } from "./Logo.jsx";
import Garimpeiro from "./Garimpeiro.jsx";
import Ceu, { ESTACOES, PERIODOS, Vento, estacaoAgora, periodoAgora } from "./Ceu.jsx";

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
  // estacao do ano do lugar de quem acessa (para ver outra: ?estacao=primavera|verao|outono|inverno)
  const pedidaE = new URLSearchParams(location.search).get("estacao");
  const estacao = ESTACOES.includes(pedidaE) ? pedidaE : estacaoAgora();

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

  // Celular: enquanto o e-mail ou a senha estao em foco (teclado aberto), arrastar o dedo nao rola nada.
  // Fora disso, tudo normal (inclusive puxar para atualizar).
  useEffect(() => {
    const mover = (e) => { if (document.activeElement?.matches?.(".login-form input")) e.preventDefault(); };
    document.addEventListener("touchmove", mover, { passive: false });
    return () => document.removeEventListener("touchmove", mover);
  }, []);

  return (
    <div className="login">
      <section className={"login-art" + (periodo ? " p-" + periodo : "") + " e-" + estacao}>
        <Ceu periodo={periodo} estacao={estacao} />
        <div>
          {/* o simbolo e o proprio "g": logo + "arimpo" = garimpo */}
          <h1 className="login-marca" aria-label="garimpo"><Simbolo destaque /><span aria-hidden="true">arimpo</span></h1>
          <p>Encontre as vagas que <b>combinam com você</b>.</p>
        </div>
        <Garimpeiro />
        <div className="luar" aria-hidden="true" />
        <div className="reflexo" aria-hidden="true"><i /><i /><i /><i /></div>
        <Vento estacao={estacao} />
        <div className="grao" aria-hidden="true" />
      </section>
      <section className="login-form">
        <form onSubmit={entrar}>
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

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ABAS, CAND_COLS, LISTA_COLS, PLATAFORMAS, REC, SITUACOES, STATUS, nomePlataforma, parada, sb } from "./config.js";
import Kanban from "./components/Kanban.jsx";
import { fLocal, fModalidade, guardar, ms } from "./format.js";
import Login from "./components/Login.jsx";
import Resumo from "./components/Resumo.jsx";
import VagaLinha from "./components/VagaLinha.jsx";
import Detalhe from "./components/Detalhe.jsx";
import Aviso from "./components/Aviso.jsx";
import VisaoGeral from "./components/VisaoGeral.jsx";
import Logo from "./components/Logo.jsx";
import { enviarFoto, urlFoto } from "./foto.js";
import { anosDasVagas, aplicarSelecao, noPeriodo, semSelecao } from "./periodo.js";

const ORDENS = {
  nota: (x, y) => (y.vaga.nota_match ?? -1) - (x.vaga.nota_match ?? -1) || ms(y.vaga.publicado_em) - ms(x.vaga.publicado_em),
  data: (x, y) => ms(y.vaga.publicado_em) - ms(x.vaga.publicado_em),
  prazo: (x, y) => (x.vaga.prazo_inscricao || "9999").localeCompare(y.vaga.prazo_inscricao || "9999"),
};
// Icones do menu da conta (traco fino, na cor do texto)
const Icone = ({ d }) => (
  <svg className="ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ICONES = {
  atualizar: <><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></>,
  foto: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  sair: <><path d="M15 4h4v16h-4" /><path d="M10 8l-4 4 4 4" /><path d="M6 12h10" /></>,
};
const ROTULO_ABAS = [["visao", "Visão geral"], ["vagas", "Vagas"], ["candidaturas", "Candidaturas"]];
const unicos = (lista) => [...new Set(lista)].sort((a, b) => a.localeCompare(b, "pt-BR"));
const RECARREGAR_MIN = 5; // busca dados novos sozinho a cada 5 minutos
// "há 34 min", "há 2 h", "há 3 dias"
const atras = (d) => {
  const min = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  if (min < 60) return `há ${min} min`;
  if (min < 1440) return `há ${Math.floor(min / 60)} h`;
  return `há ${Math.floor(min / 1440)} dia${min >= 2880 ? "s" : ""}`;
};
// "17:10" (ou "28/11 17:10" se nao for hoje)
const hm = (d) => {
  const x = new Date(d);
  const hoje = new Date().toDateString() === x.toDateString();
  return x.toLocaleString("pt-BR", hoje ? { hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

export default function App() {
  const [sessao, setSessao] = useState(undefined); // undefined = ainda verificando
  const [todos, setItens] = useState([]);   // todas as vagas; "itens" = so as da plataforma escolhida
  const [ultimas, setUltimas] = useState({});   // ultima coleta de cada plataforma
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [paradas, setParadas] = useState(false);   // card "Paradas" da aba Candidaturas filtra o kanban
  const [aba, setAba] = useState(() => { const t = guardar.get("tab", "visao"); return ROTULO_ABAS.some(([k]) => k === t) ? t : "vagas"; });
  const [sit, setSit] = useState("avaliar");
  const [periodo, setPeriodo] = useState(guardar.get("periodo", "7"));
  const [selVisao, setSelVisao] = useState(semSelecao);
  const [loc, setLoc] = useState("todas");
  const [mod, setMod] = useState("todos");
  const [plat, setPlat] = useState(() => guardar.get("plat", "todas"));
  const [atualizadoEm, setAtualizadoEm] = useState(null);
  const [menu, setMenu] = useState(false);
  const [foto, setFoto] = useState(null);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const arquivoFoto = useRef();
  const [rec, setRec] = useState(() => { const r = guardar.get("rec", "todas"); return r === "eliminado" ? "todas" : r; });
  const [ordem, setOrdem] = useState(guardar.get("ord", "nota"));
  const [busca, setBusca] = useState("");
  const [aberta, setAberta] = useState(null);
  const [toast, setToast] = useState(null);
  const timer = useRef();

  // ---------- login ----------
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = sb.auth.onAuthStateChange((_ev, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // ---------- dados ----------
  const carregar = useCallback(async () => {
    setCarregando(true);
    const todos = [];
    for (let de = 0; ; de += 1000) {
      const { data, error } = await sb.from("garimpo_candidaturas").select(LISTA_COLS).range(de, de + 999);
      if (error) { setErro(error.message); setCarregando(false); return; }
      todos.push(...data.filter((x) => x.vaga));
      if (data.length < 1000) break;
    }
    // ultima coleta do robo em cada plataforma
    const ex = {};
    for (const [p, t] of [["gupy", "gupy_execucoes"], ["solides", "solides_execucoes"], ["greenhouse", "greenhouse_execucoes"], ["ashby", "ashby_execucoes"], ["lever", "lever_execucoes"], ["indeed", "indeed_execucoes"]]) {
      const { data } = await sb.from(t).select("ciclo,terminado_em,sucesso,novas_aprovadas,erros")
        .order("ciclo", { ascending: false }).limit(1);
      if (data && data[0]) ex[p] = data[0];
    }
    setItens(todos);
    setUltimas(ex);
    setErro("");
    setAtualizadoEm(new Date());
    setCarregando(false);
  }, []);

  const logado = !!sessao;
  const uid = sessao && sessao.user.id;
  useEffect(() => { if (uid) urlFoto(uid).then(setFoto); else setFoto(null); }, [uid]);

  async function trocarFoto(e) {
    const arq = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!arq) return;
    setEnviandoFoto(true);
    try { setFoto(await enviarFoto(uid, arq)); avisar("Foto atualizada"); }
    catch (err) { avisar("Não consegui trocar a foto: " + (err.message || err)); }
    setEnviandoFoto(false);
  }
  useEffect(() => { if (logado) carregar(); }, [logado, carregar]);

  // atualiza sozinho: ao voltar para a pagina e a cada RECARREGAR_MIN minutos (nunca com o detalhe aberto)
  useEffect(() => {
    if (!logado) return;
    const f = () => { if (document.visibilityState === "visible" && !aberta) carregar(); };
    document.addEventListener("visibilitychange", f);
    const t = setInterval(f, RECARREGAR_MIN * 60000);
    return () => { document.removeEventListener("visibilitychange", f); clearInterval(t); };
  }, [logado, aberta, carregar]);

  // ---------- avisos ----------
  function avisar(msg, desfazer) {
    clearTimeout(timer.current);
    setToast({ msg, desfazer });
    timer.current = setTimeout(() => setToast(null), desfazer ? 7000 : 3500);
  }

  async function gravar(chave, patch) {
    const { data, error } = await sb.from("garimpo_candidaturas").update(patch).eq("chave_unica", chave).select(CAND_COLS);
    if (error || !data || !data.length) {
      avisar("Não foi possível salvar" + (error ? ": " + error.message : " (sem permissão)"));
      return null;
    }
    setItens((lista) => lista.map((x) => (x.chave_unica === chave ? { ...x, ...data[0] } : x)));
    return data[0];
  }

  // muda a situacao (e o que mais vier em extra); silencioso = sem "Desfazer"
  async function mudar(it, novo, extra = {}, silencioso = false) {
    const antes = { status: it.status, data_inscricao: it.data_inscricao, inscrito_por: it.inscrito_por, observacoes: it.observacoes, etapa: it.etapa };
    const patch = { ...extra, status: novo };
    // marcou "Inscrito": ja entra em "Em analise" e guarda a data da inscricao
    if (["inscrita", "em_analise"].includes(novo) && !it.data_inscricao && !("data_inscricao" in extra)) {
      patch.data_inscricao = new Date().toISOString();
      patch.inscrito_por = it.inscrito_por || "voce";
    }
    const ok = await gravar(it.chave_unica, patch);
    if (!ok) return false;
    if (silencioso) avisar("Candidatura salva");
    else if (novo !== antes.status)
      avisar(`“${it.vaga.titulo}” → ${STATUS[novo]}`, async () => {
        if (await gravar(it.chave_unica, antes)) avisar("Desfeito");
      });
    return true;
  }

  // ---------- listas ----------
  // Filtros do topo (Periodo e Plataforma) valem para TODAS as paginas: numeros, visao geral, vagas e candidaturas
  const plataformas = useMemo(() => [...new Set(todos.map((i) => i.vaga.plataforma).filter(Boolean))]
    .sort((a, b) => nomePlataforma({ plataforma: a }).localeCompare(nomePlataforma({ plataforma: b }), "pt-BR")), [todos]);
  const itensPlat = useMemo(() => (plat === "todas" ? todos : todos.filter((i) => i.vaga.plataforma === plat)), [todos, plat]);
  const anos = useMemo(() => anosDasVagas(itensPlat), [itensPlat]);
  const itens = useMemo(() => noPeriodo(itensPlat, periodo), [itensPlat, periodo]);   // plataforma + periodo
  const todasNoPeriodo = useMemo(() => noPeriodo(todos, periodo), [todos, periodo]);   // "De onde vem" mostra todas as origens
  const porSit = useMemo(() => {
    const r = {};
    for (const k in SITUACOES) r[k] = itens.filter(SITUACOES[k].f);
    return r;
  }, [itens]);
  const itensPeriodo = itens;
  const itensVisao = useMemo(() => aplicarSelecao(itensPeriodo, periodo, selVisao), [itensPeriodo, periodo, selVisao]);
  // Opcoes dos filtros: so o que existe na aba/situacao aberta (e combinado com os outros filtros escolhidos),
  // com a quantidade de vagas de cada opcao
  const baseAba = useMemo(() => (aba === "vagas" ? porSit[sit] || [] : itens.filter(ABAS.candidaturas)), [aba, porSit, sit, itens]);
  const fRec = (i) => i.vaga.match_recomendacao || "sem_nota";
  const fMod = (i) => fModalidade(i.vaga.modalidade) || "Não informado";
  const passa = (i, exceto) => (exceto === "rec" || aba !== "vagas" || rec === "todas" || fRec(i) === rec)
    && (exceto === "loc" || loc === "todas" || fLocal(i.vaga) === loc)
    && (exceto === "mod" || mod === "todos" || fMod(i) === mod);
  const contar = (dim, f) => {
    const n = {};
    baseAba.filter((i) => passa(i, dim)).forEach((i) => { const k = f(i); n[k] = (n[k] || 0) + 1; });
    return n;
  };
  const opRec = useMemo(() => contar("rec", fRec), [baseAba, loc, mod, aba]); // eslint-disable-line react-hooks/exhaustive-deps
  const opLoc = useMemo(() => contar("loc", (i) => fLocal(i.vaga)), [baseAba, rec, mod, aba]); // eslint-disable-line react-hooks/exhaustive-deps
  const opMod = useMemo(() => contar("mod", fMod), [baseAba, rec, loc, aba]); // eslint-disable-line react-hooks/exhaustive-deps
  const localidades = useMemo(() => Object.keys(opLoc).sort((a, b) => a.localeCompare(b, "pt-BR")), [opLoc]);
  const modelos = useMemo(() => Object.keys(opMod).sort((a, b) => a.localeCompare(b, "pt-BR")), [opMod]);
  // escolha que deixou de existir na aba (ex.: trocou de situacao) volta para "Todas"
  useEffect(() => {
    if (!baseAba.length) return;
    if (rec !== "todas" && !opRec[rec]) setRec("todas");
    if (loc !== "todas" && !opLoc[loc]) setLoc("todas");
    if (mod !== "todos" && !opMod[mod]) setMod("todos");
  }, [baseAba, opRec, opLoc, opMod]); // eslint-disable-line react-hooks/exhaustive-deps

  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    let a = baseAba.filter((i) => passa(i, null));
    if (aba === "candidaturas" && paradas) a = a.filter((i) => parada(i));
    if (q) a = a.filter((i) => `${i.vaga.titulo || ""} ${i.vaga.empresa || ""}`.toLowerCase().includes(q));
    return [...a].sort(ORDENS[ordem] || ORDENS.nota);
  }, [baseAba, aba, rec, loc, mod, busca, ordem, paradas]); // eslint-disable-line react-hooks/exhaustive-deps

  const escolher = (setter, chave) => (valor) => { setter(valor); guardar.set(chave, valor); };
  const escolherPlat = escolher(setPlat, "plat");   // seletor do topo e "De onde vem" (Visao geral) mudam o mesmo filtro
  const escolherAba = (v) => { setParadas(false); escolher(setAba, "tab")(v); };
  const escolherRec = escolher(setRec, "rec");
  const escolherOrdem = escolher(setOrdem, "ord");

  // ---------- telas ----------
  if (sessao === undefined) return null;
  if (!sessao) return <Login />;

  const linha = (it) => <VagaLinha key={it.chave_unica} it={it} onMudar={mudar} onAbrir={setAberta} />;
  const filtrando = busca.trim() || (aba === "vagas" && rec !== "todas") || loc !== "todas" || mod !== "todos" || (aba === "candidaturas" && paradas);
  const vazio = filtrando
    ? "Nada encontrado com esses filtros."
    : aba === "candidaturas" ? "Nenhuma candidatura ainda. Depois de se candidatar na plataforma da vaga, clique em “Inscrito” na vaga."
    : { avaliar: "Nenhuma vaga esperando avaliação.", eliminadas: "Nenhuma vaga eliminada.", encerradas: "Nenhuma vaga encerrada antes de você decidir.", descartadas: "Nenhuma vaga descartada." }[sit];
  const limpar = () => { setBusca(""); escolherRec("todas"); setLoc("todas"); setMod("todos"); setParadas(false); escolherPlat("todas"); };
  // filtros ativos das abas Vagas e Candidaturas: mesma barra flutuante da Visao geral
  const ativosLista = aba === "visao" ? [] : [
    plat !== "todas" && ["plat", `Plataforma: ${nomePlataforma({ plataforma: plat })}`, () => escolherPlat("todas")],
    busca.trim() && ["busca", `Busca: “${busca.trim()}”`, () => setBusca("")],
    aba === "vagas" && rec !== "todas" && ["rec", `Recomendação: ${REC[rec] || "Aguardando IA"}`, () => escolherRec("todas")],
    loc !== "todas" && ["loc", `Localidade: ${loc}`, () => setLoc("todas")],
    mod !== "todos" && ["mod", `Modelo: ${mod}`, () => setMod("todos")],
    aba === "candidaturas" && paradas && ["paradas", "Paradas há +21 dias", () => setParadas(false)],
  ].filter(Boolean);
  // situacao mostrada no pontinho do botao da conta
  const algumaFalhou = Object.values(ultimas).some((e) => e && e.sucesso === false);
  const situacao = carregando ? { classe: "on", texto: "Atualizando…" }
    : algumaFalhou ? { classe: "erro", texto: "A última coleta de uma plataforma falhou" }
    : { classe: "ok", texto: atualizadoEm ? "Dados atualizados às " + hm(atualizadoEm) : "Dados atualizados" };
  const itemAberto = aberta && todos.find((x) => x.chave_unica === aberta.chave_unica);

  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-in">
          <div className="brand"><h1 aria-label="Garimpo"><Logo /></h1></div>
          <nav className="tabs" role="tablist">
            {ROTULO_ABAS.map(([k, rotulo]) => (
              <button key={k} className="tab" role="tab" type="button" aria-selected={aba === k} onClick={() => escolherAba(k)}>
                {rotulo}
              </button>
            ))}
          </nav>
          {(
            <label className="plat-sel" title="Mostra só as vagas encontradas neste período, em todo o painel">
              <span>Período</span>
              <select value={periodo} onChange={(e) => { const p = e.target.value; setPeriodo(p); guardar.set("periodo", p); setSelVisao((s) => ({ ...s, tempo: null })); }}>
                <option value="7">Últimos 7 dias</option>
                <option value="30">Últimos 30 dias</option>
                {anos.map((a) => <option key={a} value={String(a)}>{a}</option>)}
              </select>
            </label>
          )}
          <label className="plat-sel" title="Mostra só as vagas desta plataforma em todo o painel">
            <span>Plataforma</span>
            <select value={plat} onChange={(e) => { escolherPlat(e.target.value); setSelVisao(semSelecao); }}>
              <option value="todas">Todas</option>
              {plataformas.map((p) => <option key={p} value={p}>{PLATAFORMAS[p] || p}</option>)}
            </select>
          </label>
          <div className="who">
            <div className="menu">
              <button className="avatar" type="button" aria-label={"Conta · " + situacao.texto} title={situacao.texto}
                aria-expanded={menu} onClick={() => setMenu(!menu)}>
                {foto ? <img src={foto} alt="" onError={() => setFoto(null)} /> : (sessao.user.email || "?")[0].toUpperCase()}
                <i className={"dot " + situacao.classe} />
              </button>
              {menu && (
                <div className="menu-pop">
                  <p>{sessao.user.email}</p>
                  <div className="menu-info">
                    <div className={"st " + situacao.classe}><i />{situacao.texto}</div>
                    <div className="coletas-tit">Última coleta</div>
                    <div className="coletas">
                      {Object.keys(PLATAFORMAS).map((p) => {
                        const e = ultimas[p];
                        const quando = e && (e.terminado_em || e.ciclo);
                        const st = !e ? "sem" : e.sucesso === false ? "erro" : "ok";
                        return (
                          <div key={p} className={"coleta " + st}>
                            <span className="ic" aria-hidden="true">{st === "ok" ? "✓" : st === "erro" ? "✕" : "–"}</span>
                            <span className="nome">{PLATAFORMAS[p]}</span>
                            <span className="hora">{quando ? hm(quando) : "sem coleta"}</span>
                            <span className="rel">{st === "erro" ? "falhou" : quando ? atras(quando) : ""}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <button className="btn ghost atualizar" type="button" disabled={carregando} onClick={() => carregar()}><Icone d={ICONES.atualizar} />Atualizar agora</button>
                  <input ref={arquivoFoto} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={trocarFoto} />
                  <button className="btn ghost foto" type="button" disabled={enviandoFoto} onClick={() => arquivoFoto.current.click()}>
                    <Icone d={ICONES.foto} />{enviandoFoto ? "Enviando…" : foto ? "Trocar foto" : "Adicionar foto"}
                  </button>
                  <button className="btn ghost sair" type="button" onClick={() => { setMenu(false); sb.auth.signOut(); }}><Icone d={ICONES.sair} />Sair</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
      {/* numeros do topo: Visao geral (periodo e filtros dos graficos) e Candidaturas (processo seletivo); Vagas nao tem */}
      <Resumo aba={aba} itens={aba === "visao" ? itensVisao : itens} paradas={paradas} onParadas={setParadas} />

      <main className="wrap" onClick={() => menu && setMenu(false)}>
        {aba === "visao" ? (
          erro ? <p className="empty" style={{ marginTop: 16 }}>Erro ao carregar: {erro}</p>
          : <VisaoGeral itens={itensPeriodo} periodo={periodo} todasOrigens={todasNoPeriodo}
            plat={plat} onPlat={escolherPlat}
            sel={selVisao} setSel={setSelVisao} onAbrir={setAberta} />
        ) : (<>
        <div className="bar">
          {aba === "vagas" && <div className="bar-top">
            {(
              <div className="chips" role="group" aria-label="Situação">
                {Object.entries(SITUACOES).map(([k, x]) => (
                  <button key={k} className="chip" type="button" aria-pressed={sit === k} onClick={() => setSit(k)}>
                    {x.nome}<b className="n">{(porSit[k] || []).length}</b>
                  </button>
                ))}
              </div>
            )}
          </div>}
          <div className={"filtros" + (aba === "candidaturas" ? " f3" : "")}>
            <label className="busca">Buscar
              <input type="search" placeholder="Cargo ou empresa" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </label>
            {aba === "vagas" && <label>Recomendação
              <select value={rec} onChange={(e) => escolherRec(e.target.value)}>
                <option value="todas">Todas</option>
                {[...Object.keys(REC), "sem_nota"].filter((k) => opRec[k]).map((k) => (
                  <option key={k} value={k}>{(REC[k] || "Aguardando IA")} ({opRec[k]})</option>))}
              </select>
            </label>}
            <label>Localidade
              <select value={loc} onChange={(e) => setLoc(e.target.value)}>
                <option value="todas">Todas</option>
                {localidades.map((l) => <option key={l} value={l}>{l} ({opLoc[l]})</option>)}
              </select>
            </label>
            <label>Modelo de trabalho
              <select value={mod} onChange={(e) => setMod(e.target.value)}>
                <option value="todos">Todos</option>
                {modelos.map((m) => <option key={m} value={m}>{m} ({opMod[m]})</option>)}
              </select>
            </label>
            {aba === "vagas" && <label>Ordenar por
              <select value={ordem} onChange={(e) => escolherOrdem(e.target.value)}>
                <option value="nota">Maior nota</option>
                <option value="data">Mais recentes</option>
                <option value="prazo">Prazo mais próximo</option>
              </select>
            </label>}
          </div>
        </div>

        {ativosLista.length > 0 && (
          <div className="filtros-ativos" role="region" aria-label="Filtros ativos">
            <span className="rot">Filtros</span>
            {ativosLista.map(([k, txt, tirar]) => (
              <button key={k} type="button" className="chip" aria-pressed="true" onClick={tirar}>
                {txt} <span aria-hidden="true">✕</span>
              </button>
            ))}
            <button type="button" className="btn sm soft" onClick={limpar}>Limpar</button>
          </div>
        )}

        <div className="lista" aria-live="polite">
          {erro && <p className="empty">Erro ao carregar: {erro}</p>}
          {!erro && carregando && !itens.length && <p className="empty">Carregando…</p>}
          {!erro && !carregando && !visiveis.length && <p className="empty">{vazio}</p>}
          {aba === "candidaturas" && visiveis.length > 0
            ? <Kanban itens={visiveis} onMudar={mudar} onAbrir={setAberta} />
            : visiveis.map(linha)}
        </div>
        </>)}
      </main>

      {itemAberto && (
        <Detalhe
          it={itemAberto}
          onFechar={() => setAberta(null)}
          onSalvar={(it, status, extra) => mudar(it, status, extra, true)}
          aviso={<Aviso aviso={toast} onFechar={() => setToast(null)} />}
        />
      )}

      {!itemAberto && <Aviso aviso={toast} onFechar={() => setToast(null)} />}
    </>
  );
}

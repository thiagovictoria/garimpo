import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atras, hm } from "./tempo.js";
import { buscarColeta, resumirColeta } from "./coletas.js";
import ColetasMenu from "./components/ColetasMenu.jsx";
import { ABAS, CAND_COLS, ETAPA, LISTA_COLS, PLATAFORMAS, REC, SITUACOES, STATUS, foraDoFunil, juntarRepetidas, nomePlataforma, parada, sb } from "./config.js";
import Kanban from "./components/Kanban.jsx";
import { fLocal, fModalidade, guardar, ms } from "./format.js";
import Login from "./components/Login.jsx";
import Resumo from "./components/Resumo.jsx";
import VagaLinha from "./components/VagaLinha.jsx";
import Detalhe from "./components/Detalhe.jsx";
import Aviso from "./components/Aviso.jsx";
import VisaoGeral from "./components/VisaoGeral.jsx";
import Estudo from "./components/Estudo.jsx";
import Logo from "./components/Logo.jsx";
import { enviarFoto, urlFoto } from "./foto.js";
import { anosDasVagas, aplicarSelecao, montarPeriodo, noPeriodo, predicadoSel, semSelecao } from "./periodo.js";

const ORDENS = {
  nota: (x, y) => (y.vaga.nota_match ?? -1) - (x.vaga.nota_match ?? -1)
    || ms(y.vaga.publicado_em || y.vaga.primeiro_visto_em) - ms(x.vaga.publicado_em || x.vaga.primeiro_visto_em),
  data: (x, y) => ms(y.vaga.publicado_em || y.vaga.primeiro_visto_em) - ms(x.vaga.publicado_em || x.vaga.primeiro_visto_em),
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
const ROTULO_ABAS = [["visao", "Visão geral"], ["vagas", "Vagas"], ["candidaturas", "Candidaturas"], ["estudo", "Estudo"]];
// icones das abas: aparecem so no celular, onde as abas viram a barra de baixo
const ICONE_ABA = {
  visao: <path d="M4 13h4v7H4zM10 4h4v16h-4zM16 9h4v11h-4z" />,
  vagas: <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" />,
  candidaturas: <path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" />,
  estudo: <path d="M4 6l8-3 8 3-8 3zM7 10.5V15c0 1.5 2.2 3 5 3s5-1.5 5-3v-4.5" />,
};
const unicos = (lista) => [...new Set(lista)].sort((a, b) => a.localeCompare(b, "pt-BR"));
const RECARREGAR_MIN = 5; // busca dados novos sozinho a cada 5 minutos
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
  // Filtros compartilhados por todas as paginas (Visao geral, Vagas e Candidaturas): recomendacao, mes/dia,
  // faixa de nota, modelo, localidade e busca. Plataforma e Periodo ficam no topo. Zeram a cada visita.
  const [selVisao, setSelVisao] = useState(semSelecao);
  const sel = selVisao;
  const setCampo = (campo, vazio) => (v) => setSelVisao((s) => ({ ...s, [campo]: v === vazio || v === "" ? null : v }));
  const rec = sel.rec ?? "todas", setRec = setCampo("rec", "todas");
  const loc = sel.local ?? "todas", setLoc = setCampo("local", "todas");
  const mod = sel.modelo ?? "todos", setMod = setCampo("modelo", "todos");
  const busca = sel.busca ?? "", setBusca = setCampo("busca", "");
  const [plat, setPlat] = useState("todas");   // filtros zeram a cada visita
  const [folha, setFolha] = useState(false);   // celular: folha de filtros aberta
  // celular (tela estreita): muda alguns textos curtos do topo
  const [celular, setCelular] = useState(() => matchMedia("(max-width:640px)").matches);
  useEffect(() => { const m = matchMedia("(max-width:640px)"); const f = () => setCelular(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  const [atualizadoEm, setAtualizadoEm] = useState(null);
  const [menu, setMenu] = useState(false);
  const [verColetas, setVerColetas] = useState(false);
  const [coleta, setColeta] = useState(null);   // andamento do ciclo atual, lido do GitHub
  const [tema, setTema] = useState(() => document.documentElement.dataset.tema || "escuro");
  function trocarTema(t) {
    setTema(t);
    document.documentElement.dataset.tema = t;
    try { localStorage.setItem("garimpo-tema", t); } catch { /* sem armazenamento: vale so nesta aba */ }
  }
  const [foto, setFoto] = useState(null);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const arquivoFoto = useRef();
  const [ordem, setOrdem] = useState(guardar.get("ord", "nota"));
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
    for (const [p, t] of [["gupy", "gupy_execucoes"], ["solides", "solides_execucoes"], ["greenhouse", "greenhouse_execucoes"], ["ashby", "ashby_execucoes"], ["lever", "lever_execucoes"], ["indeed", "indeed_execucoes"], ["firjan", "firjan_execucoes"]]) {
      const { data } = await sb.from(t).select("ciclo,terminado_em,sucesso,novas_aprovadas,erros")
        .order("ciclo", { ascending: false }).limit(1);
      if (data && data[0]) ex[p] = data[0];
    }
    setItens(juntarRepetidas(todos));   // repetidas de outra plataforma viram uma so
    setUltimas(ex);
    setErro("");
    setAtualizadoEm(new Date());
    setCarregando(false);
  }, []);

  const logado = !!sessao;
  // andamento do ciclo (GitHub): ao entrar, a cada recarga e, com o menu aberto, a cada 30 s se estiver em andamento (2 min se nao)
  const lerColeta = useCallback(async () => {
    try { const c = await buscarColeta(); setColeta(c); return c; }
    catch { setColeta((c) => (c ? { ...c, erroAtualizar: true } : c)); return null; }
  }, []);
  useEffect(() => { if (logado) lerColeta(); }, [logado, lerColeta, atualizadoEm]);
  useEffect(() => {
    if (!logado || !menu) return;
    let vivo = true, t;
    const volta = async () => {
      const c = await lerColeta();
      if (!vivo) return;
      const andando = c && (resumirColeta(c).andamento || c.aguardandoInicio);
      t = setTimeout(volta, andando ? 30000 : 120000);
    };
    t = setTimeout(volta, 30000);
    return () => { vivo = false; clearTimeout(t); };
  }, [logado, menu, lerColeta]);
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

  // junta duas vagas repetidas: a vaga que voce esta vendo (it) e a principal e fica;
  // a escolhida (outra) vira copia e some das listas e das contas
  async function juntar(it, outra) {
    const orig = it, copia = outra;
    const filhas = (copia.copias || []).map((c) => c.chave_unica);
    const antes = { copiaPossivel: copia.possivel_repetida_de ?? null, origPossivel: orig.possivel_repetida_de ?? null };
    const a = await sb.from("garimpo_candidaturas").update({ repetida_de: orig.chave_unica, repetida_origem: "manual", possivel_repetida_de: null })
      .eq("chave_unica", copia.chave_unica).select("chave_unica");
    if (a.error || !a.data?.length) { avisar("Não foi possível juntar" + (a.error ? ": " + a.error.message : "")); return false; }
    await sb.from("garimpo_candidaturas").update({ repetida_de: orig.chave_unica }).eq("repetida_de", copia.chave_unica);
    await sb.from("garimpo_candidaturas").update({ possivel_repetida_de: null }).eq("chave_unica", orig.chave_unica);
    // quem apontava para a copia agora aponta para a principal (filhas); o Desfazer devolve tudo
    if (filhas.length) await sb.from("garimpo_candidaturas").update({ repetida_de: orig.chave_unica }).in("chave_unica", filhas);
    avisar("Juntada: “" + copia.vaga.titulo + "” (" + nomePlataforma(copia.vaga) + ") agora está dentro desta vaga", async () => {
      await sb.from("garimpo_candidaturas").update({ repetida_de: null, repetida_origem: null, possivel_repetida_de: antes.copiaPossivel }).eq("chave_unica", copia.chave_unica);
      if (filhas.length) await sb.from("garimpo_candidaturas").update({ repetida_de: copia.chave_unica }).in("chave_unica", filhas);
      await sb.from("garimpo_candidaturas").update({ possivel_repetida_de: antes.origPossivel }).eq("chave_unica", orig.chave_unica);
      await carregar();
      avisar("Junção desfeita");
    });
    await carregar();
    return true;
  }
  // separa uma copia da vaga principal: volta para as listas com a situacao dela
  async function separar(copia) {
    const r = await sb.from("garimpo_candidaturas").update({ repetida_de: null, repetida_origem: "desfeita", possivel_repetida_de: "-" })
      .eq("chave_unica", copia.chave_unica).select("chave_unica");
    if (r.error || !r.data?.length) { avisar("Não foi possível separar" + (r.error ? ": " + r.error.message : "")); return false; }
    avisar("Vaga separada: voltou para as listas (" + copia.vaga.titulo + ")");
    await carregar();
    return true;
  }
  async function naoRepetida(it) {
    const ok = await gravar(it.chave_unica, { possivel_repetida_de: "-" });
    if (ok) { setItens((l) => l.map((x) => (x.chave_unica === it.chave_unica ? { ...x, possivel: null } : x))); avisar("Ok, não é repetida"); }
  }

  // desistencia: vai para Nao avancou, marcada como sua (nao conta como resposta da empresa)
  const desistir = (it, motivo) => mudar(it, "reprovado", { encerrada_por: "eu", motivo_saida: motivo || null });

  // muda a situacao (e o que mais vier em extra); silencioso = sem "Desfazer"
  async function mudar(it, novo, extra = {}, silencioso = false) {
    const antes = { status: it.status, data_inscricao: it.data_inscricao, inscrito_por: it.inscrito_por, observacoes: it.observacoes, etapa: it.etapa, encerrada_por: it.encerrada_por ?? null, motivo_saida: it.motivo_saida ?? null };
    const patch = { ...extra, status: novo };
    // saiu de "Nao avancou": limpa a marca de desistencia
    if (novo !== "reprovado" && it.encerrada_por && !("encerrada_por" in extra)) { patch.encerrada_por = null; patch.motivo_saida = null; }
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
  const todasNoPeriodo = useMemo(() => noPeriodo(todos, periodo).filter((i) => !foraDoFunil(i)), [todos, periodo]);   // "De onde vem" mostra todas as origens
  const porSit = useMemo(() => {
    const r = {};
    for (const k in SITUACOES) r[k] = itens.filter(SITUACOES[k].f);
    return r;
  }, [itens]);
  // numeros e graficos: so o funil (sem as eliminadas pela maquina que voce nao aceitou)
  const itensPeriodo = useMemo(() => itens.filter((i) => !foraDoFunil(i)), [itens]);
  const itensVisao = useMemo(() => aplicarSelecao(itensPeriodo, periodo, selVisao), [itensPeriodo, periodo, selVisao]);
  // Opcoes dos filtros: so o que existe na aba/situacao aberta (e combinado com os outros filtros escolhidos),
  // com a quantidade de vagas de cada opcao
  const baseAba = useMemo(() => (aba === "vagas" ? porSit[sit] || [] : itens.filter(ABAS.candidaturas)), [aba, porSit, sit, itens]);
  const fRec = (i) => i.vaga.match_recomendacao || "sem_nota";
  const fMod = (i) => fModalidade(i.vaga.modalidade) || "Não informado";
  // Recomendacao nao vale em Candidaturas (as inscricoes ja passaram dessa etapa)
  const selAba = aba === "candidaturas" ? { ...sel, rec: null } : sel;
  const contar = (dim, f) => {
    const n = {};
    baseAba.filter(predicadoSel(periodo, selAba, dim)).forEach((i) => { const k = f(i); n[k] = (n[k] || 0) + 1; });
    return n;
  };
  const opRec = useMemo(() => contar("rec", fRec), [baseAba, selAba, periodo]); // eslint-disable-line react-hooks/exhaustive-deps
  const opLoc = useMemo(() => contar("local", (i) => fLocal(i.vaga)), [baseAba, selAba, periodo]); // eslint-disable-line react-hooks/exhaustive-deps
  const opMod = useMemo(() => contar("modelo", fMod), [baseAba, selAba, periodo]); // eslint-disable-line react-hooks/exhaustive-deps
  // a escolha atual fica sempre na lista (mesmo com 0 vagas nesta aba), para o seletor mostrar o filtro que esta valendo
  const comEscolha = (op, v, vazio) => (v !== vazio && !(v in op) ? { ...op, [v]: 0 } : op);
  const opLocV = comEscolha(opLoc, loc, "todas"), opModV = comEscolha(opMod, mod, "todos"), opRecV = comEscolha(opRec, rec, "todas");
  const localidades = Object.keys(opLocV).sort((a, b) => a.localeCompare(b, "pt-BR"));
  const modelos = Object.keys(opModV).sort((a, b) => a.localeCompare(b, "pt-BR"));

  const visiveis = useMemo(() => {
    let a = baseAba.filter(predicadoSel(periodo, selAba));
    if (aba === "candidaturas" && paradas) a = a.filter((i) => parada(i));
    return [...a].sort(ORDENS[ordem] || ORDENS.nota);
  }, [baseAba, aba, selAba, periodo, ordem, paradas]); // eslint-disable-line react-hooks/exhaustive-deps

  const escolher = (setter, chave) => (valor) => { setter(valor); guardar.set(chave, valor); };
  const escolherPlat = setPlat;   // seletor do topo e "De onde vem" (Visao geral) mudam o mesmo filtro
  const escolherAba = (v) => { setParadas(false); escolher(setAba, "tab")(v); };
  const escolherRec = setRec;
  const escolherOrdem = escolher(setOrdem, "ord");

  // ---------- telas ----------
  if (sessao === undefined) return null;
  if (!sessao) return <Login />;

  const linha = (it) => <VagaLinha key={it.chave_unica} it={it} onMudar={mudar} onAbrir={setAberta} onJuntar={juntar} onNaoRepetida={naoRepetida} />;
  const nFiltros = [aba === "vagas" && rec !== "todas", loc !== "todas", mod !== "todos", aba === "vagas" && ordem !== "nota"].filter(Boolean).length;
  // ---------- filtros ativos: a mesma barra flutuante em todas as paginas ----------
  const { cats: catsPer, titulo: tituloPer } = montarPeriodo(periodo);
  const tirar = (campo) => () => setSelVisao((s) => ({ ...s, [campo]: null }));
  const ativosLista = [
    plat !== "todas" && ["plat", `Plataforma: ${nomePlataforma({ plataforma: plat })}`, () => escolherPlat("todas")],
    sel.rec && ["rec", `Recomendação: ${REC[sel.rec] || "Aguardando IA"}`, tirar("rec"), aba === "candidaturas"],
    sel.tempo != null && catsPer[sel.tempo] && ["tempo", `${tituloPer === "por dia" ? "Dia" : "Mês"}: ${catsPer[sel.tempo].dica}`, tirar("tempo")],
    sel.nota != null && ["nota", `Nota: ${sel.nota * 10} a ${sel.nota === 9 ? 100 : sel.nota * 10 + 9}`, tirar("nota")],
    sel.modelo && ["modelo", `Modelo: ${sel.modelo}`, tirar("modelo")],
    sel.local && ["local", `Localidade: ${sel.local}`, tirar("local")],
    sel.busca && sel.busca.trim() && ["busca", `Busca: “${sel.busca.trim()}”`, tirar("busca")],
    aba === "candidaturas" && paradas && ["paradas", "Paradas há +21 dias", () => setParadas(false)],
  ].filter(Boolean);
  const filtrando = ativosLista.some((a) => !a[3]);
  const vazio = filtrando
    ? "Nada encontrado com esses filtros. Veja os filtros ativos no rodapé."
    : aba === "candidaturas" ? "Nenhuma candidatura ainda. Depois de se candidatar na plataforma da vaga, clique em “Inscrito” na vaga."
    : { avaliar: "Nenhuma vaga esperando avaliação.", eliminadas: "Nenhuma vaga eliminada esperando revisão.", encerradas: "Nenhuma vaga encerrada antes de você decidir.", descartadas: "Nenhuma vaga descartada." }[sit];
  const limpar = () => { setSelVisao(semSelecao()); setParadas(false); escolherPlat("todas"); };
  // situacao mostrada no pontinho do botao da conta
  const algumaFalhou = coleta ? (resumirColeta(coleta).falhou + resumirColeta(coleta).nao_rodou > 0) : Object.values(ultimas).some((e) => e && e.sucesso === false);
  const situacao = carregando ? { classe: "on", texto: "Atualizando…" }
    : algumaFalhou ? { classe: "erro", texto: coleta && coleta.nenhumaRodou ? "O ciclo de coleta não rodou" : "Uma plataforma falhou no último ciclo" }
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
                <svg className="tab-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONE_ABA[k]}</svg>
                <span>{rotulo}</span>
              </button>
            ))}
          </nav>
          {(
            <label className="plat-sel" title="Mostra só as vagas encontradas neste período, em todo o painel">
              <span>Período</span>
              <svg className="sel-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" /></svg>
              <select aria-label="Período" value={periodo} onChange={(e) => { const p = e.target.value; setPeriodo(p); guardar.set("periodo", p); setSelVisao((s) => ({ ...s, tempo: null })); }}>
                <option value="7">{celular ? "7 dias" : "Últimos 7 dias"}</option>
                <option value="30">{celular ? "30 dias" : "Últimos 30 dias"}</option>
                {anos.map((a) => <option key={a} value={String(a)}>{a}</option>)}
              </select>
            </label>
          )}
          <label className="plat-sel" title="Mostra só as vagas desta plataforma em todo o painel">
            <span>Plataforma</span>
            <svg className="sel-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5" /></svg>
            <select aria-label="Plataforma" value={plat} onChange={(e) => escolherPlat(e.target.value)}>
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
                    <div className="coletas-tit">Coleta de vagas</div>
                    <ColetasMenu coleta={coleta} ultimas={ultimas} aberto={verColetas} setAberto={setVerColetas} />
                  </div>
                  <div className="tema">
                    <span>Tema</span>
                    <span className="tema-sel" role="group" aria-label="Tema">
                      <button type="button" aria-pressed={tema === "claro"} onClick={() => trocarTema("claro")}>Claro</button>
                      <button type="button" aria-pressed={tema === "escuro"} onClick={() => trocarTema("escuro")}>Escuro</button>
                    </span>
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
      <Resumo aba={aba} itens={aba === "visao" ? itensVisao : aba === "candidaturas" ? aplicarSelecao(itens, periodo, selAba) : itens} paradas={paradas} onParadas={setParadas} periodo={periodo} tempo={sel.tempo} />

      {/* filtros ativos: barra flutuante no rodape, igual em todas as paginas */}
      {ativosLista.length > 0 && (
        <div className="filtros-ativos" role="region" aria-label="Filtros ativos">
          <span className="rot">Filtros</span>
          {ativosLista.map(([k, txt, tirarF, naoVale]) => (
            <button key={k} type="button" className={"chip" + (naoVale ? " na" : "")} aria-pressed="true" onClick={tirarF}
              title={naoVale ? "Não se aplica nesta aba (as inscrições já passaram dessa etapa)" : "Tirar este filtro"}>
              {txt} <span aria-hidden="true">✕</span>
            </button>
          ))}
          <button type="button" className="btn sm soft" onClick={limpar}>Limpar</button>
        </div>
      )}

      <main className="wrap" onClick={() => menu && setMenu(false)}>
        {aba === "estudo" ? <Estudo onEnviado={carregar} avisar={avisar} /> : aba === "visao" ? (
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
            <button type="button" className="btn filtros-btn" aria-expanded={folha} onClick={() => setFolha(true)}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
              Filtros{nFiltros > 0 && <b className="n">{nFiltros}</b>}
            </button>
            <div className={"filtros-mais" + (folha ? " aberta" : "")} onClick={(e) => e.target === e.currentTarget && setFolha(false)}>
            <div className="folha" role="dialog" aria-label="Filtros">
            <div className="folha-topo"><b>Filtros</b><button type="button" className="btn sm pri calmo" onClick={() => setFolha(false)}>Pronto</button></div>
            {aba === "vagas" && <label>Recomendação
              <select value={rec} onChange={(e) => escolherRec(e.target.value)}>
                <option value="todas">Todas</option>
                {[...Object.keys(REC), "sem_nota"].filter((k) => k in opRecV).map((k) => (
                  <option key={k} value={k}>{(REC[k] || "Aguardando IA")} ({opRecV[k]})</option>))}
              </select>
            </label>}
            <label>Localidade
              <select value={loc} onChange={(e) => setLoc(e.target.value)}>
                <option value="todas">Todas</option>
                {localidades.map((l) => <option key={l} value={l}>{l} ({opLocV[l]})</option>)}
              </select>
            </label>
            <label>Modelo de trabalho
              <select value={mod} onChange={(e) => setMod(e.target.value)}>
                <option value="todos">Todos</option>
                {modelos.map((m) => <option key={m} value={m}>{m} ({opModV[m]})</option>)}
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
          </div>
        </div>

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
          onDesistir={desistir}
          todos={itens}
          onJuntar={juntar}
          onSeparar={separar}
          onNaoRepetida={naoRepetida}
          onLink={async (it, link) => {
            const ok = await gravar(it.chave_unica, { link_correto: link, link_corrigido_em: link ? new Date().toISOString() : null });
            if (ok) avisar(link ? "Link corrigido" : "Correção removida: volta o link da plataforma");
            return !!ok;
          }}
          aviso={<Aviso aviso={toast} onFechar={() => setToast(null)} />}
        />
      )}

      {!itemAberto && <Aviso aviso={toast} onFechar={() => setToast(null)} />}
    </>
  );
}

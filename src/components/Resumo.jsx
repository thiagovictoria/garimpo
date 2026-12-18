import { dataVista } from "../periodo.js";
import { DIAS_PARADA, ETAPA, SITUACOES, parada } from "../config.js";

const AVANCOU = ["case", "entrevista", "proposta", "contratado"];

// Icones simples (traço), um por número
const ICONES = {
  lupa: <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" />,
  lista: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  estrela: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  check: <path d="M4 12.5l5 5L20 6.5" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  envio: <path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" />,
  relogio: <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2" />,
  sobe: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  resposta: <path d="M4 5h16v11H9l-5 4zM9 10l-2 2 2 2M7 12h8" />,
};

function Icone({ nome, cor }) {
  return (
    <div className="ic" style={{ background: `color-mix(in srgb, ${cor} 14%, transparent)`, color: cor }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {ICONES[nome]}
      </svg>
    </div>
  );
}

// Anel com o % do total de vagas encontradas (fica a direita, sem mexer no numero)
function Anel({ parte, total, cor, dica = "das vagas encontradas" }) {
  const pct = total ? Math.round((parte / total) * 100) : 0;
  const r = 19, c = 2 * Math.PI * r;
  return (
    <div className="anel" title={`${pct}% ${dica}`} aria-label={`${pct}% do total`}>
      <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r={r} fill="none" stroke="var(--line)" strokeWidth="4" />
        <circle cx="24" cy="24" r={r} fill="none" stroke={cor} strokeWidth="4" strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 24 24)"
          style={{ transition: "stroke-dasharray .6s ease" }} />
      </svg>
      <span>{pct}<small>%</small></span>
    </div>
  );
}

// Ritmo do card Encontradas: media de vagas na janela que esta valendo (no centro), na escala do Periodo.
// Segue todos os filtros do painel: as vagas ja chegam filtradas (plataforma, periodo, graficos, busca)
// e a janela de dias vem do Periodo do topo (ou do mes/dia clicado no grafico). A janela comeca, no maximo,
// no dia da primeira vaga filtrada (ex.: uma plataforma nova nao e diluida por dias sem coleta).
// Conta so DIAS UTEIS (seg a sex): a coleta so roda em dia util e o que foi publicado no fim de semana
// entra na segunda (ver dataVista), entao sabado e domingo nao entram na divisao.
// Se a janela inclui hoje (dia util), o anel enche conforme hoje chega na media; senao fica cheio.
function janelaDias(periodo, tempo) {
  const zero = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const hoje = zero(Date.now());
  if (periodo === "7" || periodo === "30") {
    const n = Number(periodo);
    if (tempo != null) { const d = new Date(hoje); d.setDate(d.getDate() - (n - 1 - tempo)); return [d, d]; }
    const ini = new Date(hoje); ini.setDate(ini.getDate() - (n - 1));
    return [ini, hoje];
  }
  const ano = Number(periodo);
  const ini = new Date(ano, tempo ?? 0, 1);
  const fim = tempo != null ? new Date(ano, tempo + 1, 0) : new Date(ano, 11, 31);
  return [ini, fim < hoje ? fim : hoje];
}

function AnelRitmo({ itens, cor, periodo = "7", tempo = null }) {
  const dia = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const hoje = dia(Date.now());
  let [ini, fim] = janelaDias(periodo, tempo).map((d) => d.getTime());
  // data de cada vaga no tempo (fim de semana ja vai para um dia util: ver dataVista); so dias uteis contam
  const util = (t) => { const w = new Date(t).getDay(); return w !== 0 && w !== 6; };
  const datas = itens.map((i) => dia(dataVista(i))).filter(util);
  if (datas.length) ini = Math.max(ini, Math.min(...datas));
  let uteis = 0;
  for (let t = ini; t <= fim; t += 864e5) { const w = new Date(t).getDay(); if (w !== 0 && w !== 6) uteis++; }
  uteis = Math.max(1, uteis);
  // escala do anel acompanha o Periodo: 7 dias -> por dia util; 30 dias -> por semana; ano -> por mes
  // (um dia ou mes clicado no grafico volta para "por dia util")
  const escala = tempo != null || periodo === "7" ? "dia" : periodo === "30" ? "sem" : "mes";
  const a = new Date(ini), b = new Date(fim);
  const unidades = escala === "dia" ? uteis : escala === "sem" ? Math.max(1, uteis / 5)
    : Math.max(1, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + 1);
  const bruto = datas.filter((t) => t >= ini && t <= fim).length / unidades;
  const media = bruto >= 10 ? Math.round(bruto) : Math.round(bruto * 10) / 10;
  const mostra = String(media).replace(".", ",");
  // parte "de agora": hoje, esta semana (desde segunda) ou este mes
  const agora = new Date(hoje);
  const desde = escala === "dia" ? hoje
    : escala === "sem" ? hoje - ((agora.getDay() + 6) % 7) * 864e5
    : new Date(agora.getFullYear(), agora.getMonth(), 1).getTime();
  const atual = datas.filter((t) => t >= desde && t <= hoje).length;
  const hojeUtil = ![0, 6].includes(agora.getDay());
  const temAgora = fim >= hoje && (escala !== "dia" || hojeUtil);
  const p = !datas.length ? 0 : temAgora ? (bruto ? Math.min(atual / bruto, 1) : 0) : 1;
  const r = 19, c = 2 * Math.PI * r;
  const nome = { dia: ["/dia", "por dia útil", "hoje"], sem: ["/sem", "por semana", "nesta semana"],
    mes: ["/mês", "por mês", "neste mês"] }[escala];
  const qtd = escala === "dia" ? `${uteis} ${uteis === 1 ? "dia útil" : "dias úteis"}`
    : escala === "sem" ? `${String(Math.round(unidades * 10) / 10).replace(".", ",")} semanas`
    : `${unidades} ${unidades === 1 ? "mês" : "meses"}`;
  const dica = `Média de ${mostra} vagas ${nome[1]} (${qtd})` + (temAgora ? ` · ${nome[2]}: ${atual}` : "");
  return (
    <div className="anel ritmo" title={dica} aria-label={dica}>
      <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r={r} fill="none" stroke="var(--line)" strokeWidth="4" />
        <circle cx="24" cy="24" r={r} fill="none" stroke={cor} strokeWidth="4" strokeLinecap="round"
          strokeDasharray={`${p * c} ${c}`} transform="rotate(-90 24 24)"
          style={{ transition: "stroke-dasharray .6s ease" }} />
      </svg>
      <span>{mostra}<small>{nome[0]}</small></span>
    </div>
  );
}

// Aba Candidaturas: numeros do processo seletivo (so as vagas em que voce se inscreveu)
function ResumoCandidaturas({ itens, paradas, onParadas }) {
  const insc = itens.filter((i) => (ETAPA[i.status] ?? 0) >= 2);
  const n = insc.length, pct = (x) => (n ? Math.round((x / n) * 100) : 0);
  const avancou = insc.filter((i) => AVANCOU.includes(i.status)).length;
  const retorno = avancou + insc.filter((i) => i.status === "reprovado" && i.encerrada_por !== "eu").length;   // teve resposta, boa ou ruim (desistencia sua nao e resposta)
  const nParadas = insc.filter((i) => parada(i)).length;
  const alternar = () => onParadas && onParadas(!paradas);
  return (
    <section className="wrap kpis" aria-label="Resumo das candidaturas">
      <div className="kpi">
        <Icone nome="envio" cor="var(--primary-text)" />
        <div><b>{n}</b><span>Inscrições</span></div>
      </div>
      <div className="kpi">
        <Icone nome="sobe" cor="var(--ia)" />
        <div><b>{avancou}</b><span>Avançaram</span></div>
        <Anel parte={avancou} total={n} cor="var(--ia)" dica="das inscrições chegaram a teste, entrevista ou proposta" />
      </div>
      <div className="kpi">
        <Icone nome="resposta" cor="var(--alert-ink)" />
        <div><b>{pct(retorno)}%</b><span>Taxa de retorno</span></div>
        <Anel parte={retorno} total={n} cor="var(--alert-ink)" dica="das inscrições já tiveram resposta (avançou ou não avançou)" />
      </div>
      <button type="button" className={"kpi kpi-btn" + (paradas ? " ativo" : "")} aria-pressed={!!paradas} onClick={alternar}
        aria-label={`Paradas há mais de ${DIAS_PARADA} dias: ${nParadas}. ${paradas ? "Clique para mostrar todas" : "Clique para filtrar"}`}>
        <Icone nome="relogio" cor="var(--ouro-text)" />
        <div><b>{nParadas}</b><span>Paradas há +{DIAS_PARADA} dias</span></div>
        <Anel parte={nParadas} total={n} cor="var(--ouro-text)" dica={`das inscrições estão sem novidade há mais de ${DIAS_PARADA} dias`} />
        <span className="kpi-dica" aria-hidden="true">{paradas ? "Clique para mostrar todas" : "Clique para filtrar"}</span>
        {paradas && <span className="kpi-x" aria-hidden="true">✕</span>}
      </button>
    </section>
  );
}

// Os numeros do topo: Visao geral (ja filtrados pelo periodo) e Candidaturas; a aba Vagas nao tem
export default function Resumo({ itens, aba = "visao", paradas, onParadas, periodo = "7", tempo = null }) {
  if (aba === "vagas" || aba === "estudo") return null;   // os botoes de situacao da aba ja mostram as contagens
  if (aba === "candidaturas") return <ResumoCandidaturas itens={itens} paradas={paradas} onParadas={onParadas} />;
  const paraAvaliar = itens.filter(SITUACOES.avaliar.f);
  // Desconsideradas = encerradas + descartadas por voce (eliminadas pela maquina ficam fora de todas as contas)
  const desconsideradas = itens.filter((i) => SITUACOES.encerradas.f(i) || SITUACOES.descartadas.f(i));
  const blocos = [
    ["lupa", "var(--mute)", itens.length, "Encontradas", false],
    ["x", "var(--alert-ink)", desconsideradas.length, "Desconsideradas", true],
    ["lista", "var(--ouro-text)", paraAvaliar.length, "Para avaliar", true],
    ["check", "var(--primary-text)", itens.filter((i) => (ETAPA[i.status] ?? 0) >= 2).length, "Inscrições", true],
  ];
  return (
    <section className="wrap kpis" aria-label="Resumo">
      {blocos.map(([ic, cor, n, rotulo, pct]) => (
        <div className="kpi" key={rotulo}>
          <Icone nome={ic} cor={cor} />
          <div><b>{n}</b><span>{rotulo}</span></div>
          {rotulo === "Encontradas" ? <AnelRitmo itens={itens} cor={cor} periodo={periodo} tempo={tempo} />
            : pct && <Anel parte={n} total={itens.length} cor={cor} />}
        </div>
      ))}
    </section>
  );
}

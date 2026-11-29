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

// inicio da semana (segunda-feira, 00:00 no horario local)
function inicioDaSemana(agora = new Date()) {
  const d = new Date(agora); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

// Aba Candidaturas: numeros do processo seletivo (so as vagas em que voce se inscreveu)
function ResumoCandidaturas({ itens, paradas, onParadas }) {
  const insc = itens.filter((i) => (ETAPA[i.status] ?? 0) >= 2);
  const n = insc.length, pct = (x) => (n ? Math.round((x / n) * 100) : 0);
  const semana = inicioDaSemana();
  const naSemana = insc.filter((i) => new Date(i.data_inscricao || i.atualizado_em).getTime() >= semana).length;
  const avancou = insc.filter((i) => AVANCOU.includes(i.status)).length;
  const retorno = avancou + insc.filter((i) => i.status === "reprovado").length;   // teve resposta, boa ou ruim
  const nParadas = insc.filter((i) => parada(i)).length;
  const alternar = () => onParadas && onParadas(!paradas);
  return (
    <section className="wrap kpis" aria-label="Resumo das candidaturas">
      <div className="kpi" title={`Total no período · ${naSemana} feitas nesta semana`}>
        <Icone nome="envio" cor="var(--primary-text)" />
        <div><b>{n}</b><span>Inscrições</span><small className="kpi-sub">+{naSemana} nesta semana</small></div>
      </div>
      <div className="kpi">
        <Icone nome="sobe" cor="var(--ia)" />
        <div><b>{avancou}</b><span>Avançaram</span><small className="kpi-sub">teste, entrevista ou proposta</small></div>
        <Anel parte={avancou} total={n} cor="var(--ia)" dica="das inscrições chegaram a teste, entrevista ou proposta" />
      </div>
      <div className="kpi">
        <Icone nome="resposta" cor="var(--alert-ink)" />
        <div><b>{pct(retorno)}%</b><span>Taxa de retorno</span><small className="kpi-sub">{retorno} {retorno === 1 ? "resposta" : "respostas"} de {n}</small></div>
        <Anel parte={retorno} total={n} cor="var(--alert-ink)" dica="das inscrições já tiveram resposta (avançou ou não avançou)" />
      </div>
      <button type="button" className={"kpi kpi-btn" + (paradas ? " ativo" : "")} aria-pressed={!!paradas} onClick={alternar}
        title={`Em análise e sem atualização há ${DIAS_PARADA} dias ou mais · clique para ${paradas ? "mostrar todas" : "ver só essas no kanban"}`}>
        <Icone nome="relogio" cor="var(--ouro-text)" />
        <div><b>{nParadas}</b><span>Paradas há +{DIAS_PARADA} dias</span>
          <small className="kpi-sub" style={{ color: "var(--ouro-text)" }}>{paradas ? "filtrando ✕" : "clique para filtrar"}</small></div>
      </button>
    </section>
  );
}

// Os numeros do topo: Visao geral (ja filtrados pelo periodo) e Candidaturas; a aba Vagas nao tem
export default function Resumo({ itens, aba = "visao", paradas, onParadas }) {
  if (aba === "vagas") return null;   // os botoes de situacao da aba ja mostram as contagens
  if (aba === "candidaturas") return <ResumoCandidaturas itens={itens} paradas={paradas} onParadas={onParadas} />;
  const semana = inicioDaSemana();
  const desde = (d) => d && new Date(d).getTime() >= semana;
  const paraAvaliar = itens.filter(SITUACOES.avaliar.f);
  // Desconsideradas = eliminadas + encerradas + descartadas (grupos que nao se sobrepoem)
  const nElim = itens.filter(SITUACOES.eliminadas.f).length;
  const nEnc = itens.filter(SITUACOES.encerradas.f).length;
  const nDesc = itens.filter(SITUACOES.descartadas.f).length;
  const desconsideradas = nElim + nEnc + nDesc;
  const insc = itens.filter((i) => (ETAPA[i.status] ?? 0) >= 2);
  const partes = [[nDesc, "descartadas"], [nEnc, "encerradas"], [nElim, "eliminadas"]].filter(([q]) => q).map(([q, t]) => `${q} ${t}`);
  const bomAgora = paraAvaliar.filter((i) => i.vaga.match_recomendacao === "candidatar").length;
  const blocos = [
    ["lupa", "var(--mute)", itens.length, "Encontradas", false,
      `+${itens.filter((i) => desde(i.vaga.primeiro_visto_em)).length} nesta semana`],
    ["x", "var(--alert-ink)", desconsideradas, "Desconsideradas", true, partes.join(" · ") || "nenhuma"],
    ["lista", "var(--ouro-text)", paraAvaliar.length, "Para avaliar", false,
      paraAvaliar.length ? `${bomAgora} para candidatar` : "tudo em dia"],
    ["check", "var(--primary-text)", insc.length, "Inscrições", true,
      `+${insc.filter((i) => desde(i.data_inscricao || i.atualizado_em)).length} nesta semana`],
  ];
  return (
    <section className="wrap kpis" aria-label="Resumo">
      {blocos.map(([ic, cor, n, rotulo, pct, sub]) => (
        <div className="kpi" key={rotulo}>
          <Icone nome={ic} cor={cor} />
          <div><b>{n}</b><span>{rotulo}</span><small className="kpi-sub">{sub}</small></div>
          {pct && <Anel parte={n} total={itens.length} cor={cor} />}
        </div>
      ))}
    </section>
  );
}

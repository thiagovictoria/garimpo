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

// Ritmo do card Encontradas: media de vagas por dia nos ultimos 7 dias (no centro);
// o anel enche conforme o dia de hoje chega nessa media
function AnelRitmo({ itens, cor }) {
  const dia = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  const hoje = dia(Date.now()), inicio = hoje - 6 * 864e5;
  let semana = 0, deHoje = 0;
  for (const i of itens) {
    const t = i.vaga.primeiro_visto_em && dia(i.vaga.primeiro_visto_em);
    if (t >= inicio) semana++;
    if (t === hoje) deHoje++;
  }
  const media = Math.round(semana / 7);
  const p = media ? Math.min(deHoje / media, 1) : 0;
  const r = 19, c = 2 * Math.PI * r;
  const dica = `Média de ${media} vagas por dia nos últimos 7 dias · hoje: ${deHoje}`;
  return (
    <div className="anel ritmo" title={dica} aria-label={dica}>
      <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r={r} fill="none" stroke="var(--line)" strokeWidth="4" />
        <circle cx="24" cy="24" r={r} fill="none" stroke={cor} strokeWidth="4" strokeLinecap="round"
          strokeDasharray={`${p * c} ${c}`} transform="rotate(-90 24 24)"
          style={{ transition: "stroke-dasharray .6s ease" }} />
      </svg>
      <span>{media}<small>/dia</small></span>
    </div>
  );
}

// Aba Candidaturas: numeros do processo seletivo (so as vagas em que voce se inscreveu)
function ResumoCandidaturas({ itens, paradas, onParadas }) {
  const insc = itens.filter((i) => (ETAPA[i.status] ?? 0) >= 2);
  const n = insc.length, pct = (x) => (n ? Math.round((x / n) * 100) : 0);
  const avancou = insc.filter((i) => AVANCOU.includes(i.status)).length;
  const retorno = avancou + insc.filter((i) => i.status === "reprovado").length;   // teve resposta, boa ou ruim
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
        <span className="kpi-dica" aria-hidden="true">{paradas ? "Clique para mostrar todas" : "Clique para filtrar"}</span>
        {paradas && <span className="kpi-x" aria-hidden="true">✕</span>}
      </button>
    </section>
  );
}

// Medidor de velocidade do card Encontradas: media de vagas novas por dia nos ultimos 7 dias
function Medidor({ itens }) {
  const desde = Date.now() - 7 * 864e5;
  const n7 = itens.filter((i) => i.vaga.primeiro_visto_em && new Date(i.vaga.primeiro_visto_em).getTime() >= desde).length;
  const media = Math.round(n7 / 7);
  const escala = Math.max(30, Math.ceil(media / 10) * 10);   // ponteiro vai de 0 a 30 (ou mais, se passar disso)
  const a = Math.PI * (1 - Math.min(media / escala, 1));
  const x = 40 + 30 * Math.cos(a), y = 36 - 30 * Math.sin(a);
  return (
    <svg className="medidor" width="80" height="46" viewBox="0 0 80 46" role="img"
      aria-label={`Média de ${media} vagas novas por dia nos últimos 7 dias`}>
      <title>{`Média de ${media} vagas novas por dia nos últimos 7 dias (${n7} na semana)`}</title>
      <path d="M10 36 A30 30 0 0 1 70 36" fill="none" stroke="var(--soft, var(--line))" strokeWidth="7" strokeLinecap="round" />
      {media > 0 && <path d={`M10 36 A30 30 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`} fill="none" stroke="var(--primary-text)" strokeWidth="7" strokeLinecap="round" />}
      <text x="40" y="34" textAnchor="middle" className="medidor-n">{media}</text>
      <text x="40" y="44" textAnchor="middle" className="medidor-l">por dia</text>
    </svg>
  );
}

// Os numeros do topo: Visao geral (ja filtrados pelo periodo) e Candidaturas; a aba Vagas nao tem
export default function Resumo({ itens, aba = "visao", paradas, onParadas }) {
  if (aba === "vagas") return null;   // os botoes de situacao da aba ja mostram as contagens
  if (aba === "candidaturas") return <ResumoCandidaturas itens={itens} paradas={paradas} onParadas={onParadas} />;
  const paraAvaliar = itens.filter(SITUACOES.avaliar.f);
  // Desconsideradas = eliminadas + encerradas + descartadas (grupos que nao se sobrepoem)
  const desconsideradas = itens.filter((i) =>
    SITUACOES.eliminadas.f(i) || SITUACOES.encerradas.f(i) || SITUACOES.descartadas.f(i));
  const blocos = [
    ["lupa", "var(--mute)", itens.length, "Encontradas", false],
    ["x", "var(--alert-ink)", desconsideradas.length, "Desconsideradas", true],
    ["lista", "var(--ouro-text)", paraAvaliar.length, "Para avaliar", false],
    ["check", "var(--primary-text)", itens.filter((i) => (ETAPA[i.status] ?? 0) >= 2).length, "Inscrições", true],
  ];
  return (
    <section className="wrap kpis" aria-label="Resumo">
      {blocos.map(([ic, cor, n, rotulo, pct]) => (
        <div className="kpi" key={rotulo}>
          <Icone nome={ic} cor={cor} />
          <div><b>{n}</b><span>{rotulo}</span></div>
          {rotulo === "Encontradas" ? <AnelRitmo itens={itens} cor={cor} />
            : pct && <Anel parte={n} total={itens.length} cor={cor} />}
          {rotulo === "Encontradas" && <Medidor itens={itens} />}
        </div>
      ))}
    </section>
  );
}

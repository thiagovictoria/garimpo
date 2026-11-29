import { ETAPA, SITUACOES } from "../config.js";

const AGUARDANDO = ["inscrita", "em_analise"];
const AVANCOU = ["case", "entrevista", "proposta", "contratado"];

// Icones simples (traço), um por número
const ICONES = {
  lupa: <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" />,
  lista: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  estrela: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  check: <path d="M4 12.5l5 5L20 6.5" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  envio: <path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" />,
  ampulheta: <path d="M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9" />,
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

// Aba Candidaturas: numeros do processo seletivo (so as vagas em que voce se inscreveu)
function ResumoCandidaturas({ itens }) {
  const insc = itens.filter((i) => (ETAPA[i.status] ?? 0) >= 2);
  const aguardando = insc.filter((i) => AGUARDANDO.includes(i.status)).length;
  const avancou = insc.filter((i) => AVANCOU.includes(i.status)).length;
  const retorno = avancou + insc.filter((i) => i.status === "reprovado").length;   // teve resposta, boa ou ruim
  const n = insc.length, pct = (x) => (n ? Math.round((x / n) * 100) : 0);
  const blocos = [
    ["envio", "var(--primary-text)", n, "Inscrições", null],
    ["ampulheta", "var(--ouro-text)", aguardando, "Aguardando retorno", "das inscrições sem resposta"],
    ["sobe", "var(--ia)", avancou, "Avançaram", "das inscrições em teste, entrevista ou proposta"],
    ["resposta", "var(--alert-ink)", pct(retorno) + "%", "Taxa de retorno", "das inscrições já tiveram resposta"],
  ];
  return (
    <section className="wrap kpis" aria-label="Resumo das candidaturas">
      {blocos.map(([ic, cor, v, rotulo, dica]) => (
        <div className="kpi" key={rotulo}>
          <Icone nome={ic} cor={cor} />
          <div><b>{v}</b><span>{rotulo}</span></div>
          {dica && <Anel parte={rotulo === "Taxa de retorno" ? retorno : v} total={n} cor={cor} dica={dica} />}
        </div>
      ))}
    </section>
  );
}

// Os numeros do topo: Visao geral (ja filtrados pelo periodo) e Candidaturas; a aba Vagas nao tem
export default function Resumo({ itens, aba = "visao" }) {
  if (aba === "vagas") return null;   // os botoes de situacao da aba ja mostram as contagens
  if (aba === "candidaturas") return <ResumoCandidaturas itens={itens} />;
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
          {pct && <Anel parte={n} total={itens.length} cor={cor} />}
        </div>
      ))}
    </section>
  );
}

import { ETAPA, SITUACOES } from "../config.js";

// Icones simples (traço), um por número
const ICONES = {
  lupa: <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" />,
  lista: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  estrela: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  check: <path d="M4 12.5l5 5L20 6.5" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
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
function Anel({ parte, total, cor }) {
  const pct = total ? Math.round((parte / total) * 100) : 0;
  const r = 19, c = 2 * Math.PI * r;
  return (
    <div className="anel" title={`${pct}% das vagas encontradas`} aria-label={`${pct}% do total`}>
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

// Os numeros do topo (na Visao geral, ja filtrados pelo periodo)
export default function Resumo({ itens }) {
  const paraAvaliar = itens.filter(SITUACOES.avaliar.f);
  // Desconsideradas = eliminadas + encerradas + descartadas (grupos que nao se sobrepoem)
  const desconsideradas = itens.filter((i) =>
    SITUACOES.eliminadas.f(i) || SITUACOES.encerradas.f(i) || SITUACOES.descartadas.f(i));
  const blocos = [
    ["lupa", "var(--mute)", itens.length, "Vagas encontradas", false],
    ["x", "var(--alert-ink)", desconsideradas.length, "Vagas desconsideradas", true],
    ["lista", "var(--ouro-text)", paraAvaliar.length, "Para avaliar", false],
    ["check", "var(--primary-text)", itens.filter((i) => (ETAPA[i.status] ?? 0) >= 2).length, "Inscrições feitas", true],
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

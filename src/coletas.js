// Andamento do ciclo de coletas, lido do proprio GitHub (o repositorio e publico: a API responde sem chave).
// Os ciclos tem horario fixo (seg-sex, 09:01 a 21:01 de Brasilia). Para cada plataforma olhamos a etapa dela
// dentro da execucao do ciclo atual: na fila, rodando, concluida ou falhou.
//
// Atencao: a etapa de coleta roda com "continue-on-error"; o GitHub informa a etapa que falhou como "success".
// O sinal confiavel de falha e a etapa "<Plataforma>: avisar falha no Telegram", que so roda quando houve erro
// (concluida = falhou; pulada = tudo bem).
import { PLATAFORMAS } from "./config.js";

const REPO = "thiagovictoria/busca-vagas";
const FLUXO = "coleta-consolidada.yml";
export const PRAZO_NAO_RODOU_MIN = 25; // sem execucao do ciclo depois disso = "nao rodou"
const MIN = 60000;

// Ultimo horario agendado que ja passou: seg-sex, 09:01 a 21:01 de Brasilia (UTC-3, sem horario de verao)
export function cicloEsperado(agora = new Date()) {
  const ref = new Date(agora.getTime() - 3 * 3600000); // campos UTC = relogio de Brasilia
  for (let d = 0; d < 8; d++) {
    const dia = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), ref.getUTCDate() - d));
    const sem = dia.getUTCDay();
    if (sem === 0 || sem === 6) continue;
    for (let h = 21; h >= 9; h--) {
      const t = Date.UTC(dia.getUTCFullYear(), dia.getUTCMonth(), dia.getUTCDate(), h + 3, 1);
      if (t <= agora.getTime()) return new Date(t);
    }
  }
  return null;
}

async function api(caminho) {
  const r = await fetch("https://api.github.com/repos/" + REPO + caminho, { headers: { Accept: "application/vnd.github+json" } });
  if (!r.ok) throw new Error("GitHub " + r.status);
  return r.json();
}

// Estado de uma plataforma a partir das etapas "<Nome>: ..." da execucao
export function estadoDaPlataforma(nome, passos, execucaoTerminou) {
  const meus = passos.filter((s) => s.name.startsWith(nome + ": "));
  const coleta = meus.find((s) => s.name.includes("coletar vagas"));
  const falha = meus.find((s) => s.name.includes("avisar falha"));
  if (!coleta) return { estado: execucaoTerminou ? "falhou" : "aguardando", motivo: execucaoTerminou ? "não executou" : null };
  const inicio = coleta.started_at || null;
  const ultimoFim = meus.map((s) => s.completed_at).filter(Boolean).sort().pop() || null;
  if (falha && falha.status === "completed" && falha.conclusion === "success") return { estado: "falhou", inicio, fim: falha.completed_at || ultimoFim };
  const todasFeitas = meus.every((s) => s.status === "completed");
  if (todasFeitas) return { estado: "ok", inicio, fim: ultimoFim };
  if (execucaoTerminou) return { estado: "falhou", inicio, fim: ultimoFim, motivo: "interrompida" };
  if (coleta.status === "pending" || coleta.status === "queued") return { estado: "aguardando" };
  return { estado: "rodando", inicio };
}

export async function buscarColeta(agora = new Date()) {
  const ciclo = cicloEsperado(agora);
  const base = { ciclo, buscadoEm: agora, run: null, plataformas: {}, nenhumaRodou: false, aguardandoInicio: false };
  const corridas = (await api(`/actions/workflows/${FLUXO}/runs?per_page=8`)).workflow_runs || [];
  const run = corridas.find((x) => new Date(x.created_at).getTime() >= ciclo.getTime() - 3 * MIN);
  const chaves = Object.keys(PLATAFORMAS);
  if (!run) {
    const passou = (agora.getTime() - ciclo.getTime()) / MIN;
    if (passou >= PRAZO_NAO_RODOU_MIN) return { ...base, nenhumaRodou: true, plataformas: Object.fromEntries(chaves.map((p) => [p, { estado: "nao_rodou" }])) };
    return { ...base, aguardandoInicio: true, plataformas: Object.fromEntries(chaves.map((p) => [p, { estado: "aguardando" }])) };
  }
  const terminou = run.status === "completed";
  let passos = [];
  if (run.status !== "queued") {
    const jobs = (await api(`/actions/runs/${run.id}/jobs`)).jobs || [];
    passos = (jobs[0] && jobs[0].steps) || [];
  }
  const plataformas = {};
  for (const p of chaves) plataformas[p] = estadoDaPlataforma(PLATAFORMAS[p], passos, terminou);
  return { ...base, run: { url: run.html_url, status: run.status, conclusion: run.conclusion, criada: run.created_at }, plataformas };
}

// Resumo do ciclo para o cabecalho do menu
export function resumirColeta(c) {
  const lista = Object.values(c.plataformas);
  const conta = (e) => lista.filter((x) => x.estado === e).length;
  const n = { ok: conta("ok"), rodando: conta("rodando"), aguardando: conta("aguardando"), falhou: conta("falhou"), nao_rodou: conta("nao_rodou"), total: lista.length };
  const andamento = n.rodando + n.aguardando > 0;
  const tom = c.nenhumaRodou || n.falhou ? "ruim" : andamento ? "andamento" : "ok";
  return { ...n, andamento, tom };
}

import { fLocal, fModalidade } from "./format.js";

// Periodo da Visao geral: ultimos 7 ou 30 dias, ou um ano inteiro (por mes)
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const dd = (n) => String(n).padStart(2, "0");

// Data usada para colocar a vaga no tempo (graficos, Periodo, media do card Encontradas): quando foi encontrada.
// Vaga encontrada no FIM DE SEMANA (ex.: carga manual num domingo) vai para a data de PUBLICACAO, se ela for de
// ate 7 dias antes e cair em dia util; senao, para o dia util anterior. As datas das suas acoes nao mudam.
const fimDeSemana = (d) => d.getDay() === 0 || d.getDay() === 6;
export const dataVista = (it) => {
  const achou = new Date(it.vaga.primeiro_visto_em || it.vaga.publicado_em);
  if (!fimDeSemana(achou)) return achou;
  let pub = it.vaga.publicado_em ? new Date(it.vaga.publicado_em) : null;
  // plataformas que so informam o dia (ex.: Indeed) gravam 00:00 UTC: tratar como esse dia no horario local
  if (pub && !pub.getUTCHours() && !pub.getUTCMinutes() && !pub.getUTCSeconds())
    pub = new Date(pub.getUTCFullYear(), pub.getUTCMonth(), pub.getUTCDate(), 12);
  if (pub && pub <= achou && achou - pub <= 7 * 864e5 && !fimDeSemana(pub)) return pub;
  const d = new Date(achou);
  while (fimDeSemana(d)) d.setDate(d.getDate() - 1);
  return d;
};

// Categorias do grafico conforme o periodo: dias (14 ou 30) ou os 12 meses de um ano
export function montarPeriodo(periodo) {
  if (periodo === "7" || periodo === "30") {
    const n = Number(periodo);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const cats = Array.from({ length: n }, (_, i) => {
      const d = new Date(hoje);
      d.setDate(d.getDate() - (n - 1 - i));
      return {
        rotulo: String(d.getDate()),
        grupo: `${MESES[d.getMonth()]}/${d.getFullYear()}`,
        dica: `${dd(d.getDate())}/${dd(d.getMonth() + 1)}/${d.getFullYear()} (${SEMANA[d.getDay()]})`,
        valores: {},
        ini: d,
      };
    });
    const indice = (dt) => {
      const d = new Date(dt);
      d.setHours(0, 0, 0, 0);
      const i = Math.round((d - cats[0].ini) / 864e5);
      return i >= 0 && i < n ? i : -1;
    };
    return { cats, indice, titulo: "por dia" };
  }
  const ano = Number(periodo);
  const cats = MESES.map((m, i) => ({
    rotulo: m,
    dica: `${m}/${ano}`,
    valores: {},
  }));
  const indice = (dt) => (dt.getFullYear() === ano ? dt.getMonth() : -1);
  return { cats, indice, titulo: "por mês" };
}

export const nomePeriodo = (p) => ({ "7": "últimos 7 dias", "30": "últimos 30 dias" }[p] || p);
export const anosDasVagas = (itens) => [...new Set(itens.map((i) => dataVista(i).getFullYear()))].sort((a, b) => b - a);
// filtra as vagas que caem no periodo
export function noPeriodo(itens, periodo) {
  const { indice } = montarPeriodo(periodo);
  return itens.filter((i) => indice(dataVista(i)) >= 0);
}

// ---------- filtro cruzado da Visao geral ----------
export const faixaNota = (n) => (n == null ? null : Math.min(9, Math.floor(n / 10)));
export const semSelecao = () => ({ rec: null, tempo: null, nota: null, modelo: null, local: null, busca: null });

// as dimensoes que os graficos podem filtrar
export function dimensoes(periodo) {
  const { indice } = montarPeriodo(periodo);
  return {
    rec: (it) => it.vaga.match_recomendacao || "sem_nota",
    tempo: (it) => indice(dataVista(it)),
    nota: (it) => faixaNota(it.vaga.nota_match),
    modelo: (it) => fModalidade(it.vaga.modalidade) || "Não informado",
    local: (it) => fLocal(it.vaga),
  };
}

// teste de uma vaga contra os filtros escolhidos (menos o da dimensao "exceto"); a busca procura no cargo e na empresa
export function predicadoSel(periodo, sel, exceto = null) {
  const DIM = dimensoes(periodo);
  const q = exceto === "busca" ? "" : (sel.busca || "").trim().toLowerCase();
  const dims = Object.keys(DIM).filter((d) => d !== exceto && sel[d] != null);
  return (it) => dims.every((d) => DIM[d](it) === sel[d])
    && (!q || `${it.vaga.titulo || ""} ${it.vaga.empresa || ""}`.toLowerCase().includes(q));
}

// vagas que passam em todos os filtros escolhidos, menos o da dimensao "exceto"
export function aplicarSelecao(itens, periodo, sel, exceto = null) {
  return itens.filter(predicadoSel(periodo, sel, exceto));
}

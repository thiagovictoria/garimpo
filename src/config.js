import { createClient } from "@supabase/supabase-js";

// Chave publicavel: feita para ficar em paginas publicas. Os dados so saem com login (RLS).
const SB_URL = "https://mjayohnvehotudjdmbwt.supabase.co";
const SB_KEY = "sb_publishable_RabLRPw9lUqaIc8QmcJVbA_5oXXYEHj";

// cache: "no-store": o navegador nunca reaproveita uma resposta antiga do banco (uma resposta de erro
// guardada em cache fazia o painel continuar quebrado na aba normal, mesmo depois de corrigido)
export const sb = createClient(SB_URL, SB_KEY, {
  global: { fetch: (url, opcoes = {}) => fetch(url, { ...opcoes, cache: "no-store" }) },
});

export const STATUS = {
  nova: "Para avaliar",
  aprovada: "Quero me inscrever",
  inscrita: "Inscrito",
  em_analise: "Em análise",
  case: "Teste",
  entrevista: "Entrevista",
  proposta: "Proposta",
  contratado: "Contratado",
  descartada: "Descartada",
  eliminada: "Eliminada",
  reprovado: "Não avançou",
  sem_retorno: "Sem retorno",
};
export const PIPE = ["aprovada", "inscrita", "em_analise", "case", "entrevista", "proposta", "contratado"];
export const EM_PROCESSO = ["inscrita", "em_analise", "case", "entrevista", "proposta"];
export const FIM = ["descartada", "eliminada", "reprovado", "sem_retorno"];
export const GRUPOS_CAND = [...PIPE, "reprovado", "sem_retorno"];
// Candidatura "parada": ainda aguardando retorno e sem nenhuma atualizacao ha DIAS_PARADA dias ou mais
export const DIAS_PARADA = 21;
export const AGUARDANDO = ["inscrita", "em_analise"];
export const parada = (it, agora = Date.now()) => AGUARDANDO.includes(it.status)
  && agora - new Date(it.atualizado_em || it.data_inscricao || agora).getTime() >= DIAS_PARADA * 864e5;
// Etapas do kanban de candidaturas (poucas, de proposito). Situacoes antigas caem na etapa equivalente.
export const ETAPAS_KANBAN = ["em_analise", "case", "entrevista", "contratado", "reprovado"];
export const NOME_ETAPA = { em_analise: "Em análise", case: "Teste", entrevista: "Entrevista", contratado: "Contratado", reprovado: "Não avançou" };
export const colunaKanban = (status) =>
  ({ aprovada: "em_analise", inscrita: "em_analise", em_analise: "em_analise", case: "case", entrevista: "entrevista",
     proposta: "entrevista", contratado: "contratado", reprovado: "reprovado", sem_retorno: "reprovado" })[status] || null;
// escolhas no detalhe da vaga: voltar para avaliar, as etapas do kanban ou descartar
// (vaga eliminada pela maquina: "Eliminar" no lugar de "Descartar")
export const ESCOLHAS_STATUS = ["nova", ...ETAPAS_KANBAN, "descartada"];
export const escolhasStatus = (it) => it.vaga?.match_recomendacao === "eliminado"
  ? ESCOLHAS_STATUS.map((s) => (s === "descartada" ? "eliminada" : s)) : ESCOLHAS_STATUS;
// ate que etapa cada situacao chegou (reprovado e sem retorno: ao menos inscrito)
export const ETAPA = { nova: 0, descartada: 0, eliminada: 0, aprovada: 1, inscrita: 2, reprovado: 2, sem_retorno: 2, em_analise: 3, case: 4, entrevista: 4, proposta: 5, contratado: 6 };
export const REC = { candidatar: "Candidatar", avaliar: "Avaliar", pular: "Pular", eliminado: "Eliminado" };
// cores validadas para daltonismo (claro e escuro), definidas em styles.css
export const COR_REC = { candidatar: "var(--s1)", avaliar: "var(--s2)", pular: "var(--s3)", eliminado: "var(--s4)" };
export const SERIES_REC = Object.keys(REC).map((k) => ({ k, nome: REC[k], cor: COR_REC[k] }));
// vagas ainda sem nota da IA (mesmo nome em todo o painel)
export const SERIE_SEM_NOTA = { k: "sem_nota", nome: "Aguardando IA", cor: "var(--ia)" };
export const CRIT = {
  tecnico: ["Técnico", 35],
  area: ["Área", 25],
  senioridade: ["Senioridade", 15],
  requisitos: ["Requisitos", 15],
  local: ["Local", 10],
};

export const CAND_COLS = "chave_unica,status,etapa,inscrito_por,data_inscricao,observacoes,atualizado_em,link_correto,link_corrigido_em," +
  "repetida_de,repetida_origem,possivel_repetida_de,encerrada_por,motivo_saida";

// ---------- vagas repetidas entre plataformas ----------
const semAcento = (t) => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const palavrasTitulo = (t) => new Set(semAcento(t).replace(/[\(\[].*?[\)\]]/g, " ").replace(/[^a-z0-9&]+/g, " ")
  .split(" ").filter((p) => p && !["de", "da", "do", "e", "em", "a", "o", "para"].includes(p)));
export const similaridade = (a, b) => {
  const x = palavrasTitulo(a), y = palavrasTitulo(b);
  let i = 0; x.forEach((p) => { if (y.has(p)) i++; });
  return i / ((x.size + y.size - i) || 1);
};
// Junta as repetidas: tira as copias da lista e pendura na original (it.copias); resolve a sugestao (it.possivel)
export function juntarRepetidas(todos) {
  const por = new Map(todos.map((x) => [x.chave_unica, x]));
  const raiz = (x) => (x && x.repetida_de && por.get(x.repetida_de)) || x;
  // copia cuja original nao existe mais (vaga apagada) volta a aparecer sozinha
  const ehCopia = (x) => x.repetida_de && por.has(x.repetida_de);
  const lista = todos.filter((x) => !ehCopia(x)).map((x) => ({ ...x, copias: [] }));
  const porLista = new Map(lista.map((x) => [x.chave_unica, x]));
  todos.forEach((x) => { if (ehCopia(x)) { const o = porLista.get(raiz(x).chave_unica); if (o) o.copias.push(x); } });
  lista.forEach((x) => {
    const s = x.possivel_repetida_de;
    const o = s && s !== "-" ? porLista.get(raiz(por.get(s))?.chave_unica) : null;
    x.possivel = o && o.chave_unica !== x.chave_unica ? o : null;
  });
  return lista;
}
// Link que o painel abre: o corrigido a mao (candidatura) ou, se nao houver, o da plataforma (vaga)
export const linkVaga = (it) => it.link_correto || (it.vaga && it.vaga.link) || "";
export const LISTA_COLS =
  CAND_COLS +
  ",vaga:garimpo_vagas(plataforma,titulo,empresa,cidade,estado,modalidade,tipo_contrato,salario_label,salario_min,salario_max," +
  "publicado_em,prazo_inscricao,link,senioridade_titulo,encerrada_na_plataforma,encerrada_detectada_em,primeiro_visto_em," +
  "nota_match,motivo_match,match_criterios,match_pontos_fortes,match_lacunas,match_recomendacao,match_eliminatorio," +
  "match_perfil_versao,match_modelo,match_avaliado_em)";

// Plataformas de onde vem cada vaga (selo e filtro no painel)
export const PLATAFORMAS = { gupy: "Gupy", solides: "Sólides", greenhouse: "Greenhouse", ashby: "Ashby", lever: "Lever", indeed: "Indeed", firjan: "Firjan" };
export const nomePlataforma = (v) => PLATAFORMAS[v.plataforma] || v.plataforma || "—";
// plataformas que informam so o dia da publicacao (sem hora)
export const soDia = (v) => v.plataforma === "solides" || v.plataforma === "indeed" || v.plataforma === "firjan";

export const encerrada = (it) => !!it.vaga.encerrada_na_plataforma;
export const eliminada = (it) => it.vaga.match_recomendacao === "eliminado";
// Vaga eliminada pela maquina (filtro ou IA) fica FORA do funil: nao conta em Encontradas, Desconsideradas
// nem Inscricoes, enquanto espera revisao (status "nova") ou depois que voce confirma ("eliminada").
// So entra no funil se voce aceitar (Inscrever).
export const foraDoFunil = (it) => it.status === "eliminada" || (it.status === "nova" && eliminada(it));

// Situacao de cada vaga que ainda nao virou candidatura (os grupos nao se sobrepoem)
// "Eliminadas" = so as que esperam sua revisao (fora das contas)
export const SITUACOES = {
  avaliar: { nome: "Para avaliar", f: (it) => it.status === "nova" && !encerrada(it) && !eliminada(it) },
  eliminadas: { nome: "Eliminadas", f: (it) => it.status === "nova" && eliminada(it) },
  encerradas: { nome: "Encerradas", f: (it) => it.status === "nova" && encerrada(it) && !eliminada(it) },
  descartadas: { nome: "Descartadas", f: (it) => it.status === "descartada" },
};
export const ABAS = {
  vagas: (it) => it.status === "nova" || it.status === "descartada",
  candidaturas: (it) => GRUPOS_CAND.includes(it.status),
};

// Desistencia: voce se candidatou e saiu do processo (status continua "reprovado"; encerrada_por = "eu")
export const MOTIVOS_SAIDA = ["Teste fora do perfil", "Salário abaixo do esperado", "Local ou modelo de trabalho", "Vaga diferente do anunciado", "Empresa ou processo ruim", "Aceitei outra proposta", "Perdi o interesse"];
export const desisti = (it) => it.status === "reprovado" && it.encerrada_por === "eu";
// so enquanto a candidatura esta "Em analise" (em teste ou entrevista voce ainda esta no processo)
export const podeDesistir = (it) => colunaKanban(it.status) === "em_analise";

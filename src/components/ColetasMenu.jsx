import { PLATAFORMAS } from "../config.js";
import { resumirColeta } from "../coletas.js";
import { atras, hm, horaBR } from "../tempo.js";

const ACTIONS = "https://github.com/thiagovictoria/busca-vagas/actions/workflows/coleta-consolidada.yml";
const CHECK = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const lista = (nomes) => nomes.length < 2 ? nomes.join("") : nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1];

// "Coleta de vagas" no menu da conta. Mostra o ciclo ATUAL (andamento lido do GitHub); se o GitHub nao responder,
// cai para a ultima coleta gravada no banco (comportamento antigo).
export default function ColetasMenu({ coleta, ultimas, aberto, setAberto }) {
  if (!coleta) return <ColetasDoBanco ultimas={ultimas} aberto={aberto} setAberto={setAberto} />;
  const r = resumirColeta(coleta);
  const nomesDe = (estado) => Object.keys(PLATAFORMAS).filter((p) => coleta.plataformas[p].estado === estado).map((p) => PLATAFORMAS[p]);
  const hCiclo = horaBR(coleta.ciclo);
  const ultimoFim = Object.values(coleta.plataformas).map((x) => x.fim).filter(Boolean).sort().pop();
  let titulo, sub;
  if (coleta.nenhumaRodou) { titulo = `Ciclo das ${hCiclo} não rodou`; sub = "o GitHub não iniciou a execução"; }
  else if (coleta.aguardandoInicio) { titulo = `Ciclo das ${hCiclo} aguardando`; sub = "esperando o GitHub iniciar a coleta"; }
  else if (!r.andamento && !r.falhou) { titulo = `${r.ok} de ${r.total} coletas OK`; sub = `ciclo das ${hCiclo}${ultimoFim ? ` · terminou às ${horaBR(ultimoFim)} · ${atras(ultimoFim)}` : ""}`; }
  else {
    titulo = `${r.ok} de ${r.total} concluídas`;
    const partes = [`ciclo das ${hCiclo}`];
    const rodando = nomesDe("rodando"), fila = nomesDe("aguardando"), falhou = nomesDe("falhou");
    if (rodando.length) partes.push(`${lista(rodando)} ${rodando.length > 1 ? "rodando" : "rodando"}`);
    if (fila.length && !rodando.length) partes.push(`na fila: ${lista(fila)}`);
    if (falhou.length) partes.push(`${lista(falhou)} ${falhou.length > 1 ? "falharam" : "falhou"}`);
    sub = partes.join(" · ");
  }
  const ruins = Object.keys(PLATAFORMAS).filter((p) => ["falhou", "nao_rodou"].includes(coleta.plataformas[p].estado));
  return (
    <>
      <button type="button" className={"coletas-res " + r.tom} aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
        <span><b>{titulo}</b><small>{sub}</small></span>
        <span className="seta">{aberto ? "ocultar ▴" : "ver ▾"}</span>
      </button>
      {!aberto && !coleta.nenhumaRodou && ruins.map((p) => (
        <div key={p} className="coletas-falha">✕ {PLATAFORMAS[p]} falhou{coleta.plataformas[p].fim ? " às " + horaBR(coleta.plataformas[p].fim) : ""}</div>
      ))}
      {aberto && (
        <div className="coletas">
          {Object.keys(PLATAFORMAS).map((p) => {
            const e = coleta.plataformas[p];
            const link = coleta.run ? coleta.run.url : ACTIONS;
            return (
              <div key={p} className={"coleta " + e.estado}>
                <span className="ic" aria-hidden="true">{e.estado === "ok" ? CHECK : e.estado === "falhou" || e.estado === "nao_rodou" ? "✕" : e.estado === "aguardando" ? "–" : ""}</span>
                <span className="nome">{PLATAFORMAS[p]}</span>
                <span className="hora">{e.estado === "ok" || e.estado === "falhou" ? (e.fim ? hm(e.fim) : "") : e.estado === "rodando" ? "rodando" : e.estado === "aguardando" ? "na fila" : "—"}</span>
                <span className="rel">
                  {e.estado === "ok" && `concluída ${atras(e.fim)}`}
                  {e.estado === "rodando" && `desde ${e.inicio ? horaBR(e.inicio) : "agora"}`}
                  {e.estado === "aguardando" && "ainda não começou"}
                  {e.estado === "falhou" && <>falhou{e.motivo ? ` (${e.motivo})` : ""} · <a href={link} target="_blank" rel="noreferrer">ver no GitHub</a></>}
                  {e.estado === "nao_rodou" && <>não rodou · <a href={link} target="_blank" rel="noreferrer">ver no GitHub</a></>}
                </span>
              </div>
            );
          })}
          {coleta.erroAtualizar && <div className="coletas-nota">Não consegui atualizar agora com o GitHub; mostrando a leitura das {horaBR(coleta.buscadoEm)}.</div>}
        </div>
      )}
    </>
  );
}

// Reserva: ultima coleta gravada no banco (usada so se o GitHub nao responder)
function ColetasDoBanco({ ultimas, aberto, setAberto }) {
  const itens = Object.keys(PLATAFORMAS).map((p) => {
    const e = ultimas[p];
    return { p, quando: e && (e.terminado_em || e.ciclo), st: !e ? "sem" : e.sucesso === false ? "erro" : "ok" };
  });
  const ok = itens.filter((x) => x.st === "ok").length;
  const ult = itens.map((x) => x.quando).filter(Boolean).sort().pop();
  const ruins = itens.filter((x) => x.st !== "ok");
  return (
    <>
      <button type="button" className={"coletas-res" + (ruins.length ? " ruim" : "")} aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
        <span><b>{ok} de {itens.length} últimas coletas OK</b><small>{ult ? `última às ${hm(ult)} · ${atras(ult)}` : "sem coletas registradas"}</small></span>
        <span className="seta">{aberto ? "ocultar ▴" : "ver ▾"}</span>
      </button>
      {!aberto && ruins.map((x) => (
        <div key={x.p} className="coletas-falha">✕ {PLATAFORMAS[x.p]} {x.st === "erro" ? `falhou${x.quando ? " às " + hm(x.quando) : ""}` : "sem coleta registrada"}</div>
      ))}
      {aberto && (
        <div className="coletas">
          {itens.map((x) => (
            <div key={x.p} className={"coleta " + x.st}>
              <span className="ic" aria-hidden="true">{x.st === "ok" ? CHECK : x.st === "erro" ? "✕" : "–"}</span>
              <span className="nome">{PLATAFORMAS[x.p]}</span>
              <span className="hora">{x.quando ? hm(x.quando) : "sem coleta"}</span>
              <span className="rel">{x.st === "erro" ? "falhou" : x.quando ? atras(x.quando) : ""}</span>
            </div>
          ))}
          <div className="coletas-nota">Sem acesso ao GitHub agora; mostrando a última coleta gravada de cada plataforma.</div>
        </div>
      )}
    </>
  );
}

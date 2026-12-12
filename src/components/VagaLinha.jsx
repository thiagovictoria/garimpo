import { COR_REC, ESCOLHAS_STATUS, GRUPOS_CAND, REC, STATUS, eliminada, encerrada, nomePlataforma, soDia, linkVaga } from "../config.js";
import { fData, fLocal, fModalidade, fRel, fSal } from "../format.js";
import { Anel } from "./graficos.jsx";

export function Recomendacao({ valor }) {
  if (!valor) return null;
  return (
    <span className="rec"><i style={{ background: COR_REC[valor] }} />{REC[valor] || valor}</span>
  );
}

export default function VagaLinha({ it, onMudar, onAbrir, onJuntar, onNaoRepetida }) {
  const v = it.vaga;
  const fechada = encerrada(it);
  const local = fLocal(v);
  const modelo = fModalidade(v.modalidade);

  let acoes = null;
  // "Inscrito": voce se candidatou na plataforma da vaga e confirma aqui
  // eliminada pela maquina: voce aceita (Inscrever) ou confirma (Eliminar, nao conta em nada)
  if (it.status === "nova" && eliminada(it))
    acoes = (
      <>
        {!fechada && (
          <button className="btn sm inscrever" onClick={() => onMudar(it, "em_analise")} title="Você discorda da eliminação e se candidatou: a vaga entra no funil, em análise">
            <span className="a">Inscrever</span><span className="b">✓ Inscrito</span>
          </button>
        )}
        <button className="btn sm warn h-vermelho" onClick={() => onMudar(it, "eliminada")} title="Confirma a eliminação: a vaga sai da revisão e não entra em nenhuma conta">Eliminar</button>
      </>
    );
  else if ((it.status === "nova" && !fechada) || it.status === "aprovada")
    acoes = (
      <>
        <button className="btn sm inscrever" onClick={() => onMudar(it, "em_analise")} title="Clique depois de se candidatar na plataforma da vaga: a vaga vai para Candidaturas, em análise">
          <span className="a">Inscrever</span><span className="b">✓ Inscrito</span>
        </button>
        <button className="btn sm warn h-vermelho" onClick={() => onMudar(it, "descartada")}>Descartar</button>
      </>
    );
  else if (GRUPOS_CAND.includes(it.status))
    acoes = (
      <select aria-label="Situação" value={it.status} onChange={(e) => onMudar(it, e.target.value)}>
        {ESCOLHAS_STATUS.filter((s) => s !== "nova").map((s) => (
          <option key={s} value={s}>{STATUS[s]}</option>
        ))}
      </select>
    );
  else if (it.status === "eliminada")
    acoes = <button className="btn sm h-ouro" onClick={() => onMudar(it, "nova")}>Voltar para revisão</button>;
  else if (it.status === "descartada")
    acoes = <button className="btn sm h-ouro" onClick={() => onMudar(it, "nova")}>Voltar para avaliação</button>;

  return (
    <article className="row">
      <Anel nota={v.nota_match} cor={COR_REC[v.match_recomendacao] || "var(--faint)"} />
      <div>
        <button className="ttl" type="button" onClick={() => onAbrir(it)}>{v.titulo}</button>
        <div className="co"><Recomendacao valor={v.match_recomendacao} /><span>{v.empresa}</span></div>
        <div className="pills">
          <span className="pill plat" title="Plataforma de origem da vaga">{nomePlataforma(v)}</span>
          <span className="pill">{local}</span>
          {modelo && modelo !== local && <span className="pill">{modelo}</span>}
          <span className="pill">{fSal(v)}</span>
          {v.publicado_em
            ? <span className="pill">Publicada {soDia(v) ? "em " + fData(v.publicado_em) : fRel(v.publicado_em)}</span>
            : <span className="pill">Publicação não informada</span>}
          {fechada && <span className="pill alert">Encerrada {fData(v.encerrada_detectada_em)}</span>}
          {v.prazo_inscricao && <span className="pill">Prazo {fData(v.prazo_inscricao)}</span>}
          {it.data_inscricao && <span className="pill">Inscrita em {fData(it.data_inscricao)}</span>}
        </div>
        {v.match_eliminatorio ? (
          <div className="elim">{v.match_eliminatorio}</div>
        ) : (
          v.motivo_match && <div className="why">{v.motivo_match}</div>
        )}
        {it.copias?.length > 0 && (
          <div className="copias">Também em:{" "}
            {it.copias.map((c, i) => (
              <span key={c.chave_unica}>{i > 0 && " · "}
                <a href={linkVaga(c)} target="_blank" rel="noopener noreferrer" title={c.vaga.titulo + " · " + (c.vaga.empresa || "")}>{nomePlataforma(c.vaga)} ↗</a>
              </span>
            ))}
          </div>
        )}
        {it.possivel && (
          <div className="possivel">
            <span>⚠️ <b>Possível repetida</b> de: {it.possivel.vaga.titulo} · {it.possivel.vaga.empresa} ({nomePlataforma(it.possivel.vaga)}, {STATUS[it.possivel.status] || it.possivel.status})</span>
            <span className="possivel-acoes">
              <button type="button" className="btn sm" onClick={() => onJuntar(it, it.possivel)}>É a mesma</button>
              <button type="button" className="btn sm" onClick={() => onNaoRepetida(it)}>Não é</button>
            </span>
          </div>
        )}
      </div>
      <div className="acts">
        {acoes}
        <a className="btn sm h-azul vaga-btn" href={linkVaga(it)} target="_blank" rel="noopener noreferrer" title="Abrir a vaga na plataforma"><span className="a">Vaga</span><span className="b"><Globo /></span></a>
      </div>
    </article>
  );
}

// globo (internet): icone do botao que abre a vaga na plataforma
export function Globo() {
  return (
    <svg className="globo" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18" />
    </svg>
  );
}

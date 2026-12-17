import { useEffect, useRef, useState } from "react";
import { COR_REC, CRIT, ETAPA, STATUS, MOTIVOS_SAIDA, desisti, escolhasStatus, podeDesistir, linkVaga, nomePlataforma, sb, similaridade, soDia } from "../config.js";
import { fData, fHora, fLocal, fModalidade, fSal } from "../format.js";
import { Anel } from "./graficos.jsx";
import { Globo, Recomendacao } from "./VagaLinha.jsx";

function Lista({ itens }) {
  if (!itens || !itens.length) return <p className="foot">—</p>;
  return <ul>{itens.map((x, i) => <li key={i}>{x}</li>)}</ul>;
}

// Painel lateral com tudo sobre a vaga e o formulario da candidatura
export default function Detalhe({ it, onFechar, onSalvar, onDesistir, onLink, aviso, todos = [], onJuntar, onSeparar, onNaoRepetida }) {
  const dlg = useRef(null);
  const v = it.vaga;
  const [descricao, setDescricao] = useState("Carregando…");
  const [historico, setHistorico] = useState(null);
  const [form, setForm] = useState({
    status: it.status,
    data: it.data_inscricao ? new Date(it.data_inscricao).toLocaleDateString("sv-SE") : "",
    etapa: it.etapa || "",
    obs: it.observacoes || "",
  });
  const [salvando, setSalvando] = useState(false);
  // correcao manual do link de inscricao (fica na candidatura; os robos nunca mexem)
  const [editLink, setEditLink] = useState(false);
  const [novoLink, setNovoLink] = useState("");
  const [erroLink, setErroLink] = useState("");
  const [verOriginal, setVerOriginal] = useState(false);
  // "É repetida?": escolher a vaga original entre as parecidas (ou buscando pelo nome)
  const [repAberto, setRepAberto] = useState(false);
  const [desAberto, setDesAberto] = useState(false);
  const [repBusca, setRepBusca] = useState("");
  const [repAba, setRepAba] = useState("juntar");
  const parecidas = repAberto
    ? todos.filter((x) => x.chave_unica !== it.chave_unica)
        .map((x) => ({ x, s: similaridade(v.titulo, x.vaga.titulo) }))
        .filter(({ x, s }) => repBusca.trim()
          ? (x.vaga.titulo + " " + (x.vaga.empresa || "")).toLowerCase().includes(repBusca.trim().toLowerCase())
          : s >= 0.3)
        .sort((a, b) => b.s - a.s).slice(0, 8).map(({ x }) => x)
    : [];

  function abrirEdicao() {
    setNovoLink(it.link_correto || "");
    setErroLink("");
    setEditLink(true);
  }
  async function salvarLink(e) {
    e.preventDefault();
    const url = novoLink.trim();
    if (!/^https?:\/\/\S+\.\S+/i.test(url)) { setErroLink("Cole um endereço completo, começando com https://"); return; }
    if (await onLink(it, url)) setEditLink(false);
  }
  async function removerLink() {
    if (await onLink(it, null)) { setEditLink(false); setVerOriginal(false); }
  }

  async function carregarHistorico() {
    const { data } = await sb
      .from("garimpo_historico")
      .select("status_anterior,status_novo,origem,alterado_em")
      .eq("chave_unica", it.chave_unica)
      .order("alterado_em", { ascending: false });
    setHistorico(data || []);
  }

  useEffect(() => {
    const d = dlg.current;
    if (d && !d.open) d.showModal();
    if (d) d.scrollTop = 0;
    sb.from("garimpo_vagas").select("descricao").eq("chave_unica", it.chave_unica).maybeSingle()
      .then(({ data }) => setDescricao((data && data.descricao) || "Sem descrição."));
    carregarHistorico();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [it.chave_unica]);

  async function salvar(e) {
    e.preventDefault();
    setSalvando(true);
    const ok = await onSalvar(it, form.status, {
      observacoes: form.obs.trim() || null,
      etapa: form.etapa.trim() || null,
      data_inscricao: form.data ? new Date(form.data + "T12:00:00").toISOString() : null,
    });
    setSalvando(false);
    if (ok) carregarHistorico();
  }

  const campo = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });
  const crit = v.match_criterios || {};

  const fecharRep = () => { setRepAberto(false); setRepBusca(""); };

  // Caixa aberta (Corrigir link / Juntar repetida): a tela fica parada. No celular, arrastar o dedo
  // so rola a lista de vagas parecidas, por dentro da caixa; em qualquer outro ponto nada se mexe
  // (nem a pagina, nem o detalhe, nem o "arrasto" do Safari com o teclado aberto).
  useEffect(() => {
    if (!editLink && !repAberto && !desAberto) return;
    let y0 = 0;
    const inicio = (e) => { y0 = e.touches[0].clientY; };
    const mover = (e) => {
      const lista = e.target.closest?.(".sobre-lista");
      if (lista && lista.scrollHeight > lista.clientHeight) {
        const dy = e.touches[0].clientY - y0;
        const noTopo = lista.scrollTop <= 0, noFim = lista.scrollTop + lista.clientHeight >= lista.scrollHeight - 1;
        if (!((noTopo && dy > 0) || (noFim && dy < 0))) return;   // rolando por dentro: deixa
      }
      e.preventDefault();
    };
    document.addEventListener("touchstart", inicio, { passive: true });
    document.addEventListener("touchmove", mover, { passive: false });
    return () => { document.removeEventListener("touchstart", inicio); document.removeEventListener("touchmove", mover); };
  }, [editLink, repAberto, desAberto]);

  return (
    <dialog ref={dlg} aria-labelledby="dTitle" onClose={onFechar} className={editLink || repAberto || desAberto ? "travado" : undefined}
      onCancel={(e) => { if (editLink || repAberto || desAberto) { e.preventDefault(); setEditLink(false); setDesAberto(false); fecharRep(); } }}
      onClick={(e) => e.target === dlg.current && dlg.current.close()}>
      <div className="dh">
        <h2 id="dTitle">{v.titulo}</h2>
        <button className="btn sm h-vermelho" type="button" onClick={() => dlg.current.close()}>Fechar</button>
      </div>
      <div className="db">
        <div className="box hero">
          <Anel grande nota={v.nota_match} cor={COR_REC[v.match_recomendacao] || "var(--faint)"} />
          <div>
            <div className="co"><Recomendacao valor={v.match_recomendacao} />{v.empresa}</div>
            <div className="pills">
              <span className="pill">{nomePlataforma(v)}</span>
              <span className="pill">{fLocal(v)}</span>
              {v.modalidade && fModalidade(v.modalidade) !== fLocal(v) && <span className="pill">{fModalidade(v.modalidade)}</span>}
              <span className="pill">{fSal(v)}</span>
            </div>
            <div className="dacoes">
              <a className="btn sm h-azul vaga-btn" href={linkVaga(it)} target="_blank" rel="noopener noreferrer" title={"Abrir a vaga na " + nomePlataforma(v)}><span className="a">Vaga</span><span className="b"><Globo /></span></a>
              {!it.link_correto && (
                <button type="button" className="btn sm h-ouro" onClick={abrirEdicao} title="O link não abre a vaga certa? Cole o endereço correto">Corrigir link</button>
              )}
              {(
                <button type="button" className="btn sm h-roxo" onClick={() => { setRepAba(it.copias?.length ? "juntadas" : "juntar"); setRepAberto(true); }} title="Vagas repetidas: junte as que são a mesma vaga em outra plataforma, ou separe as já juntadas">Repetidas{it.copias?.length > 0 && <span className="n-rep">{it.copias.length}</span>}</button>
              )}
              {podeDesistir(it) && (
                <button type="button" className="btn sm h-vermelho" onClick={() => setDesAberto(true)} title="Você se candidatou e decidiu sair do processo: vai para Não avançou, sem contar como resposta da empresa">Desisti</button>
              )}
              {it.link_correto && (
                <span className="link-tag" title={it.link_corrigido_em ? "Corrigido em " + fData(it.link_corrigido_em) : undefined}>link corrigido por você</span>
              )}
            </div>
            {it.link_correto && !editLink && (
              <p className="link-acoes">
                <button type="button" onClick={abrirEdicao}>Editar</button> ·{" "}
                <button type="button" onClick={() => setVerOriginal(!verOriginal)}>{verOriginal ? "Ocultar link original" : "Ver link original"}</button> ·{" "}
                <button type="button" onClick={removerLink}>Remover correção</button>
                {verOriginal && <a className="link-orig" href={v.link} target="_blank" rel="noopener noreferrer">{v.link || "sem link"}</a>}
              </p>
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
            {repAberto && (
              <div className="sobre" onClick={(e) => e.target === e.currentTarget && fecharRep()}>
                <div className="sobre-caixa" role="dialog" aria-label="Vagas repetidas">
                  <div className="sobre-topo">
                    <div><h3>Vagas repetidas</h3></div>
                    <button type="button" className="sobre-x" aria-label="Fechar" onClick={fecharRep}>✕</button>
                  </div>
                  <div className="abas-rep" role="tablist">
                    <button type="button" role="tab" aria-selected={repAba === "juntar"} className={"btn sm" + (repAba === "juntar" ? " on" : "")} onClick={() => setRepAba("juntar")}>Juntar outra</button>
                    <button type="button" role="tab" aria-selected={repAba === "juntadas"} className={"btn sm" + (repAba === "juntadas" ? " on" : "")} onClick={() => setRepAba("juntadas")}>Já juntadas{it.copias?.length > 0 && <span className="n-rep">{it.copias.length}</span>}</button>
                  </div>
                  {repAba === "juntar" && (<>
                    <input type="search" autoFocus value={repBusca} onChange={(e) => setRepBusca(e.target.value)} placeholder="Buscar por título ou empresa" aria-label="Buscar vaga repetida" />
                    <div className="sobre-lista">
                      {parecidas.length === 0 && <p className="link-dica">Nenhuma vaga parecida. Busque pelo nome.</p>}
                      {parecidas.map((x) => (
                        <div className="rep-item" key={x.chave_unica}>
                          <span><b>{x.vaga.titulo}</b><small>{x.vaga.empresa} · {nomePlataforma(x.vaga)} · {STATUS[x.status] || x.status}{(ETAPA[x.status] || 0) > (ETAPA[it.status] || 0) ? " · está mais adiantada que esta" : ""}</small></span>
                          <button type="button" className="btn sm h-roxo" onClick={async () => { const ok = await onJuntar(it, x); if (ok) fecharRep(); }}>Juntar</button>
                        </div>
                      ))}
                    </div>
                  </>)}
                  {repAba === "juntadas" && (
                    <div className="sobre-lista">
                      {!(it.copias?.length) && <p className="link-dica">Nenhuma repetida juntada.</p>}
                      {(it.copias || []).map((c) => (
                        <div className="rep-item" key={c.chave_unica}>
                          <span><b>{c.vaga.titulo}</b>
                            <small>{c.vaga.empresa} · <a className="link" href={linkVaga(c)} target="_blank" rel="noopener noreferrer">{nomePlataforma(c.vaga)} ↗</a> · {STATUS[c.status] || c.status}{c.repetida_origem === "auto" ? " · pelo robô" : ""}</small></span>
                          <button type="button" className="btn sm" onClick={() => onSeparar(c)}>Separar</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            {desAberto && (
              <div className="sobre" onClick={(e) => e.target === e.currentTarget && setDesAberto(false)}>
                <div className="sobre-caixa estreita" role="dialog" aria-label="Desisti">
                  <div className="sobre-topo">
                    <div><h3>Desisti desta vaga</h3><p>Por quê? A vaga vai para Não avançou e não conta como resposta da empresa.</p></div>
                    <button type="button" className="sobre-x" aria-label="Fechar" onClick={() => setDesAberto(false)}>✕</button>
                  </div>
                  <div className="motivos-lista">
                    {MOTIVOS_SAIDA.map((m) => (
                      <button key={m} type="button" className="btn motivo" onClick={async () => { setDesAberto(false); const ok = await onDesistir(it, m); if (ok) carregarHistorico(); }}>{m}</button>
                    ))}
                  </div>
                  <div className="sobre-botoes"><button className="btn sm" type="button" onClick={() => setDesAberto(false)}>Cancelar</button></div>
                </div>
              </div>
            )}
            {editLink && (
              <div className="sobre" onClick={(e) => e.target === e.currentTarget && setEditLink(false)}>
                <form className="sobre-caixa estreita" onSubmit={salvarLink} noValidate role="dialog" aria-label="Corrigir link">
                  <div className="sobre-topo">
                    <div><h3>Corrigir link</h3><p>O link atual não abre a vaga certa? Cole o endereço correto.</p></div>
                    <button type="button" className="sobre-x" aria-label="Fechar" onClick={() => setEditLink(false)}>✕</button>
                  </div>
                  <input type="url" value={novoLink} autoFocus placeholder="https://…" aria-label="Link correto da vaga"
                    onChange={(e) => { setNovoLink(e.target.value); setErroLink(""); }} />
                  <span className={"link-dica" + (erroLink ? " erro" : "")}>{erroLink || "Começando com https://"}</span>
                  <div className="sobre-botoes">
                    <button className="btn sm" type="button" onClick={() => setEditLink(false)}>Cancelar</button>
                    <button className="btn sm pri calmo" type="submit">Salvar link</button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>

        <section className="box">
          <h3>Por que essa nota</h3>
          {v.match_eliminatorio && <div className="elim" style={{ marginTop: 0, marginBottom: 12 }}><b>Eliminatório:</b> {v.match_eliminatorio}</div>}
          {v.motivo_match && <p style={{ margin: "0 0 16px" }}>{v.motivo_match}</p>}
          <div className="crit">
            {Object.entries(CRIT).map(([k, [nome, max]]) => {
              const n = Number(crit[k] ?? 0);
              return (
                <div className="cr" key={k}>
                  <span>{nome}</span>
                  <div className="tr"><i style={{ width: Math.max(0, Math.min(100, (n / max) * 100)) + "%" }} /></div>
                  <b>{n} / {max}</b>
                </div>
              );
            })}
          </div>
        </section>

        <section className="box two">
          <div><h3>Pontos fortes</h3><Lista itens={v.match_pontos_fortes} /></div>
          <div><h3>Lacunas</h3><Lista itens={v.match_lacunas} /></div>
        </section>

        <section className="box">
          <h3>Minha candidatura</h3>
          <form className="form" onSubmit={salvar}>
            <label>Situação
              <select {...campo("status")}>
                {escolhasStatus(it).concat(escolhasStatus(it).includes(form.status) ? [] : [form.status]).map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
              </select>
            </label>
            <label>Data da inscrição<input type="date" {...campo("data")} /></label>
            <label className="full">Etapa atual (opcional)
              <input placeholder="Ex.: teste online, entrevista com gestor" {...campo("etapa")} />
            </label>
            <label className="full">Observações<textarea {...campo("obs")} /></label>
            <div className="full">
              <button className="btn pri calmo" type="submit" disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</button>
            </div>
            {desisti(it) && <p className="full foot">Você desistiu desta candidatura{it.motivo_saida ? ": " + it.motivo_saida : ""}. Ela conta como inscrição, mas não como resposta da empresa.</p>}
          </form>
        </section>

        <section className="box">
          <h3>Histórico</h3>
          <ul className="hist">
            {historico === null && <li>Carregando…</li>}
            {historico && !historico.length && <li>Sem registros.</li>}
            {historico && historico.map((h, i) => (
              <li key={i}>
                <time>{fHora(h.alterado_em)}</time>
                <span>
                  {h.status_anterior && (STATUS[h.status_anterior] || h.status_anterior) + " → "}
                  <b>{STATUS[h.status_novo] || h.status_novo}</b> · {h.origem === "usuario" ? "você" : h.origem === "telegram" ? "você · Telegram" : "robô"}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="box">
          <h3>Detalhes da vaga</h3>
          <dl className="kv">
            {[
              ["Modelo", fModalidade(v.modalidade)],
              ["Contrato", v.tipo_contrato],
              ["Senioridade no título", v.senioridade_titulo],
              ["Plataforma", nomePlataforma(v)],
              ["Publicada", v.publicado_em ? (soDia(v) ? fData(v.publicado_em) : fHora(v.publicado_em)) : "Não informada"],
              ["Vista pela 1ª vez", fHora(v.primeiro_visto_em)],
              ["Prazo de inscrição", v.prazo_inscricao ? fData(v.prazo_inscricao) : "—"],
              ["Situação na " + nomePlataforma(v), v.encerrada_na_plataforma ? "Encerrada (detectada " + fHora(v.encerrada_detectada_em) + ")" : "Aberta"],
            ].map(([a, b]) => (
              <div key={a} style={{ display: "contents" }}><dt>{a}</dt><dd>{b || "—"}</dd></div>
            ))}
          </dl>
        </section>

        <section className="box">
          <h3>Descrição</h3>
          <div className="desc">{descricao}</div>
        </section>

        <p className="foot">
          Avaliada em {fHora(v.match_avaliado_em)} · versão {v.match_perfil_versao || "—"} · {v.match_modelo || "—"} · {it.chave_unica}
        </p>
      </div>
      {aviso}
    </dialog>
  );
}

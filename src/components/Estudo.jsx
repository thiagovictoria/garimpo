import { useCallback, useEffect, useMemo, useState } from "react";
import { sb } from "../config.js";
import { CATEGORIAS, TEMAS, contarFerramentas, temaDoTitulo } from "../estudo.js";

const DIAS_ENCERRADA = 14;   // "encerrada" no estudo e aproximada: nao vista pelo robo ha mais de 14 dias
const sem = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const fechada = (v) => v.encerrada || (v.ultimo_visto_em && Date.now() - new Date(v.ultimo_visto_em).getTime() > DIAS_ENCERRADA * 864e5);
const dia = (d) => (d ? new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "");
const PLAT = { gupy: "Gupy", indeed: "Indeed", solides: "Sólides", greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby", firjan: "Firjan" };

export default function Estudo({ onEnviado, avisar }) {
  const [vagas, setVagas] = useState(null);
  const [garimpo, setGarimpo] = useState([]);
  const [erro, setErro] = useState("");
  const [sub, setSub] = useState("vagas");
  const [tema, setTema] = useState("todos");
  const [busca, setBusca] = useState("");
  const [mostrarEnc, setMostrarEnc] = useState(false);
  const [abertas, setAbertas] = useState({});
  const [comEnc, setComEnc] = useState(true);
  const [comGarimpo, setComGarimpo] = useState(true);

  const carregar = useCallback(async () => {
    const todas = [];
    for (let de = 0; ; de += 500) {
      const { data, error } = await sb.from("garimpo_estudo").select("*").order("publicado_em", { ascending: false }).range(de, de + 499);
      if (error) { setErro(error.message); return; }
      todas.push(...data);
      if (data.length < 500) break;
    }
    setVagas(todas);
    // vagas do garimpo (descartadas / em analise) dos mesmos temas, so para a contagem de ferramentas
    const { data } = await sb.from("garimpo_vagas").select("titulo,descricao,garimpo_candidaturas(status)")
      .or("titulo.ilike.%engenheir%,titulo.ilike.%engenharia%,titulo.ilike.%data eng%,titulo.ilike.%cientista%,titulo.ilike.%scien%,titulo.ilike.%machine%,titulo.ilike.%aprendizado%,titulo.ilike.%ml %,titulo.ilike.%mlops%,titulo.ilike.%intelig%,titulo.ilike.% ia%,titulo.ilike.%llm%,titulo.ilike.%genai%,titulo.ilike.%generative%");
    setGarimpo((data || []).filter((v) => ["descartada", "em_analise"].includes(v.garimpo_candidaturas?.status ?? v.garimpo_candidaturas?.[0]?.status))
      .map((v) => ({ tema: temaDoTitulo(v.titulo), descricao: v.descricao })).filter((v) => v.tema));
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const lista = useMemo(() => (vagas || []).map((v) => ({ ...v, enc: fechada(v) })), [vagas]);
  const contagem = useMemo(() => {
    const c = { todos: 0 };
    lista.filter((v) => mostrarEnc || !v.enc).forEach((v) => { c.todos++; c[v.tema] = (c[v.tema] || 0) + 1; });
    return c;
  }, [lista, mostrarEnc]);
  const filtradas = useMemo(() => {
    const q = sem(busca);
    return lista.filter((v) => (mostrarEnc || !v.enc) && (tema === "todos" || v.tema === tema)
      && (!q || sem(v.titulo).includes(q) || sem(v.empresa).includes(q)));
  }, [lista, tema, busca, mostrarEnc]);
  const nEnc = lista.filter((v) => v.enc).length;

  const ferr = useMemo(() => {
    const base = [...lista.filter((v) => comEnc || !v.enc), ...(comGarimpo ? garimpo : [])];
    return contarFerramentas(base);
  }, [lista, garimpo, comEnc, comGarimpo]);

  async function enviar(v) {
    const { data, error } = await sb.rpc("garimpo_estudo_enviar", { p_chave: v.chave_unica });
    if (error || !data) { avisar("Não foi possível mandar para o garimpo" + (error ? ": " + error.message : "")); return; }
    setVagas((a) => a.filter((x) => x.chave_unica !== v.chave_unica));
    avisar("Vaga enviada ao garimpo: a IA avalia no próximo ciclo");
    onEnviado && onEnviado();
  }

  if (erro) return <p className="empty" style={{ marginTop: 16 }}>Erro ao carregar o estudo: {erro}</p>;
  if (!vagas) return <p className="empty" style={{ marginTop: 16 }}>Carregando…</p>;

  return (
    <section className="estudo">
      <div className="chips" role="group" aria-label="Estudo">
        <button className="chip" type="button" aria-pressed={sub === "vagas"} onClick={() => setSub("vagas")}>Vagas</button>
        <button className="chip" type="button" aria-pressed={sub === "ferr"} onClick={() => setSub("ferr")}>Ferramentas mais pedidas</button>
      </div>

      {sub === "vagas" ? (<>
        <div className="chips est-temas" role="group" aria-label="Tema">
          {["todos", ...TEMAS].map((t) => (
            <button key={t} className="chip" type="button" aria-pressed={tema === t} onClick={() => setTema(t)}>
              {t === "todos" ? "Todos" : t}<b className="n">{contagem[t] || 0}</b>
            </button>
          ))}
        </div>
        <div className="est-barra">
          <input type="search" placeholder="Buscar por título ou empresa" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar" />
          <label className="est-sw"><input type="checkbox" checked={mostrarEnc} onChange={(e) => setMostrarEnc(e.target.checked)} /> Mostrar encerradas ({nEnc})</label>
        </div>
        {filtradas.length === 0 ? <p className="empty">Nenhuma vaga de estudo{busca ? " para essa busca" : " ainda"}.</p> : (
          <ul className="est-lista">
            {filtradas.map((v) => {
              const aberta = abertas[v.chave_unica];
              const desc = (v.descricao || "").replace(/\s+/g, " ").trim();
              return (
                <li key={v.chave_unica} className={"est-item" + (v.enc ? " enc" : "")}>
                  <div className="est-tit"><b>{v.titulo}</b><span className="est-tag">{v.tema}</span>{v.enc && <span className="est-tag enc">Encerrada</span>}</div>
                  <div className="est-meta">{[v.empresa, PLAT[v.plataforma] || v.plataforma, [v.cidade, v.estado].filter(Boolean).join(" - ") || v.modalidade, dia(v.publicado_em)].filter(Boolean).join(" · ")}</div>
                  {desc && <p className="est-desc">{aberta || desc.length <= 120 ? desc : desc.slice(0, 120) + "… "}
                    {desc.length > 120 && <button type="button" className="est-ver" onClick={() => setAbertas((a) => ({ ...a, [v.chave_unica]: !aberta }))}>{aberta ? "Recolher" : "Ver tudo"}</button>}</p>}
                  <div className="est-acoes">
                    {v.link && <a className="btn sm" href={v.link} target="_blank" rel="noopener noreferrer">Vaga ↗</a>}
                    {!v.enc && <button className="btn sm soft" type="button" onClick={() => enviar(v)}>Mandar para o garimpo</button>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </>) : (<>
        <div className="est-barra">
          <label className="est-sw"><input type="checkbox" checked={comEnc} onChange={(e) => setComEnc(e.target.checked)} /> Incluir vagas encerradas</label>
          <label className="est-sw"><input type="checkbox" checked={comGarimpo} onChange={(e) => setComGarimpo(e.target.checked)} /> Incluir vagas do garimpo dos mesmos temas (descartadas e em análise)</label>
        </div>
        <p className="est-nota">Contagem por palavra-chave na descrição (sem IA). A lista de ferramentas é uma sugestão e pode ser editada.</p>
        <div className="est-cards">
          {TEMAS.map((t) => {
            const d = ferr[t];
            return (
              <article key={t} className="est-card">
                <h3>{t} <span>{d.total} {d.total === 1 ? "vaga" : "vagas"}</span></h3>
                {d.total === 0 ? <p className="empty">Sem vagas neste tema.</p> : d.cats.map(([cat, lista]) => (
                  <div key={cat} className="est-cat">
                    <h4>{cat}</h4>
                    {lista.map((f) => {
                      const pct = Math.round((f.n / d.total) * 100);
                      return (
                        <div key={f.nome} className="est-fer" title={`${f.n} de ${d.total} vagas`}>
                          <span className="nome">{f.nome}</span>
                          <span className="barra"><i style={{ width: pct + "%" }} /></span>
                          <span className="pct">{pct}% <small>({f.n})</small></span>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </article>
            );
          })}
        </div>
      </>)}
    </section>
  );
}

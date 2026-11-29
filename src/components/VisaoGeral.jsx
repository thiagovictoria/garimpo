import { COR_REC, REC, SERIES_REC, SITUACOES, nomePlataforma } from "../config.js";
import { Anel, Barras, Colunas, Legenda, Rosca } from "./graficos.jsx";
import { aplicarSelecao, dataVista, dimensoes, faixaNota, montarPeriodo, nomePeriodo, semSelecao } from "../periodo.js";
import BateiaVazia from "./BateiaVazia.jsx";

const MODELOS = ["Presencial", "Híbrido", "Remoto"];

// "De onde vem": uma barra fina por plataforma, dividida pela classificacao da IA (comprimento = volume)
function Origens({ itens, recDe, plat, onPlat }) {
  const por = {};
  for (const it of itens) {
    const p = it.vaga.plataforma || "?";
    const k = recDe(it);
    (por[p] = por[p] || { total: 0 })[k] = (por[p][k] || 0) + 1;
    por[p].total++;
  }
  const linhas = Object.entries(por).sort((a, b) => b[1].total - a[1].total);
  if (!linhas.length) return null;
  const maior = linhas[0][1].total;
  return (
    <div className="origens">
      <div className="origens-tit"><b>De onde vêm</b><span>vagas · % boas</span></div>
      {linhas.map(([cod, c]) => {
        const p = nomePlataforma({ plataforma: cod });
        const on = plat === cod, off = plat !== "todas" && !on;
        const alternar = () => onPlat && onPlat(on ? "todas" : cod);
        const boas = (c.candidatar || 0) + (c.avaliar || 0);
        const pct = Math.round((boas / c.total) * 100);
        return (
          <div className={"origem" + (on ? " on" : "") + (off ? " off" : "")} key={cod}
            role="button" tabIndex={0} aria-pressed={on}
            title={on ? "Clique para tirar o filtro" : `Clique para ver só ${p}`}
            onClick={alternar} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); alternar(); } }}>
            <span className="nm">{p}</span>
            <div className="ob" style={{ width: `${Math.max((c.total / maior) * 100, 4)}%` }}>
              {SERIES_REC.filter((x) => c[x.k]).map((x) => (
                <i key={x.k} style={{ flex: c[x.k], background: x.cor }} title={`${p} · ${x.nome}: ${c[x.k]}`} />
              ))}
            </div>
            <b>{c.total}</b>
            <small title={`${boas} de ${c.total} para candidatar ou avaliar`}>{pct}%</small>
          </div>
        );
      })}
      <div className="origens-nota">% boas = candidatar + avaliar</div>
    </div>
  );
}

/**
 * Visao geral com filtro cruzado: clicar numa coluna, fatia ou barra filtra os outros graficos e os numeros.
 * Cada grafico usa os filtros dos OUTROS graficos (o seu proprio item fica destacado).
 * itens ja chegam filtrados pelo periodo.
 */
// sel/setSel (filtros escolhidos) ficam no App, que usa os mesmos filtros nos numeros do topo
export default function VisaoGeral({ itens, periodo, todasOrigens = itens, plat = "todas", onPlat, sel, setSel, onAbrir }) {
  const { cats, indice, titulo } = montarPeriodo(periodo);
  const DIM = dimensoes(periodo);
  const filtrar = (exceto) => aplicarSelecao(itens, periodo, sel, exceto);
  const alternar = (d) => (v) => setSel((s) => ({ ...s, [d]: s[d] === v ? null : v }));
  const todas = filtrar(null);

  // --- vagas encontradas no periodo (colunas) ---
  for (const it of filtrar("tempo")) {
    const i = indice(dataVista(it));
    if (i < 0) continue;
    const k = DIM.rec(it);
    cats[i].valores[k] = (cats[i].valores[k] || 0) + 1;
  }

  // --- rosca por recomendacao ---
  const paraRosca = filtrar("rec");
  const fatias = SERIES_REC.map((s) => ({ ...s, valor: paraRosca.filter((i) => DIM.rec(i) === s.k).length }));

  // --- distribuicao das notas ---
  const faixas = Array.from({ length: 10 }, (_, i) => ({
    rotulo: String(i * 10),
    dica: i === 9 ? "Nota de 90 a 100" : `Nota de ${i * 10} a ${i * 10 + 9}`,
    valores: { n: 0 },
  }));
  filtrar("nota").forEach((it) => { const f = faixaNota(it.vaga.nota_match); if (f !== null) faixas[f].valores.n++; });

  // --- melhores para avaliar ---
  const melhores = todas.filter(SITUACOES.avaliar.f)
    .sort((a, b) => (b.vaga.nota_match ?? -1) - (a.vaga.nota_match ?? -1))
    .slice(0, 5);

  // --- modelo de trabalho e localidades ---
  const conta = (lista, f) => {
    const m = new Map();
    lista.forEach((i) => { const k = f(i); m.set(k, (m.get(k) || 0) + 1); });
    return [...m].map(([rotulo, valor]) => ({ rotulo, valor })).sort((a, b) => b.valor - a.valor);
  };
  const modelosConta = conta(filtrar("modelo"), DIM.modelo);
  const modelos = MODELOS.map((m) => modelosConta.find((x) => x.rotulo === m) || { rotulo: m, valor: 0 })
    .concat(modelosConta.filter((x) => !MODELOS.includes(x.rotulo)))
    .sort((a, b) => b.valor - a.valor);   // sempre do maior para o menor
  // localidades: as 5 maiores do periodo (lista fixa), contadas com os outros filtros
  const ordemLocais = conta(itens, DIM.local).slice(0, 5).map((x) => x.rotulo);
  if (sel.local && !ordemLocais.includes(sel.local)) ordemLocais.push(sel.local);
  const locaisConta = conta(filtrar("local"), DIM.local);
  const localidades = ordemLocais.map((l) => locaisConta.find((x) => x.rotulo === l) || { rotulo: l, valor: 0 })
    .sort((a, b) => b.valor - a.valor);   // do maior para o menor ("Outras" fica sempre por ultimo)
  // as demais cidades somadas numa barra "Outras", para o total bater com o da rosca
  const resto = locaisConta.filter((x) => !ordemLocais.includes(x.rotulo));
  if (resto.length) {
    localidades.push({ rotulo: `Outras (${resto.length})`, valor: resto.reduce((t, x) => t + x.valor, 0), soLeitura: true,
      dica: resto.map((x) => `${x.rotulo}: ${x.valor}`).join("\n") });
  }

  // --- filtros ativos ---
  const ativos = [
    sel.rec && ["rec", `Recomendação: ${REC[sel.rec]}`],
    sel.tempo !== null && cats[sel.tempo] && ["tempo", `${titulo === "por dia" ? "Dia" : "Mês"}: ${cats[sel.tempo].dica}`],
    sel.nota !== null && ["nota", `Nota: ${sel.nota * 10} a ${sel.nota === 9 ? 100 : sel.nota * 10 + 9}`],
    sel.modelo && ["modelo", `Modelo: ${sel.modelo}`],
    sel.local && ["local", `Localidade: ${sel.local}`],
  ].filter(Boolean);
  if (plat !== "todas") ativos.unshift(["plat", `Plataforma: ${nomePlataforma({ plataforma: plat })}`]);

  return (
    <>
      {/* filtros ativos: barra flutuante no rodape (nao empurra os graficos) */}
      {ativos.length > 0 && (
        <div className="filtros-ativos" role="region" aria-label="Filtros ativos">
          <span className="rot">Filtros</span>
          {ativos.map(([d, txt]) => (
            <button key={d} type="button" className="chip" aria-pressed="true"
              onClick={() => (d === "plat" ? onPlat && onPlat("todas") : setSel((s) => ({ ...s, [d]: null })))}>
              {txt} <span aria-hidden="true">✕</span>
            </button>
          ))}
          <button type="button" className="btn sm soft" onClick={() => { setSel(semSelecao()); if (plat !== "todas" && onPlat) onPlat("todas"); }}>Limpar</button>
        </div>
      )}


      <div className="wrap">
        <div className="grid">
          <section className="panel w8 l1">
            <div className="phead">
              <h3>Vagas encontradas {titulo}</h3>
            </div>
            <Legenda series={SERIES_REC} />
            <Colunas categorias={cats} series={SERIES_REC} selecionado={sel.tempo} onSelecionar={alternar("tempo")} />
            <details className="tabela">
              <summary>Ver em tabela</summary>
              <div className="scroll">
                <table>
                  <thead><tr><th>{titulo === "por dia" ? "Dia" : "Mês"}</th>{SERIES_REC.map((s) => <th key={s.k}>{s.nome}</th>)}<th>Total</th></tr></thead>
                  <tbody>
                    {cats.map((d) => (
                      <tr key={d.dica}>
                        <td>{d.dica}</td>
                        {SERIES_REC.map((s) => <td key={s.k}>{d.valores[s.k] || 0}</td>)}
                        <td>{SERIES_REC.reduce((t, s) => t + (d.valores[s.k] || 0), 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>

          <section className="panel w4 l1">
            <h3>Melhores para avaliar</h3>
            {melhores.length ? (
              <ul className="top5">
                {melhores.map((it) => (
                  <li key={it.chave_unica}>
                    <Anel nota={it.vaga.nota_match} cor={COR_REC[it.vaga.match_recomendacao] || "var(--faint)"} />
                    <div>
                      <button className="ttl um" type="button" title={it.vaga.titulo} onClick={() => onAbrir(it)}>{it.vaga.titulo}</button>
                      <small className="um">{it.vaga.empresa}</small>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <BateiaVazia />}
          </section>

          <section className="panel w4 l2">
            <h3>Distribuição das notas</h3>
            <Colunas categorias={faixas} series={[{ k: "n", nome: "Vagas", cor: "var(--bar)" }]}
              selecionado={sel.nota} onSelecionar={alternar("nota")} />
          </section>

          <section className="panel w4 l2">
            <h3>Vagas encontradas</h3>
            <Rosca lado fatias={fatias} rotuloTotal={nomePeriodo(periodo)} selecionado={sel.rec} onSelecionar={alternar("rec")} />
            <Origens itens={aplicarSelecao(todasOrigens, periodo, sel)} recDe={DIM.rec} plat={plat} onPlat={onPlat} />
          </section>

          {/* dois cartoes, um abaixo do outro, na mesma coluna */}
          <div className="pilha">
            <section className="panel">
              <h3>Modelo de trabalho</h3>
              <Barras itens={modelos} preencher selecionado={sel.modelo} onSelecionar={alternar("modelo")} />
            </section>
            <section className="panel">
              <h3>Localidades</h3>
              <Barras itens={localidades} preencher selecionado={sel.local} onSelecionar={alternar("local")} />
            </section>
          </div>
        </div>
      </div>
    </>
  );
}

import { useLayoutEffect, useRef, useState } from "react";

// Largura real do elemento (os graficos sao desenhados no tamanho em pixels de verdade)
function useTamanho() {
  const ref = useRef(null);
  const [t, setT] = useState({ w: 0, h: 0 });
  // medir antes de pintar a tela: o grafico ja aparece desenhado, sem piscar
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setT({ w: el.clientWidth, h: el.clientHeight });
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    medir();
    return () => ro.disconnect();
  }, []);
  return [ref, t.w, t.h];
}

function teto(n) {
  if (n <= 4) return 4;
  const passo = n <= 10 ? 2 : n <= 25 ? 5 : n <= 50 ? 10 : Math.pow(10, Math.floor(Math.log10(n)));
  return Math.ceil(n / passo) * passo;
}

// Coluna com ponta arredondada (4px) em cima e base reta
function colunaPath(x, y, w, h, r) {
  r = Math.min(r, h, w / 2);
  if (h <= 0) return "";
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export function Legenda({ series }) {
  if (series.length < 2) return null;
  return (
    <div className="legend">
      {series.map((s) => (
        <span key={s.k}><i style={{ background: s.cor }} />{s.nome}</span>
      ))}
    </div>
  );
}

/**
 * Colunas (empilhadas quando ha mais de uma serie).
 * categorias: [{rotulo, dica, valores: {serie: n}}]; series: [{k, nome, cor}]
 */
// altura omitida: o grafico ocupa o espaco que sobrar no cartao (classe .fig.auto)
export function Colunas({ categorias, series, altura, unidade = "vagas", selecionado = null, onSelecionar, media = false, fraca = null }) {
  const [ref, W, Hmedida] = useTamanho();
  const [foco, setFoco] = useState(null);
  const temGrupo = categorias.some((c) => c.grupo);
  const H = altura || Hmedida || 240, esq = 4, base = temGrupo ? 44 : 26, topo = 18;
  const n = categorias.length;
  const totais = categorias.map((c) => series.reduce((s, x) => s + (c.valores[x.k] || 0), 0));
  const max = teto(Math.max(1, ...totais));
  const somaTotal = totais.reduce((t, v) => t + v, 0);
  const ih = H - base - topo;
  // com a linha de mediana, reserva uma faixa a direita so para o rotulo (nunca fica sobre as colunas)
  const dir = media ? 62 : 0;
  const banda = n ? (W - esq - dir) / n : 0;
  const larg = Math.max(4, Math.min(24, banda * 0.62));
  const y = (v) => topo + ih - (v / max) * ih;
  // Mediana (o "dia tipico"): dos periodos (dias/semanas/meses) com ao menos uma vaga, ja com os filtros aplicados
  const comVagas = totais.filter((t) => t > 0).sort((a, b) => a - b);
  const meio = Math.floor(comVagas.length / 2);
  const valorMedia = media && comVagas.length
    ? (comVagas.length % 2 ? comVagas[meio] : (comVagas[meio - 1] + comVagas[meio]) / 2) : null;
  const fmtMedia = valorMedia === null ? "" : valorMedia.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  const passoRotulo = Math.max(1, Math.ceil(36 / Math.max(banda, 1)));
  // Faixas de mes (ex.: out/2026, nov/2026): o rotulo so ocupa a largura da propria faixa,
  // encurta para "out" se faltar espaco e some se nem isso couber (a dica do dia mostra a data).
  const faixas = [];
  categorias.forEach((c, i) => {
    if (!c.grupo) return;
    const ult = faixas[faixas.length - 1];
    if (ult && ult.grupo === c.grupo) ult.fim = i;
    else faixas.push({ grupo: c.grupo, ini: i, fim: i });
  });
  const rotuloFaixa = (f) => {
    const largura = (f.fim - f.ini + 1) * banda - 8;
    if (largura >= f.grupo.length * 7.2) return f.grupo;
    const curto = f.grupo.split("/")[0];
    return largura >= curto.length * 7.2 ? curto : "";
  };

  return (
    <div className={"fig" + (altura ? "" : " auto")} ref={ref} style={altura ? { height: altura } : undefined} onMouseLeave={() => setFoco(null)}>
      {W > 0 && (
        <svg role="img" aria-label={`Gráfico de colunas com ${n} categorias`}>
          {categorias.map((c, i) => {
            const cx = esq + banda * i + banda / 2;
            const x = cx - larg / 2;
            let acum = 0;
            const vis = series.filter((s) => (c.valores[s.k] || 0) > 0);
            return (
              <g key={i} opacity={foco !== null ? (foco === i ? 1 : 0.45) : selecionado === null || selecionado === i ? 1 : 0.3}>
                {vis.map((s, j) => {
                  const v = c.valores[s.k];
                  const y0 = y(acum), y1 = y(acum + v);
                  acum += v;
                  const ultimo = j === vis.length - 1;
                  const h = Math.max(0, y0 - y1 - (j > 0 ? 2 : 0)); // 2px de respiro entre segmentos
                  const fo = fraca && fraca(i) ? 0.38 : 1;
                  return ultimo
                    ? <path key={s.k} d={colunaPath(x, y1, larg, h, 4)} fill={s.cor} fillOpacity={fo} />
                    : <rect key={s.k} x={x} y={y1} width={larg} height={h} fill={s.cor} fillOpacity={fo} />;
                })}
                {totais[i] > 0 && banda >= 16 && <text className="cap" x={cx} y={y(totais[i]) - 6} textAnchor="middle">{totais[i]}</text>}
                {i % passoRotulo === 0 && <text x={cx} y={temGrupo ? H - 24 : H - 6} textAnchor="middle">{c.rotulo}</text>}
                {c.grupo && (i === 0 || c.grupo !== categorias[i - 1].grupo) && (() => {
                  const f = faixas.find((x) => x.ini === i);
                  return (
                    <g>
                      {i > 0 && <line x1={esq + banda * i} x2={esq + banda * i} y1={y(0)} y2={H - 2} stroke="var(--line)" />}
                      <text className="cap" x={esq + banda * i + 6} y={H - 4}>
                        <title>{c.grupo}</title>{rotuloFaixa(f)}
                      </text>
                    </g>
                  );
                })()}
                <rect x={esq + banda * i} y={0} width={banda} height={H} fill="transparent"
                  onMouseEnter={() => setFoco(i)} onTouchStart={() => setFoco(i)}
                  onClick={() => onSelecionar && onSelecionar(i)} style={{ cursor: onSelecionar ? "pointer" : "default" }} />
              </g>
            );
          })}
          <line x1={esq} x2={W - dir} y1={y(0)} y2={y(0)} stroke="var(--faint)" strokeWidth="1" />
          {valorMedia !== null && (
            <g className="media" pointerEvents="none">
              <title>Mediana dos períodos com vagas: {fmtMedia} (metade dos períodos ficou acima, metade abaixo)</title>
              <line x1={esq} x2={W - dir + 4} y1={y(valorMedia)} y2={y(valorMedia)} stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="5 4" opacity="0.7" />
              <text className="media-rot" x={W - dir + 10} y={y(valorMedia) - 3}>mediana</text>
              <text className="media-rot" x={W - dir + 10} y={y(valorMedia) + 12}>{fmtMedia}</text>
            </g>
          )}
        </svg>
      )}
      {foco !== null && W > 0 && (
        <div className="tip" style={{ left: Math.min(Math.max(esq + banda * foco + banda / 2, 80), W - 80), top: y(totais[foco]) }}>
          <b>{categorias[foco].dica || categorias[foco].rotulo}</b>
          {series.length > 1
            ? series.map((s) => (
                <span key={s.k}><i style={{ background: s.cor }} />{s.nome}: {categorias[foco].valores[s.k] || 0}</span>
              )).concat(<span key="t">Total: {totais[foco]}</span>)
            : <span>{totais[foco]} {unidade} · {somaTotal ? Math.round((totais[foco] / somaTotal) * 100) : 0}%</span>}
        </div>
      )}
    </div>
  );
}

/** Barras horizontais simples (HTML). itens: [{rotulo, valor, dica?}]
 *  pct: mostra o percentual do total em destaque a direita e a contagem como legenda do rotulo;
 *  ao passar o mouse aparece a dica "N vagas · X% do total de T". */
export function Barras({ itens, cor = "var(--bar)", preencher = false, selecionado = null, onSelecionar, pct = false }) {
  const max = Math.max(1, ...itens.map((i) => i.valor));
  const total = itens.reduce((t, i) => t + i.valor, 0);
  const fmtPct = (v) => (total ? Math.round((v / total) * 100) : 0) + "%";
  return (
    <div className={"hbars" + (preencher ? " fill" : "") + (pct ? " pct" : "")}>
      {itens.map((i) => {
        const apagada = selecionado !== null && selecionado !== i.rotulo;
        const dica = pct ? `${i.valor} vagas · ${fmtPct(i.valor)} do total de ${total}` : (i.dica || `${i.rotulo}: ${i.valor}`);
        return (
          <button type="button" className={"hb" + (selecionado === i.rotulo ? " on" : "")} key={i.rotulo}
            title={pct ? undefined : dica} aria-label={`${i.rotulo}: ${dica}`} disabled={!onSelecionar || i.soLeitura}
            style={{ opacity: apagada ? 0.4 : 1 }} onClick={() => onSelecionar && !i.soLeitura && onSelecionar(i.rotulo)}>
            {pct ? <span className="hb-rot">{i.rotulo}<small>{i.valor} {i.valor === 1 ? "vaga" : "vagas"}</small></span> : <span>{i.rotulo}</span>}
            <div className="tr"><i style={{ width: (i.valor / max) * 100 + "%", background: cor, opacity: i.valor ? 1 : 0.25 }} /></div>
            <b>{pct ? fmtPct(i.valor) : i.valor}</b>
            {pct && <em className="hb-tip" role="tooltip"><strong>{i.valor} {i.valor === 1 ? "vaga" : "vagas"} · {fmtPct(i.valor)}</strong>do total de {total}</em>}
          </button>
        );
      })}
    </div>
  );
}

/** Anel da nota (0 a 100), na cor da recomendacao */
export function Anel({ nota, cor, grande = false }) {
  const r = 42, c = 2 * Math.PI * r;
  if (nota == null) {
    // ainda sem nota: arco roxo (cor da IA) orbitando no anel e robo balancando; o aviso aparece ao passar
    // o mouse ou tocar (mesmo tamanho e posicao do anel das notas, para a lista ficar alinhada)
    return (
      <div className={"ring espera" + (grande ? " big" : "")} tabIndex={0} aria-label="Aguardando a nota da IA">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={r} fill="none" stroke="var(--line)" strokeWidth="9" />
        </svg>
        <svg viewBox="0 0 100 100" aria-hidden="true" className="orbita">
          <circle cx="50" cy="50" r={r} fill="none" stroke="var(--ia)" strokeWidth="9" strokeLinecap="round"
            strokeDasharray={`${c * 0.15} ${c}`} />
        </svg>
        <b className="robo" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 6a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -4" />
            <path d="M12 2v2" /><path d="M9 12v9" /><path d="M15 12v9" /><path d="M5 16l4 -2" /><path d="M15 14l4 2" />
            <path d="M9 18h6" /><path d="M10 8v.01" /><path d="M14 8v.01" />
          </svg>
        </b>
        <span className="ia-tip" role="tooltip">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 6a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -4" />
            <path d="M12 2v2" /><path d="M9 12v9" /><path d="M15 12v9" /><path d="M10 8v.01" /><path d="M14 8v.01" />
          </svg>
          Aguardando IA · nota na próxima coleta
        </span>
      </div>
    );
  }
  const p = nota == null ? 0 : Math.max(0, Math.min(100, nota)) / 100;
  return (
    <div className={"ring" + (grande ? " big" : "")} title="Nota de match (0 a 100)">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--line)" strokeWidth="9" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={cor} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={`${c * p} ${c}`} />
      </svg>
      <b>{nota ?? "–"}</b>
    </div>
  );
}

/**
 * Rosca interativa. fatias: [{k, nome, cor, valor}]
 * Passe o mouse (ou toque) numa fatia ou na legenda: o centro mostra a quantidade e o %.
 */
export function Rosca({ fatias, rotuloTotal = "vagas", selecionado = null, onSelecionar, lado = false }) {
  const [foco, setFoco] = useState(null);
  const total = fatias.reduce((t, f) => t + f.valor, 0);
  const R = 72, C = 2 * Math.PI * R, GAP = 2.5;
  let acum = 0;
  const visiveis = fatias.filter((f) => f.valor > 0);
  const pct = (v) => (total ? Math.round((v / total) * 100) : 0);
  const marcado = foco || selecionado;
  const atual = marcado && fatias.find((f) => f.k === marcado);
  return (
    <div className={"rosca" + (lado ? " lado" : "")} onMouseLeave={() => setFoco(null)}>
      <svg viewBox="0 0 200 200" role="img" aria-label={`Rosca com ${total} ${rotuloTotal}`}>
        <circle cx="100" cy="100" r={R} fill="none" stroke="var(--surface-2)" strokeWidth="26" />
        {visiveis.map((f) => {
          const len = (f.valor / total) * C;
          const ini = acum;
          acum += len;
          const ativo = marcado === f.k;
          return (
            <circle key={f.k} cx="100" cy="100" r={R} fill="none" stroke={f.cor}
              strokeWidth={ativo ? 32 : 26}
              strokeDasharray={`${Math.max(0, len - (visiveis.length > 1 ? GAP : 0))} ${C}`}
              strokeDashoffset={-ini} transform="rotate(-90 100 100)"
              opacity={marcado && !ativo ? 0.3 : 1}
              style={{ transition: "stroke-width .15s, opacity .15s", cursor: "pointer" }}
              onMouseEnter={() => setFoco(f.k)} onClick={() => onSelecionar && onSelecionar(f.k)} />
          );
        })}
        {lado ? (() => {
          // rosca pequena: legenda do centro em ate 2 linhas curtas, para nao passar da borda
          const t = atual ? null : String(rotuloTotal);
          const meio = t && t.length > 9 ? t.lastIndexOf(" ", Math.ceil(t.length / 2) + 2) : -1;
          const linhas = atual ? [atual.nome, `${pct(atual.valor)}%`] : meio > 0 ? [t.slice(0, meio), t.slice(meio + 1)] : [t];
          const y0 = linhas.length > 1 ? 90 : 96;
          return (<>
            <text x="100" y={y0} textAnchor="middle" className="rosca-n">{atual ? atual.valor : total}</text>
            {linhas.map((l, i) => <text key={i} x="100" y={y0 + 24 + i * 19} textAnchor="middle" className="rosca-l">{l}</text>)}
          </>);
        })() : (<>
          <text x="100" y="98" textAnchor="middle" className="rosca-n">{atual ? atual.valor : total}</text>
          <text x="100" y="120" textAnchor="middle" className="rosca-l">
            {atual ? `${atual.nome} · ${pct(atual.valor)}%` : rotuloTotal}
          </text>
        </>)}
      </svg>
      <ul className="rosca-leg">
        {fatias.map((f) => (
          <li key={f.k} className={(marcado === f.k ? "on" : "") + (selecionado && selecionado !== f.k ? " off" : "")}
            onMouseEnter={() => setFoco(f.k)} onClick={() => onSelecionar && onSelecionar(f.k)}>
            <i style={{ background: f.cor }} />
            <span>{f.nome}</span>
            <b>{f.valor}</b>
            <small>{pct(f.valor)}%</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

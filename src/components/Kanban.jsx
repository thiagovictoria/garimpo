import { useState } from "react";
import { COR_REC, ETAPAS_KANBAN, NOME_ETAPA, colunaKanban, desisti } from "../config.js";
import { fLocal, ms } from "../format.js";
import { Anel } from "./graficos.jsx";

// cor de cada etapa (bolinha no titulo da coluna)
const COR_ETAPA = { em_analise: "var(--s3)", case: "var(--s5)", entrevista: "var(--s2)", contratado: "var(--s1)", reprovado: "var(--s4)" };

/**
 * Kanban das candidaturas: uma coluna por etapa. Arraste o cartao para outra coluna
 * ou use "Mover para" no cartao (funciona tambem no celular).
 */
export default function Kanban({ itens, onMudar, onAbrir }) {
  const [arrastando, setArrastando] = useState(null);
  const [sobre, setSobre] = useState(null);
  const porColuna = Object.fromEntries(ETAPAS_KANBAN.map((c) => [c, []]));
  itens.forEach((it) => { const c = colunaKanban(it.status); if (c) porColuna[c].push(it); });
  Object.values(porColuna).forEach((l) => l.sort((a, b) => ms(b.data_inscricao) - ms(a.data_inscricao)));

  // Arraste proprio (mouse/caneta), em vez do HTML5 nativo: o nativo gera uma "imagem fantasma" gigante e
  // desalinhada quando a pagina esta ampliada (zoom do CSS em telas grandes). No celular o dedo continua rolando.
  function iniciar(e, it) {
    if (e.button !== 0 || e.pointerType === "touch" || e.target.closest("button, a, input, select, textarea")) return;
    const el = e.currentTarget, r0 = el.getBoundingClientRect();
    const ini = { x: e.clientX, y: e.clientY }, grab = { x: e.clientX - r0.left, y: e.clientY - r0.top };
    let fantasma = null, k = 1, comecou = false, col = null;

    const colunaEm = (x, y) => {
      const alvo = document.elementFromPoint(x, y);
      return alvo && alvo.closest ? (alvo.closest("[data-col]") || {}).dataset?.col || null : null;
    };
    function comecar() {
      comecou = true;
      fantasma = el.cloneNode(true);
      fantasma.classList.add("kghost");
      fantasma.removeAttribute("draggable");
      fantasma.style.width = el.offsetWidth + "px";
      document.body.appendChild(fantasma);
      // quantos px da tela vale 1px de CSS (com zoom na pagina nao e 1): mede movendo o fantasma 100px
      fantasma.style.transform = "translate(0px,0px)"; const a = fantasma.getBoundingClientRect().left;
      fantasma.style.transform = "translate(100px,0px)"; k = (fantasma.getBoundingClientRect().left - a) / 100 || 1;
      document.body.classList.add("arrastando-kanban");
      setArrastando(it.chave_unica);
    }
    function mover(ev) {
      if (!comecou) {
        if (Math.hypot(ev.clientX - ini.x, ev.clientY - ini.y) < 6) return;
        comecar();
      }
      fantasma.style.transform = `translate(${(ev.clientX - grab.x) / k}px,${(ev.clientY - grab.y) / k}px)`;
      col = colunaEm(ev.clientX, ev.clientY);
      setSobre(col);
    }
    function limpar() {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", cancelar);
      window.removeEventListener("keydown", tecla);
      if (fantasma) fantasma.remove();
      document.body.classList.remove("arrastando-kanban");
      setArrastando(null); setSobre(null);
    }
    function soltar(ev) {
      const destino = comecou ? colunaEm(ev.clientX, ev.clientY) : null;
      const foiArraste = comecou;
      limpar();
      if (foiArraste) {   // engole o clique que o navegador dispara ao soltar (nao abrir a vaga)
        const engolir = (c) => { c.stopPropagation(); c.preventDefault(); };
        window.addEventListener("click", engolir, { capture: true, once: true });
        setTimeout(() => window.removeEventListener("click", engolir, { capture: true }), 0);
      }
      if (destino && colunaKanban(it.status) !== destino) onMudar(it, destino);
    }
    const cancelar = () => limpar();
    function tecla(ev) { if (ev.key === "Escape") limpar(); }
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", cancelar);
    window.addEventListener("keydown", tecla);
  }

  return (
    <div className="kanban" role="list" aria-label="Candidaturas por etapa">
      {ETAPAS_KANBAN.map((c) => (
        <section key={c} data-col={c} role="listitem" className={"kcol" + (sobre === c ? " alvo" : "")} style={{ "--etapa": COR_ETAPA[c], ...(c === "entrevista" ? { "--etapa-n": "#a87512" } : {}) }}>
          <h3 className="khead"><i style={{ background: COR_ETAPA[c] }} />{NOME_ETAPA[c]}<b>{porColuna[c].length}</b></h3>
          <div className="kcards">
            {porColuna[c].map((it) => (
              <article key={it.chave_unica} className={"kcard" + (arrastando === it.chave_unica ? " movendo" : "")} onPointerDown={(e) => iniciar(e, it)}>
                <div className="ktop">
                  <Anel nota={it.vaga.nota_match} cor={COR_REC[it.vaga.match_recomendacao] || "var(--faint)"} />
                  <div>
                    <button type="button" className="ttl" title={it.vaga.titulo} onClick={() => onAbrir(it)}>{it.vaga.titulo}</button>
                    <small>{it.vaga.empresa} · {fLocal(it.vaga)}</small>
                  </div>
                </div>
                {it.possivel && (
                  <button type="button" className="pill alert kpossivel" onClick={() => onAbrir(it)}
                    title={"Possível repetida de: " + it.possivel.vaga.titulo + " · " + (it.possivel.vaga.empresa || "")}>⚠️ Possível repetida</button>
                )}
                {it.etapa && <p className="knota">{it.etapa}</p>}
                {desisti(it) && <p className="kdesisti"><span className="pill">Desisti</span>{it.motivo_saida && <small>{it.motivo_saida}</small>}</p>}
              </article>
            ))}
            {!porColuna[c].length && <p className="kvazio">{arrastando ? "Solte aqui" : "Nenhuma vaga"}</p>}
          </div>
        </section>
      ))}
    </div>
  );
}

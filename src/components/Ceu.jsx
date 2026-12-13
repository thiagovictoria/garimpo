import { useEffect, useState } from "react";

// Ceu da tela de entrada, que muda com o horario de quem esta acessando (relogio do aparelho).
// madrugada (0-5h) · amanhecer (5-8h) · dia (8-17h) · entardecer (17-19h) · noite (19-24h)
// O fundo da faixa vem de .login-art.p-<periodo> (styles.css); aqui ficam sol/lua, estrelas, nuvens,
// e passaros. Com "reduzir movimento" ligado no sistema, tudo fica parado (so CSS).
export const PERIODOS = ["madrugada", "amanhecer", "dia", "entardecer", "noite"];
export const ESTACOES = ["primavera", "verao", "outono", "inverno"];

// Estacao do lugar de quem acessa: o hemisferio vem do fuso horario do aparelho (sem pedir localizacao).
// Hemisferio sul: primavera set-nov, verao dez-fev, outono mar-mai, inverno jun-ago. No norte, o contrario.
const FUSOS_SUL = /^(America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Maceio|Belem|Araguaina|Santarem|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Rio_Branco|Eirunepe|Noronha|Argentina|Buenos_Aires|Cordoba|Mendoza|Santiago|Punta_Arenas|Montevideo|Asuncion|La_Paz|Lima|Guayaquil)|Australia\/|Pacific\/(Auckland|Chatham|Fiji|Tongatapu|Apia|Noumea|Efate)|Africa\/(Johannesburg|Maputo|Harare|Lusaka|Windhoek|Gaborone|Maseru|Mbabane|Luanda|Lubumbashi|Blantyre|Dar_es_Salaam)|Indian\/(Mauritius|Reunion|Antananarivo)|Antarctica\/)/;
export function estacaoAgora(d = new Date()) {
  let sul = false;
  try { sul = FUSOS_SUL.test(Intl.DateTimeFormat().resolvedOptions().timeZone || ""); } catch { /* sem fuso: norte */ }
  const m = d.getMonth();                        // 0 = janeiro
  const norte = m <= 1 || m === 11 ? "inverno" : m <= 4 ? "primavera" : m <= 7 ? "verao" : "outono";
  const troca = { inverno: "verao", verao: "inverno", primavera: "outono", outono: "primavera" };
  return sul ? troca[norte] : norte;
}

// folhas (outono), petalas (primavera) e flocos de neblina/garoa (inverno) levados pelo vento
const PARTICULAS = [[4, 62, 7, 0], [12, 58, 8.5, -3], [18, 66, 6.5, -5.5], [70, 60, 7.5, -1.5], [78, 64, 9, -4], [86, 57, 6.8, -6], [92, 63, 8, -2.4], [24, 61, 9.5, -7]];
// neve: flocos em toda a largura; a esquerda (onde ficam o logo e o texto) eles so aparecem mais abaixo
const FLOCOS = Array.from({ length: 46 }, (_, i) => {
  const x = (i * 37.3) % 100;
  const y0 = x < 62 ? 30 + ((i * 13) % 20) : (i * 11) % 30;
  return [x, y0, 7 + ((i * 7) % 9), -((i * 3.7) % 16), 2 + (i % 3)];
});
export function Vento({ estacao }) {
  if (estacao === "inverno") {
    return (
      <div className="vento vento-inverno" aria-hidden="true">
        {FLOCOS.map(([x, y, d, a, t], i) => (
          <i key={i} style={{ left: x + "%", "--y0": y + "%", animationDuration: d + "s", animationDelay: a + "s", width: t + "px", height: t + "px" }} />
        ))}
      </div>
    );
  }
  if (!["primavera", "outono"].includes(estacao)) return null;
  return (
    <div className={"vento vento-" + estacao} aria-hidden="true">
      {PARTICULAS.map(([x, y, d, a], i) => (
        <i key={i} style={{ left: x + "%", top: y + "%", animationDuration: d + "s", animationDelay: a + "s" }} />
      ))}
    </div>
  );
}

export function periodoAgora(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return "madrugada";
  if (h < 8) return "amanhecer";
  if (h < 17) return "dia";
  if (h < 19) return "entardecer";
  return "noite";
}

// posicoes fixas (em %) para as estrelas nao "pularem" a cada visita
const ESTRELAS = [
  [6, 14, 1.4, 0], [14, 34, 1, 1.2], [22, 10, 1.2, 2.1], [31, 26, 1.6, .6], [40, 8, 1, 1.8],
  [48, 30, 1.2, 2.6], [57, 12, 1.5, .3], [64, 36, 1, 1.5], [72, 18, 1.3, 2.3], [80, 6, 1, .9],
  [88, 28, 1.6, 1.7], [95, 14, 1.1, .4], [18, 48, 1, 2.8], [52, 50, 1.2, 1.1], [84, 46, 1, 2],
  [3, 40, 1, 1.4], [36, 44, 1.1, .2], [68, 4, 1.2, 2.9], [92, 40, 1, .7], [26, 22, 1, 1.9],
];

// nada atras da marca e do texto (canto de cima, a esquerda): essas estrelas ficam de fora
const LIVRE = ESTRELAS.filter(([x, y]) => !(x < 64 && y < 42));

function Estrelas({ n }) {
  return LIVRE.slice(0, n).map(([x, y, r, d], i) => (
    <i key={i} className="estrela" style={{ left: x + "%", top: y + "%", width: r * 2, height: r * 2, animationDelay: d + "s" }} />
  ));
}

// Nuvens: todas seguem o vento (da esquerda para a direita), devagar e em velocidades diferentes
// (as mais altas/longe andam mais devagar). Nascem e somem so na metade direita do ceu, longe do texto.
const NUVENS = [[8, 1, 140, -20], [17, .8, 190, -110], [4, .6, 240, -60], [24, .7, 170, -150]];
function Nuvens() {
  return NUVENS.map(([top, esc, dur, atraso], i) => (
    <svg key={i} className="nuvem" viewBox="0 0 120 40" style={{ top: top + "%", "--esc": esc, animationDuration: dur + "s", animationDelay: atraso + "s" }}>
      <circle cx="34" cy="26" r="12" /><circle cx="54" cy="18" r="15" /><circle cx="76" cy="23" r="12" /><circle cx="92" cy="28" r="8" />
      <rect x="22" y="26" width="78" height="10" rx="5" />
    </svg>
  ));
}

// Passaros: um bando de 3 a 5, batendo asa, que atravessa o lado direito do ceu e vai embora.
// A cada passagem o caminho, a altura, a velocidade e o intervalo mudam (sorteados), como na natureza.
const rnd = (a, b) => a + Math.random() * (b - a);
function novoVoo() {
  const subindo = Math.random() < 0.6;            // a maioria sai subindo; as vezes chegam descendo
  const ida = { x0: 104, y0: rnd(26, 40), x1: rnd(52, 64), y1: -14 };
  const c = subindo ? ida : { x0: ida.x1, y0: ida.y1, x1: ida.x0, y1: rnd(20, 34) };
  return { ...c, dur: rnd(16, 26), n: 3 + Math.floor(Math.random() * 3), pausa: rnd(4, 14), id: Math.random() };
}
function Passaros() {
  const [v, setV] = useState(() => ({ ...novoVoo(), atraso: rnd(0, 3) }));
  useEffect(() => {
    const t = setTimeout(() => setV({ ...novoVoo(), atraso: 0 }), ((v.atraso || 0) + v.dur + v.pausa) * 1000);
    return () => clearTimeout(t);
  }, [v]);
  const pos = [[0, 0], [-18, 8], [16, 10], [-32, 18], [30, 20]];
  return (
    <div key={v.id} className="bando" style={{ "--x0": v.x0 + "%", "--y0": v.y0 + "%", "--x1": v.x1 + "%", "--y1": v.y1 + "%", animationDuration: v.dur + "s", animationDelay: (v.atraso || 0) + "s" }}>
      {pos.slice(0, v.n).map(([dx, dy], i) => (
        <svg key={i} className="ave" viewBox="0 0 20 10" style={{ left: dx + "px", top: dy + "px", animationDuration: rnd(.42, .6) + "s", animationDelay: -rnd(0, .5) + "s" }}>
          <path d="M1 6q4-5 9 0q5-5 9 0" />
        </svg>
      ))}
    </div>
  );
}

export default function Ceu({ periodo, estacao }) {
  if (!periodo) return null;
  const inverno = estacao === "inverno";
  return (
    <div className={"ceu ceu-" + periodo} aria-hidden="true">
      {periodo === "madrugada" && <><Estrelas n={20} /><span className="lua cheia" /><i className="cadente" /></>}
      {periodo === "amanhecer" && <><Estrelas n={5} /><span className="sol nascendo" /><i className="nevoa" /><Passaros /></>}
      {periodo === "dia" && <><span className="sol alto" /><Nuvens />{inverno && <Nuvens />}{!inverno && <Passaros />}</>}
      {periodo === "entardecer" && <><span className="sol poente" /><Nuvens /><Passaros /></>}
      {periodo === "noite" && <><Estrelas n={14} /><span className="lua" /></>}
    </div>
  );
}

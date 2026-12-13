// Ceu da tela de entrada, que muda com o horario de quem esta acessando (relogio do aparelho).
// madrugada (0-5h) · amanhecer (5-8h) · dia (8-17h) · entardecer (17-19h) · noite (19-24h)
// O fundo da faixa vem de .login-art.p-<periodo> (styles.css); aqui ficam sol/lua, estrelas, nuvens,
// e passaros. Com "reduzir movimento" ligado no sistema, tudo fica parado (so CSS).
export const PERIODOS = ["madrugada", "amanhecer", "dia", "entardecer", "noite"];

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

function Nuvens() {
  return (
    <svg className="nuvens" viewBox="0 0 200 60" preserveAspectRatio="none">
      <g className="nv nv1"><ellipse cx="176" cy="48" rx="14" ry="4" /><ellipse cx="184" cy="45" rx="9" ry="5" /></g>
      <g className="nv nv2"><ellipse cx="130" cy="30" rx="20" ry="5" /><ellipse cx="142" cy="26" rx="11" ry="6" /></g>
      <g className="nv nv3"><ellipse cx="150" cy="10" rx="13" ry="4" /><ellipse cx="158" cy="7" rx="8" ry="5" /></g>
    </svg>
  );
}

function Passaros() {
  return (
    <svg className="passaros" viewBox="0 0 60 20">
      <path d="M2 8q4-4 8 0q4-4 8 0" /><path d="M24 4q3-3 6 0q3-3 6 0" /><path d="M40 12q3-3 6 0q3-3 6 0" />
    </svg>
  );
}

export default function Ceu({ periodo }) {
  if (!periodo) return null;
  return (
    <div className={"ceu ceu-" + periodo} aria-hidden="true">
      {periodo === "madrugada" && <><Estrelas n={20} /><span className="lua cheia" /><i className="cadente" /></>}
      {periodo === "amanhecer" && <><Estrelas n={5} /><span className="sol nascendo" /><i className="nevoa" /><Passaros /></>}
      {periodo === "dia" && <><span className="sol alto" /><Nuvens /><Passaros /></>}
      {periodo === "entardecer" && <><span className="sol poente" /><Nuvens /><Passaros /></>}
      {periodo === "noite" && <><Estrelas n={14} /><span className="lua" /></>}
    </div>
  );
}

// Ceu da tela de entrada, atras do texto e do garimpeiro.
// "noite": lua dourada, estrelas piscando e uma estrela cadente de vez em quando.
// "dia": sol nascendo atras dos morros, nuvens passando devagar e passaros.
// Com "reduzir movimento" ligado no sistema, tudo fica parado (so CSS).
const ESTRELAS = [
  [6, 14, 1.4, 0], [14, 34, 1, 1.2], [22, 10, 1.2, 2.1], [31, 26, 1.6, .6], [40, 8, 1, 1.8],
  [48, 30, 1.2, 2.6], [57, 12, 1.5, .3], [64, 36, 1, 1.5], [72, 18, 1.3, 2.3], [80, 6, 1, .9],
  [88, 28, 1.6, 1.7], [95, 14, 1.1, .4], [18, 48, 1, 2.8], [52, 50, 1.2, 1.1], [84, 46, 1, 2],
];

export default function Ceu({ tipo = null }) {
  if (!tipo) return null;   // ainda em teste: so aparece com ?ceu=noite ou ?ceu=dia no endereco
  if (tipo === "dia")
    return (
      <div className="ceu ceu-dia" aria-hidden="true">
        <span className="sol" />
        <svg className="nuvens" viewBox="0 0 200 60" preserveAspectRatio="none">
          <g className="nv nv1"><ellipse cx="30" cy="20" rx="16" ry="5" /><ellipse cx="40" cy="17" rx="10" ry="6" /></g>
          <g className="nv nv2"><ellipse cx="130" cy="32" rx="20" ry="5" /><ellipse cx="142" cy="28" rx="11" ry="6" /></g>
          <g className="nv nv3"><ellipse cx="80" cy="44" rx="13" ry="4" /><ellipse cx="88" cy="41" rx="8" ry="5" /></g>
        </svg>
        <svg className="passaros" viewBox="0 0 60 20">
          <path d="M2 8q4-4 8 0q4-4 8 0" /><path d="M24 4q3-3 6 0q3-3 6 0" /><path d="M40 12q3-3 6 0q3-3 6 0" />
        </svg>
      </div>
    );
  return (
    <div className="ceu ceu-noite" aria-hidden="true">
      <span className="lua" />
      {ESTRELAS.map(([x, y, r, d], i) => (
        <i key={i} className="estrela" style={{ left: x + "%", top: y + "%", width: r * 2, height: r * 2, animationDelay: d + "s" }} />
      ))}
      <i className="cadente" />
    </div>
  );
}

// Estado vazio delicado: bateia com uma pepita brilhando (sem vagas para avaliar).
export default function BateiaVazia({ texto = "Tudo em dia" }) {
  return (
    <div className="vazio-bateia" role="status">
      <svg viewBox="0 0 120 80" width="132" height="88" aria-hidden="true">
        <ellipse cx="60" cy="70" rx="40" ry="4" fill="currentColor" opacity=".08" />
        <path d="M14 38 Q60 74 106 38 Z" fill="#7a5a2e" />
        <path d="M14 38 Q60 74 106 38" fill="none" stroke="#a87b3f" strokeWidth="2.5" strokeLinecap="round" />
        <ellipse cx="60" cy="38" rx="46" ry="7" fill="#5e4422" />
        <ellipse cx="60" cy="38" rx="46" ry="7" fill="none" stroke="#c4934f" strokeWidth="2" />
        <path d="M52 41 l6 -5 9 1 3 5 -6 3 -9 0 Z" fill="#e9b949" />
        <path d="M58 36 l9 1 -3 2 -6 0 Z" fill="#f7dc8a" />
        <g className="brilho">
          <path d="M80 18 v8 M76 22 h8" stroke="var(--brilho)" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M42 22 v5 M39.5 24.5 h5" stroke="var(--brilho)" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      </svg>
      <p>{texto}</p>
    </div>
  );
}

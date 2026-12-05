import { useEffect, useId, useRef } from "react";
import { POSES, ROTULOS_POSE } from "./poses.js";
import { calcularOlhar } from "./olhar.js";

const ESTILO = `
.robo{overflow:visible;display:block}
.robo-flutuar{animation:robo-flutuar 4s ease-in-out infinite}
.robo-sombra{transform-box:fill-box;transform-origin:center;animation:robo-sombra 4s ease-in-out infinite}
.robo-pose{transform-box:view-box;animation:robo-entrada .5s cubic-bezier(.2,.9,.3,1.2) both}
.robo-olhos{transform:translate(var(--olho-x,0px),var(--olho-y,0px));transition:transform .12s ease-out}
.robo-piscar{transform-box:fill-box;transform-origin:center;animation:robo-piscar 5s infinite}
.robo-acenar{transform-origin:152px 170px;animation:robo-acenar .7s ease-in-out infinite alternate}
.robo-tremer{animation:robo-tremer .5s ease-in-out 2}
.robo-ponto{animation:robo-ponto 1.2s ease-in-out infinite}
.robo-ponto:nth-child(2){animation-delay:.2s}
.robo-ponto:nth-child(3){animation-delay:.4s}
.robo-brilho{animation:robo-brilho 2.4s ease-in-out infinite}
@keyframes robo-flutuar{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}
@keyframes robo-sombra{0%,100%{transform:scaleX(1);opacity:.35}50%{transform:scaleX(.82);opacity:.2}}
@keyframes robo-entrada{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:scale(1)}}
@keyframes robo-piscar{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}
@keyframes robo-acenar{from{transform:rotate(-14deg)}to{transform:rotate(12deg)}}
@keyframes robo-tremer{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
@keyframes robo-ponto{0%,100%{opacity:.25}50%{opacity:1}}
@keyframes robo-brilho{0%,100%{opacity:.75}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){.robo *{animation:none!important;transition:none!important}}
`;

const BRACOS = {
  acenando: { e: 14, d: -128, acenar: true },
  ouvindo: { e: 10, d: -10 },
  pensando: { e: 8, d: -155 },
  apontando: { e: 12, d: -92 },
  recusando: { e: 48, d: -48 },
  erro: { e: 8, d: -8 },
};

const CABECA = { acenando: 0, ouvindo: 7, pensando: -5, apontando: 3, recusando: -7, erro: 0 };

function Olhos({ pose }) {
  switch (pose) {
    case "ouvindo":
      return (
        <>
          <rect x="91" y="76" width="18" height="30" rx="9" />
          <rect x="131" y="76" width="18" height="30" rx="9" />
        </>
      );
    case "pensando":
      return (
        <>
          <circle cx="100" cy="86" r="8" />
          <circle cx="140" cy="86" r="8" />
        </>
      );
    case "apontando":
      return (
        <>
          <path d="M90 96 Q100 76 110 96" fill="none" strokeWidth="7" strokeLinecap="round" stroke="currentColor" />
          <path d="M130 96 Q140 76 150 96" fill="none" strokeWidth="7" strokeLinecap="round" stroke="currentColor" />
        </>
      );
    case "recusando":
      return (
        <>
          <rect x="90" y="92" width="20" height="7" rx="3.5" />
          <rect x="130" y="92" width="20" height="7" rx="3.5" />
        </>
      );
    case "erro":
      return (
        <>
          <path d="M92 78 L108 100 M108 78 L92 100" strokeWidth="7" strokeLinecap="round" stroke="currentColor" />
          <path d="M132 78 L148 100 M148 78 L132 100" strokeWidth="7" strokeLinecap="round" stroke="currentColor" />
        </>
      );
    default:
      return (
        <>
          <rect x="92" y="80" width="16" height="24" rx="8" />
          <rect x="132" y="80" width="16" height="24" rx="8" />
        </>
      );
  }
}

function Braco({ x, angulo, acenar, id }) {
  const corpo = <rect x={x - 8} y="170" width="16" height="58" rx="8" fill={`url(#${id}-membro)`} />;
  return (
    <g transform={`rotate(${angulo} ${x} 170)`}>
      {acenar ? <g className="robo-acenar">{corpo}</g> : corpo}
    </g>
  );
}

export default function Robo({ pose = "acenando", tamanho = "pequeno", seguir = false }) {
  const p = POSES.includes(pose) ? pose : "acenando";
  const ref = useRef(null);
  const id = useId().replace(/:/g, "");

  useEffect(() => {
    if (!seguir) return undefined;
    function mover(evento) {
      const svg = ref.current;
      if (!svg) return;
      const caixa = svg.getBoundingClientRect();
      const { x, y } = calcularOlhar({
        ponteiro: { x: evento.clientX, y: evento.clientY },
        caixa,
        maximo: 7,
      });
      svg.style.setProperty("--olho-x", `${x}px`);
      svg.style.setProperty("--olho-y", `${y}px`);
    }
    window.addEventListener("mousemove", mover);
    return () => window.removeEventListener("mousemove", mover);
  }, [seguir]);

  const bracos = BRACOS[p];
  const cor = p === "erro" ? "#ff7a7a" : "#62d0ff";
  

  return (
    <svg
      ref={ref}
      className={`robo robo-${tamanho}`}
      role="img"
      aria-label={ROTULOS_POSE[p]}
      data-pose={p}
      data-tamanho={tamanho}
      viewBox="0 0 240 280"
    >
      <style>{ESTILO}</style>
      <defs>
        <linearGradient id={`${id}-corpo`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9d3e0" />
        </linearGradient>
        <linearGradient id={`${id}-membro`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f4f7fb" />
          <stop offset="1" stopColor="#b9c5d6" />
        </linearGradient>
        <radialGradient id={`${id}-visor`} cx="0.5" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#16233a" />
          <stop offset="1" stopColor="#070b14" />
        </radialGradient>
        <filter id={`${id}-glow`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <ellipse className="robo-sombra" cx="120" cy="266" rx="58" ry="8" fill="#000" />
      <g className="robo-flutuar">
        <g className="robo-pose" key={p}>
          <Braco id={id} x={88} angulo={bracos.e} acenar={false} />
          <Braco id={id} x={152} angulo={bracos.d} acenar={Boolean(bracos.acenar)} />
          <rect x="80" y="140" width="80" height="100" rx="40" fill={`url(#${id}-corpo)`} />
          <rect x="92" y="212" width="56" height="6" rx="3" fill="#aab6c8" opacity=".55" />
          <circle className="robo-brilho" cx="120" cy="184" r="6" fill={cor} filter={`url(#${id}-glow)`} />
          <g transform={`rotate(${CABECA[p]} 120 140)`}>
            <g className={p === "erro" ? "robo-tremer" : undefined}>
              <rect x="56" y="44" width="128" height="94" rx="44" fill={`url(#${id}-corpo)`} />
              <rect x="68" y="58" width="104" height="66" rx="33" fill={`url(#${id}-visor)`} />
              <g className="robo-olhos" color={cor} fill={cor} filter={`url(#${id}-glow)`}>
                <g className="robo-piscar">
                  <Olhos pose={p} />
                </g>
              </g>
              {p === "pensando" && (
                <g fill={cor}>
                  <circle className="robo-ponto" cx="164" cy="30" r="4" />
                  <circle className="robo-ponto" cx="178" cy="20" r="5" />
                  <circle className="robo-ponto" cx="194" cy="12" r="6" />
                </g>
              )}
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

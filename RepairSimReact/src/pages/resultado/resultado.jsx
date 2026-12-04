import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import FundoAnimado from "../../components/FundoAnimado"; // ajuste o caminho se necessário
import Estrelas from "../../components/Estrelas";
import { useJogo } from "../../context/JogoContext";
import "./resultado.css";

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
function formatarTempo(segundos) {
  const total = Number(segundos) || 0;
  const minutos = Math.floor(total / 60);
  const restantes = total % 60;
  return `${String(minutos).padStart(2, "0")}:${String(restantes).padStart(2, "0")}`;
}

// Contagem animada da pontuação (respeita "Neon desligado" e "reduzir movimento")
function useContagem(alvo, duracao = 1400) {
  const [valor, setValor] = useState(0);

  useEffect(() => {
    const n = Number(alvo);
    if (!Number.isFinite(n)) {
      setValor(alvo);
      return undefined;
    }

    let semMovimento = document.documentElement.dataset.efeitoNeon === "desligado";
    try {
      semMovimento = semMovimento || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      /* matchMedia indisponível: segue com a animação */
    }

    if (semMovimento || n === 0) {
      setValor(n);
      return undefined;
    }

    let quadro = 0;
    let inicio = null;
    const passo = (t) => {
      if (inicio === null) inicio = t;
      const p = Math.min(1, (t - inicio) / duracao);
      const suave = 1 - Math.pow(1 - p, 3);
      setValor(Math.round(n * suave));
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [alvo, duracao]);

  return valor;
}

// ---------------------------------------------------------------------------
// Ícones (traço, herdam a cor do CSS)
// ---------------------------------------------------------------------------
function Icone({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const ICONES = {
  dificuldade: (
    <Icone>
      <path d="m12 14 4-4" />
      <path d="M3.34 19a10 10 0 1 1 17.32 0" />
    </Icone>
  ),
  desafios: (
    <Icone>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </Icone>
  ),
  erroDesafio: (
    <Icone>
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </Icone>
  ),
  erroRelatorio: (
    <Icone>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M12 12v4" />
      <path d="M12 19h.01" />
    </Icone>
  ),
  tempo: (
    <Icone>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </Icone>
  ),
  data: (
    <Icone>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4" />
      <path d="M8 2v4" />
      <path d="M3 10h18" />
    </Icone>
  ),
};

// ---------------------------------------------------------------------------
// Fundo de circuito do modal (trilhas + luzes correndo + nós piscando)
// ---------------------------------------------------------------------------
const TRILHAS_MODAL = [
  "M0 40 H70 L100 70 H200 L224 46 H330",
  "M680 60 H590 L560 90 H470 L446 66 H380",
  "M0 330 H40 L70 360 H120",
  "M680 360 H620 L590 330 H540",
  "M0 680 H90 L120 650 H260 L284 674 H380",
  "M680 690 H580 L550 660 H430 L406 684 H330",
];

const NOS_MODAL = [
  [330, 46], [380, 66], [120, 360], [540, 330], [380, 674], [330, 684],
];

function CircuitoModal() {
  return (
    <svg
      className="resultado-circuito"
      viewBox="0 0 680 720"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {TRILHAS_MODAL.map((d, i) => (
        <g key={i}>
          <path className="resultado-circ-linha" d={d} />
          <path
            className="resultado-circ-luz"
            d={d}
            pathLength="100"
            style={{ "--d": `${i * -0.9}s` }}
          />
        </g>
      ))}
      {NOS_MODAL.map(([x, y], i) => (
        <circle
          key={i}
          className="resultado-circ-no"
          cx={x}
          cy={y}
          r="3.5"
          style={{ "--d": `${i * 0.45}s` }}
        />
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Título com letras em onda (mesmo estilo da Home)
// ---------------------------------------------------------------------------
function TituloResultado() {
  const texto = "Resultado";
  return (
    <h1 id="resultado-titulo" className="resultado-titulo">
      <span className="resultado-sr">{texto}</span>
      <span className="resultado-palavra" data-efeito="titulo" aria-hidden="true">
        {texto.split("").map((letra, i) => (
          <span key={i} className="resultado-letra" style={{ "--i": i }}>
            {letra}
          </span>
        ))}
      </span>
    </h1>
  );
}

// ---------------------------------------------------------------------------
// Moldura do modal (fundo + luzes + conteúdo recebido)
// ---------------------------------------------------------------------------
function Moldura({ children, mini = false, modalRef, onFechar }) {
  return (
    <div
      className={`resultado-modal ${mini ? "resultado-modal-mini" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="resultado-titulo"
      tabIndex={-1}
      ref={modalRef}
      data-efeito="neon"
    >
      <CircuitoModal />
      <span className="resultado-feixe" aria-hidden="true" />

      {onFechar && (
        <button
          type="button"
          className="resultado-fechar"
          onClick={onFechar}
          aria-label="Fechar resultado"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      )}

      <div className="resultado-corpo">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tela
// ---------------------------------------------------------------------------
function Resultado() {
  const navigate = useNavigate();
  const { jogatina } = useJogo();
  const [aberto, setAberto] = useState(true);
  const modalRef = useRef(null);
  const pontos = useContagem(jogatina.pontos);

  // marca o body só enquanto esta tela está aberta (o CSS global do resultado foi limitado a esta classe)
  useEffect(() => {
    document.body.classList.add("tela-resultado");
    return () => document.body.classList.remove("tela-resultado");
  }, []);

  // Esc fecha o modal; o foco vai para ele ao abrir
  useEffect(() => {
    if (!aberto) return undefined;
    modalRef.current?.focus();
    const aoTeclar = (e) => {
      if (e.key === "Escape") setAberto(false);
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  // caso tentem acessar resultado sem terminar uma jogatina
  if (!jogatina.finalizada) {
    return (
      <>
        <FundoAnimado />
        <main className="resultado">
          <Moldura mini modalRef={modalRef}>
            <h1 id="resultado-titulo" className="resultado-titulo resultado-titulo-mini">
              Nenhum resultado disponível.
            </h1>
            <p className="resultado-sub">Termine uma simulação para ver o seu resultado aqui.</p>
            <div className="resultado-footer">
              <button className="btn-principal" onClick={() => navigate("/Dificuldade")}>
                VOLTAR
              </button>
            </div>
          </Moldura>
        </main>
      </>
    );
  }

  const cards = [
    { chave: "dificuldade", rotulo: "Dificuldade", valor: jogatina.dificuldade },
    { chave: "desafios", rotulo: "Desafios", valor: jogatina.quantidadeCasos },
    { chave: "erroDesafio", rotulo: "Erros nos desafios", valor: jogatina.errosDesafio },
    { chave: "erroRelatorio", rotulo: "Erros nos relatórios", valor: jogatina.errosRelatorio },
    { chave: "tempo", rotulo: "Tempo total", valor: formatarTempo(jogatina.tempoSegundos) },
    {
      chave: "data",
      rotulo: "Finalizada em",
      valor: jogatina.dataFinalizacao
        ? new Date(jogatina.dataFinalizacao).toLocaleDateString("pt-BR")
        : "-",
    },
  ];

  const temEstrelas = jogatina.estrelas !== null && jogatina.estrelas !== undefined;

  const avisos = (
    <>
      {jogatina.teste && (
        <p className="resultado-aviso">
          Partida de teste do professor: ela não é salva no histórico.
        </p>
      )}
      {!jogatina.salvo && !jogatina.teste && (
        <p className="resultado-aviso">
          Esta partida não foi salva no histórico. Faça login para registrar seus resultados.
        </p>
      )}
    </>
  );

  // modal fechado: sobra um painel compacto para reabrir ou seguir em frente
  if (!aberto) {
    return (
      <>
        <FundoAnimado />
        <main className="resultado">
          <Moldura mini>
            <h1 id="resultado-titulo" className="resultado-titulo resultado-titulo-mini">
              Resultado
            </h1>
            <p className="resultado-sub">
              Pontuação final: <strong className="resultado-destaque">{jogatina.pontos}</strong>
            </p>
            <div className="resultado-footer">
              <button className="btn-principal" onClick={() => setAberto(true)}>
                VER RESULTADO
              </button>
              <button className="btn-secundario" onClick={() => navigate("/Dificuldade")}>
                NOVO JOGO
              </button>
              <button className="btn-secundario" onClick={() => navigate("/")}>
                INÍCIO
              </button>
            </div>
          </Moldura>
        </main>
      </>
    );
  }

  return (
    <>
      <FundoAnimado />

      <main
        className="resultado"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) setAberto(false);
        }}
      >
        <Moldura modalRef={modalRef} onFechar={() => setAberto(false)}>
          <header className="resultado-header">
            <div className="resultado-icone" data-efeito="icones">
              <div className="resultado-icone-interno">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </div>
            </div>

            <TituloResultado />

            <p className="resultado-sub">Confira o resultado da sua simulação</p>
          </header>

          <div className={`resultado-destaques ${temEstrelas ? "resultado-destaques-duplo" : ""}`}>
            <section className="resultado-painel">
              <span>Pontuação final</span>
              <strong className="resultado-pontos">{pontos}</strong>
            </section>

            {temEstrelas && (
              <section className="resultado-painel">
                <span>Avaliação</span>
                <strong className="resultado-estrelas" data-efeito="icones">
                  <Estrelas valor={jogatina.estrelas} tamanho="2rem" />
                </strong>
              </section>
            )}
          </div>

          <section className="resultado-cards" aria-label="Detalhes da partida">
            {cards.map((c, i) => (
              <div className="resultado-card" key={c.chave} style={{ "--i": i }}>
                <span className="resultado-card-icone" data-efeito="icones">
                  {ICONES[c.chave]}
                </span>
                <p>{c.rotulo}</p>
                <strong>{c.valor}</strong>
              </div>
            ))}
          </section>

          {avisos}

          <footer className="resultado-footer">
            <button className="btn-secundario" onClick={() => navigate("/Dificuldade")}>
              NOVO JOGO
            </button>
            <button className="btn-principal" onClick={() => navigate("/")}>
              INÍCIO
            </button>
          </footer>
        </Moldura>
      </main>
    </>
  );
}

export default Resultado;
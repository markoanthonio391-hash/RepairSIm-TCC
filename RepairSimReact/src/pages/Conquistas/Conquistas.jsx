import React, { useState, useEffect, useRef, useCallback, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import FundoAnimado from '../../components/FundoAnimado'; // ajuste o caminho se necessário
import styles from './Conquistas.module.css';

// Importando as imagens
import imgTecnicoIniciante from '../../assets/conquistas/Conquista 1.webp';
import imgDiagnosticoMedio from '../../assets/conquistas/conquista 2.png';
import imgEspecialistaBancada from '../../assets/conquistas/conquista 3.jpg';
import imgMestreMundos from '../../assets/conquistas/conquista 4.jpg';
import imgRelatorioEntregue from '../../assets/conquistas/conquista 5.jpg';
import imgDetalhistaOficina from '../../assets/conquistas/conquista 6.jpg';
import imgPlantao10Min from '../../assets/conquistas/conquista 7.jpg';
import imgMaoNaMassa from '../../assets/conquistas/conquista 8.jpg';
import imgConexaoGlobal from '../../assets/conquistas/conquista 9.jpg';
import imgAuditoriaPerfeita from '../../assets/conquistas/conquista 10.jpg';

function normalizarCodigo(codigo) {
    return String(codigo || '').trim().toUpperCase();
}

// Conquistas que continuam bloqueadas (com cadeado) mesmo se o servidor as enviar.
const BLOQUEADAS_MANUALMENTE = ['CONEXAO_GLOBAL'];

const listaConquistas = [
    { id: 1, codigo: 'TECNICO_INICIANTE', titulo: 'Técnico Iniciante', descricao: 'Conclua o seu primeiro desafio no modo Fácil.', icone: imgTecnicoIniciante },
    { id: 2, codigo: 'DIAGNOSTICO_MEDIO', titulo: 'Diagnóstico Intermediário', descricao: 'Complete um caso com sucesso no modo Médio.', icone: imgDiagnosticoMedio },
    { id: 3, codigo: 'ESPECIALISTA_BANCADA', titulo: 'Especialista de Bancada', descricao: 'Supere os desafios complexos jogando no modo Difícil.', icone: imgEspecialistaBancada },
    { id: 4, codigo: 'MESTRE_MUNDOS', titulo: 'Mestre dos Três Mundos', descricao: 'Jogue e conclua casos em todas as 3 dificuldades.', icone: imgMestreMundos },
    { id: 5, codigo: 'RELATORIO_ENTREGUE', titulo: 'Relatório Entregue', descricao: 'Envie o seu primeiro relatório de diagnóstico preenchido.', icone: imgRelatorioEntregue },
    { id: 6, codigo: 'DETALHISTA_OFICINA', titulo: 'Detalhista da Oficina', descricao: 'Complete 5 relatórios detalhando os componentes utilizados.', icone: imgDetalhistaOficina },
    { id: 7, codigo: 'PLANTAO_10MIN', titulo: 'Plantão de 10 Minutos', descricao: 'Dedique pelo menos 10 minutos seguidos na bancada de testes.', icone: imgPlantao10Min },
    { id: 8, codigo: 'MAO_NA_MASSA', titulo: 'Mão na Massa', descricao: 'Abra o painel de ferramentas e interaja com o sistema de montagem.', icone: imgMaoNaMassa },
    { id: 9, codigo: 'CONEXAO_GLOBAL', titulo: 'Conexão Global', descricao: 'Conclua com sucesso múltiplos casos envolvendo reparos em servidores ou sistemas de rede.', icone: imgConexaoGlobal },
    { id: 10, codigo: 'AUDITORIA_PERFEITA', titulo: 'Auditoria Perfeita', descricao: 'Finalize um caso no modo Difícil sem cometer erros de montagem.', icone: imgAuditoriaPerfeita },
];

const TEXTO_TITULO = 'Conquistas';
const TEXTO_SUBTITULO = 'Cada reparo bem feito acende um novo ponto na sua bancada.';

// ---------------------------------------------------------------------------
// Desempenho
// ---------------------------------------------------------------------------
// Se, depois que a tela carrega, o navegador ficar abaixo deste FPS, a tela entra
// em "modo leve": só as decorações contínuas mais pesadas são desligadas.
// Em computadores que seguram o FPS nada muda. Para desativar: MODO_LEVE_AUTOMATICO = false.
const MODO_LEVE_AUTOMATICO = true;
const FPS_MINIMO = 40;

function useModoLeve(ativo) {
    const [leve, setLeve] = useState(false);

    useEffect(() => {
        if (!MODO_LEVE_AUTOMATICO || !ativo) return undefined;

        const ESPERA_MS = 1500;  // ignora a animação de entrada dos cards
        const JANELA_MS = 2000;  // tempo medido
        const LACUNA_MS = 500;   // quadro muito atrasado = aba em segundo plano: recomeça a medir

        let raf = 0;
        let cancelado = false;
        let inicioJanela = 0;
        let ultimoQuadro = 0;
        let quadros = 0;
        const t0 = performance.now();

        function medir(agora) {
            if (cancelado) return;

            if (ultimoQuadro && agora - ultimoQuadro > LACUNA_MS) {
                inicioJanela = 0;
            }
            ultimoQuadro = agora;

            if (agora - t0 >= ESPERA_MS) {
                if (!inicioJanela) {
                    inicioJanela = agora;
                    quadros = 0;
                }
                quadros += 1;

                const decorrido = agora - inicioJanela;
                if (decorrido >= JANELA_MS) {
                    const fps = (quadros * 1000) / decorrido;
                    if (fps < FPS_MINIMO) setLeve(true);
                    return;
                }
            }

            raf = requestAnimationFrame(medir);
        }

        raf = requestAnimationFrame(medir);
        return () => {
            cancelado = true;
            cancelAnimationFrame(raf);
        };
    }, [ativo]);

    return leve;
}

// Marca cada card com data-fora="true" quando ele sai da tela; o CSS pausa as
// animações dele. Um único observador serve todos os cards.
function useObservarCards() {
    const observador = useRef(null);

    useEffect(() => {
        if (typeof IntersectionObserver === 'undefined') return undefined;

        const obs = new IntersectionObserver(
            (entradas) => {
                for (const e of entradas) {
                    e.target.dataset.fora = e.isIntersecting ? 'false' : 'true';
                }
            },
            { rootMargin: '120px 0px' }
        );
        observador.current = obs;
        return () => {
            obs.disconnect();
            observador.current = null;
        };
    }, []);

    return useCallback((el) => {
        if (el && observador.current) observador.current.observe(el);
    }, []);
}

// ---------------------------------------------------------------------------
// Troféu animado (balança e solta faíscas)
// ---------------------------------------------------------------------------
const Trofeu = memo(function Trofeu() {
    return (
        <svg
            className={styles.trofeuSvg}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
            <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
            <path d="M4 22h16" />
            <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
            <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
            <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" fill="#2fa8e6" />
            {/* faíscas */}
            <circle className={styles.faisca} cx="21.5" cy="1.5" r="1.1" fill="#ffffff" stroke="none" />
            <circle className={`${styles.faisca} ${styles.faisca2}`} cx="2.5" cy="1.2" r="0.9" fill="#ffffff" stroke="none" />
        </svg>
    );
});

// ---------------------------------------------------------------------------
// Título: troféu + letras em onda (mesmo estilo do título da Home)
// ---------------------------------------------------------------------------
const TituloConquistas = memo(function TituloConquistas() {
    return (
        <h1 className={styles.titulo}>
            <span className={styles.somenteLeitor}>{TEXTO_TITULO}</span>
            <span className={styles.palavra} data-efeito="titulo" aria-hidden="true">
                <span className={`${styles.item} ${styles.trofeu}`} style={{ '--i': 0 }} data-efeito="icones">
                    <Trofeu />
                </span>
                {TEXTO_TITULO.split('').map((letra, i) => (
                    <span key={i} className={styles.item} style={{ '--i': i + 1 }}>
                        {letra}
                    </span>
                ))}
            </span>
        </h1>
    );
});

// ---------------------------------------------------------------------------
// Subtítulo: cada letra sobe e desce em sequência. Palavras nunca quebram no meio.
// ---------------------------------------------------------------------------
const SubtituloConquistas = memo(function SubtituloConquistas() {
    let contador = 0;
    return (
        <p className={styles.subtitulo}>
            <span className={styles.somenteLeitor}>{TEXTO_SUBTITULO}</span>
            <span className={styles.frase} data-efeito="titulo" aria-hidden="true">
                {TEXTO_SUBTITULO.split(' ').map((palavra, p) => (
                    <span key={p} className={styles.palavraSub}>
                        {palavra.split('').map((letra, l) => (
                            <span key={l} className={styles.letraSub} style={{ '--i': contador++ }}>
                                {letra}
                            </span>
                        ))}
                    </span>
                ))}
            </span>
        </p>
    );
});

// ---------------------------------------------------------------------------
// Fundo de circuito dos cards (trilhas + luzes correndo + nós piscando)
// ---------------------------------------------------------------------------
const TRILHAS_CIRCUITO = [
    'M0 28 H48 L68 48 H140 L156 32 H230',
    'M400 22 H330 L312 40 H270 L254 24 H210',
    'M0 112 H60 L78 94 H150 L166 112 H250',
    'M400 116 H340 L322 98 H290 L274 116 H230',
    'M120 0 V20 L134 34 V60',
    'M300 140 V118 L288 106 V84',
];

const NOS_CIRCUITO = [
    [230, 32], [210, 24], [250, 112], [230, 116], [134, 60], [288, 84],
];

// Não depende de props nem de estado: memo evita refazer as 10 cópias a cada render.
const CircuitoCard = memo(function CircuitoCard() {
    return (
        <svg
            className={styles.circuito}
            viewBox="0 0 400 140"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
        >
            {TRILHAS_CIRCUITO.map((d, i) => (
                <g key={i}>
                    <path className={styles.circLinha} d={d} />
                    <path
                        className={styles.circHalo}
                        d={d}
                        pathLength="100"
                        style={{ '--d': `${i * -0.9}s` }}
                    />
                    <path
                        className={styles.circLuz}
                        d={d}
                        pathLength="100"
                        style={{ '--d': `${i * -0.9}s` }}
                    />
                </g>
            ))}
            {NOS_CIRCUITO.map(([x, y], i) => (
                <g key={i} className={styles.circNo} style={{ '--d': `${i * 0.45}s` }}>
                    <circle className={styles.circNoHalo1} cx={x} cy={y} r="8" />
                    <circle className={styles.circNoHalo2} cx={x} cy={y} r="5.5" />
                    <circle className={styles.circNoNucleo} cx={x} cy={y} r="3" />
                </g>
            ))}
        </svg>
    );
});

export default function Conquistas() {
    const navigate = useNavigate();
    const [conquistasDesbloqueadas, setConquistasDesbloqueadas] = useState([]);
    const [loading, setLoading] = useState(true);

    const leve = useModoLeve(!loading);
    const observarCard = useObservarCards();

    useEffect(() => {
        fetch('http://localhost:3000/api/conquistas/minhas', {
            credentials: 'include'
        })
            .then(async (res) => {
                if (!res.ok) {
                    const textoErro = await res.text().catch(() => '');
                    console.warn('Falha ao buscar conquistas:', res.status, textoErro);
                    return [];
                }
                return res.json();
            })
            .then((data) => {
                if (Array.isArray(data)) {
                    const codigos = data
                        .map((c) => normalizarCodigo(c.codigo_conquista))
                        .filter(Boolean);
                    setConquistasDesbloqueadas(codigos);
                } else {
                    setConquistasDesbloqueadas([]);
                }
                setLoading(false);
            })
            .catch((err) => {
                console.error('Erro ao buscar conquistas:', err);
                setConquistasDesbloqueadas([]);
                setLoading(false);
            });
    }, []);

    const estaDesbloqueada = (codigo) => {
        const norm = normalizarCodigo(codigo);
        return conquistasDesbloqueadas.includes(norm) && !BLOQUEADAS_MANUALMENTE.includes(norm);
    };

    const total = listaConquistas.length;
    const qtdDesbloqueadas = listaConquistas.filter((c) => estaDesbloqueada(c.codigo)).length;
    const percentual = Math.round((qtdDesbloqueadas / total) * 100);

    return (
        <>
            <FundoAnimado />

            <main className={`${styles.page} ${leve ? styles.leve : ''}`}>
                <div className={styles.container}>
                    <div className={styles.topo}>
                        <button
                            type="button"
                            className={styles.voltar}
                            onClick={() => navigate(-1)}
                            aria-label="Voltar"
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M19 12H5" />
                                <path d="M12 19l-7-7 7-7" />
                            </svg>
                        </button>
                    </div>

                    <header className={styles.cabecalhoPagina}>
                        <TituloConquistas />
                        <SubtituloConquistas />
                    </header>

                    {loading ? (
                        <p className={styles.estado} role="status">Carregando conquistas...</p>
                    ) : (
                        <>
                            <section className={styles.progresso} aria-label="Progresso das conquistas" data-efeito="neon">
                                <div className={styles.progressoTexto}>
                                    <span><strong>{qtdDesbloqueadas}</strong> de {total} desbloqueadas</span>
                                    <span>{percentual}%</span>
                                </div>
                                <div
                                    className={styles.trilha}
                                    role="progressbar"
                                    aria-valuemin={0}
                                    aria-valuemax={total}
                                    aria-valuenow={qtdDesbloqueadas}
                                >
                                    <div className={styles.trilhaFundo} />
                                    <div className={styles.trilhaPreenchida} style={{ width: `${percentual}%` }} />
                                    {qtdDesbloqueadas > 0 && (
                                        <span className={styles.viajante} style={{ '--p': percentual }} />
                                    )}
                                    {/* metas: o nó N acende quando N conquistas foram desbloqueadas */}
                                    {listaConquistas.map((c, i) => {
                                        const aceso = i < qtdDesbloqueadas;
                                        const proximo = i === qtdDesbloqueadas;
                                        return (
                                            <span
                                                key={c.id}
                                                className={`${styles.no} ${aceso ? styles.noAceso : ''} ${proximo ? styles.noProximo : ''}`}
                                                style={{ left: `${((i + 1) / total) * 100}%`, '--i': i }}
                                            />
                                        );
                                    })}
                                </div>
                            </section>

                            <ul className={styles.lista} data-efeito="neon">
                                {listaConquistas.map((c, idx) => {
                                    const desbloqueada = estaDesbloqueada(c.codigo);
                                    const mostrarCadeado = BLOQUEADAS_MANUALMENTE.includes(normalizarCodigo(c.codigo));

                                    return (
                                        <li
                                            key={c.id}
                                            ref={observarCard}
                                            className={`${styles.card} ${desbloqueada ? styles.cardAberto : ''}`}
                                            style={{ '--i': idx }}
                                        >
                                            {/* fundo de circuito animado */}
                                            <CircuitoCard />

                                            {/* anel de luz que corre pelo perímetro do card */}
                                            <span className={styles.anel} aria-hidden="true">
                                                <span className={styles.anelGiro} />
                                            </span>

                                            {/* moldura animada: nós nos cantos + trilha de circuito no chanfro */}
                                            <span className={styles.moldura} aria-hidden="true">
                                                <span className={`${styles.noMoldura} ${styles.nmTl}`} />
                                                <span className={`${styles.noMoldura} ${styles.nmBl}`} />
                                                <span className={`${styles.noMoldura} ${styles.nmBr}`} />
                                                <span className={styles.chanfro}>
                                                    <span className={styles.chanfroLuz} />
                                                </span>
                                            </span>

                                            <div className={`${styles.iconeWrap} ${desbloqueada ? styles.iconeWrapAberto : ''}`}>
                                                <div className={`${styles.icone} ${desbloqueada ? '' : styles.iconeFechado}`}>
                                                    {desbloqueada && <span className={styles.iconeGiro} aria-hidden="true" />}
                                                    <img
                                                        src={c.icone}
                                                        alt=""
                                                        className={`${styles.imagem} ${desbloqueada ? '' : styles.imagemBloqueada}`}
                                                        loading="lazy"
                                                        decoding="async"
                                                        onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
                                                    />
                                                    {mostrarCadeado && (
                                                        <span className={styles.cadeado} role="img" aria-label="Conquista bloqueada" data-efeito="icones">
                                                            🔒
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className={styles.corpo}>
                                                <div className={styles.cabecalho}>
                                                    <h2 className={`${styles.nome} ${desbloqueada ? styles.nomeAberto : ''}`}>
                                                        {c.titulo}
                                                    </h2>
                                                    <span className={`${styles.selo} ${desbloqueada ? styles.seloAberto : ''}`}>
                                                        {desbloqueada ? 'Desbloqueada' : 'Bloqueada'}
                                                    </span>
                                                </div>
                                                <p className={styles.descricao}>{c.descricao}</p>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </>
                    )}
                </div>
            </main>
        </>
    );
}
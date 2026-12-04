import styles from './Historico.module.css';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_URL, lerUsuario, limparSessao } from '../../../services/auth';
import { ganharConquista } from '../../../utils/ganharConquista';
import Estrelas from '../../../components/Estrelas';
import FundoAnimado from '../../../components/FundoAnimado';

const META_SEGUNDOS_10MIN = 600;
const CHAVE_PLANTAO_HISTORICO_DISPARADO = 'repairsim_plantao_10min_historico_v1';

function formatarData(valor) {
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return '-';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function formatarTempo(segundos) {
  const total = Number(segundos);
  if (!Number.isFinite(total)) return '-';
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function normalizarDificuldade(dificuldade) {
  const limpa = String(dificuldade || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  if (limpa === 'medio') return 'Medio';
  if (limpa === 'dificil') return 'Dificil';
  if (limpa === 'facil') return 'Facil';
  return null;
}

function obterIdUsuario(usuario) {
  const id = usuario?.id_usuario ?? usuario?.id;
  return id ? String(id) : null;
}

async function verificarPlantao10MinNoHistorico(partidas, usuario) {
  const idUsuario = obterIdUsuario(usuario);
  if (!idUsuario || !Array.isArray(partidas) || partidas.length === 0) return;

  const totaisPorDificuldade = { Facil: 0, Medio: 0, Dificil: 0 };

  for (const partida of partidas) {
    const dif = normalizarDificuldade(partida?.dificuldade);
    const seg = Number(partida?.tempo_segundos || 0);
    if (dif && Number.isFinite(seg) && seg > 0) {
      totaisPorDificuldade[dif] += seg;
    }
  }

  const totalSegundos =
    totaisPorDificuldade.Facil +
    totaisPorDificuldade.Medio +
    totaisPorDificuldade.Dificil;

  if (totalSegundos < META_SEGUNDOS_10MIN) return;

  const chaveFlag = `${CHAVE_PLANTAO_HISTORICO_DISPARADO}:${idUsuario}`;
  try {
    if (window.localStorage.getItem(chaveFlag) === 'true') return;
  } catch {
    // ignora erro de armazenamento local
  }

  const resposta = await ganharConquista('PLANTAO_10MIN', 'Plantão de 10 Minutos');
  if (resposta) {
    try {
      window.localStorage.setItem(chaveFlag, 'true');
    } catch {
      // ignora erro de armazenamento local
    }
  }
}

// nomes com acento para mostrar na tela (no banco ficam sem acento)
const ROTULO_DIFICULDADE = { Facil: 'Fácil', Medio: 'Médio', Dificil: 'Difícil' };
const rotuloDificuldade = (d) => ROTULO_DIFICULDADE[d] ?? d;

// cor da etiqueta de dificuldade (o banco guarda sem acento; normaliza para não errar)
function classeDificuldade(d) {
  const chave = normalizarDificuldade(d);
  if (chave === 'Facil') return styles.etiquetaFacil;
  if (chave === 'Medio') return styles.etiquetaMedio;
  if (chave === 'Dificil') return styles.etiquetaDificil;
  return '';
}

function Historico() {
  const navigate = useNavigate();
  const usuario = useMemo(lerUsuario, []);

  const [partidas, setPartidas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('todas');
  const [tentativa, setTentativa] = useState(0); // aumenta ao clicar em "tentar de novo"

  // Sem conta logada: volta para o login
  useEffect(() => {
    if (!usuario) navigate('/login', { replace: true });
  }, [usuario, navigate]);

  // Busca as partidas do usuário logado
  useEffect(() => {
    if (!usuario) return;
    const controller = new AbortController();

    async function carregar() {
      try {
        setLoading(true);
        setError('');
        const response = await fetch(`${API_URL}/resultados/meus`, {
          credentials: 'include',
          signal: controller.signal,
        });
        // login expirado: limpa os dados locais e volta para a tela de login
        if (response.status === 401) {
          limparSessao();
          navigate('/login', { replace: true });
          return;
        }
        const data = await response.json();
        if (response.ok) {
          const listaPartidas = data.partidas || [];
          setPartidas(listaPartidas);
          verificarPlantao10MinNoHistorico(listaPartidas, usuario);
        } else {
          setError(data.mensagem || 'Não foi possível carregar o histórico.');
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.error(err);
          setError('Não foi possível conectar ao servidor.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    carregar();
    return () => controller.abort();
  }, [usuario, navigate, tentativa]);

  const tentarDeNovo = useCallback(() => setTentativa((n) => n + 1), []);

  const dificuldades = useMemo(
    () => [...new Set(partidas.map((p) => p.dificuldade).filter(Boolean))],
    [partidas]
  );

  const visiveis = useMemo(
    () => (filtro === 'todas' ? partidas : partidas.filter((p) => p.dificuldade === filtro)),
    [partidas, filtro]
  );

  const resumo = useMemo(() => {
    if (visiveis.length === 0) return { total: 0, melhor: 0, media: 0 };
    const pontos = visiveis.map((p) => Number(p.pontuacao) || 0);
    const soma = pontos.reduce((a, b) => a + b, 0);
    return {
      total: visiveis.length,
      melhor: Math.max(...pontos),
      media: Math.round(soma / visiveis.length),
    };
  }, [visiveis]);

  if (!usuario) return null;

  return (
    <div className={styles.page}>
      <FundoAnimado />

      <main className={styles.panel}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Histórico de partidas</h1>
            <p className={styles.subtitle}>Jogador: {usuario.username}</p>
          </div>
          <button type="button" className={styles.backButton} onClick={() => navigate('/')}>
            Voltar ao menu
          </button>
        </header>

        {loading && <p className={styles.message} role="status">Carregando partidas...</p>}

        {!loading && error && (
          <div className={styles.errorBox} role="alert">
            <p className={styles.error}>{error}</p>
            <button type="button" className={styles.backButton} onClick={tentarDeNovo}>
              Tentar de novo
            </button>
          </div>
        )}

        {!loading && !error && partidas.length === 0 && (
          <div className={styles.empty}>
            <p>Você ainda não jogou nenhuma partida.</p>
            <button type="button" className={styles.playButton} onClick={() => navigate('/dificuldade')}>
              Jogar agora
            </button>
          </div>
        )}

        {!loading && !error && partidas.length > 0 && (
          <>
            <dl className={styles.summary}>
              <div className={styles.card}>
                <dt>Partidas</dt>
                <dd>{resumo.total}</dd>
              </div>
              <div className={styles.card}>
                <dt>Melhor pontuação</dt>
                <dd className={styles.highlight}>{resumo.melhor}</dd>
              </div>
              <div className={styles.card}>
                <dt>Média</dt>
                <dd>{resumo.media}</dd>
              </div>
            </dl>

            <div className={styles.toolbar}>
              <label htmlFor="filtro-dificuldade">Dificuldade</label>
              <select
                id="filtro-dificuldade"
                className={styles.select}
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
              >
                <option value="todas">Todas</option>
                {dificuldades.map((d) => (
                  <option key={d} value={d}>
                    {rotuloDificuldade(d)}
                  </option>
                ))}
              </select>
              <span className={styles.contagem} aria-live="polite">
                {visiveis.length} de {partidas.length} partida(s)
              </span>
            </div>

            {visiveis.length === 0 ? (
              <p className={styles.message}>Nenhuma partida nesta dificuldade ainda.</p>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Data</th>
                      <th scope="col">Dificuldade</th>
                      <th scope="col">Pontuação</th>
                      <th scope="col">Estrelas</th>
                      <th scope="col">Casos</th>
                      <th scope="col">Erros</th>
                      <th scope="col">Tempo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visiveis.map((p) => {
                      const melhor = Number(p.pontuacao) === resumo.melhor;
                      return (
                        <tr key={p.id} className={melhor ? styles.melhorLinha : ''}>
                          <td>{formatarData(p.data_partida)}</td>
                          <td>
                            <span className={`${styles.etiqueta} ${classeDificuldade(p.dificuldade)}`}>
                              {rotuloDificuldade(p.dificuldade)}
                            </span>
                          </td>
                          <td className={melhor ? styles.highlight : ''}>
                            {p.pontuacao}
                            {melhor && <span className={styles.recorde}>recorde</span>}
                          </td>
                          <td><Estrelas valor={p.estrelas} /></td>
                          <td>{p.casos}</td>
                          <td>{p.erros}</td>
                          <td>{formatarTempo(p.tempo_segundos)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default Historico;
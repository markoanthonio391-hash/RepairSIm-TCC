import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import styles from './CadastrarDesafio.module.css';
import FundoAnimado from '../../components/FundoAnimado';
import { API_URL, ehAdmin, limparSessao } from '../../services/auth';

// Tela do ADM: cadastrar casos exclusivos da instituição e remover os que já existem.
// ATENÇÃO: ehAdmin() só esconde a tela. Quem protege de verdade é o servidor (responde 403 para quem não é ADM).

const TIPOS_ACEITOS = ['image/png', 'image/jpeg', 'image/webp'];
const TAMANHO_MAXIMO = 2 * 1024 * 1024; // 2 MB por imagem

// nomes EXATOS dos campos de arquivo esperados pelo backend
const IMAGENS_FIXAS = [
  { campo: 'monitor_ligado', rotulo: 'Monitor ligado' },
  { campo: 'monitor_desligado', rotulo: 'Monitor desligado' },
  { campo: 'gabinete_ligado', rotulo: 'Gabinete ligado' },
  { campo: 'gabinete_desligado', rotulo: 'Gabinete desligado', ajuda: 'O jogador clica nele para abrir.' },
  { campo: 'gabinete_limpo', rotulo: 'Gabinete aberto e limpo', ajuda: 'Aparece quando o problema for resolvido.' }
];

const FORM_VAZIO = {
  titulo: '',
  cliente: '',
  descricao: '',
  problema_relatorio: '',
  diagnostico_relatorio: '',
  dica: '',
  origem_problema: 'hardware',
  id_item_resposta: ''
};

function formatarTamanho(bytes) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// Campo de texto com rótulo, "*" de obrigatório, ajuda e contador de caracteres.
// Fica FORA do componente da tela para o campo não perder o foco a cada letra digitada.
function CampoTexto({ id, rotulo, valor, onChange, max, min, obrigatorio = false, multilinha = false, ajuda }) {
  const Elemento = multilinha ? 'textarea' : 'input';
  const quase = valor.length >= max * 0.9;

  return (
    <div className={styles.campo}>
      <label htmlFor={id}>
        {rotulo}
        {obrigatorio && <span className={styles.obrigatorio} aria-hidden="true"> *</span>}
      </label>
      <Elemento
        id={id}
        {...(multilinha ? {} : { type: 'text' })}
        maxLength={max}
        minLength={min}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        required={obrigatorio}
        autoComplete="off"
        aria-describedby={`${id}-info`}
      />
      <div className={styles.linhaInfo} id={`${id}-info`}>
        <span className={styles.ajuda}>{ajuda}</span>
        <span className={`${styles.contador} ${quase ? styles.contadorAlerta : ''}`}>{valor.length}/{max}</span>
      </div>
    </div>
  );
}

// Caixa de envio de imagem: nome do arquivo, prévia e botão de remover.
function CampoImagem({ campo, rotulo, ajuda, obrigatorio = false, arquivo, previa, onEscolher, onRemover, inputRef }) {
  return (
    <div className={styles.upload}>
      <span className={styles.uploadRotulo}>
        {rotulo}
        {obrigatorio && <span className={styles.obrigatorio} aria-hidden="true"> *</span>}
      </span>

      <label htmlFor={campo} className={`${styles.uploadCaixa} ${arquivo ? styles.uploadCheio : ''}`}>
        {previa
          ? <img className={styles.previa} src={previa} alt={`Prévia: ${rotulo}`} />
          : <span className={styles.uploadIcone} aria-hidden="true">⬆</span>}
        <span className={styles.uploadTexto}>
          {arquivo ? `${arquivo.name} · ${formatarTamanho(arquivo.size)}` : 'Clique para escolher a imagem'}
        </span>
        <input
          ref={inputRef}
          id={campo}
          className={styles.inputArquivo}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => onEscolher(campo, e)}
        />
      </label>

      <div className={styles.linhaInfo}>
        <span className={styles.ajuda}>{ajuda}</span>
        {arquivo && (
          <button type="button" className={styles.linkBotao} onClick={() => onRemover(campo)}>remover</button>
        )}
      </div>
    </div>
  );
}

function CadastrarDesafio() {
  const navigate = useNavigate();

  const [form, setForm] = useState(FORM_VAZIO);
  const [arquivos, setArquivos] = useState({});  // { campo: File }
  const [previas, setPrevias] = useState({});    // { campo: url da prévia }
  const [itens, setItens] = useState([]);
  const [casos, setCasos] = useState([]);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [enviando, setEnviando] = useState(false);

  // sala de prova (código para os alunos)
  const [sala, setSala] = useState(null);            // { codigo, segundos_restantes }
  const [fimMs, setFimMs] = useState(0);             // momento (performance.now) em que o código expira
  const [totalMs, setTotalMs] = useState(0);         // duração total do código (barra de progresso)
  const [agora, setAgora] = useState(() => performance.now());
  const [minutosSala, setMinutosSala] = useState(10);
  const [erroSala, setErroSala] = useState('');
  const [gerando, setGerando] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const admin = ehAdmin();

  const inputsRef = useRef({});     // { campo: <input type=file> } para poder limpar o arquivo escolhido
  const mensagemRef = useRef(null); // erro/sucesso do formulário: recebe a rolagem

  // trata respostas de sessão/permissão. Devolve true se já redirecionou.
  const tratarAcesso = useCallback((resposta) => {
    if (resposta.status === 401) {
      limparSessao();
      navigate('/login');
      return true;
    }
    if (resposta.status === 403) {
      navigate('/'); // o papel pode ter mudado: não é mais ADM
      return true;
    }
    return false;
  }, [navigate]);

  const carregarCasos = useCallback(async () => {
    try {
      const resposta = await fetch(`${API_URL}/desafios-exclusivos`, { credentials: 'include' });
      if (tratarAcesso(resposta)) return;
      if (!resposta.ok) throw new Error('Erro ao listar os casos.');
      const dados = await resposta.json();
      setCasos(Array.isArray(dados.casos) ? dados.casos : []);
    } catch (e) {
      console.error('Erro ao listar os casos exclusivos:', e);
      setErro('Não foi possível carregar a lista de casos.');
    }
  }, [tratarAcesso]);

  // coloca na tela o código vindo do servidor (a contagem usa os segundos que o SERVIDOR calculou)
  const mostrarSala = useCallback((dados, totalSegundos) => {
    const agoraMs = performance.now();
    setSala(dados);
    setFimMs(agoraMs + dados.segundos_restantes * 1000);
    setTotalMs((totalSegundos ?? dados.segundos_restantes) * 1000);
    setAgora(agoraMs);
    setCopiado(false);
  }, []);

  const carregarSala = useCallback(async () => {
    try {
      const resposta = await fetch(`${API_URL}/salas/ativa`, { credentials: 'include' });
      if (tratarAcesso(resposta)) return;
      if (!resposta.ok) throw new Error('Erro ao buscar o código.');
      const dados = await resposta.json();
      if (dados.sala) mostrarSala(dados.sala);
    } catch (e) {
      console.error('Erro ao buscar a sala ativa:', e);
    }
  }, [tratarAcesso, mostrarSala]);

  // contagem regressiva do código (atualiza a cada segundo enquanto existir um código)
  useEffect(() => {
    if (!sala) return;
    const timer = setInterval(() => setAgora(performance.now()), 1000);
    return () => clearInterval(timer);
  }, [sala]);

  // itens (opções da resposta correta) e lista de casos: uma vez ao abrir
  useEffect(() => {
    if (!admin) return;

    let cancelado = false;

    fetch(`${API_URL}/itens`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Erro ao buscar itens.'))))
      .then((dados) => { if (!cancelado) setItens(Array.isArray(dados) ? dados : []); })
      .catch((e) => {
        console.error(e);
        if (!cancelado) setErro('Não foi possível carregar a lista de itens.');
      });

    carregarCasos();
    carregarSala();

    return () => { cancelado = true; };
  }, [admin, carregarCasos, carregarSala]);

  // libera as URLs de prévia só ao sair da tela (a ref guarda sempre o valor mais recente)
  const previasRef = useRef({});
  useEffect(() => { previasRef.current = previas; }, [previas]);
  useEffect(() => () => {
    Object.values(previasRef.current).forEach((url) => URL.revokeObjectURL(url));
  }, []);

  // quando aparece erro ou sucesso do formulário, leva a mensagem para a tela
  useEffect(() => {
    if ((erro || sucesso) && mensagemRef.current) {
      mensagemRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [erro, sucesso]);

  // software: só itens de software. hardware: peças e ferramentas.
  const itensDisponiveis = useMemo(() => itens.filter((item) => (
    form.origem_problema === 'software'
      ? item.tipo === 'software'
      : item.tipo === 'peca' || item.tipo === 'ferramenta'
  )), [itens, form.origem_problema]);

  if (!admin) {
    return <Navigate to="/" replace />;
  }

  function alterar(campo, valor) {
    setForm((atual) => ({ ...atual, [campo]: valor }));
  }

  // ao trocar a origem, limpa a resposta já escolhida (o servidor recusa combinações erradas)
  function trocarOrigem(valor) {
    setForm((atual) => ({ ...atual, origem_problema: valor, id_item_resposta: '' }));
  }

  function limparArquivo(campo) {
    if (previasRef.current[campo]) URL.revokeObjectURL(previasRef.current[campo]);
    if (inputsRef.current[campo]) inputsRef.current[campo].value = '';
    setArquivos((a) => { const n = { ...a }; delete n[campo]; return n; });
    setPrevias((p) => { const n = { ...p }; delete n[campo]; return n; });
  }

  function escolherArquivo(campo, evento) {
    const arquivo = evento.target.files?.[0];

    setErro('');
    setSucesso('');

    if (!arquivo) {
      limparArquivo(campo);
      return;
    }

    if (!TIPOS_ACEITOS.includes(arquivo.type)) {
      setErro('Use imagens PNG, JPG ou WEBP (SVG não é aceito).');
      evento.target.value = '';
      return;
    }

    if (arquivo.size > TAMANHO_MAXIMO) {
      setErro('Cada imagem pode ter no máximo 2 MB.');
      evento.target.value = '';
      return;
    }

    // troca de imagem: libera a prévia antiga
    if (previasRef.current[campo]) URL.revokeObjectURL(previasRef.current[campo]);

    setArquivos((a) => ({ ...a, [campo]: arquivo }));
    setPrevias((p) => ({ ...p, [campo]: URL.createObjectURL(arquivo) }));
  }

  async function enviar(e) {
    e.preventDefault();

    if (enviando) return; // evita duplicar o caso com dois cliques

    setErro('');
    setSucesso('');

    const faltando = IMAGENS_FIXAS.filter((img) => !arquivos[img.campo]);
    if (faltando.length > 0) {
      setErro(`Envie as imagens: ${faltando.map((img) => img.rotulo).join(', ')}.`);
      return;
    }

    if (!form.id_item_resposta) {
      setErro('Escolha o item da resposta correta.');
      return;
    }

    const dados = new FormData();
    Object.entries(form).forEach(([campo, valor]) => {
      if (campo === 'dica' && !valor.trim()) return; // dica é opcional
      dados.append(campo, valor);
    });
    Object.entries(arquivos).forEach(([campo, arquivo]) => dados.append(campo, arquivo));

    setEnviando(true);

    try {
      // NÃO definir Content-Type: o navegador coloca sozinho o "boundary" do multipart
      const resposta = await fetch(`${API_URL}/desafios-exclusivos`, {
        method: 'POST',
        credentials: 'include',
        body: dados
      });

      if (tratarAcesso(resposta)) return;

      const resultado = await resposta.json().catch(() => ({}));

      if (!resposta.ok) {
        // 400 e 429: a API manda a mensagem pronta em português
        setErro(resultado.mensagem || 'Não foi possível cadastrar o caso.');
        return;
      }

      setSucesso(resultado.mensagem || 'Caso cadastrado com sucesso!');
      setForm(FORM_VAZIO);
      Object.keys(arquivos).forEach(limparArquivo);
      carregarCasos();
    } catch (erroRede) {
      console.error('Erro ao cadastrar o caso:', erroRede);
      setErro('Não foi possível conectar ao servidor.');
    } finally {
      setEnviando(false);
    }
  }

  async function gerarCodigo() {
    if (gerando) return;

    setGerando(true);
    setErroSala('');

    try {
      const resposta = await fetch(`${API_URL}/salas`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ minutos: minutosSala })
      });

      if (tratarAcesso(resposta)) return;

      const dados = await resposta.json().catch(() => ({}));

      if (!resposta.ok) {
        setErroSala(dados.mensagem || 'Não foi possível gerar o código.');
        return;
      }

      mostrarSala(dados.sala, minutosSala * 60);
    } catch (erroRede) {
      console.error('Erro ao gerar o código:', erroRede);
      setErroSala('Não foi possível conectar ao servidor.');
    } finally {
      setGerando(false);
    }
  }

  async function cancelarCodigo() {
    setErroSala('');

    try {
      const resposta = await fetch(`${API_URL}/salas/ativa`, { method: 'DELETE', credentials: 'include' });

      if (tratarAcesso(resposta)) return;

      if (!resposta.ok) {
        setErroSala('Não foi possível cancelar o código.');
        return;
      }

      setSala(null);
    } catch (erroRede) {
      console.error('Erro ao cancelar o código:', erroRede);
      setErroSala('Não foi possível conectar ao servidor.');
    }
  }

  async function copiarCodigo() {
    try {
      await navigator.clipboard.writeText(sala.codigo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setErroSala('Não foi possível copiar. Selecione o código e copie manualmente.');
    }
  }

  // interruptor do professor: caso desativado não entra no sorteio (mas pode ser reativado)
  async function alternarAtivo(caso) {
    const novoValor = !caso.ativo;

    setErro('');
    setSucesso('');

    try {
      const resposta = await fetch(`${API_URL}/desafios-exclusivos/${caso.id_desafio}/ativo`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ativo: novoValor })
      });

      if (tratarAcesso(resposta)) return;

      const resultado = await resposta.json().catch(() => ({}));

      if (!resposta.ok) {
        setErro(resultado.mensagem || 'Não foi possível alterar o caso.');
        return;
      }

      // atualiza só este caso na lista (sem buscar tudo de novo)
      setCasos((lista) => lista.map((c) => (c.id_desafio === caso.id_desafio ? { ...c, ativo: novoValor ? 1 : 0 } : c)));
    } catch (erroRede) {
      console.error('Erro ao alterar o caso:', erroRede);
      setErro('Não foi possível conectar ao servidor.');
    }
  }

  async function remover(caso) {
    if (!window.confirm(`Remover o caso "${caso.titulo}" do jogo?`)) return;

    setErro('');
    setSucesso('');

    try {
      const resposta = await fetch(`${API_URL}/desafios-exclusivos/${caso.id_desafio}`, {
        method: 'DELETE',
        credentials: 'include'
      });

      if (tratarAcesso(resposta)) return;

      const resultado = await resposta.json().catch(() => ({}));

      if (!resposta.ok) {
        setErro(resultado.mensagem || 'Não foi possível remover o caso.');
        return;
      }

      setSucesso(resultado.mensagem || 'Caso removido com sucesso.');
      carregarCasos();
    } catch (erroRede) {
      console.error('Erro ao remover o caso:', erroRede);
      setErro('Não foi possível conectar ao servidor.');
    }
  }

  const restante = sala ? Math.max(0, Math.ceil((fimMs - agora) / 1000)) : 0;
  const minutosRestantes = String(Math.floor(restante / 60)).padStart(2, '0');
  const segundosRestantes = String(restante % 60).padStart(2, '0');
  const progresso = totalMs > 0 ? Math.min(100, (restante * 1000 / totalMs) * 100) : 0;

  const rotuloProblema = form.origem_problema === 'software'
    ? 'Monitor mostrando o problema'
    : 'Gabinete aberto mostrando o problema';

  const propsImagem = { onEscolher: escolherArquivo, onRemover: limparArquivo };

  return (
    <div className={styles.pagina}>
      <FundoAnimado />

      <div className={styles.conteudo}>
        <h1 className={styles.titulo}>CADASTRAR DESAFIO</h1>
        <p className={styles.subtitulo}>Crie um caso de reparo para os alunos da sua instituição. Campos com <span className={styles.obrigatorio}>*</span> são obrigatórios.</p>

        <form className={styles.secao} onSubmit={enviar}>
          <fieldset className={styles.grupo}>
            <legend><span className={styles.passo}>1</span> Dados do caso</legend>

            <CampoTexto id="titulo" rotulo="Título" valor={form.titulo} onChange={(v) => alterar('titulo', v)} min={3} max={80} obrigatorio ajuda="De 3 a 80 caracteres." />
            <CampoTexto id="cliente" rotulo="Nome do cliente" valor={form.cliente} onChange={(v) => alterar('cliente', v)} max={100} obrigatorio />
            <CampoTexto id="descricao" rotulo="O que o cliente fala" valor={form.descricao} onChange={(v) => alterar('descricao', v)} min={10} max={255} obrigatorio multilinha ajuda={'Aparece para o aluno como "Sintomas". De 10 a 255 caracteres.'} />
            <CampoTexto id="problema" rotulo="Resumo do problema" valor={form.problema_relatorio} onChange={(v) => alterar('problema_relatorio', v)} max={1000} obrigatorio multilinha ajuda="Usado no relatório." />
            <CampoTexto id="diagnostico" rotulo="Diagnóstico" valor={form.diagnostico_relatorio} onChange={(v) => alterar('diagnostico_relatorio', v)} max={1000} obrigatorio multilinha ajuda="Usado no relatório." />
            <CampoTexto id="dica" rotulo="Dica (opcional)" valor={form.dica} onChange={(v) => alterar('dica', v)} max={255} ajuda="Mostrada ao aluno se ele pedir ajuda." />
          </fieldset>

          <fieldset className={styles.grupo}>
            <legend><span className={styles.passo}>2</span> Resposta correta</legend>

            <div className={styles.duasColunas}>
              <div className={styles.campo}>
                <label htmlFor="origem">Origem do problema</label>
                <select id="origem" value={form.origem_problema} onChange={(e) => trocarOrigem(e.target.value)}>
                  <option value="hardware">Hardware (peça ou ferramenta)</option>
                  <option value="software">Software</option>
                </select>
              </div>

              <div className={styles.campo}>
                <label htmlFor="resposta">Item da resposta correta<span className={styles.obrigatorio} aria-hidden="true"> *</span></label>
                <select id="resposta" value={form.id_item_resposta} onChange={(e) => alterar('id_item_resposta', e.target.value)} required aria-describedby="resposta-ajuda">
                  <option value="">Escolha um item...</option>
                  {itensDisponiveis.map((item) => (
                    <option key={item.id_item} value={item.id_item}>{item.nome} ({item.tipo})</option>
                  ))}
                </select>
                <span className={styles.ajuda} id="resposta-ajuda">
                  {form.origem_problema === 'software' ? 'Só itens de software.' : 'Só peças e ferramentas.'}
                </span>
              </div>
            </div>
          </fieldset>

          <fieldset className={styles.grupo}>
            <legend><span className={styles.passo}>3</span> Imagens</legend>
            <p className={styles.ajuda}>PNG, JPG ou WEBP, até 2 MB cada. As 5 primeiras são obrigatórias. Sem a imagem do problema o jogador vê menos pistas.</p>

            <div className={styles.grade}>
              {IMAGENS_FIXAS.map((img) => (
                <CampoImagem
                  key={img.campo}
                  campo={img.campo}
                  rotulo={img.rotulo}
                  ajuda={img.ajuda}
                  obrigatorio
                  arquivo={arquivos[img.campo]}
                  previa={previas[img.campo]}
                  inputRef={(el) => { inputsRef.current[img.campo] = el; }}
                  {...propsImagem}
                />
              ))}

              <CampoImagem
                campo="imagem_problema"
                rotulo={`${rotuloProblema} (opcional)`}
                arquivo={arquivos.imagem_problema}
                previa={previas.imagem_problema}
                inputRef={(el) => { inputsRef.current.imagem_problema = el; }}
                {...propsImagem}
              />
            </div>
          </fieldset>

          <div ref={mensagemRef}>
            {erro && <p className={styles.erro} role="alert">{erro}</p>}
            {sucesso && <p className={styles.sucesso} role="status">{sucesso}</p>}
          </div>

          <div className={styles.botoes}>
            <button type="submit" className={styles.botao} disabled={enviando}>
              {enviando ? 'SALVANDO...' : 'SALVAR CASO'}
            </button>
            <button type="button" className={`${styles.botao} ${styles.botaoVoltar}`} onClick={() => navigate('/')}>
              VOLTAR
            </button>
          </div>
        </form>

        <section className={styles.secao}>
          <h2 className={styles.secaoTitulo}>Casos da sua instituição</h2>
          <p className={styles.ajuda}>Só os casos ativos entram no sorteio (até 10 por partida). Desativar não apaga o caso; remover apaga de vez.</p>
          {casos.length === 0 ? (
            <p>Nenhum caso cadastrado ainda.</p>
          ) : (
            casos.map((caso) => (
              <div className={`${styles.caso} ${caso.ativo ? '' : styles.casoInativo}`} key={caso.id_desafio}>
                <div className={styles.casoInfo}>
                  <strong>{caso.titulo}</strong>
                  <small>{caso.cliente} · resposta: {caso.item_resposta}</small>
                  <div className={styles.etiquetas}>
                    <span className={styles.etiqueta}>{caso.origem_problema}</span>
                    <span className={`${styles.etiqueta} ${caso.ativo ? styles.etiquetaOk : styles.etiquetaOff}`}>
                      {caso.ativo ? 'ativo · entra no sorteio' : 'desativado'}
                    </span>
                  </div>
                </div>
                <div className={styles.acoesCaso}>
                  <button type="button" className={`${styles.botao} ${styles.botaoPequeno} ${caso.ativo ? styles.botaoVoltar : ''}`} onClick={() => alternarAtivo(caso)}>
                    {caso.ativo ? 'DESATIVAR' : 'ATIVAR'}
                  </button>
                  <button type="button" className={`${styles.botao} ${styles.botaoPequeno} ${styles.botaoPerigo}`} onClick={() => remover(caso)}>
                    REMOVER
                  </button>
                </div>
              </div>
            ))
          )}
        </section>

        <section className={styles.secao}>
          <h2 className={styles.secaoTitulo}>Sala de prova (código para os alunos)</h2>
          <p className={styles.ajuda}>
            O aluno digita este código em "Casos exclusivos" para COMEÇAR uma partida com os seus casos ativos.
            Quem já começou termina normalmente depois que o código expira. Um código novo cancela o anterior.
          </p>

          <div className={styles.campo}>
            <label htmlFor="validade">Validade do código</label>
            <select id="validade" value={minutosSala} onChange={(e) => setMinutosSala(Number(e.target.value))}>
              <option value={5}>5 minutos</option>
              <option value={10}>10 minutos</option>
              <option value={30}>30 minutos</option>
              <option value={60}>60 minutos</option>
            </select>
          </div>

          <div className={styles.botoes}>
            <button type="button" className={styles.botao} onClick={gerarCodigo} disabled={gerando}>
              {gerando ? 'GERANDO...' : 'GERAR CÓDIGO'}
            </button>
            {sala && restante > 0 && (
              <button type="button" className={`${styles.botao} ${styles.botaoVoltar}`} onClick={cancelarCodigo}>
                CANCELAR CÓDIGO
              </button>
            )}
          </div>

          {sala && (
            <div className={styles.codigoBox}>
              <span className={restante > 0 ? styles.codigo : `${styles.codigo} ${styles.codigoExpirado}`}>{sala.codigo}</span>

              {restante > 0 && (
                <>
                  <div className={styles.barraTempo} aria-hidden="true">
                    <div className={styles.barraTempoPreenchida} style={{ width: `${progresso}%` }} />
                  </div>
                  <button type="button" className={`${styles.botao} ${styles.botaoPequeno} ${styles.botaoVoltar}`} onClick={copiarCodigo}>
                    {copiado ? 'COPIADO!' : 'COPIAR'}
                  </button>
                </>
              )}

              <span role="timer">
                {restante > 0
                  ? `Expira em ${minutosRestantes}:${segundosRestantes}`
                  : 'Código expirado. Gere outro para novas partidas.'}
              </span>
            </div>
          )}

          {erroSala && <p className={styles.erro} role="alert">{erroSala}</p>}
        </section>
      </div>
    </div>
  );
}

export default CadastrarDesafio;
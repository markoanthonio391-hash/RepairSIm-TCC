import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import styles from './Cadastro.module.css'
import FundoAnimado from '../../../components/FundoAnimado';

// Tempo (ms) que a caixa de sucesso fica visível e tempo da animação de saída.
// Total até ir para o Login: TEMPO_AVISO + TEMPO_SAIDA = 2,5 s.
const TEMPO_AVISO = 2200;
const TEMPO_SAIDA = 300;

// ---------------------------------------------------------------------------
// Força da senha
//  - critérios: 8+ caracteres, maiúsculas e minúsculas, número e símbolo;
//  - fraca: menos de 8 caracteres, 2 critérios ou menos, ou senha comum/repetitiva;
//  - forte: todos os critérios e 10+ caracteres; o resto é média.
// ---------------------------------------------------------------------------
const SENHAS_COMUNS = [
    '12345678', '123456789', '1234567890', '87654321', 'qwertyui', 'qwerty123',
    'password', 'password1', 'senha123', 'senha1234', 'abc12345', 'abcd1234',
    '11111111', '00000000', 'iloveyou', 'admin123',
];

function avaliarSenha(senha) {
    if (!senha) return null;

    const tamanho8 = senha.length >= 8;
    const tamanho10 = senha.length >= 10;
    const maiusMinus = /[a-zà-ú]/.test(senha) && /[A-ZÀ-Ú]/.test(senha);
    const numero = /\d/.test(senha);
    const simbolo = /[^A-Za-z0-9À-ú\s]/.test(senha);

    const comum = SENHAS_COMUNS.includes(senha.toLowerCase()) || new Set(senha).size <= 2;
    const acertos = [tamanho8, maiusMinus, numero, simbolo].filter(Boolean).length;

    // o que ainda falta para a senha ficar forte
    const faltando = [];
    if (!tamanho10) faltando.push(tamanho8 ? '10 ou mais caracteres' : '8 ou mais caracteres');
    if (!maiusMinus) faltando.push('letras maiúsculas e minúsculas');
    if (!numero) faltando.push('números');
    if (!simbolo) faltando.push('símbolos (!@#$%...)');

    if (comum || !tamanho8 || acertos <= 2) {
        return {
            nivel: 'fraca',
            segmentos: 1,
            rotulo: 'Senha fraca',
            dica: comum
                ? 'Essa senha é muito comum ou repetitiva. Escolha outra.'
                : `Adicione: ${faltando.join(', ')}.`,
        };
    }
    if (acertos === 4 && tamanho10) {
        return {
            nivel: 'forte',
            segmentos: 3,
            rotulo: 'Senha forte',
            dica: 'Ótima escolha! Sua senha está bem protegida.',
        };
    }
    return {
        nivel: 'media',
        segmentos: 2,
        rotulo: 'Senha média',
        dica: `Para ficar forte, adicione: ${faltando.join(', ')}.`,
    };
}

function Cadastro() {
    const navigate = useNavigate()
    const [nome, setNome] = useState('');
    const [username, setUsername] = useState('');
    const [data_nascimento, setDataNascimento] = useState('');
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [confirmarSenha, setConfirmarSenha] = useState('');
    const [termosAceitos, setTermosAceitos] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // caixa de sucesso: visível após cadastrar, some e leva para o login
    const [cadastrado, setCadastrado] = useState(false);
    const [saindo, setSaindo] = useState(false);

    // força da senha digitada (null enquanto o campo está vazio)
    const forca = avaliarSenha(senha);

    useEffect(() => {
        if (!cadastrado) return undefined;
        const tSaida = setTimeout(() => setSaindo(true), TEMPO_AVISO);
        const tLogin = setTimeout(() => navigate('/login'), TEMPO_AVISO + TEMPO_SAIDA); // navigate(-1) podia levar para fora do site
        return () => {
            clearTimeout(tSaida);
            clearTimeout(tLogin);
        };
    }, [cadastrado, navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (cadastrado) return;
        if (!termosAceitos) {
            setError("Você precisa aceitar os termos de uso para criar a conta.");
            return;
        }
        if (senha !== confirmarSenha) {
            setError("As senhas não coincidem.");
            return;
        }
        try {
            setLoading(true);
            setError('');
            const response = await fetch('http://localhost:3000/usuarios/cadastro', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nome, username, data_nascimento, email, senha }),
            });
            const data = await response.json();
            if (response.ok) {
                setCadastrado(true);
            } else {
                setError(data.mensagem);
            }
        } catch (error) {
            console.error(error);
            setError("Não foi possível conectar ao servidor.");
        } finally {
            setLoading(false);
        }
    };



    return (
        <div className={styles.page}>
            <FundoAnimado />

            {/* caixa flutuante de cadastro bem-sucedido */}
            {cadastrado && (
                <div
                    className={`${styles.toast} ${saindo ? styles.toastSaindo : ''}`}
                    style={{ '--tempo-aviso': `${TEMPO_AVISO}ms`, '--tempo-saida': `${TEMPO_SAIDA}ms` }}
                    role="status"
                    aria-live="polite"
                >
                    <div className={styles.toastBadge} aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <path className={styles.toastCheck} d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                    </div>

                    <div className={styles.toastTexto}>
                        <strong className={styles.toastTitulo}>Cadastro realizado com sucesso!</strong>
                        <span className={styles.toastSub}>Realize o login da sua nova conta...</span>
                    </div>

                    <span className={styles.toastBarra} aria-hidden="true" />
                </div>
            )}

            <form className={styles.card} onSubmit={handleSubmit}>
                <div className={styles.iconBadge}>🔧</div>
                <h1 className={styles.cardTitle}>Criar conta</h1>
                <p className={styles.cardSubtitle}>Preencha seus dados para começar</p>

                <div className={styles.grid}>
                    <div className={styles.field}>
                        <label className={styles.fieldLabel}>Nome</label>
                        <input type="text" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome" className={styles.input} />
                    </div>
                    <div className={styles.field}>
                        <label className={styles.fieldLabel}>Sobrenome</label>
                        <input type="text" placeholder="Seu sobrenome" className={styles.input} />
                    </div>
                    <div className={styles.field}>
                        <label className={styles.fieldLabel}>Username</label>
                        <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Nome de usuário" className={styles.input} />
                    </div>
                    <div className={styles.field}>
                        <label className={styles.fieldLabel}>Data de nascimento</label>
                        <input type="date" value={data_nascimento} onChange={(e) => setDataNascimento(e.target.value)} className={styles.input} />
                    </div>
                    <div className={styles.field}>
                        <label className={styles.fieldLabel}>Telefone</label>
                        <input type="tel" placeholder="(00) 00000-0000" className={styles.input} />
                    </div>
                    <div className={styles.field}>
                        <label className={styles.fieldLabel}>E-mail</label>
                        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seuemail@exemplo.com" className={styles.input} />
                    </div>
                    <div className={styles.field}>
                        <label className={styles.fieldLabel}>Senha</label>
                        <input type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="••••••••" className={styles.input} />
                    </div>
                    <div className={styles.field}>
                        <label className={styles.fieldLabel}>Confirme a senha</label>
                        <input type="password" autoComplete="new-password" value={confirmarSenha} onChange={(e) => setConfirmarSenha(e.target.value)} placeholder="••••••••" className={styles.input} />
                    </div>
                </div>

                {/* indicador de força da senha */}
                {forca && (
                    <div
                        className={`${styles.forca} ${forca.nivel === 'fraca' ? styles.forcaFraca : forca.nivel === 'media' ? styles.forcaMedia : styles.forcaForte}`}
                    >
                        <div className={styles.forcaBarras} aria-hidden="true">
                            {[1, 2, 3].map((n) => (
                                <span
                                    key={n}
                                    className={`${styles.forcaSeg} ${n <= forca.segmentos ? styles.forcaSegAceso : ''}`}
                                />
                            ))}
                        </div>
                        <p className={styles.forcaTexto} role="status" aria-live="polite">
                            <strong className={styles.forcaRotulo}>{forca.rotulo}</strong>
                            <span className={styles.forcaDica}>{forca.dica}</span>
                        </p>
                    </div>
                )}

                <div className={styles.termsRow}>
                    <input type="checkbox" className={styles.inputTerms} id="termos" checked={termosAceitos} onChange={(e) => setTermosAceitos(e.target.checked)} />
                    <label htmlFor="termos" className={styles.terms}>Li e aceito os termos de uso</label>
                </div>

                {error && <p className={styles.error}>{error}</p>}
                {loading && <p className={styles.loading}>Criando conta...</p>}

                <button type="submit" className={styles.confirmarButton} disabled={loading || cadastrado}>
                    {loading ? 'Criando conta...' : 'Confirmar'}
                </button>
                <button type="button" className={styles.cancelarButton} onClick={() => navigate(-1)} disabled={cadastrado}>
                    Cancelar
                </button>
            </form>
        </div>
    );
}
export default Cadastro;
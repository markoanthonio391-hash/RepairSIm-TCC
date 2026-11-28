-- =====================================================================
-- REPAIRSIM: banco COMPLETO e ATUALIZADO (já inclui as Fases A, B e C, os casos 3 a 7 e a tabela de conquistas da main)
-- Para os devs: apague o banco antigo (drop database repairsim2;), SELECIONE TUDO e EXECUTE. Não precisa de mais nenhuma migração.
-- Se preferir, descomente a linha abaixo para o próprio script apagar o banco antigo (CUIDADO: apaga todos os dados!).
-- =====================================================================
-- drop database if exists repairsim2;

create database repairsim2;

use repairsim2;

create table usuario (
    id_usuario int auto_increment primary key,
    nome varchar(100) not null,
    username varchar(40) not null unique,
    data_nascimento date not null,
    email varchar(100) not null unique,
    senha varchar(255) not null,
    criado_em timestamp not null default current_timestamp,
    professor boolean not null default false, -- true = promovido a professor ADM pelo dev (node scripts/promover_adm.js email)
    sessao_id varchar(36) null                -- sessão única dos alunos: identificador do último login
);

-- tabela dos desafios
-- id_instituicao e origem_problema: só os casos EXCLUSIVOS dos professores têm origem_problema preenchida
-- (casos padrão 1 a 8: origem_problema IS NULL). O servidor usa isso para separar os dois tipos.
-- ativo = interruptor do professor (só casos ativos entram no sorteio) | removido = o professor apagou o caso
-- pc_inicial / desliga_sozinho_segundos = comportamento do computador no começo do caso (ex.: caso 4 começa desligado
-- e, se o jogador ligar, desliga sozinho depois de 5 segundos por superaquecimento)
create table desafios (
    id_desafio int auto_increment primary key,
    titulo varchar(80) not null,
    cliente varchar(100) not null,
    descricao varchar(255) not null,
    problema_relatorio text not null,
    diagnostico_relatorio text not null,
    dica varchar(255),
    dificuldade enum('Facil', 'Medio', 'Dificil') not null,
    pontos_base int not null default 0,
    id_instituicao int null,
    criado_por int null,
    origem_problema enum('hardware', 'software') null,
    ativo boolean not null default true,
    removido boolean not null default false,
    pc_inicial enum('ligado', 'desligado') not null default 'ligado',
    desliga_sozinho_segundos tinyint unsigned null,
    mensagem_desliga_sozinho varchar(120) null, -- texto que aparece quando o computador desliga sozinho (cada caso tem o seu)

    constraint fk_desafios_criado_por
        foreign key (criado_por)
        references usuario(id_usuario)
        on delete set null,

    -- todo caso exclusivo precisa dizer se o problema é de hardware ou de software
    constraint ck_desafios_exclusivo_origem
        check (id_instituicao is null or origem_problema is not null)
);

-- tabela de todas as peças e ferramentas do jogo
create table itens (
    id_item int auto_increment primary key,
    nome varchar(80) not null,
    tipo enum('peca', 'ferramenta', 'software') not null,
    caminho_imagem varchar(255) not null
);

-- relaciona os desafios com os itens
-- ordem = a ETAPA em que o item é a resposta correta (Fácil = 1 etapa, Médio = 2, Difícil = 3)
create table desafio_itens (
    id_desafio_item int auto_increment primary key,
    id_desafio int not null,
    id_item int not null,
    ordem tinyint unsigned not null default 1,

    constraint fk_desafio_itens_desafio
        foreign key (id_desafio)
        references desafios(id_desafio)
        on delete cascade,

    constraint fk_desafio_itens_item
        foreign key (id_item)
        references itens(id_item)
);

-- guarda as imagens de monitores e gabinetes
create table imagens_pc (
	id_pc int auto_increment primary key,
	nome varchar(80) not null,
	caminho_imagem varchar(255) not null
);

-- relaciona o desafio e suas imagens de pcs
-- funcao diz para que a imagem serve: monitor_ligado, monitor_desligado, gabinete_ligado, gabinete_desligado, gabinete_limpo,
-- *_defeito (gabinete aberto mostrando o defeito), monitor_problema (monitor mostrando o problema de software) e
-- monitor_etapa_N / gabinete_etapa_N (o que aparece enquanto o jogador está na etapa N)
create table desafio_imagens_pc (
	id_desafio_imagem int auto_increment primary key,
    id_desafio int not null,
	id_pc int not null,
    funcao varchar(60) not null,

    foreign key (id_desafio)
        references desafios(id_desafio)
        on delete cascade,

    foreign key (id_pc)
        references imagens_pc(id_pc),

	-- impede que o mesmo desafio tenha duas imagens com a mesma função
	constraint uq_desafio_funcao unique (id_desafio, funcao)
);

-- relatório preenchido pelo jogador
create table relatorio (
    id_relatorio int auto_increment primary key,
    id_usuario int not null,
    id_desafio int not null,
    relatorio_correto boolean not null default false,

    constraint fk_relatorio_usuario
    foreign key (id_usuario)
    references usuario(id_usuario),

	constraint fk_relatorio_desafio
    foreign key (id_desafio)
    references desafios(id_desafio)
);

-- tabela para amazenar o tanto de itens escolhido em um relatorio
create table relatorio_itens (
    id_relatorio_item int auto_increment primary key,
    id_relatorio int not null,
    id_item int not null,
    correto boolean not null default false,

    constraint fk_relatorio_itens_relatorio
        foreign key (id_relatorio)
        references relatorio(id_relatorio)
        on delete cascade,

    constraint fk_relatorio_itens_item
        foreign key (id_item)
        references itens(id_item)
);

-- resultado final do jogador
-- estrelas = nota de 0 a 5 calculada pelo servidor (regras na tabela regra_estrelas)
create table resultado (
	id_resultado int auto_increment primary key,
	id_usuario int not null,
    dificuldade enum('Facil', 'Medio', 'Dificil') not null,
    quantidade_casos int(2) not null,
    erros_desafio int not null default 0,
    erros_relatorio int not null default 0,
    pontos int not null default 0,
    tempo_segundos int not null default 0,
    data_finalizacao datetime not null default current_timestamp,
    estrelas tinyint unsigned null,

    constraint fk_resultado_usuario
        foreign key (id_usuario)
        references usuario(id_usuario)
);

-- =====================================================================
-- INSTITUIÇÕES, DOMÍNIOS DE E-MAIL, SALAS DE PROVA E PARTIDAS
-- (antes eram "migrações"; agora já fazem parte da criação do banco)
-- =====================================================================

-- 1) instituições (o "plano institucional")
-- LEGADO: desde a Fase B o acesso aos casos exclusivos vem do e-mail (dominio_institucional) + código da sala.
-- Estas duas tabelas (instituicao e usuario_instituicao) não são mais usadas pelo servidor; ficam só porque desafios.id_instituicao aponta para cá.
create table instituicao (
    id_instituicao int auto_increment primary key,
    nome varchar(120) not null,
    codigo_convite varchar(20) not null unique, -- código que o aluno digitava para entrar na instituição (não é mais usado)
    ativa boolean not null default true,        -- false = plano suspenso
    criado_em timestamp not null default current_timestamp
);

-- liga os desafios (coluna id_instituicao) às instituições. Fica aqui porque a tabela instituicao só existe a partir daqui
alter table desafios
    add constraint fk_desafios_instituicao
        foreign key (id_instituicao)
        references instituicao(id_instituicao);

-- Acelera buscas (WHERE), agrupamentos (GROUP BY) e junções (JOIN) filtradas pelo ID da instituição
create index idx_desafios_instituicao on desafios(id_instituicao, ativo);

-- 2) vínculo usuário <-> instituição + papel (LEGADO, não é mais usado pelo servidor)
-- id_usuario é a chave primária => cada usuário pertence a NO MÁXIMO uma instituição
create table usuario_instituicao (
    id_usuario int primary key,
    id_instituicao int not null,
    papel enum('aluno', 'admin') not null default 'aluno',
    vinculado_em timestamp not null default current_timestamp,

    constraint fk_usuario_instituicao_usuario
        foreign key (id_usuario)
        references usuario(id_usuario)
        on delete cascade,

    constraint fk_usuario_instituicao_instituicao
        foreign key (id_instituicao)
        references instituicao(id_instituicao)
);

-- 3) Domínios de e-mail que dão direito a participar. Para trocar ou acrescentar um domínio, basta um INSERT/UPDATE aqui
--    (não precisa mexer no código). Só o texto DEPOIS do último "@" é comparado, e tem que ser IGUAL.
create table dominio_institucional (
    id_dominio int auto_increment primary key,
    dominio varchar(100) not null unique,
    papel enum('aluno', 'professor') not null
);

insert into dominio_institucional (dominio, papel) values
('aluno.cps.sp.gov.br', 'aluno'),
('professor.cps.sp.gov.br', 'professor');

-- 4) sala de prova: o código de 6 dígitos que o professor gera. Vale por um tempo e depois expira.
create table sala (
    id_sala int auto_increment primary key,
    id_professor int not null,
    codigo char(6) not null,
    criada_em datetime not null default current_timestamp,
    expira_em datetime not null,
    cancelada boolean not null default false,

    index idx_sala_codigo (codigo),

    constraint fk_sala_professor
        foreign key (id_professor) references usuario(id_usuario)
        on delete cascade
);

-- 5) em qual sala o aluno está agora (uma por aluno). Sai sozinho ao digitar outro código ou ao clicar em sair.
create table aluno_sala (
    id_usuario int primary key,
    id_sala int not null,
    entrou_em datetime not null default current_timestamp,

    constraint fk_aluno_sala_usuario
        foreign key (id_usuario) references usuario(id_usuario)
        on delete cascade,

    constraint fk_aluno_sala_sala
        foreign key (id_sala) references sala(id_sala)
        on delete cascade
);

-- 6) partida do aluno numa sala (guardada no servidor: é daqui que saem as notas da tela do professor)
create table partida_sala (
    id_partida int auto_increment primary key,
    id_usuario int not null,
    id_sala int not null,
    id_professor int not null,
    status enum('em_andamento', 'finalizada', 'interrompida') not null default 'em_andamento',
    motivo_interrupcao varchar(30) null,
    iniciada_em datetime not null default current_timestamp,
    finalizada_em datetime null,
    pontos int not null default 0,
    erros int not null default 0,
    casos_total int not null,
    casos_concluidos int not null default 0,
    estrelas tinyint unsigned null,
    erros_relatorio int not null default 0,

    index idx_partida_usuario_status (id_usuario, status),
    index idx_partida_professor (id_professor),

    constraint fk_partida_usuario
        foreign key (id_usuario) references usuario(id_usuario)
        on delete cascade,

    constraint fk_partida_sala_sala
        foreign key (id_sala) references sala(id_sala)
        on delete cascade,

    constraint fk_partida_professor
        foreign key (id_professor) references usuario(id_usuario)
        on delete cascade
);

-- 7) os casos sorteados para aquela partida, na ordem, com o desempenho em cada um
create table partida_caso (
    id_partida int not null,
    ordem int not null,
    id_desafio int not null,
    concluido boolean not null default false,
    erros int not null default 0,
    pontos int not null default 0,
    relatorio_correto boolean null,
    erros_relatorio int not null default 0,

    primary key (id_partida, ordem),
    unique key uq_partida_desafio (id_partida, id_desafio),

    constraint fk_partida_caso_partida
        foreign key (id_partida) references partida_sala(id_partida)
        on delete cascade,

    constraint fk_partida_caso_desafio
        foreign key (id_desafio) references desafios(id_desafio)
);

-- 8) REGRAS DAS ESTRELAS. A nota é calculada pelo SERVIDOR com base nos ERROS POR CASO CONCLUÍDO:
--    a linha (Facil, 4, 1) significa: no Fácil, quem errou no máximo 1 vez por caso ganha 4 estrelas (se não alcançar as 5).
--    Progressão: Fácil de 1 em 1 (0,1,2,3,4) | Médio de 2 em 2 (0,2,4,6,8) | Difícil de 3 em 3 (0,3,6,9,12).
--    Mais erros que o limite da 1ª estrela = 0 estrelas. Para mudar a dificuldade da nota, basta dar UPDATE aqui (sem mexer no código).
--    Os casos exclusivos dos professores usam as regras do Fácil.
create table regra_estrelas (
    dificuldade enum('Facil', 'Medio', 'Dificil') not null,
    estrelas tinyint unsigned not null,
    max_erros_por_caso decimal(4, 1) not null,

    primary key (dificuldade, estrelas)
);

insert into regra_estrelas (dificuldade, estrelas, max_erros_por_caso) values
('Facil', 5, 0), ('Facil', 4, 1), ('Facil', 3, 2), ('Facil', 2, 3), ('Facil', 1, 4),
('Medio', 5, 0), ('Medio', 4, 2), ('Medio', 3, 4), ('Medio', 2, 6), ('Medio', 1, 8),
('Dificil', 5, 0), ('Dificil', 4, 3), ('Dificil', 3, 6), ('Dificil', 2, 9), ('Dificil', 1, 12);

-- 9) CONQUISTAS dos jogadores (tela de Conquistas, feita na branch main pelo Diego)
--    cada linha = uma conquista desbloqueada por um usuário. O par (usuario, conquista) é único: não duplica ao ganhar de novo.
--    ATENÇÃO: o código atual do front/back da main grava sempre para o usuário de id 1 (id de teste). Em um banco novo o id 1 é o
--    PRIMEIRO usuário cadastrado, então cadastre uma conta antes de testar as conquistas (senão dá erro de chave estrangeira).
create table if not exists conquistas_usuario (
    id_conquista int auto_increment primary key,
    id_usuario int not null,
    codigo_conquista varchar(50) not null,
    titulo varchar(100) not null,
    data_conquista datetime not null default current_timestamp,

    constraint fk_conquistas_usuario
        foreign key (id_usuario)
        references usuario(id_usuario)
        on delete cascade,

    constraint uq_usuario_conquista unique (id_usuario, codigo_conquista)
);

-- =====================================================================
-- COMO CRIAR UM PROFESSOR ADM (o dev dá o acesso)
-- 1) a pessoa se cadastra pela tela normal do jogo com e-mail @professor.cps.sp.gov.br
-- 2) na pasta RepairSimBackend rode:  node scripts/promover_adm.js email@professor.cps.sp.gov.br
-- (alunos usam e-mail @aluno.cps.sp.gov.br e entram na sala com o código gerado pelo professor)
-- =====================================================================

-- instituição de exemplo (LEGADO: o servidor não usa mais, só mantém a coluna desafios.id_instituicao válida)
insert into instituicao (nome, codigo_convite) values
('Etec de Embu', '241');
-- (o antigo vínculo "usuario_instituicao 1 = admin" foi removido: em um banco novo ainda não existe o usuário 1,
--  e o ADM agora é definido pelo e-mail de professor + script promover_adm)

-- inserts de ferramentas
insert into itens (nome, tipo, caminho_imagem) values
('Pasta termica','ferramenta','/imagens/itens/pasta_termica.jpeg'),
('Chave de Fenda', 'ferramenta', '/imagens/itens/chave_philips.jpeg'),
('Pincel', 'ferramenta', '/imagens/itens/pincel.jpeg'),
('Multimetro', 'ferramenta', '/imagens/itens/multimetro.webp');


-- insert de pecas
insert into itens (nome, tipo, caminho_imagem) values -- cabo sata duplicado, arrumar
('Cabo SATA', 'peca', '/imagens/pecas/cabo_sata.jpeg'),
('Cabo de fonte', 'peca', '/imagens/pecas/cabo_de_fonte.jpeg'),
('Cooler', 'peca', '/imagens/pecas/cooler.png'),
('CPU', 'peca', '/imagens/pecas/cpu.jpeg'),
('Drive de DVD', 'peca', '/imagens/pecas/drive_de_dvd_interno.jpg'),
('Fonte', 'peca', '/imagens/pecas/fonte.jpeg'),
('HD', 'peca', '/imagens/pecas/hd.jpeg'),
('Memória ram', 'peca', '/imagens/pecas/memoria_ram.webp'),
('Placa de vídeo', 'peca', '/imagens/pecas/placa_de_video.jpeg'),
('Placa mãe', 'peca', '/imagens/pecas/placa_mae.jpeg'),
('SSD', 'peca', '/imagens/pecas/ssd.jpeg');

-- insert de software
insert into itens (nome, tipo, caminho_imagem) values
('Antivirus', 'software', '/imagens/softwares/antivirus.png'),
('Backup', 'software', '/imagens/softwares/backup.webp'),
('Libera espaço', 'software', '/imagens/softwares/liberar_espaco.png'),
('Saúde HD', 'software', '/imagens/softwares/saude_hd.png');

-- insert de desafios
-- Dificuldades: Fácil = 1 etapa (casos 1, 2, 3 e 7) | Médio = 2 etapas (casos 4, 5 e 6) | Difícil = 3 etapas (caso 8)
-- pc_inicial / desliga_sozinho_segundos / mensagem_desliga_sozinho: só os casos 4 e 5 mudam o padrão
--   caso 4: começa desligado e, se ligar, desliga sozinho em 5 s (superaquecimento)
--   caso 5: começa desligado e, se ligar, as luzes acendem por 1 s e ele desliga (fonte queimada); o monitor nem chega a acender
-- descricao = o que o CLIENTE diz. No jogo o ajudante repete: "Nosso cliente X disse: ..."
-- (o texto da descricao não deve passar de 255 caracteres)
insert into desafios (
    titulo,
    cliente,
    descricao,
    problema_relatorio,
    diagnostico_relatorio,
    dica,
    dificuldade,
    pontos_base,
    pc_inicial,
    desliga_sozinho_segundos,
    mensagem_desliga_sozinho) values
(	'Caso 01', -- deve mudar o nome de todos para caso e seu número
    'João da Silva',
    'Já faz tempo que o meu computador esquenta até para abrir uma página da internet. As ventoinhas fazem um barulhão e, de vez em quando, o sistema trava de vez. Nunca fiz uma limpeza nele.',
    'Computador lento, mesmo ao abrir programas simples.',
    'Foi encontrada grande quantidade de poeira em todo o gabinete.',
    'Abra o gabinete e faça uma limpeza geral.',
    'Facil',
    100,
    'ligado',
    null,
    null),
(	'Caso 02',
    'Maria Oliveira',
    'Apertei o botão de ligar e as luzes acendem, as ventoinhas giram, mas a tela do monitor continua preta, sem imagem nenhuma. Ontem meu primo mexeu lá dentro para dar uma olhada e, depois disso, ficou assim.',
    'O computador liga, mas a tela permanece preta.',
    'Foi identificado mau encaixe no módulo de memória RAM.',
    'Verifique o encaixe e limpe os contatos das memórias.',
    'Facil',
    100,
    'ligado',
    null,
    null),
(	'Caso 03', -- cabo SATA DANIFICADO (antes era "solto")
    'Carlos Santos',
    'O computador liga normal, mas em vez de abrir o Windows aparece uma mensagem dizendo que não encontrou o sistema. Ontem estava tudo bem. Só desconfio do meu gato, que vive dormindo atrás do gabinete.',
    'O computador liga, mas não consegue encontrar o sistema operacional.',
    'Foi identificado um cabo SATA danificado no dispositivo de armazenamento.',
    'Verifique o estado dos cabos do HD/SSD e troque o que estiver danificado.',
    'Facil',
    100,
    'ligado',
    null,
    null),
(	'Caso 04', -- superaquecimento: MÉDIO com 2 etapas (Chave de Fenda -> Pasta térmica); o PC começa desligado
    'Ana Souza',
    'Meu computador desliga sozinho depois de uns minutinhos e está esquentando demais. Agora, se eu ligo de novo, ele nem aguenta uns segundos antes de apagar. Isso começou faz alguns dias.',
    'O computador apresenta superaquecimento e desliga sozinho.',
    'Foi identificada pasta térmica ressecada no processador.',
    'O computador esquenta e desliga sozinho. Abra o cooler com a ferramenta certa, veja o estado da pasta térmica e faça a troca.',
    'Medio',
    200,
    'desligado',
    5,
    'O computador superaqueceu e desligou sozinho.'),
(	'Caso 05', -- fonte queimada: MÉDIO (Multímetro -> Fonte); o PC começa desligado e, se ligado, desliga em 1 s
    'Pedro Almeida',
    'Ontem estava tudo normal e hoje o computador simplesmente não liga. Aperto o botão, as luzes piscam por um segundinho e apagam. O monitor nem chega a acender. Não sei mais o que fazer!',
    'O computador não apresenta nenhum sinal ao pressionar o botão de ligar.',
    'Foi identificado defeito na fonte de alimentação.',
    'Verifique a fonte de alimentação e faça a substituição se necessário.',
    'Medio',
    200,
    'desligado',
    1,
    'O computador não deu sinal: as luzes acenderam por um segundo e ele desligou.'),
(	'Caso 06', -- HD cheio: MÉDIO com 2 etapas de software (Saúde HD -> Libera espaço)
    'Lucas Ferreira',
    'O meu computador ficou lentíssimo. Para abrir qualquer programa tenho que esperar uns cinco minutos. Eu guardo tudo nele: fotos, vídeos e jogos. Será que isso pesa?',
    'O computador apresenta lentidão e demora para abrir programas.',
    'Foi identificado armazenamento insuficiente no SSD.',
    'Verifique a saúde do disco e, depois, libere espaço com as ferramentas de software.',
    'Medio',
    200,
    'ligado',
    null,
    null),
(	'Caso 07', -- antivírus: só tem UMA ação, então é FÁCIL
    'Juliana Costa',
    'Do nada começaram a aparecer propagandas em tudo quanto é canto e uns programas estranhos que eu nunca instalei. Baixei uns jogos de graça outro dia. Será que veio alguma coisa junto?',
    'O computador apresenta propagandas excessivas e programas desconhecidos.',
    'Foi identificada uma possível infecção por malware.',
    'Faça uma varredura no sistema em busca de ameaças digitais.',
    'Facil',
    100,
    'ligado',
    null,
    null),
(	'Caso 08',
    'Rafael Martins',
    'Alguns documentos importantes do trabalho pararam de abrir e dão erro. E o computador anda fazendo uns estalinhos estranhos. O pior é que não tenho cópia de nada. Preciso recuperar isso rápido!',
    'O usuário está perdendo acesso a documentos importantes.',
    'Foram identificados possíveis setores danificados no HD.',
    'Verifique a saúde do disco e faça o backup o quanto antes.',
    'Dificil',
    300,
    'ligado',
    null,
    null);

-- insert de monitores e gabinetes
insert into imagens_pc (nome, caminho_imagem) values
('Monitor desligado', '/imagens/monitores/monitor_desligado_1.png'), -- id 1
('Monitor ligado', '/imagens/monitores/monitor_ligado_1.png'), -- id 2
('Gabinete ligado', '/imagens/gabinetes/gabinete_preto_ligado_1.png'), -- id 3
('Gabinete desligado', '/imagens/gabinetes/gabinete_preto_desligado_1.png'), -- id 4
('Gabinete de lado', '/imagens/gabinetes/gabinete_de_lado.png'), -- id 5
('Gabinete empoeirado de lado', '/imagens/gabinetes/gabinete_emporado_de_lado.png'); -- id 6

-- caso 8
insert into imagens_pc (nome, caminho_imagem) values
('Gabinete fazendo backup em HD', '/imagens/gabinetes/gabinete_backup_hd.png'), -- id 7
('Monitor com erro de HD', '/imagens/monitores/monitor_erro_hd.png'), -- id 8
('Monitor com informações do HD', '/imagens/monitores/monitor_saude_hd.png'), -- id 9
('Monitor com Backup em 0%', '/imagens/monitores/monitor_backup_0.png'), -- id 10
('Monitor com Backup em 25%', '/imagens/monitores/monitor_backup_25.png'), -- id 11
('Monitor com Backup em 50%', '/imagens/monitores/monitor_backup_50.png'), -- id 12
('Monitor com Backup em 75%', '/imagens/monitores/monitor_backup_75.png'), -- id 13
('Monitor com Backup em 100%', '/imagens/monitores/monitor_backup_100.png'); -- id 14

-- caso 2 e 5
insert into imagens_pc (nome, caminho_imagem) values
('Gabinete RAM Defeito', '/imagens/gabinetes/gabinete_ram.png'), -- id 15
('Gabinete Fonte Defeito', '/imagens/gabinetes/gabinete_fonte.png'); -- id 16

-- casos 3, 4, 5, 6 e 7
insert into imagens_pc (nome, caminho_imagem) values
('Gabinete com cabo SATA danificado',   '/imagens/gabinetes/gabinete_com_cabo_sata_danificado.png'), -- id 17
('Monitor sem sistema',                 '/imagens/monitores/monitor_sem_sistema.png'), -- id 18
('Gabinete com processador quente',     '/imagens/gabinetes/gabinete_processador_quente.png'), -- id 19
('Gabinete com processador ressecado',  '/imagens/gabinetes/gabinete_processador_ressecado.png'), -- id 20
('Gabinete com faíscas (aviso)',        '/imagens/gabinetes/gabinete_faiscas_visuais.png'), -- id 21
('Monitor com HD cheio',                '/imagens/monitores/monitor_saude_hd_cheio.png'), -- id 22
('Monitor com vírus',                   '/imagens/monitores/monitor_virus.png'); -- id 23

-- insert de desafio com as imagens de pc
insert into desafio_imagens_pc (id_desafio,id_pc,funcao) values
(1, 1, 'monitor_desligado'), -- monitor desligado
(1, 2, 'monitor_ligado'), -- monitor ligado
(1, 3, 'gabinete_ligado'), -- gabinete ligado
(1, 4, 'gabinete_desligado'), -- gabinete desligado
(1, 5, 'gabinete_limpo'), -- gabinete de lado
(1, 6,'gabinete_empoeirado'); -- gabinete empoeirado

-- caso 8
insert into desafio_imagens_pc (id_desafio,id_pc,funcao) values
(8, 1, 'monitor_desligado'),
(8, 2, 'monitor_ligado'),
(8, 3, 'gabinete_ligado'),
(8, 4, 'gabinete_desligado'),
(8, 5, 'gabinete_aberto_hd'),
(8, 7, 'gabinete_backup'),
(8, 8, 'monitor_erro_hd'),
(8, 9, 'monitor_saude_hd'),
(8, 10, 'monitor_backup_0%'),
(8, 11, 'monitor_backup_25%'),
(8, 12, 'monitor_backup_50%'),
(8, 13, 'monitor_backup_75%'),
(8, 14, 'monitor_backup_100%');

-- insert de imagens genericas nos outros casos (2 a 7)
insert into desafio_imagens_pc (id_desafio,id_pc,funcao) values
(2, 2, 'monitor_ligado'),
(2, 1, 'monitor_desligado'),
(2, 3, 'gabinete_ligado'),
(2, 4, 'gabinete_desligado'),
(3, 2, 'monitor_ligado'),
(3, 1, 'monitor_desligado'),
(3, 3, 'gabinete_ligado'),
(3, 4, 'gabinete_desligado'),
(4, 2, 'monitor_ligado'),
(4, 1, 'monitor_desligado'),
(4, 3, 'gabinete_ligado'),
(4, 4, 'gabinete_desligado'),
(5, 2, 'monitor_ligado'),
(5, 1, 'monitor_desligado'),
(5, 3, 'gabinete_ligado'),
(5, 4, 'gabinete_desligado'),
(6, 2, 'monitor_ligado'),
(6, 1, 'monitor_desligado'),
(6, 3, 'gabinete_ligado'),
(6, 4, 'gabinete_desligado'),
(7, 2, 'monitor_ligado'),
(7, 1, 'monitor_desligado'),
(7, 3, 'gabinete_ligado'),
(7, 4, 'gabinete_desligado');

-- associação das imagens de RAM e fonte (caso 2 e 5)
insert into desafio_imagens_pc (id_desafio,id_pc,funcao) values
(2, 15, 'gabinete_ram_defeito'),
(5, 16, 'gabinete_fonte_defeito');

-- o gabinete limpo se refere ao gabinete normal nesse caso
insert into desafio_imagens_pc (id_desafio, id_pc, funcao) values
(2, 5, 'gabinete_limpo'),
(5, 5, 'gabinete_limpo');

-- o gabinete limpo é a imagem a imagem padrao do gabinete normal
-- (casos 6 e 7 são de software, mas o jogador pode desligar o PC e abrir o gabinete: sem esta imagem a visão de lado não aparecia)
insert into desafio_imagens_pc (id_desafio, id_pc, funcao) values
(3, 5, 'gabinete_limpo'),
(4, 5, 'gabinete_limpo'),
(6, 5, 'gabinete_limpo'),
(7, 5, 'gabinete_limpo');

-- casos 3, 4, 5, 6 e 7
-- LIGA CADA IMAGEM AO SEU CASO (a coluna "funcao" diz para que a imagem serve)
--    *_defeito / monitor_problema = imagem do problema (como já era)
--    monitor_etapa_N / gabinete_etapa_N = o que aparece enquanto o jogador está na etapa N
insert into desafio_imagens_pc (id_desafio, id_pc, funcao) values
(3, 17, 'gabinete_cabo_sata_defeito'), -- caso 3: gabinete aberto mostra o cabo SATA danificado
(3, 18, 'monitor_problema'),           -- caso 3: monitor mostra "sistema não encontrado"
(4, 19, 'gabinete_etapa_1'),           -- caso 4, etapa 1: cooler/processador esquentando
(4, 20, 'gabinete_etapa_2'),           -- caso 4, etapa 2 (depois da chave de fenda): pasta térmica ressecada
(5, 21, 'gabinete_etapa_1'),           -- caso 5, etapa 1: aviso de faíscas (incentiva usar o multímetro)
(5, 16, 'gabinete_etapa_2'),           -- caso 5, etapa 2 (depois do multímetro): fonte queimada
(6, 22, 'monitor_etapa_2'),            -- caso 6, etapa 2 (depois da Saúde HD): aviso de HD cheio
(7, 23, 'monitor_problema');           -- caso 7: monitor mostra o vírus

-- casos 2 e 5: o monitor fica PRETO mesmo com o PC ligado (usa a imagem do monitor desligado, id 1, como "monitor_problema").
-- Quando o caso é resolvido, o jogo volta para o monitor normal (monitor_ligado).
insert into desafio_imagens_pc (id_desafio, id_pc, funcao) values
(2, 1, 'monitor_problema'), -- caso 2: as luzes acendem, mas a tela continua preta
(5, 1, 'monitor_problema'); -- caso 5: nem a tela chega a acender


-- insert das respostas (ordem = etapa)
insert into desafio_itens (id_desafio,id_item, ordem) values
(1, 3, 1); -- pincel é a resposta correta para o caso 1

-- insert de respostas
insert into desafio_itens (id_desafio, id_item, ordem) values
(2, 12, 1), -- memoria ram é a resposta para o caso 2
(3, 5, 1), -- cabo sata é a resposta para o caso 3
(4, 2, 1), -- chave de fenda é a primeira ação do caso 4 (abrir o cooler)
(4, 1, 2), -- pasta termica é a segunda ação (resposta final) do caso 4
(5, 4, 1), -- primeira ação do caso da fonte deve ser o multimetro (caso 5), pois ele deve ter duas ações por estar no médio
(5, 10, 2), -- fonte é a resposta final do caso 5
(6, 19, 1), -- verificar a saude do HD é a primeira ação do caso 6
(6, 18, 2), -- libera espaço é a resposta final do caso 6
(7, 16, 1), -- antivirus é a resposta do caso 7
(8, 19, 1), -- verificar a saude do HD faz parte da resposta do caso 8
(8, 17, 2), -- backup faz parte da resposta do caso 8
(8, 11, 3); -- trocar o HD faz parte da resposta do caso 8

-- view de conferência das etapas (Facil = 1, Medio = 2, Dificil = 3). Casos com etapas_validas = 0 não são sorteados pelo jogo
create or replace view vw_desafios_etapas as
select
    d.id_desafio,
    d.titulo,
    d.dificuldade,
    count(di.id_desafio_item) as total_etapas,
    count(distinct di.ordem) as ordens_distintas,
    coalesce(min(di.ordem), 0) as primeira_ordem,
    coalesce(max(di.ordem), 0) as ultima_ordem,
    case
        when count(di.id_desafio_item) = (case d.dificuldade when 'Facil' then 1 when 'Medio' then 2 else 3 end)
         and count(distinct di.ordem) = count(di.id_desafio_item)
         and min(di.ordem) = 1
         and max(di.ordem) = (case d.dificuldade when 'Facil' then 1 when 'Medio' then 2 else 3 end)
        then 1 else 0
    end as etapas_validas
from desafios d
left join desafio_itens di on di.id_desafio = d.id_desafio
group by d.id_desafio, d.titulo, d.dificuldade;

-- CONFERÊNCIA FINAL: todos os casos devem ter etapas_validas = 1
-- Esperado: Facil = casos 1, 2, 3 e 7 | Medio = casos 4, 5 e 6 | Dificil = caso 8
select * from vw_desafios_etapas order by id_desafio;

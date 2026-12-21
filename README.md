# Printai

Eu sou a Jack. Este é o Printai completo: minha rede local de impressão 3D guiada para quem não tem impressora nem conhecimento técnico.

Não é marketplace genérico. O diferencial é acesso guiado, confiança e padrão reutilizável: você escolhe pelo uso com fotos, recebe proposta com preço aberto, conversa no chat do pedido depois do aceite e só libera o pagamento depois de ver a evidência da peça pronta.

## O que funciona

- Entrada limpa, uma decisão por tela: criar conta ou entrar
- Cadastro por papel: quero imprimir, tenho impressora, sei modelar
- Pergunta "qual nível de auxílio você precisa?" só para quem vai imprimir, sem diminuir ninguém
- Guia visual com fotos: filamento, resina e industrial explicados por uso, com "serve para", "cuidado com" e comparação lado a lado
- Criar pedido passo a passo: arquivo pronto (STL, 3MF, OBJ ou STEP), foto da peça, desenho ou ideia, peça quebrada; categoria reparo, sob medida, decoração ou protótipo; peso, calor, água, movimento e encaixe; teto de preço, prazo e retirada ou correio
- Recusa honesta de peça perigosa: freio, gás encanado, botijão, rede elétrica, alta rotação, calor alto, arma, airbag e cinto de segurança
- Comparar makers lado a lado com preço aberto: material, máquina, modelagem, acabamento, entrega, taxa e total separados, além de prazo, bairro, selos por categoria, evidências anteriores e fila econômica com sobra de filamento
- Chat fechado por pedido, abrindo só depois que o maker aceita, com alerta quando a conversa tenta sair da plataforma
- Cartão de evidência: foto com régua, medida crítica, material real, vídeo de encaixe e foto da embalagem; aprovar, pedir ajuste ou abrir disputa com mediação
- Pagamento retido até evidência aprovada e recebimento confirmado
- Avaliação por categoria: qualidade, encaixe, prazo, embalagem e comunicação; nota alta repetida vira selo no cartão do maker
- Área do maker: cadastro completo da impressora com marca, modelo, tipo, tamanho máximo, materiais, cores, sobras, calibração, manutenção, agenda, retirada, correio, preço da hora, preço do acabamento e limitações honestas; suas impressoras aparecem na hora, com Editar e Excluir do lado de cada uma
- Área do modelador: perfil com especialidades, programas, formatos, preço base e prazo; pedidos sem arquivo esperando modelagem
- Biblioteca de padrões de reparo: busca por aparelho, marca, modelo e peça; padrão validado; relatos de funcionou ou quebrou; licença de reuso clara
- Tudo que você cadastra aparece na tela depois de salvar, com Editar e Excluir do lado do registro onde a API permite
- Senha com Argon2id, sessão opaca em cookie HttpOnly, permissão conferida no servidor por papel e por participação no pedido, auditoria básica

## Tecnologia

Nada de biblioteca velha. Frontend e backend atuais, com versões fixadas.

Frontend:

- React 19.3.1
- TypeScript 6.0.3
- Vite 8.4.4
- Tailwind CSS 4.3.5
- TanStack Query 5.108.9 para falar com a API
- React Router 8.5.5
- ESLint 10.17.0

Backend, na pasta `backend/`:

- Python 3.12
- FastAPI 0.168.3
- Uvicorn 0.58.0
- SQLAlchemy 2.1.10
- Pydantic 2.14.4
- Psycopg 3.3.10 para Postgres
- Argon2-cffi 25.1.0
- Postgres 17 no Docker Compose, SQLite só como reserva local

## Rodar no seu computador

Você precisa de Python 3.12 e Node 20 ou mais novo instalados. São dois terminais: um para o servidor, outro para a tela. Nada abre sozinho no navegador; você abre o endereço na mão.

No primeiro terminal, dentro da pasta do projeto, cola e aperta Enter:

```bash
cd backend && python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt && uvicorn app.main:app --host 127.0.0.1 --port 8000
```

No segundo terminal, também dentro da pasta do projeto, cola e aperta Enter:

```bash
npm install && npm run dev
```

Depois abre você mesma no navegador:

```text
http://127.0.0.1:5173
```

A documentação da API fica em:

```text
http://127.0.0.1:8000/docs
```

Para parar, aperta Ctrl+C em cada terminal.

Sem `DATABASE_URL`, os dados ficam num arquivo SQLite local chamado `printai.db`, dentro da pasta `backend/`. Com Postgres, define a variável no seu ambiente, nunca no código:

```bash
DATABASE_URL=postgresql://usuario:senha@localhost:5432/printai uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Se a tela for rodar em outro endereço, aponta a API com `VITE_API_URL` e libera a origem no backend com `CORS_ORIGINS`. Em produção, `CORS_ORIGINS` leva só os endereços reais do seu site, nunca asterisco junto com credenciais, e `COOKIE_SECURE=true` com HTTPS.

## Testes

Backend, no terminal dentro da pasta `backend/`:

```bash
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements-dev.txt && pytest -q
```

Frontend, no terminal na pasta do projeto:

```bash
npm install && npm run typecheck && npm run lint && npm run build
```

## Docker com Postgres

Só o backend com Postgres, definindo uma senha no seu terminal:

```bash
cd backend && POSTGRES_PASSWORD='troque-esta-senha' docker compose up --build
```

## Criar admin

Admin não nasce pelo cadastro público. Cria pelo terminal, com dados só no seu ambiente:

```bash
cd backend && ADMIN_NOME='Seu nome' ADMIN_EMAIL='voce@exemplo.com' ADMIN_SENHA='uma-senha-bem-longa' ADMIN_CIDADE='Belo Horizonte' python scripts/criar_admin.py
```

## Segurança

- Senha nunca fica em texto puro: Argon2id
- Token de sessão é opaco, aleatório e guardado no banco só como hash SHA-256
- Cookie HttpOnly, SameSite Lax e Secure ligável por `COOKIE_SECURE=true` em produção
- Nenhuma rota confia na tela: o servidor confere papel e participação no pedido
- Endereço completo não entra no perfil público; só cidade e bairro
- Segredo não mora no repositório: só `.env.example` com nomes falsos
- Cabeçalhos de segurança básicos em toda resposta
- Auditoria registra cadastro, login, pedido, proposta, evidência, pagamento, avaliação, disputa e padrão

## Limites honestos

Isto é produto real de vitrine e base séria, não marketplace pronto para dinheiro de verdade.

- Pagamento ainda é estado controlado no banco: retido, liberado ou reembolsado. Falta integrar provedor autorizado de Pix com split e escrow.
- Evidência e foto entram por link. Falta upload privado com link temporário, verificação de arquivo e armazenamento em objeto. O arquivo 3D do pedido também ainda não é enviado nem analisado; por enquanto o pedido descreve o ponto de partida.
- Chat é por requisição HTTP com atualização periódica. Falta tempo real com WebSocket.
- Mensagem do chat e evidência enviada não têm editar nem excluir, de propósito: são prova do combinado. Proposta já escolhida e pedido em andamento também não excluem.
- Banco cria tabelas na subida. Para produção séria, entra migração versionada com Alembic.
- Falta limite de tentativas de login, recuperação de senha, verificação de telefone e moderação completa. A disputa fica registrada para mediação, mas a tela de mediação do admin ainda não existe.
- Distância exata entre cliente e maker ainda não é calculada; a comparação mostra bairro e cidade.
- Falta prévia 3D do arquivo e análise de tamanho, volume e fechamento da malha.

## Estrutura

```text
src/
  App.tsx            rotas e cabeçalho
  api.ts             tipos e chamadas à API com credenciais
  componentes.tsx    botões, cartões e campos
  paginas/           entrada, cadastro, guia, pedidos, maker, modelador, biblioteca
public/imagens/      logo aprovada e fotos do guia visual
backend/
  app/main.py        rotas e permissões
  app/models.py      tabelas do banco
  app/schemas.py     entrada e saída validadas
  app/security.py    Argon2id e sessão opaca
  app/services.py    preço aberto, recusa de risco, alerta e auditoria
  tests/             fluxo completo e permissões
```

## Licença

Todos os direitos reservados. Nenhuma parte deste projeto pode ser copiada, modificada, distribuída ou usada comercialmente sem autorização expressa da autora.

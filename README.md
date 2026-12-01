Markdown
# API de Cadastro de Clientes e Gerenciamento de Produtos Favoritos

API REST desenvolvida com **Cloudflare Workers**, **Hono** e **Cloudflare D1** para cadastro de clientes, consulta de produtos via **Fake Store API** e gerenciamento de produtos favoritos por cliente, acompanhada de interface web em HTML, CSS e JavaScript.

## Link da API Publicada

- **Base URL:** `https://api-clientes-favoritos.suzane-nunes.workers.dev`

## Tecnologias Utilizadas

- Cloudflare Workers & Wrangler
- Hono (roteamento e middleware CORS)
- Cloudflare D1 (banco de dados SQLite serverless)
- Web Crypto API (`PBKDF2` + `SHA-256` para hash de senhas)
- Fake Store API (`https://fakestoreapi.com`)
- HTML5, CSS3 e JavaScript (Frontend)

## Estrutura do Projeto

- `src/index.js` — Rotas da API, integração com D1 e Fake Store API
- `src/utils.js` — Validação de dados do cliente e geração de hash de senha
- `frontend/` — Interface web da loja (`index.html`, `style.css`, `script.js`)
- `wrangler.toml` — Configuração do Worker e binding do banco D1 (`DB`)

## Como Executar Localmente

1. Instale as dependências:
   ```bash
   npm install
Inicie o servidor local do Worker:

Bash
npx wrangler dev
Para publicar no Cloudflare Workers:

Bash
npx wrangler deploy
Documentação dos Endpoints
Rota Inicial
GET / — Verifica se a API está ativa.

Resposta 200 OK:

JSON
{ "mensagem": "API de Clientes e Favoritos funcionando!" }
Clientes
1. Cadastrar cliente
POST /clients

Corpo da requisição (application/json):

JSON
{
  "name": "Maria Silva",
  "email": "maria@email.com",
  "password": "senhaSegura123"
}
Regras: name (mín. 2 caracteres), email (válido e único), password (mín. 6 caracteres).

Respostas:

201 Created: retorna { "id": 1, "name": "Maria Silva", "email": "maria@email.com", "created_at": "..." }

400 Bad Request: JSON inválido ou falha na validação dos campos

409 Conflict: e-mail já cadastrado

2. Listar todos os clientes
GET /clients

Resposta 200 OK: lista de clientes cadastrados (sem expor o hash da senha).

3. Consultar cliente por ID
GET /clients/:id

Respostas:

200 OK: dados do cliente

400 Bad Request: ID inválido

404 Not Found: cliente não encontrado

4. Atualizar cliente
PUT /clients/:id

Corpo da requisição (application/json):

JSON
{
  "name": "Maria Oliveira",
  "email": "maria@email.com",
  "password": "novaSenha123"
}
(O campo password é opcional na atualização.)

Respostas: 200 OK, 400 Bad Request, 404 Not Found, 409 Conflict

5. Excluir cliente
DELETE /clients/:id

Respostas:

200 OK: { "mensagem": "Cliente excluído com sucesso." }

400 Bad Request / 404 Not Found

Produtos (Fake Store API)
1. Listar produtos
GET /products

Respostas: 200 OK (lista de produtos da Fake Store API) ou 502 Bad Gateway (falha na API externa).

2. Listar categorias
GET /categories

Respostas: 200 OK (lista de categorias) ou 502 Bad Gateway.

3. Consultar produto por ID
GET /products/:id

Respostas: 200 OK, 400 Bad Request, 404 Not Found, 502 Bad Gateway.

Produtos Favoritos do Cliente
1. Adicionar produto aos favoritos
POST /clients/:id/favorites

Corpo da requisição (application/json):

JSON
{
  "product_id": 1
}
Respostas:

201 Created: registro do favorito criado

400 Bad Request: ID inválido ou product_id ausente/inválido

404 Not Found: cliente ou produto não encontrado

409 Conflict: produto já está nos favoritos deste cliente

502 Bad Gateway: falha ao consultar a Fake Store API

2. Listar favoritos de um cliente
GET /clients/:id/favorites

Respostas:

200 OK: lista dos favoritos do cliente, cada item contendo id, client_id, product_id, created_at e o objeto product com os dados da Fake Store API.

400 Bad Request / 404 Not Found

3. Remover produto dos favoritos
DELETE /clients/:id/favorites/:productId

Respostas:

200 OK: { "mensagem": "Favorito removido com sucesso." }

400 Bad Request / 404 Not Found

Markdown
# API de Cadastro de Clientes e Gerenciamento de Produtos Favoritos

Aplicação completa composta por uma API REST em **Cloudflare Workers** (**Hono** + **Cloudflare D1**) integrada à **Fake Store API**, acompanhada de interface web em HTML, CSS e JavaScript.

- **API Publicada (Base URL):** `https://api-clientes-favoritos.suzane-nunes.workers.dev`

---

## Configuração e Execução

### Pré-requisitos
- Node.js instalado
- Conta na Cloudflare e CLI Wrangler (`npx wrangler`)

### Passos para rodar localmente
1. Clone o repositório e acesse a pasta do projeto.
2. Instale as dependências:
   ```bash
   npm install
Configure o banco de dados Cloudflare D1 e o binding DB no arquivo wrangler.toml, aplicando o schema SQL necessário no banco.

Inicie o servidor local:

Bash
npx wrangler dev
Para publicar na Cloudflare:

Bash
npx wrangler deploy
Documentação dos Endpoints
URL Base: https://api-clientes-favoritos.suzane-nunes.workers.dev

1. Status da API
GET /
Verifica se a API está online.

Resposta 200 OK:

JSON
{
  "mensagem": "API de Clientes e Favoritos funcionando!"
}
2. Clientes
POST /clients
Cadastra um novo cliente.

Body (application/json):

JSON
{
  "name": "Maria Silva",
  "email": "maria@email.com",
  "password": "senhaSegura123"
}
Validações: name (mínimo 2 caracteres), email (formato válido e único) e password (mínimo 6 caracteres, armazenada com hash via Web Crypto API).

Respostas: 201 Created | 400 Bad Request | 409 Conflict

GET /clients
Lista todos os clientes cadastrados.

Respostas: 200 OK

GET /clients/:id
Busca os dados de um cliente pelo ID.

Respostas: 200 OK | 400 Bad Request | 404 Not Found

PUT /clients/:id
Atualiza os dados de um cliente existente (password é opcional).

Body (application/json):

JSON
{
  "name": "Maria Oliveira",
  "email": "maria@email.com",
  "password": "novaSenha123"
}
Respostas: 200 OK | 400 Bad Request | 404 Not Found | 409 Conflict

DELETE /clients/:id
Remove um cliente pelo ID.

Respostas: 200 OK | 400 Bad Request | 404 Not Found

3. Produtos (Fake Store API)
GET /products
Lista os produtos disponíveis na Fake Store API.

Respostas: 200 OK | 502 Bad Gateway

GET /categories
Lista as categorias de produtos disponíveis.

Respostas: 200 OK | 502 Bad Gateway

GET /products/:id
Consulta os detalhes de um produto específico pelo ID.

Respostas: 200 OK | 400 Bad Request | 404 Not Found | 502 Bad Gateway

4. Favoritos do Cliente
POST /clients/:id/favorites
Adiciona um produto aos favoritos de um cliente.

Body (application/json):

JSON
{
  "product_id": 1
}
Respostas: 201 Created | 400 Bad Request | 404 Not Found | 409 Conflict | 502 Bad Gateway

GET /clients/:id/favorites
Lista todos os produtos favoritos de um cliente junto com os dados do produto.

Respostas: 200 OK | 400 Bad Request | 404 Not Found

DELETE /clients/:id/favorites/:productId
Remove um produto da lista de favoritos do cliente.

Respostas: 200 OK | 400 Bad Request | 404 Not Found

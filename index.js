import { Hono } from 'hono'
import { hashPassword, validateClient } from './utils.js'

const app = new Hono()

// ---------- Funções de apoio ----------

// Lê o JSON enviado no corpo do pedido. Devolve null se for inválido.
async function readJson(c) {
  try {
    const data = await c.req.json()
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
      return null
    }
    return data
  } catch {
    return null
  }
}

// Confere se o ID da URL é um número inteiro positivo. Devolve o número ou null.
function parseId(value) {
  if (!/^\d+$/.test(value)) return null
  const id = Number(value)
  return id > 0 ? id : null
}

// Verifica se o erro veio de e-mail repetido (regra UNIQUE do banco)
function isUniqueError(error) {
  return String(error.message).includes('UNIQUE constraint failed')
}

// ---------- Rota inicial ----------

app.get('/', (c) => {
  return c.json({ mensagem: 'API de Clientes e Favoritos funcionando!' })
})

// ---------- CLIENTES ----------

// POST /clients -> cadastrar cliente
app.post('/clients', async (c) => {
  const data = await readJson(c)
  if (!data) {
    return c.json({ erro: 'O corpo do pedido deve ser um JSON válido.' }, 400)
  }

  const errors = validateClient(data, true)
  if (errors.length > 0) {
    return c.json({ erro: 'Dados inválidos.', detalhes: errors }, 400)
  }

  const name = data.name.trim()
  const email = data.email.trim().toLowerCase()
  const passwordHash = await hashPassword(data.password)

  try {
    const client = await c.env.DB.prepare(
      'INSERT INTO clients (name, email, password_hash) VALUES (?, ?, ?) RETURNING id, name, email, created_at'
    )
      .bind(name, email, passwordHash)
      .first()

    return c.json(client, 201)
  } catch (error) {
    if (isUniqueError(error)) {
      return c.json({ erro: 'Já existe um cliente com este e-mail.' }, 409)
    }
    throw error
  }
})

// GET /clients -> listar clientes
app.get('/clients', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT id, name, email, created_at FROM clients ORDER BY id'
  ).all()

  return c.json(results)
})

// GET /clients/:id -> consultar um cliente
app.get('/clients/:id', async (c) => {
  const id = parseId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'O ID do cliente deve ser um número inteiro positivo.' }, 400)
  }

  const client = await c.env.DB.prepare(
    'SELECT id, name, email, created_at FROM clients WHERE id = ?'
  )
    .bind(id)
    .first()

  if (!client) {
    return c.json({ erro: 'Cliente não encontrado.' }, 404)
  }

  return c.json(client)
})

// PUT /clients/:id -> atualizar cliente
app.put('/clients/:id', async (c) => {
  const id = parseId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'O ID do cliente deve ser um número inteiro positivo.' }, 400)
  }

  const data = await readJson(c)
  if (!data) {
    return c.json({ erro: 'O corpo do pedido deve ser um JSON válido.' }, 400)
  }

  const errors = validateClient(data, false)
  if (errors.length > 0) {
    return c.json({ erro: 'Dados inválidos.', detalhes: errors }, 400)
  }

  const exists = await c.env.DB.prepare('SELECT id FROM clients WHERE id = ?')
    .bind(id)
    .first()
  if (!exists) {
    return c.json({ erro: 'Cliente não encontrado.' }, 404)
  }

  const name = data.name.trim()
  const email = data.email.trim().toLowerCase()

  try {
    let client

    if (data.password !== undefined) {
      // Se enviou senha nova, atualiza a senha também
      const passwordHash = await hashPassword(data.password)
      client = await c.env.DB.prepare(
        'UPDATE clients SET name = ?, email = ?, password_hash = ? WHERE id = ? RETURNING id, name, email, created_at'
      )
        .bind(name, email, passwordHash, id)
        .first()
    } else {
      // Se não enviou senha, mantém a senha atual
      client = await c.env.DB.prepare(
        'UPDATE clients SET name = ?, email = ? WHERE id = ? RETURNING id, name, email, created_at'
      )
        .bind(name, email, id)
        .first()
    }

    return c.json(client)
  } catch (error) {
    if (isUniqueError(error)) {
      return c.json({ erro: 'Já existe um cliente com este e-mail.' }, 409)
    }
    throw error
  }
})

// DELETE /clients/:id -> excluir cliente
app.delete('/clients/:id', async (c) => {
  const id = parseId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'O ID do cliente deve ser um número inteiro positivo.' }, 400)
  }

  const exists = await c.env.DB.prepare('SELECT id FROM clients WHERE id = ?')
    .bind(id)
    .first()
  if (!exists) {
    return c.json({ erro: 'Cliente não encontrado.' }, 404)
  }

  await c.env.DB.prepare('DELETE FROM clients WHERE id = ?').bind(id).run()

  return c.json({ mensagem: 'Cliente excluído com sucesso.' })
})

// ---------- PRODUTOS (Fake Store API) ----------

const FAKESTORE_URL = 'https://fakestoreapi.com'

// Busca dados na Fake Store API. Devolve os dados já convertidos de JSON.
// Se a API externa falhar, lança um erro (tratado em cada rota abaixo).
async function fetchFakeStore(path) {
  const response = await fetch(`${FAKESTORE_URL}${path}`, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'api-clientes-favoritos'
    }
  })

  if (!response.ok) {
    throw new Error(`Fake Store API respondeu com status ${response.status}`)
  }

  const text = await response.text()
  if (!text) return null // a Fake Store devolve vazio quando o produto não existe

  return JSON.parse(text)
}

// GET /products -> listar produtos
app.get('/products', async (c) => {
  try {
    const products = await fetchFakeStore('/products')
    return c.json(products)
  } catch (error) {
    console.error(error)
    return c.json({ erro: 'Não foi possível consultar a Fake Store API.' }, 502)
  }
})

// GET /categories -> listar categorias
app.get('/categories', async (c) => {
  try {
    const categories = await fetchFakeStore('/products/categories')
    return c.json(categories)
  } catch (error) {
    console.error(error)
    return c.json({ erro: 'Não foi possível consultar a Fake Store API.' }, 502)
  }
})

// GET /products/:id -> consultar um produto
app.get('/products/:id', async (c) => {
  const id = parseId(c.req.param('id'))
  if (!id) {
    return c.json({ erro: 'O ID do produto deve ser um número inteiro positivo.' }, 400)
  }

  try {
    const product = await fetchFakeStore(`/products/${id}`)
    if (!product) {
      return c.json({ erro: 'Produto não encontrado.' }, 404)
    }
    return c.json(product)
  } catch (error) {
    console.error(error)
    return c.json({ erro: 'Não foi possível consultar a Fake Store API.' }, 502)
  }
})

// ---------- FAVORITOS ----------

// Procura um cliente pelo ID. Devolve o cliente ou null se não existir.
async function findClient(db, id) {
  return db.prepare('SELECT id FROM clients WHERE id = ?').bind(id).first()
}

// POST /clients/:id/favorites -> adicionar produto aos favoritos
// Corpo esperado: { "product_id": 1 }
app.post('/clients/:id/favorites', async (c) => {
  const clientId = parseId(c.req.param('id'))
  if (!clientId) {
    return c.json({ erro: 'O ID do cliente deve ser um número inteiro positivo.' }, 400)
  }

  const data = await readJson(c)
  if (!data) {
    return c.json({ erro: 'O corpo do pedido deve ser um JSON válido.' }, 400)
  }

  const productId = data.product_id
  if (!Number.isInteger(productId) || productId <= 0) {
    return c.json({ erro: 'O campo product_id é obrigatório e deve ser um número inteiro positivo.' }, 400)
  }

  const client = await findClient(c.env.DB, clientId)
  if (!client) {
    return c.json({ erro: 'Cliente não encontrado.' }, 404)
  }

  // Confere se o produto existe na Fake Store API
  let product
  try {
    product = await fetchFakeStore(`/products/${productId}`)
  } catch (error) {
    console.error(error)
    return c.json({ erro: 'Não foi possível consultar a Fake Store API.' }, 502)
  }
  if (!product) {
    return c.json({ erro: 'Produto não encontrado na Fake Store API.' }, 404)
  }

  try {
    const favorite = await c.env.DB.prepare(
      'INSERT INTO favorites (client_id, product_id) VALUES (?, ?) RETURNING id, client_id, product_id, created_at'
    )
      .bind(clientId, productId)
      .first()

    return c.json(favorite, 201)
  } catch (error) {
    if (isUniqueError(error)) {
      return c.json({ erro: 'Este produto já está nos favoritos deste cliente.' }, 409)
    }
    throw error
  }
})

// GET /clients/:id/favorites -> listar favoritos do cliente
app.get('/clients/:id/favorites', async (c) => {
  const clientId = parseId(c.req.param('id'))
  if (!clientId) {
    return c.json({ erro: 'O ID do cliente deve ser um número inteiro positivo.' }, 400)
  }

  const client = await findClient(c.env.DB, clientId)
  if (!client) {
    return c.json({ erro: 'Cliente não encontrado.' }, 404)
  }

  const { results } = await c.env.DB.prepare(
    'SELECT id, client_id, product_id, created_at FROM favorites WHERE client_id = ? ORDER BY id'
  )
    .bind(clientId)
    .all()

  // Busca os dados dos produtos na Fake Store para mostrar junto com cada favorito.
  // Se a Fake Store falhar, a lista é devolvida mesmo assim, com "product": null.
  let products = []
  if (results.length > 0) {
    try {
      products = (await fetchFakeStore('/products')) || []
    } catch (error) {
      console.error(error)
    }
  }

  const favorites = results.map((favorite) => ({
    ...favorite,
    product: products.find((p) => p.id === favorite.product_id) || null
  }))

  return c.json(favorites)
})

// DELETE /clients/:id/favorites/:productId -> remover produto dos favoritos
app.delete('/clients/:id/favorites/:productId', async (c) => {
  const clientId = parseId(c.req.param('id'))
  if (!clientId) {
    return c.json({ erro: 'O ID do cliente deve ser um número inteiro positivo.' }, 400)
  }

  const productId = parseId(c.req.param('productId'))
  if (!productId) {
    return c.json({ erro: 'O ID do produto deve ser um número inteiro positivo.' }, 400)
  }

  const client = await findClient(c.env.DB, clientId)
  if (!client) {
    return c.json({ erro: 'Cliente não encontrado.' }, 404)
  }

  const result = await c.env.DB.prepare(
    'DELETE FROM favorites WHERE client_id = ? AND product_id = ?'
  )
    .bind(clientId, productId)
    .run()

  if (result.meta.changes === 0) {
    return c.json({ erro: 'Este produto não está nos favoritos deste cliente.' }, 404)
  }

  return c.json({ mensagem: 'Favorito removido com sucesso.' })
})

// ---------- Tratamento de erros gerais ----------

// Rota que não existe
app.notFound((c) => {
  return c.json({ erro: 'Rota não encontrada.' }, 404)
})

// Qualquer erro inesperado
app.onError((error, c) => {
  console.error(error)
  return c.json({ erro: 'Erro interno do servidor.' }, 500)
})

export default app
// Número de repetições do embaralhamento da senha.
// Quanto maior, mais difícil de quebrar. 100000 é o máximo aceito no Workers.
const ITERATIONS = 100000

// Converte bytes em texto hexadecimal (letras e números)
function toHex(buffer) {
  return [...new Uint8Array(buffer)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

// Gera o hash da senha. Nunca guardamos a senha em texto puro.
export async function hashPassword(password) {
  // "salt" = tempero aleatório: faz duas senhas iguais gerarem hashes diferentes
  const salt = crypto.getRandomValues(new Uint8Array(16))

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  )

  const hash = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    key,
    256
  )

  // Guardamos o salt e o hash juntos, separados por ":"
  return `${toHex(salt)}:${toHex(hash)}`
}

// Confere os dados de um cliente. Devolve uma lista de erros (vazia = tudo certo).
// passwordRequired = true no cadastro (POST); false na atualização (PUT).
export function validateClient(data, passwordRequired) {
  const errors = []

  if (typeof data.name !== 'string' || data.name.trim().length < 2) {
    errors.push('O nome é obrigatório e deve ter pelo menos 2 caracteres.')
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (typeof data.email !== 'string' || !emailRegex.test(data.email.trim())) {
    errors.push('O e-mail é obrigatório e deve ser válido.')
  }

  const hasPassword = data.password !== undefined
  if (passwordRequired || hasPassword) {
    if (typeof data.password !== 'string' || data.password.length < 6) {
      errors.push('A senha é obrigatória e deve ter pelo menos 6 caracteres.')
    }
  }

  return errors
}
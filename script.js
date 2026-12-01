const API_URL = "https://api-clientes-favoritos.suzane-nunes.workers.dev";
const STORAGE_CLIENTE_KEY = "favorita_cliente_ativo";

let todosProdutos = [];
let categoriaSelecionada = "todas";
let favoritos = [];
let mostrandoFavoritos = false;
let clienteAtual = carregarClienteSalvo();

// Categorias da loja e seus nomes na API
const categoriasAPI = {
    "eletrônicos": "electronics",
    "joias": "jewelery",
    "roupas masculinas": "men's clothing",
    "roupas femininas": "women's clothing"
};

// ---------- CLIENTES ----------

function carregarClienteSalvo() {
    try {
        const raw = localStorage.getItem(STORAGE_CLIENTE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function salvarClienteAtivo(cliente) {
    clienteAtual = cliente;
    if (cliente) {
        localStorage.setItem(STORAGE_CLIENTE_KEY, JSON.stringify(cliente));
    } else {
        localStorage.removeItem(STORAGE_CLIENTE_KEY);
    }
    atualizarBotaoCliente();
}

function atualizarBotaoCliente() {
    const spanStatus = document.getElementById("status-cliente");
    if (!spanStatus) return;

    if (clienteAtual && clienteAtual.name) {
        const primeiroNome = clienteAtual.name.trim().split(/\s+/)[0];
        spanStatus.textContent = `✓ ${primeiroNome} (#${clienteAtual.id})`;
    } else {
        spanStatus.textContent = "+ Cadastrar cliente";
    }
}

function abrirModalCliente() {
    const modal = document.getElementById("modal-cliente");
    const msg = document.getElementById("mensagem-cliente");
    msg.textContent = "";
    msg.className = "mensagem-form";
    modal.classList.remove("oculto");
    modal.setAttribute("aria-hidden", "false");
    document.getElementById("cliente-nome").focus();
}

function fecharModalCliente() {
    const modal = document.getElementById("modal-cliente");
    modal.classList.add("oculto");
    modal.setAttribute("aria-hidden", "true");
    document.getElementById("form-cliente").reset();
}

async function cadastrarCliente(event) {
    event.preventDefault();

    const botao = document.getElementById("btn-salvar-cliente");
    const msg = document.getElementById("mensagem-cliente");

    const payload = {
        name: document.getElementById("cliente-nome").value.trim(),
        email: document.getElementById("cliente-email").value.trim(),
        password: document.getElementById("cliente-senha").value
    };

    botao.disabled = true;
    botao.textContent = "Salvando...";
    msg.textContent = "";
    msg.className = "mensagem-form";

    try {
        const resposta = await fetch(`${API_URL}/clients`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        const dados = await resposta.json().catch(() => ({}));

        if (!resposta.ok) {
            const detalhesTexto = Array.isArray(dados.detalhes) && dados.detalhes.length
                ? ` (${dados.detalhes.join(" ")})`
                : "";
            throw new Error((dados.erro || "Não foi possível cadastrar o cliente.") + detalhesTexto);
        }

        // dados retorna { id, name, email, created_at } com status 201
        salvarClienteAtivo(dados);
        favoritos = [];
        atualizarContador();
        exibirProdutos();

        msg.textContent = `Cliente "${dados.name}" cadastrado com sucesso (ID #${dados.id})!`;
        msg.className = "mensagem-form sucesso";

        setTimeout(() => {
            fecharModalCliente();
        }, 900);
    } catch (erro) {
        msg.textContent = erro.message;
        msg.className = "mensagem-form erro";
        console.error(erro);
    } finally {
        botao.disabled = false;
        botao.textContent = "Cadastrar";
    }
}

// Fecha o modal ao clicar fora da caixa
document.addEventListener("click", (event) => {
    const modal = document.getElementById("modal-cliente");
    if (event.target === modal) {
        fecharModalCliente();
    }
});

// Buscar produtos na API
async function carregarProdutos() {
    const lista = document.getElementById("lista-produtos");

    try {
        const resposta = await fetch(`${API_URL}/products`);

        if (!resposta.ok) {
            throw new Error("Não foi possível carregar os produtos.");
        }

        todosProdutos = await resposta.json();

        exibirProdutos();
    } catch (erro) {
        lista.innerHTML = `
            <p class="mensagem-carregamento">
                Não foi possível carregar os produtos.
                Verifique a conexão com a API.
            </p>
        `;

        console.error(erro);
    }
}

// Exibir os produtos na tela
function exibirProdutos() {
    const lista = document.getElementById("lista-produtos");
    const busca = document.getElementById("busca").value.toLowerCase();

    let produtosFiltrados = todosProdutos;

    if (categoriaSelecionada !== "todas") {
        const categoriaAPI = categoriasAPI[categoriaSelecionada];

        produtosFiltrados = produtosFiltrados.filter(produto =>
            produto.category === categoriaAPI
        );
    }

    if (busca) {
        produtosFiltrados = produtosFiltrados.filter(produto =>
            produto.title.toLowerCase().includes(busca)
        );
    }

    if (mostrandoFavoritos) {
        produtosFiltrados = produtosFiltrados.filter(produto =>
            favoritos.includes(produto.id)
        );
    }

    if (produtosFiltrados.length === 0) {
        lista.innerHTML = `
            <p class="mensagem-carregamento">
                Nenhum produto encontrado.
            </p>
        `;
        return;
    }

    lista.innerHTML = produtosFiltrados.map(produto => `
        <article class="card-produto">
            <div class="imagem-produto">
                <img src="${produto.image}" alt="${produto.title}">
            </div>

            <div class="informacoes-produto">
                <span class="categoria-produto">
                    ${produto.category}
                </span>

                <h3 class="nome-produto">
                    ${produto.title}
                </h3>

                <p class="preco-produto">
                    R$ ${Number(produto.price).toFixed(2).replace(".", ",")}
                </p>

                <button
                    class="botao-adicionar"
                    onclick="alternarFavorito(${produto.id})"
                >
                    ${favoritos.includes(produto.id) ? "♥ Favoritado" : "♡ Favoritar"}
                </button>
            </div>
        </article>
    `).join("");
}

// Adicionar ou remover produto dos favoritos
async function alternarFavorito(idProduto) {
    const indice = favoritos.indexOf(idProduto);

    if (indice !== -1) {
        favoritos.splice(indice, 1);
    } else {
        favoritos.push(idProduto);
    }

    atualizarContador();
    exibirProdutos();
}

// Atualizar contador de favoritos
function atualizarContador() {
    document.getElementById("contador-favoritos").textContent = favoritos.length;
}

// Filtrar por categoria
document.querySelectorAll(".categoria").forEach(botao => {
    botao.addEventListener("click", () => {
        document.querySelectorAll(".categoria").forEach(item => {
            item.classList.remove("ativa");
        });

        botao.classList.add("ativa");

        categoriaSelecionada = botao.dataset.categoria;
        mostrandoFavoritos = false;

        document.getElementById("titulo-produtos").textContent =
            categoriaSelecionada === "todas"
                ? "Todos os produtos"
                : botao.textContent;

        exibirProdutos();
    });
});

// Pesquisar produtos
document.getElementById("busca").addEventListener("input", exibirProdutos);

// Mostrar favoritos
function mostrarFavoritos() {
    mostrandoFavoritos = !mostrandoFavoritos;

    document.getElementById("titulo-produtos").textContent =
        mostrandoFavoritos ? "Meus favoritos" : "Todos os produtos";

    if (mostrandoFavoritos) {
        document.querySelectorAll(".categoria").forEach(item => {
            item.classList.remove("ativa");
        });

        document.querySelector('[data-categoria="todas"]').classList.add("ativa");
        categoriaSelecionada = "todas";
    }

    exibirProdutos();

    document.getElementById("produtos").scrollIntoView({
        behavior: "smooth"
    });
}

// Iniciar a loja
atualizarBotaoCliente();
carregarProdutos();
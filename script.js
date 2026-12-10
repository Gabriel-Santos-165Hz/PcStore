
const SUPABASE_URL = "https://luhrmlyyanrdbvdkjzzz.supabase.co";
const SUPABASE_KEY = "sb_publishable_-4TnMXGWkQQC5kIjPJ7ydA_wUUF-Zx-";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const produtosEl = document.getElementById("produtos");
const contadorEl = document.getElementById("contador");
const loginForm = document.getElementById("loginForm");
const adminPanel = document.getElementById("adminPanel");
const productForm = document.getElementById("productForm");

let isAdmin = false;

function mensagem(id, texto) {
  document.getElementById(id).textContent = texto;
}

async function carregarProdutos() {
  produtosEl.textContent = "Carregando produtos...";

  const { data, error } = await db
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    produtosEl.textContent = "Não foi possível carregar os produtos.";
    contadorEl.textContent = "Erro";
    console.error(error);
    return;
  }

  produtosEl.replaceChildren();
  contadorEl.textContent = `${data.length} produto(s)`;

  if (!data.length) {
    produtosEl.textContent = "Nenhum produto cadastrado ainda.";
    return;
  }

  data.forEach(produto => {
    const card = document.createElement("article");
    card.className = "produto";

    if (produto.image) {
      const img = document.createElement("img");
      img.src = produto.image;
      img.alt = produto.name;
      img.loading = "lazy";
      img.onerror = () => img.remove();
      card.appendChild(img);
    }

    const info = document.createElement("div");
    info.className = "produto-info";

    const nome = document.createElement("h3");
    nome.textContent = produto.name;
    info.appendChild(nome);

    const preco = document.createElement("p");
    preco.className = "preco";
    preco.textContent = produto.price == null
      ? "Consulte o preço"
      : Number(produto.price).toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL"
        });
    info.appendChild(preco);

    const comprar = document.createElement("a");
    comprar.className = "comprar";
    comprar.href = produto.link;
    comprar.target = "_blank";
    comprar.rel = "noopener noreferrer";
    comprar.textContent = "Ver produto";
    info.appendChild(comprar);

    if (isAdmin) {
      const acoes = document.createElement("div");
      acoes.className = "acoes";

      const editar = document.createElement("button");
      editar.textContent = "Editar";
      editar.onclick = () => editarProduto(produto);

      const excluir = document.createElement("button");
      excluir.textContent = "Excluir";
      excluir.className = "excluir";
      excluir.onclick = () => excluirProduto(produto.id);

      acoes.append(editar, excluir);
      info.appendChild(acoes);
    }

    card.appendChild(info);
    produtosEl.appendChild(card);
  });
}

async function verificarAdmin() {
  const { data: resultado, error } = await db.rpc("is_admin");

  isAdmin = !error && resultado === true;

  loginForm.hidden = isAdmin;
  adminPanel.hidden = !isAdmin;

  await carregarProdutos();
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  mensagem("loginStatus", "Entrando...");

  const email = document.getElementById("email").value;
  const password = document.getElementById("senha").value;

  const { error } = await db.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    mensagem("loginStatus", "E-mail ou senha incorretos.");
    return;
  }

  await verificarAdmin();
  mensagem("loginStatus", "");
});

productForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!isAdmin) {
    mensagem("productStatus", "Acesso não autorizado.");
    return;
  }

  const id = document.getElementById("productId").value;
  const nome = document.getElementById("nome").value.trim();
  const precoTexto = document.getElementById("preco").value.trim();
  const link = document.getElementById("link").value.trim();
  const imagem = document.getElementById("imagem").value.trim();

  const preco = precoTexto
    ? Number(precoTexto.replace(",", "."))
    : null;

  if (precoTexto && (!Number.isFinite(preco) || preco < 0)) {
    mensagem("productStatus", "Digite um preço válido.");
    return;
  }

  const produto = {
    name: nome,
    price: preco,
    link,
    image: imagem || null
  };

  mensagem("productStatus", "Salvando...");

  let result;

  if (id) {
    result = await db
      .from("products")
      .update(produto)
      .eq("id", id);
  } else {
    result = await db
      .from("products")
      .insert(produto);
  }

  if (result.error) {
    mensagem("productStatus", "Erro ao salvar. Verifique os dados.");
    console.error(result.error);
    return;
  }

  productForm.reset();
  document.getElementById("productId").value = "";
  document.getElementById("salvarProduto").textContent =
    "Cadastrar produto";
  document.getElementById("cancelarEdicao").hidden = true;

  mensagem("productStatus", "Produto salvo com sucesso!");
  await carregarProdutos();
});

function editarProduto(produto) {
  document.getElementById("productId").value = produto.id;
  document.getElementById("nome").value = produto.name;
  document.getElementById("preco").value = produto.price ?? "";
  document.getElementById("link").value = produto.link;
  document.getElementById("imagem").value = produto.image ?? "";

  document.getElementById("salvarProduto").textContent = "Salvar alterações";
  document.getElementById("cancelarEdicao").hidden = false;

  document.getElementById("productForm").scrollIntoView({
    behavior: "smooth"
  });
}

document.getElementById("cancelarEdicao").onclick = () => {
  productForm.reset();
  document.getElementById("productId").value = "";
  document.getElementById("salvarProduto").textContent =
    "Cadastrar produto";
  document.getElementById("cancelarEdicao").hidden = true;
  mensagem("productStatus", "");
};

async function excluirProduto(id) {
  if (!isAdmin) return;

  if (!confirm("Deseja realmente excluir este produto?")) return;

  const { error } = await db
    .from("products")
    .delete()
    .eq("id", id);

  if (error) {
    alert("Não foi possível excluir o produto.");
    console.error(error);
    return;
  }

  await carregarProdutos();
}

document.getElementById("sair").onclick = async () => {
  await db.auth.signOut();
  isAdmin = false;
  adminPanel.hidden = true;
  loginForm.hidden = false;
  productForm.reset();
  await carregarProdutos();
};

async function iniciar() {
  const { data } = await db.auth.getSession();

  if (data.session) {
    await verificarAdmin();
  } else {
    await carregarProdutos();
  }
}

iniciar();

// Usuários simulados (no futuro vão para o banco)
const usuarios = [
    { usuario: "admin", senha: "123", role: "ADMIN" },
    { usuario: "secretaria", senha: "123", role: "SECRETARIA" },
    { usuario: "pastor", senha: "123", role: "PASTOR" }
];

// Evento de login
document.getElementById("loginForm").addEventListener("submit", function(e) {
    e.preventDefault();

    const usuario = document.getElementById("usuario").value;
    const senha = document.getElementById("senha").value;
    const msgErro = document.getElementById("msgErro");

    // Procura usuário
    const encontrado = usuarios.find(u =>
        u.usuario === usuario && u.senha === senha
    );

    if (!encontrado) {
        msgErro.textContent = "Usuário ou senha inválidos";
        return;
    }

    // ✅ Salva sessão (simples)
    sessionStorage.setItem("usuarioLogado", JSON.stringify({
        usuario: encontrado.usuario,
        role: encontrado.role
    }));

    // Redireciona
    window.location.href = "index.html";
});

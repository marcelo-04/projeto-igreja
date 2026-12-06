// ==================================================
// PROTEÇÃO DE ACESSO (LOGIN)
// ==================================================

const sessao = JSON.parse(sessionStorage.getItem("usuarioLogado"));

if (!sessao) {
    window.location.href = "login.html";
    throw new Error("Usuário não autenticado.");
}

const role = sessao.role;
let membroEditando = null;

// Função de verificação de permissão (ADMIN sempre tem acesso total)
function temPermissao(perfilNecessario) {
    return role === "ADMIN" || role === perfilNecessario;
}

// ==================================================
// INICIALIZAÇÃO DA PÁGINA
// ==================================================
document.addEventListener("DOMContentLoaded", () => {
    const formMembro = document.getElementById("formMembro");
    const corpoTabela = document.getElementById("corpoTabela");
    const usuarioInfo = document.getElementById("usuarioInfo");
    const btnLogout = document.getElementById("btnLogout");

    // Controle visual por perfil
    if (formMembro && !temPermissao("SECRETARIA")) {
        formMembro.style.display = "none";
    }

    // Informações do usuário logado + logout
    if (usuarioInfo) {
        usuarioInfo.textContent = `Usuário: ${sessao.usuario} (${sessao.role})`;
    }

    if (btnLogout) {
        btnLogout.addEventListener("click", () => {
            if (!confirm("Deseja realmente sair do sistema?")) return;
            sessionStorage.removeItem("usuarioLogado");
            window.location.href = "login.html";
        });
    }

    // ==================================================
    // RENDERIZAÇÃO DA TABELA
    // ==================================================
    function renderizarTabela() {
        if (!corpoTabela) return;

        const membros = JSON.parse(localStorage.getItem("membros")) || [];
        corpoTabela.innerHTML = "";

        membros.forEach(membro => {
            const tr = document.createElement("tr");
            const cpfExibicao = role === "PASTOR" ? "Restrito" : mascararCPF(membro.cpf);

            const acoesHtml = temPermissao("SECRETARIA")
                ? `
                    <button type="button" class="btn-edit" data-id="${membro.id}">Editar</button>
                    <button type="button" class="btn-delete" data-id="${membro.id}">Excluir</button>
                  `
                : `<span>Sem permissão</span>`;

            tr.innerHTML = `
                <td>${sanitizar(membro.nome)}</td>
                <td>${sanitizar(membro.cargo)}</td>
                <td>${cpfExibicao}</td>
                <td>${acoesHtml}</td>
            `;
            corpoTabela.appendChild(tr);
        });
    }

    // ==================================================
    // AÇÕES DE EDITAR E EXCLUIR NA TABELA
    // ==================================================
    if (corpoTabela) {
        corpoTabela.addEventListener("click", function (event) {
            const btnEditar = event.target.closest(".btn-edit");
            const btnExcluir = event.target.closest(".btn-delete");

            // EDITAR
            if (btnEditar) {
                if (!temPermissao("SECRETARIA")) {
                    alert("Você não tem permissão para editar membros.");
                    return;
                }

                const id = btnEditar.dataset.id;
                const membros = JSON.parse(localStorage.getItem("membros")) || [];
                const membro = membros.find(m => m.id === id);

                if (!membro || !formMembro) return;

                if (formMembro.style.display === "none") {
                    formMembro.style.display = "";
                }

                document.getElementById("nome").value = membro.nome || "";
                document.getElementById("nascimento").value = membro.nascimento || "";
                document.getElementById("cpf").value = membro.cpf
                    ? membro.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")
                    : "";
                document.getElementById("cargo").value = membro.cargo || "";

                membroEditando = id;
                const submitBtn = formMembro.querySelector(".btn-primary");
                if (submitBtn) submitBtn.textContent = "Atualizar Membro";
                return;
            }

            // EXCLUIR
            if (btnExcluir) {
                if (!temPermissao("SECRETARIA")) {
                    alert("Você não tem permissão para excluir membros.");
                    return;
                }

                const id = btnExcluir.dataset.id;
                if (!confirm("Deseja realmente excluir este membro?")) return;

                let membros = JSON.parse(localStorage.getItem("membros")) || [];
                membros = membros.filter(m => m.id !== id);
                localStorage.setItem("membros", JSON.stringify(membros));

                console.warn(`LOG: Membro removido | ID ${id} | ${new Date().toISOString()}`);
                renderizarTabela();
                atualizarDashboard();
            }
        });
    }

    // ==================================================
    // CADASTRO E EDIÇÃO DE MEMBROS
    // ==================================================
    if (formMembro) {
        formMembro.addEventListener("submit", function (event) {
            event.preventDefault();

            if (!temPermissao("SECRETARIA")) {
                alert("Você não tem permissão para cadastrar membros.");
                return;
            }

            const formData = new FormData(formMembro);
            const nome = sanitizar((formData.get("nome") || "").toString().trim());
            const cpfRaw = (formData.get("cpf") || "").toString().trim();
            const nascimentoStr = (formData.get("nascimento") || "").toString().trim();
            const cargo = (formData.get("cargo") || "Não informado").toString().trim() || "Não informado";

            if (!nome) {
                alert("Informe o nome do membro.");
                return;
            }

            const nascimentoDate = parseDataLocal(nascimentoStr);
            const hoje = new Date();
            hoje.setHours(23, 59, 59, 999);

            if (!nascimentoDate || nascimentoDate > hoje) {
                alert("Data de nascimento inválida.");
                return;
            }

            if (cpfRaw && !validarCPF(cpfRaw)) {
                alert("CPF inválido.");
                return;
            }

            const cpfLimpo = cpfRaw ? cpfRaw.replace(/\D/g, "") : null;
            let membros = JSON.parse(localStorage.getItem("membros")) || [];

            if (membroEditando) {
                membros = membros.map(m => {
                    if (m.id === membroEditando) {
                        return {
                            ...m,
                            nome,
                            nascimento: nascimentoStr,
                            cpf: cpfLimpo,
                            cargo
                        };
                    }
                    return m;
                });

                localStorage.setItem("membros", JSON.stringify(membros));
                membroEditando = null;

                const submitBtn = formMembro.querySelector(".btn-primary");
                if (submitBtn) submitBtn.textContent = "Salvar Membro";
            } else {
                const membro = {
                    id: crypto.randomUUID(),
                    nome,
                    nascimento: nascimentoStr,
                    cpf: cpfLimpo,
                    cargo
                };
                salvarMembro(membro);
            }

            renderizarTabela();
            atualizarDashboard();
            formMembro.reset();
        });
    }

    // Renderização inicial
    renderizarTabela();
    atualizarDashboard();
});

// ==================================================
// FUNÇÕES AUXILIARES
// ==================================================

function sanitizar(valor) {
    const temp = document.createElement("div");
    temp.textContent = valor ?? "";
    return temp.innerHTML;
}

function salvarMembro(membro) {
    const membros = JSON.parse(localStorage.getItem("membros")) || [];
    membros.push(membro);
    localStorage.setItem("membros", JSON.stringify(membros));
}

function mascararCPF(cpf) {
    if (!cpf) return "---";
    const limpo = cpf.replace(/\D/g, "");
    if (limpo.length !== 11) return "---";
    return limpo.replace(/^(\d{3})\d{6}(\d{2})$/, "$1.***.***-$2");
}

function validarCPF(cpf) {
    cpf = cpf.replace(/\D/g, "");

    if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;

    let soma = 0;
    for (let i = 1; i <= 9; i++) soma += Number(cpf[i - 1]) * (11 - i);
    let resto = (soma * 10) % 11;
    if (resto === 10) resto = 0;
    if (resto !== Number(cpf[9])) return false;

    soma = 0;
    for (let i = 1; i <= 10; i++) soma += Number(cpf[i - 1]) * (12 - i);
    resto = (soma * 10) % 11;
    if (resto === 10) resto = 0;

    return resto === Number(cpf[10]);
}

function parseDataLocal(dataStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataStr)) return null;
    const [ano, mes, dia] = dataStr.split("-").map(Number);
    const data = new Date(ano, mes - 1, dia);
    if (
        data.getFullYear() !== ano ||
        data.getMonth() !== mes - 1 ||
        data.getDate() !== dia
    ) {
        return null;
    }
    return data;
}

// ==================================================
// DASHBOARD E ESTATÍSTICAS
// ==================================================
function atualizarDashboard() {
    const membros = JSON.parse(localStorage.getItem("membros")) || [];

    const totalMembrosEl = document.getElementById("totalMembros");
    const totalPastoresEl = document.getElementById("totalPastores");
    const totalDiaconosEl = document.getElementById("totalDiaconos");
    const aniversariantesEl = document.getElementById("aniversariantes");

    if (totalMembrosEl) totalMembrosEl.textContent = membros.length;

    if (totalPastoresEl) {
        totalPastoresEl.textContent = membros.filter(m =>
            normalizarTexto(m.cargo).includes("pastor")
        ).length;
    }

    if (totalDiaconosEl) {
        totalDiaconosEl.textContent = membros.filter(m =>
            normalizarTexto(m.cargo).includes("diac")
        ).length;
    }

    if (aniversariantesEl) {
        const mesAtual = new Date().getMonth();
        aniversariantesEl.textContent = membros.filter(m => {
            const data = parseDataLocal(m.nascimento);
            return data && data.getMonth() === mesAtual;
        }).length;
    }
}

function normalizarTexto(texto) {
    return (texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

import { auth, db } from "../../firebase/config.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
    doc,
    getDoc,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// =====================================
// CONFIGURAÇÕES
// =====================================

// Identifica qual página está utilizando o tema
const SITE_TEMA = document.body?.dataset.pagina === "hub"
    ? "hub"
    : "index";

// Preferência padrão de cada página
const TEMA_PADRAO = SITE_TEMA === "hub"
    ? {
        tema: "escuro",
        cor: "cinza"
    }
    : {
        tema: "escuro",
        cor: "cinza"
    };

// Documento independente para cada página
function referenciaTema(uid) {
    return doc(
        db,
        "userPreferences",
        `${uid}_${SITE_TEMA}`
    );
}

const CORES_VALIDAS = {
    escuro: ["preto", "cinza", "grafite"],
    claro: ["branco", "cinza", "slate"]
};

let temaAtual = { ...TEMA_PADRAO };
let usuarioAtual = null;
let alteracaoLocal = 0;

// =====================================
// APLICAR TEMA
// =====================================

function aplicarTema(tema, cor) {

    if (!CORES_VALIDAS[tema]) {
        tema = TEMA_PADRAO.tema;
    }

    if (!CORES_VALIDAS[tema].includes(cor)) {
        cor = "cinza";
    }

    temaAtual = { tema, cor };

    document.documentElement.dataset.tema = tema;
    document.documentElement.dataset.cor = cor;

    if (document.body) {
        document.body.dataset.tema = tema;
        document.body.dataset.cor = cor;
    }

    atualizarInterface();
}

// =====================================
// ATUALIZAR INTERFACE
// =====================================

function atualizarInterface() {

    document.querySelectorAll("[data-acao='alternar-tema']")
        .forEach(botao => {
            botao.setAttribute(
                "aria-label",
                temaAtual.tema === "escuro"
                    ? "Ativar tema claro"
                    : "Ativar tema escuro"
            );
        });

    document.querySelectorAll("[data-acao-tema]").forEach(botao => {
        botao.classList.toggle(
            "active",
            botao.dataset.acaoTema === temaAtual.tema
        );
    });

    document.querySelectorAll("[data-acao-cor]").forEach(botao => {
        botao.classList.toggle(
            "active",
            botao.dataset.acaoCor === temaAtual.cor
        );
    });

    const darkButton = document.getElementById("darkChoice");
    const lightButton = document.getElementById("lightChoice");

    darkButton?.classList.toggle("active", temaAtual.tema === "escuro");
    lightButton?.classList.toggle("active", temaAtual.tema === "claro");

    const selectionLabel = document.getElementById("selectionLabel");
    const toneLabel = document.getElementById("toneLabel");
    const toneDescription = document.getElementById("toneDescription");

    const nomes = {
        preto: "Preto",
        cinza: "Cinza",
        grafite: "Grafite",
        branco: "Branco",
        slate: "Slate"
    };

    if (selectionLabel) {
        selectionLabel.textContent =
            temaAtual.tema === "escuro" ? "Tema escuro" : "Tema claro";
    }

    if (toneLabel) {
        toneLabel.textContent = nomes[temaAtual.cor];
    }

    if (toneDescription) {
        toneDescription.textContent =
            temaAtual.tema === "escuro"
                ? "Paleta escura selecionada."
                : "Paleta clara selecionada.";
    }

    document.querySelectorAll("#swatches [data-cor]").forEach(botao => {
        botao.classList.toggle(
            "active",
            botao.dataset.cor === temaAtual.cor
        );
    });
}

// =====================================
// STATUS
// =====================================

function atualizarStatus(mensagem, erro = false) {

    const elemento = document.getElementById("saveStatus");

    if (!elemento) return;

    elemento.textContent = mensagem;
    elemento.classList.toggle("error", erro);
}

// =====================================
// SALVAR PREFERÊNCIA
// =====================================

async function salvarTema() {

    if (!usuarioAtual) {
        atualizarStatus("Entre na sua conta para salvar.", true);
        return;
    }

    try {

        atualizarStatus("Salvando...");

        await setDoc(
            referenciaTema(usuarioAtual.uid),
            {
                uid: usuarioAtual.uid,
                site: SITE_TEMA,
                tema: {
                    tema: temaAtual.tema,
                    cor: temaAtual.cor
                },
                updatedAt: serverTimestamp()
            },
            { merge: true }
        );

        atualizarStatus("Preferência salva.");

    } catch (error) {

        console.error("Erro ao salvar tema:", error);
        atualizarStatus("Erro ao salvar preferência.", true);
    }
}

// =====================================
// CARREGAR PREFERÊNCIA
// =====================================

async function carregarTema(usuario) {

    if (!usuario) return;

    const versaoAtual = alteracaoLocal;

    try {

        const referencia = referenciaTema(usuario.uid);
        const resultado = await getDoc(referencia);

        if (versaoAtual !== alteracaoLocal) return;

        if (resultado.exists()) {

            const dados = resultado.data();
            const preferencia = dados.tema || {};

            aplicarTema(
                preferencia.tema || TEMA_PADRAO.tema,
                preferencia.cor || TEMA_PADRAO.cor
            );

        } else {

            aplicarTema(TEMA_PADRAO.tema, TEMA_PADRAO.cor);
        }

    } catch (error) {

        console.error("Erro ao carregar tema:", error);
        aplicarTema(TEMA_PADRAO.tema, TEMA_PADRAO.cor);
    }
}

// =====================================
// SELECIONAR TEMA
// =====================================

async function selecionarTema(tema) {

    if (!CORES_VALIDAS[tema]) return;

    alteracaoLocal++;

    const cor = CORES_VALIDAS[tema].includes(temaAtual.cor)
        ? temaAtual.cor
        : "cinza";

    aplicarTema(tema, cor);

    await salvarTema();
}

// =====================================
// SELECIONAR COR
// =====================================

async function selecionarCor(cor) {

    let tema = temaAtual.tema;

    if (["preto", "grafite"].includes(cor)) {
        tema = "escuro";
    }

    if (["branco", "slate"].includes(cor)) {
        tema = "claro";
    }

    if (!CORES_VALIDAS[tema].includes(cor)) return;

    alteracaoLocal++;

    aplicarTema(tema, cor);

    await salvarTema();
}

// =====================================
// RESTAURAR PADRÃO
// =====================================

async function restaurarPadrao() {

    alteracaoLocal++;

    aplicarTema(
        TEMA_PADRAO.tema,
        TEMA_PADRAO.cor
    );

    await salvarTema();
}

// =====================================
// EVENTOS GLOBAIS
// =====================================

document.addEventListener("click", async event => {

    // Botões independentes dos componentes
    const botaoAcao = event.target.closest("[data-acao]");
    const acao = botaoAcao?.dataset.acao;

    if (acao === "alternar-tema") {

        const novoTema = temaAtual.tema === "escuro"
            ? "claro"
            : "escuro";

        await selecionarTema(novoTema);

        return;
    }

    if (acao === "restaurar-tema") {

        if (usuarioAtual) {
            alteracaoLocal++;
            await carregarTema(usuarioAtual);
        } else {
            aplicarTema(TEMA_PADRAO.tema, TEMA_PADRAO.cor);
        }

        return;
    }

    // Botões da página de configuração
    const darkButton = event.target.closest("#darkChoice");
    const lightButton = event.target.closest("#lightChoice");
    const resetButton = event.target.closest("#resetBtn");
    const swatch = event.target.closest("#swatches [data-cor]");

    if (darkButton) {
        await selecionarTema("escuro");
        return;
    }

    if (lightButton) {
        await selecionarTema("claro");
        return;
    }

    if (resetButton) {
        await restaurarPadrao();
        return;
    }

    if (swatch) {
        await selecionarCor(swatch.dataset.cor);
    }
});

// =====================================
// AUTENTICAÇÃO FIREBASE
// =====================================

onAuthStateChanged(auth, async usuario => {

    usuarioAtual = usuario;

    if (usuario) {

        await carregarTema(usuario);

    } else {

        aplicarTema(
            TEMA_PADRAO.tema,
            TEMA_PADRAO.cor
        );
    }
});


console.log("headerux")

const header = document.querySelector('[data-header="fixed"]');

if (header) {
    const updateHeader = () => {
        header.setAttribute(
            'data-scrolled',
            window.scrollY > 230 ? 'true' : 'false'
        );
    };

    window.addEventListener('scroll', updateHeader, { passive: true });
    updateHeader();
}
// =====================================
// INICIALIZAÇÃO GLOBAL
// =====================================

aplicarTema(
    TEMA_PADRAO.tema,
    TEMA_PADRAO.cor
);

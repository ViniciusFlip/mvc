
import { db } from "../firebase/config.js";

import {
    collection,
    getDocs,
    doc,
    getDoc,
    updateDoc,
    arrayUnion,
    increment
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
    getAuth
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

/* =====================================
   FUNÇÕES AUXILIARES
===================================== */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function obterTags(torrent) {
    const valor = torrent.tagsArray ?? torrent.tags ?? torrent.tag ?? [];

    if (Array.isArray(valor)) {
        return valor.map(tag => String(tag).trim()).filter(Boolean);
    }

    return String(valor)
        .split(/[,;\n]/)
        .map(tag => tag.trim())
        .filter(Boolean);
}

function obterUploader(torrent) {
    const uploader = torrent.uploader;

    if (uploader && typeof uploader === "object") {
        return uploader.name ||
            uploader.displayName ||
            uploader.email ||
            torrent.uploaderName ||
            "—";
    }

    return uploader ||
        torrent.uploaderName ||
        torrent.uploaderEmail ||
        "—";
}

function ehGold(torrent) {
    return [true, 1, "1", "true", "on"].includes(torrent.gold);
}

function obterNome(torrent) {
    return torrent.name ||
        torrent.nome ||
        torrent.fileName ||
        torrent.arquivo ||
        "—";
}

function obterData(data) {
    if (!data) return "—";

    const date = typeof data.toDate === "function"
        ? data.toDate()
        : new Date(data);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("pt-BR");
}

function obterLinkDownload(torrent) {
    const link = torrent.externalLink ||
        torrent.downloadUrl ||
        torrent.torrentUrl ||
        "";

    try {
        const url = new URL(link);

        if (url.protocol === "http:" || url.protocol === "https:") {
            return url.href;
        }
    } catch (error) {
        return "";
    }

    return "";
}

function obterListaComentarios(torrent) {
    return Array.isArray(torrent.commentsList)
        ? torrent.commentsList
        : [];
}

/* =====================================
   TOTAL DE COMENTÁRIOS
===================================== */

function obterTotalComentarios(torrent) {
    const total = torrent.comments ?? torrent.comentarios;

    const numero = Number(total);

    const totalSalvo = (
        total !== undefined &&
        total !== null &&
        total !== "" &&
        Number.isFinite(numero) &&
        numero >= 0
    ) ? numero : 0;

    const totalLista = obterListaComentarios(torrent).length;

    return Math.max(totalSalvo, totalLista);
}

/* =====================================
   IDENTIFICAR TORRENT ANTES DO LOADPAGE
===================================== */

document.addEventListener("click", event => {
    const link = event.target.closest(
        'a[data-page="detalhe"][data-torrent-id]'
    );

    if (!link) return;

    localStorage.setItem(
        "omdaTorrentSelecionado",
        link.dataset.torrentId
    );
}, true);

/* =====================================
   CARREGAR TORRENTS
===================================== */

export async function carregarTorrents() {
    const latest = document.getElementById("latestTorrents");
    const good = document.getElementById("goodTorrents");
    const busca = document.getElementById("searchTorrents");
    const refresh = document.getElementById("refreshTorrents");

    if (!latest && !good && !busca && !refresh) return [];

    if (refresh && !refresh.dataset.initialized) {
        refresh.dataset.initialized = "true";

        refresh.addEventListener("click", async () => {
            refresh.disabled = true;
            refresh.classList.add("opacity-50");

            try {
                await carregarTorrents();
            } finally {
                refresh.disabled = false;
                refresh.classList.remove("opacity-50");
            }
        });
    }

    try {
        const snapshot = await getDocs(collection(db, "torrents"));

        const torrents = snapshot.docs.map(documento => ({
            id: documento.id,
            ...documento.data()
        }));

        const aprovados = torrents.filter(t =>
            t.status === "approved"
        );

        /* =====================================
           RENDERIZAR TABELAS
           ESTRUTURA EXATA: 9 COLUNAS
        ===================================== */

        const renderizar = (tbody, dados) => {
            if (!tbody) return;

            tbody.innerHTML = dados.map(t => {
                const tags = obterTags(t);

                return `
                    <tr class="border-b border-white/5 hover:bg-white/[0.04]">

                        <!-- 1. NOME -->
                        <td class="px-5 py-4">

                            <div class="flex items-center gap-2">

                                ${ehGold(t) ? `
                                    <img
                                        src="assets/images/free.gif"
                                        alt=""
                                        title="Gold"
                                        class="inline-block shrink-0"
                                    >
                                ` : ""}

                                <a
                                    href="#"
                                    data-page="detalhe"
                                    data-torrent-id="${escapeHTML(t.id)}"
                                    class="text-white font-medium whitespace-nowrap hover:text-[#818cf8] transition-colors"
                                >
                                    ${escapeHTML(obterNome(t))}
                                </a>

                            </div>

                            ${tags.length ? `
                                <div class="flex flex-wrap gap-1 mt-2">
                                    ${tags.map(tag => `
                                        <span class="inline-flex rounded-md bg-white/5 border border-white/10 px-2 py-1 text-[10px] text-zinc-400">
                                            ${escapeHTML(tag)}
                                        </span>
                                    `).join("")}
                                </div>
                            ` : ""}

                        </td>

                        <!-- 2. TIPO -->
                        <td class="text-center px-4 py-4">
                            ${escapeHTML(t.category || t.tipo || "—")}
                        </td>

                        <!-- 3. DOWNLOADS -->
                        <td class="text-center px-4 py-4">
                            ${escapeHTML(t.downloads ?? "—")}
                        </td>

                        <!-- 4. SEEDERS -->
                        <td class="text-center px-4 py-4 text-green-400">
                            ${escapeHTML(t.seeders ?? "—")}
                        </td>

                        <!-- 5. LEECHERS -->
                        <td class="text-center px-4 py-4 text-orange-400">
                            ${escapeHTML(t.leechers ?? "—")}
                        </td>

                        <!-- 6. C: COMENTÁRIOS -->
                        <td class="text-center px-4 py-4 text-zinc-300">
                            ${escapeHTML(obterTotalComentarios(t))}
                        </td>

                        <!-- 7. TAMANHO -->
                        <td class="text-center px-4 py-4">
                            ${escapeHTML(t.tamanho || t.size || "—")}
                        </td>

                        <!-- 8. GRUPO -->
                        <td class="text-center px-4 py-4">
                            ${escapeHTML(t.teams || t.grupo || "—")}
                        </td>

                        <!-- 9. UPLOADER -->
                        <td class="text-center px-4 py-4 text-zinc-300">
                            ${escapeHTML(obterUploader(t))}
                        </td>

                    </tr>
                `;
            }).join("") || `
                <tr>
                    <td colspan="9" class="text-center py-8 text-zinc-500">
                        Nenhum torrent encontrado.
                    </td>
                </tr>
            `;

            window.lucide?.createIcons();
        };

        /* =====================================
           ATUALIZAR INTERFACE
        ===================================== */

        const atualizar = dados => {
            renderizar(latest, dados);

            const goldTorrents = dados.filter(ehGold);
            renderizar(good, goldTorrents);

            const count = document.getElementById("torrentCount");
            const goldCount = document.getElementById("goodTorrentCount");

            if (count) count.textContent = dados.length;
            if (goldCount) goldCount.textContent = goldTorrents.length;
        };

        /* =====================================
           BUSCA DA TABELA
        ===================================== */

        const filtrar = termo => {
            const texto = termo.trim().toLowerCase();

            if (!texto) return aprovados;

            return aprovados.filter(t => {
                const campos = [
                    obterNome(t),
                    t.category,
                    t.tipo,
                    t.teams,
                    t.grupo,
                    obterUploader(t),
                    ...obterTags(t)
                ];

                return campos.some(valor =>
                    String(valor ?? "").toLowerCase().includes(texto)
                );
            });
        };

        atualizar(filtrar(busca?.value || ""));

        if (busca) {
            busca.oninput = () => {
                atualizar(filtrar(busca.value));
            };
        }

        console.log("GTorrents aprovados carregados:", aprovados);

        return aprovados;

    } catch (error) {
        console.error("Erro ao carregar torrents:", error);
        return [];
    }
}

/* =====================================
   BUSCA INDEPENDENTE DO HEADER
===================================== */

async function inicializarBuscaHeader() {
    const input = document.getElementById("searchTorrentsHeader");
    const results = document.getElementById("searchTorrentsResults");

    if (!input || !results) return;
    if (input.dataset.initialized) return;

    input.dataset.initialized = "true";

    let torrents = [];

    try {
        const snapshot = await getDocs(collection(db, "torrents"));

        torrents = snapshot.docs
            .map(documento => ({
                id: documento.id,
                ...documento.data()
            }))
            .filter(t => t.status === "approved");

    } catch (error) {
        console.error("Erro na busca do header:", error);
        return;
    }

    function pesquisar(termo) {
        const texto = termo.trim().toLowerCase();

        if (texto.length < 2) {
            results.innerHTML = "";
            results.classList.add("hidden");
            return;
        }

        const encontrados = torrents.filter(t => {
            const campos = [
                obterNome(t),
                t.category,
                t.tipo,
                t.teams,
                t.grupo,
                obterUploader(t),
                ...obterTags(t)
            ];

            return campos.some(valor =>
                String(valor ?? "").toLowerCase().includes(texto)
            );
        }).slice(0, 8);

        if (!encontrados.length) {
            results.innerHTML = `
                <div class="p-4 text-sm text-zinc-500">
                    Nenhum torrent encontrado.
                </div>
            `;
        } else {
            results.innerHTML = encontrados.map(t => `
                <a
                    href="#"
                    data-page="detalhe"
                    data-torrent-id="${escapeHTML(t.id)}"
                    class="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/5 border-b border-white/5"
                >

                    <i
                        data-lucide="film"
                        class="w-4 h-4 text-zinc-500 shrink-0">
                    </i>

                    <span class="flex-1 min-w-0">

                        <span class="block text-sm text-zinc-200 truncate">
                            ${escapeHTML(obterNome(t))}
                        </span>

                        <span class="text-xs text-zinc-500">
                            ${escapeHTML(t.category || t.tipo || "Torrent")}
                        </span>

                    </span>

                    ${ehGold(t) ? `
                        <img
                            src="assets/images/free.gif"
                            class="w-8"
                            alt="Gold"
                        >
                    ` : ""}

                </a>
            `).join("");
        }

        results.classList.remove("hidden");
        window.lucide?.createIcons();
    }

    input.addEventListener("input", () => {
        pesquisar(input.value);
    });

    input.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            results.classList.add("hidden");
        }

        if (event.key === "Enter") {
            const primeiro = results.querySelector(
                'a[data-page="detalhe"][data-torrent-id]'
            );

            if (primeiro) primeiro.click();
        }
    });

    results.addEventListener("click", event => {
        const link = event.target.closest(
            'a[data-page="detalhe"][data-torrent-id]'
        );

        if (link) {
            results.classList.add("hidden");
            input.value = "";
        }
    });

    document.addEventListener("click", event => {
        if (!document.getElementById("torrentSearch")?.contains(event.target)) {
            results.classList.add("hidden");
        }
    });
}

/* =====================================
   COMENTÁRIOS
===================================== */

function renderizarComentarios(torrent) {
    const lista = document.getElementById("torrentCommentsList");
    const contador = document.getElementById("torrentCommentsCount");

    if (!lista) return;

    const comentarios = obterListaComentarios(torrent)
        .slice()
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));

    if (contador) {
        contador.textContent = obterTotalComentarios(torrent);
    }

    if (!comentarios.length) {
        lista.innerHTML = `
            <div class="py-8 text-center text-sm text-zinc-500">
                Ainda não há comentários. Seja o primeiro a comentar.
            </div>
        `;
        return;
    }

    lista.innerHTML = comentarios.map(comentario => {
        const data = comentario.createdAt
            ? new Date(comentario.createdAt).toLocaleString("pt-BR")
            : "—";

        return `
            <article class="border-b border-white/5 py-4 last:border-0">

                <div class="flex items-center justify-between gap-3 mb-2">
                    <span class="text-sm font-semibold text-zinc-200">
                        ${escapeHTML(comentario.name || "Usuário")}
                    </span>

                    <time class="text-xs text-zinc-500">
                        ${escapeHTML(data)}
                    </time>
                </div>

                <p class="text-sm leading-6 text-zinc-400 whitespace-pre-line break-words">
                    ${escapeHTML(comentario.text || "")}
                </p>

            </article>
        `;
    }).join("");
}

function inicializarFormularioComentarios(torrent) {
    const form = document.getElementById("torrentCommentForm");
    const input = document.getElementById("torrentCommentInput");
    const feedback = document.getElementById("torrentCommentFeedback");
    const botao = document.getElementById("torrentCommentSubmit");

    if (!form || !input || !botao || form.dataset.initialized) return;

    form.dataset.initialized = "true";

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const user = getAuth().currentUser;
        const texto = input.value.trim();

        if (!user) {
            if (feedback) feedback.textContent = "Faça login para comentar.";
            return;
        }

        if (!texto) {
            if (feedback) feedback.textContent = "Digite seu comentário.";
            return;
        }

        if (texto.length > 2000) {
            if (feedback) feedback.textContent = "Máximo de 2.000 caracteres.";
            return;
        }

        botao.disabled = true;
        botao.classList.add("opacity-50");

        if (feedback) feedback.textContent = "Enviando comentário...";

        const comentario = {
            id: `${Date.now()}_${user.uid}`,
            uid: user.uid,
            name: user.displayName || user.email || "Usuário",
            text: texto,
            createdAt: Date.now()
        };

        try {
            const totalAnterior = obterTotalComentarios(torrent);

            await updateDoc(doc(db, "torrents", torrent.id), {
                commentsList: arrayUnion(comentario),
                comments: increment(1)
            });

            torrent.commentsList = [
                ...obterListaComentarios(torrent),
                comentario
            ];

            torrent.comments = totalAnterior + 1;

            input.value = "";
            renderizarComentarios(torrent);

            if (feedback) feedback.textContent = "Comentário publicado.";

        } catch (error) {
            console.error("Erro ao publicar comentário:", error);

            if (feedback) {
                feedback.textContent = "Não foi possível publicar. Tente novamente.";
            }

        } finally {
            botao.disabled = false;
            botao.classList.remove("opacity-50");
        }
    });
}

/* =====================================
   PÁGINA DE DETALHES
===================================== */

async function inicializarDetalheTorrent() {
    const container = document.getElementById("torrentDetail");

    if (!container || container.dataset.initialized) return;

    container.dataset.initialized = "true";

    const id = localStorage.getItem("omdaTorrentSelecionado");

    if (!id) {
        container.innerHTML = `
            <div class="py-16 text-center text-zinc-500">
                Nenhum torrent selecionado.
            </div>
        `;
        return;
    }

    try {
        const snapshot = await getDoc(doc(db, "torrents", id));

        if (!snapshot.exists()) {
            throw new Error("Torrent não encontrado.");
        }

        const torrent = {
            id: snapshot.id,
            ...snapshot.data()
        };

        if (torrent.status !== "approved") {
            throw new Error("Este torrent não está disponível.");
        }

        const tags = obterTags(torrent);
        const downloadLink = obterLinkDownload(torrent);
        const nome = obterNome(torrent);
        const uploader = obterUploader(torrent);

        const descricao = torrent.description ||
            torrent.descricao ||
            "Nenhuma descrição disponível.";

        container.innerHTML = `

            <div class="max-w-6xl mx-auto">

                <a
                    href="#"
                    data-page="whome"
                    class="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white mb-8 transition"
                >
                    <i data-lucide="arrow-left" class="w-4 h-4"></i>
                    Voltar para home
                </a>

                <!-- CABEÇALHO -->
                <section class="bg-[#171717] border border-white/10 rounded-2xl p-6 md:p-8 mb-6">

                    <div class="flex flex-wrap items-center gap-3 mb-4">

                        ${ehGold(torrent) ? `
                            <span class="inline-flex items-center gap-2 rounded-lg bg-yellow-500/10 border border-yellow-500/20 px-3 py-1 text-xs font-semibold text-yellow-400">
                                <i data-lucide="crown" class="w-3 h-3"></i>
                                GOLD TORRENT
                            </span>
                        ` : ""}

                        <span class="rounded-lg bg-green-500/10 border border-green-500/20 px-3 py-1 text-xs text-green-400">
                            APROVADO
                        </span>

                        <span class="text-xs text-zinc-500">
                            ${escapeHTML(torrent.category || torrent.tipo || "Torrent")}
                        </span>

                    </div>

                    <h1 class="text-2xl md:text-4xl font-bold text-white break-words">
                        ${escapeHTML(nome)}
                    </h1>

                    <p class="text-sm text-zinc-500 mt-4">
                        Enviado por
                        <span class="text-zinc-300">${escapeHTML(uploader)}</span>
                        <span class="mx-2">•</span>
                        ${escapeHTML(obterData(torrent.createdAt))}
                    </p>

                    ${tags.length ? `
                        <div class="flex flex-wrap gap-2 mt-6">
                            ${tags.map(tag => `
                                <span class="rounded-lg bg-white/5 border border-white/10 px-3 py-1.5 text-xs text-zinc-400">
                                    ${escapeHTML(tag)}
                                </span>
                            `).join("")}
                        </div>
                    ` : ""}

                </section>

                <!-- SINOPSE -->
                <section class="bg-[#171717] border border-white/10 rounded-2xl p-6 md:p-8 mb-6">

                    <h2 class="text-lg font-bold text-white mb-4">
                        Sinopse
                    </h2>

                    <div class="text-sm leading-7 text-zinc-400 whitespace-pre-line">
                        ${escapeHTML(descricao)}
                    </div>

                </section>

                <!-- INFORMAÇÕES -->
                <section class="bg-[#171717] border border-white/10 rounded-2xl p-6 md:p-8 mb-6">

                    <h2 class="text-lg font-bold text-white mb-6">
                        Informações do torrent
                    </h2>

                    <div class="grid grid-cols-2 md:grid-cols-4 gap-5">

                        <div>
                            <p class="text-xs text-zinc-500 mb-1">Tamanho</p>
                            <p class="text-sm text-white font-medium">
                                ${escapeHTML(torrent.tamanho || torrent.size || "—")}
                            </p>
                        </div>

                        <div>
                            <p class="text-xs text-zinc-500 mb-1">Grupo</p>
                            <p class="text-sm text-white font-medium">
                                ${escapeHTML(torrent.teams || torrent.grupo || "—")}
                            </p>
                        </div>

                        <div>
                            <p class="text-xs text-zinc-500 mb-1">Downloads</p>
                            <p class="text-sm text-white font-medium">
                                ${escapeHTML(torrent.downloads ?? 0)}
                            </p>
                        </div>

                        <div>
                            <p class="text-xs text-zinc-500 mb-1">Seeders</p>
                            <p class="text-sm text-green-400 font-medium">
                                ${escapeHTML(torrent.seeders ?? 0)}
                            </p>
                        </div>

                        <div>
                            <p class="text-xs text-zinc-500 mb-1">Leechers</p>
                            <p class="text-sm text-orange-400 font-medium">
                                ${escapeHTML(torrent.leechers ?? 0)}
                            </p>
                        </div>

                        <div>
                            <p class="text-xs text-zinc-500 mb-1">Completos</p>
                            <p class="text-sm text-white font-medium">
                                ${escapeHTML(torrent.completed ?? 0)}
                            </p>
                        </div>

                        <div>
                            <p class="text-xs text-zinc-500 mb-1">Comentários</p>
                            <p class="text-sm text-white font-medium">
                                ${escapeHTML(obterTotalComentarios(torrent))}
                            </p>
                        </div>

                        <div>
                            <p class="text-xs text-zinc-500 mb-1">Categoria</p>
                            <p class="text-sm text-white font-medium">
                                ${escapeHTML(torrent.category || torrent.tipo || "—")}
                            </p>
                        </div>

                        <div>
                            <p class="text-xs text-zinc-500 mb-1">Arquivo</p>
                            <p class="text-sm text-white font-medium break-all">
                                ${escapeHTML(torrent.fileName || torrent.arquivo || "—")}
                            </p>
                        </div>

                    </div>

                </section>

                <!-- COMENTÁRIOS -->
                <section class="bg-[#171717] border border-white/10 rounded-2xl p-6 md:p-8 mb-6">

                    <div class="flex items-center gap-2 mb-5">
                        <i data-lucide="message-circle" class="w-5 h-5 text-[#818cf8]"></i>

                        <h2 class="text-lg font-bold text-white">
                            Comentários
                        </h2>

                        <span class="text-sm text-zinc-500">
                            (<span id="torrentCommentsCount">${escapeHTML(obterTotalComentarios(torrent))}</span>)
                        </span>
                    </div>

                    <form id="torrentCommentForm" class="mb-6">

                        <label for="torrentCommentInput" class="block text-sm text-zinc-400 mb-2">
                            Deixe seu comentário
                        </label>

                        <textarea
                            id="torrentCommentInput"
                            maxlength="2000"
                            rows="3"
                            placeholder="Escreva aqui..."
                            class="w-full rounded-xl border border-white/10 bg-[#202124] p-4 text-sm text-white placeholder:text-zinc-600 outline-none focus:border-[#5864be] resize-y"
                        ></textarea>

                        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-3">

                            <p
                                id="torrentCommentFeedback"
                                class="text-xs text-zinc-500"
                                aria-live="polite"
                            >
                                É necessário estar logado para comentar.
                            </p>

                            <button
                                id="torrentCommentSubmit"
                                type="submit"
                                class="inline-flex items-center justify-center gap-2 rounded-lg bg-[#5864be] hover:bg-[#6874ce] px-5 py-3 text-sm font-semibold text-white transition"
                            >
                                <i data-lucide="send" class="w-4 h-4"></i>
                                Enviar comentário
                            </button>

                        </div>
                    </form>

                    <div id="torrentCommentsList"></div>

                </section>

                <!-- DOWNLOAD -->
                <section class="bg-[#171717] border border-white/10 rounded-2xl p-6 md:p-8">

                    <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-5">

                        <div>
                            <h2 class="text-lg font-bold text-white">
                                Download
                            </h2>

                            <p class="text-sm text-zinc-500 mt-1">
                                ${downloadLink
                                    ? "O arquivo está disponível para acesso."
                                    : "O link de download ainda não foi disponibilizado."}
                            </p>
                        </div>

                        ${downloadLink ? `
                            <a
                                href="${escapeHTML(downloadLink)}"
                                target="_blank"
                                rel="noopener noreferrer"
                                class="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5864be] hover:bg-[#6874ce] px-6 py-4 text-sm font-semibold text-white transition"
                            >
                                <i data-lucide="download" class="w-5 h-5"></i>
                                Acessar download
                            </a>
                        ` : `
                            <button
                                type="button"
                                disabled
                                class="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-800 px-6 py-4 text-sm font-semibold text-zinc-500 cursor-not-allowed"
                            >
                                <i data-lucide="download" class="w-5 h-5"></i>
                                Indisponível
                            </button>
                        `}

                    </div>

                </section>

            </div>
        `;

        renderizarComentarios(torrent);
        inicializarFormularioComentarios(torrent);

        window.lucide?.createIcons();

    } catch (error) {
        console.error("Erro ao carregar detalhes:", error);

        container.innerHTML = `
            <div class="bg-[#171717] border border-white/10 rounded-2xl p-8 text-center">

                <i data-lucide="alert-circle" class="w-10 h-10 text-red-400 mx-auto mb-4"></i>

                <h2 class="text-lg font-semibold text-white mb-2">
                    Não foi possível carregar o torrent
                </h2>

                <p class="text-sm text-zinc-500">
                    ${escapeHTML(error.message || "Ocorreu um erro inesperado.")}
                </p>

                <a
                    href="#"
                    data-page="whome"
                    class="inline-flex mt-6 rounded-lg bg-[#5864be] px-5 py-3 text-sm text-white"
                >
                    Voltar para home
                </a>

            </div>
        `;

        window.lucide?.createIcons();
    }
}

/* =====================================
   INICIALIZAÇÃO DE PÁGINAS SPA
===================================== */

function inicializarPaginaAtual() {
    inicializarBuscaHeader();
    inicializarDetalheTorrent();
}

inicializarPaginaAtual();

const pageObserver = new MutationObserver(() => {
    inicializarPaginaAtual();
});

pageObserver.observe(document.documentElement, {
    childList: true,
    subtree: true
});

console.log("GTorrents v3 carregado.");

import { db } from "../firebase/config.js";

import {
    collection,
    addDoc,
    query,
    orderBy,
    limit,
    onSnapshot,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
    getAuth,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// ESTADO
let unsubscribe = null;
let torrents = [];

// AUXILIARES
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function formatSize(bytes) {
    const size = Number(bytes);

    if (!Number.isFinite(size) || size <= 0) return "—";

    const units = ["B", "KB", "MB", "GB", "TB"];
    const index = Math.min(
        Math.floor(Math.log(size) / Math.log(1024)),
        units.length - 1
    );

    return `${(size / Math.pow(1024, index)).toFixed(2)} ${units[index]}`;
}

function isGold(torrent) {
    return torrent.gold === true ||
        torrent.gold === "true" ||
        torrent.gold === "1" ||
        torrent.gold === "on";
}

// FEEDBACK
// POP-UP DE FEEDBACK
function mostrarFeedback(mensagem, sucesso = true) {

    // Remove pop-up anterior
    document.getElementById("uploadPopup")?.remove();

    const popup = document.createElement("div");

    popup.id = "uploadPopup";

    popup.className = `
        fixed inset-0 z-[9999]
        flex items-center justify-center
        p-4 bg-black/70 backdrop-blur-sm
    `;

    popup.innerHTML = `
        <div class="
            w-full max-w-sm
            rounded-2xl p-6
            border border-white/10
            bg-[#151515]
            shadow-2xl
            text-center
            animate-[fadeIn_.2s_ease]
        ">

            <div class="
                w-14 h-14 mx-auto mb-4
                rounded-full flex items-center justify-center
                ${sucesso ? "bg-green-500/10" : "bg-red-500/10"}
            ">
                <i data-lucide="${sucesso ? "check-circle" : "alert-circle"}"
                   class="w-7 h-7 ${sucesso ? "text-green-400" : "text-red-400"}">
                </i>
            </div>

            <h3 class="text-lg font-bold text-white mb-2">
                ${sucesso ? "Torrent enviado!" : "Não foi possível enviar"}
            </h3>

            <p id="uploadPopupMessage"
               class="text-sm text-zinc-400 leading-relaxed mb-6">
            </p>

            <button
                type="button"
                id="uploadPopupClose"
                class="w-full rounded-xl py-3 font-semibold text-white transition hover:brightness-110"
                style="background:var(--accent-strong, #5864be)"
            >
                Entendi
            </button>

        </div>
    `;

    // Mensagem segura
    popup.querySelector("#uploadPopupMessage").textContent = mensagem;

    document.body.appendChild(popup);

    window.lucide?.createIcons();

    // Fechar
    const fechar = () => popup.remove();

    popup.querySelector("#uploadPopupClose")
        .addEventListener("click", fechar);

    popup.addEventListener("click", event => {
        if (event.target === popup) fechar();
    });
}

// USUÁRIO AUTENTICADO
function obterUsuarioAutenticado() {
    const auth = getAuth();

    if (auth.currentUser) {
        return Promise.resolve(auth.currentUser);
    }

    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            unsubscribeAuth();
            reject(new Error("Não foi possível confirmar sua sessão. Entre novamente."));
        }, 10000);

        const unsubscribeAuth = onAuthStateChanged(
            auth,
            user => {
                clearTimeout(timeout);
                unsubscribeAuth();
                resolve(user);
            },
            error => {
                clearTimeout(timeout);
                unsubscribeAuth();
                reject(error);
            }
        );
    });
}

// NOME DO ARQUIVO
function inicializarArquivo() {
    const input = document.getElementById("torrentFile");
    const nome = document.getElementById("torrentFileName");

    if (!input || !nome || input.dataset.initialized) return;

    input.dataset.initialized = "true";

    input.addEventListener("change", () => {
        const file = input.files?.[0];

        if (!file) {
            nome.textContent = "Nenhum arquivo selecionado";
            return;
        }

        if (!file.name.toLowerCase().endsWith(".torrent")) {
            input.value = "";
            nome.textContent = "Nenhum arquivo selecionado";

            mostrarFeedback(
                "Selecione um arquivo com extensão .torrent.",
                false
            );

            return;
        }

        nome.textContent = `${file.name} (${formatSize(file.size)})`;
    });
}

// NORMALIZAR TAGS
function normalizarTags(valor) {
    return [...new Set(
        String(valor || "")
            .split(/[,;\n]+/)
            .map(tag => tag.trim())
            .filter(Boolean)
    )];
}

// CADASTRO
function inicializarFormulario() {
    const form = document.getElementById("torrentUploadForm");

    if (!form || form.dataset.initialized) return;

    form.dataset.initialized = "true";

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const button = document.getElementById("submitTorrent");
        const fileInput = document.getElementById("torrentFile");

        if (button?.disabled) return;

        try {
            const user = await obterUsuarioAutenticado();

            if (!user) {
                throw new Error(
                    "Você precisa estar conectado para enviar um torrent."
                );
            }

            const file = fileInput?.files?.[0] || null;

            if (file && !file.name.toLowerCase().endsWith(".torrent")) {
                throw new Error("O arquivo precisa ter a extensão .torrent.");
            }

            const formData = new FormData(form);

            const name = String(
                formData.get("name") || ""
            ).trim();

            const category = String(
                formData.get("category") || ""
            ).trim();

            if (!name || !category) {
                throw new Error("Preencha o nome e a categoria.");
            }

            if (button) {
                button.disabled = true;

                button.innerHTML = `
                    <i data-lucide="loader-circle" class="w-4 h-4 animate-spin"></i>
                    Enviando...
                `;

                button.classList.add(
                    "opacity-70",
                    "cursor-not-allowed"
                );

                window.lucide?.createIcons();
            }

            // TAGS
            const tagsArray = normalizarTags(
                formData.get("tags")
            );

            const tagsText = tagsArray.join(", ");

            // IDENTIFICAÇÃO DO UPLOADER
            const uploaderName =
                user.displayName ||
                user.email?.split("@")[0] ||
                "Usuário";

            // DADOS DO TORRENT
            // Somente metadados: arquivo não é enviado fisicamente.
            const torrentData = {

                // IDENTIFICAÇÃO
                name,
                category,

                // LINKS
                announceUrl: String(
                    formData.get("announceUrl") || ""
                ).trim(),

                externalLink: String(
                    formData.get("externalLink") || ""
                ).trim(),

                // GRUPO E CLASSIFICAÇÃO
                teams: String(
                    formData.get("teams") || ""
                ).trim(),

                tags: tagsText,
                tagsArray,

                description: String(
                    formData.get("description") || ""
                ).trim(),

                // OPÇÕES
                gold: form.querySelector('[name="gold"]')?.checked === true,

                restricted: form.querySelector('[name="restricted"]')?.checked === true,

                // ARQUIVO
                fileName: file?.name || "",
                size: file?.size || 0,

                // UPLOADER
                uploader: uploaderName,
                uploaderName,
                uploaderEmail: user.email || "",
                uploaderUid: user.uid,
                uploaderPhotoURL: user.photoURL || "",

                // ESTATÍSTICAS INICIAIS
                downloads: 0,
                seeders: 0,
                leechers: 0,
                completed: 0,

                // MODERAÇÃO
                status: "pending",
                approved: false,

                // DATA
                createdAt: serverTimestamp()
            };

            // FIRESTORE
            await addDoc(
                collection(db, "torrents"),
                torrentData
            );

            // LIMPAR FORMULÁRIO
            form.reset();

            const fileName = document.getElementById("torrentFileName");

            if (fileName) {
                fileName.textContent = "Nenhum arquivo selecionado";
            }

            mostrarFeedback(
                "Torrent cadastrado com sucesso! Aguardando análise.",
                true
            );

        } catch (error) {
            console.error("Erro ao cadastrar torrent:", error);

            mostrarFeedback(
                error.message || "Não foi possível cadastrar o torrent.",
                false
            );

        } finally {
            if (button) {
                button.disabled = false;

                button.classList.remove(
                    "opacity-70",
                    "cursor-not-allowed"
                );

                button.innerHTML = `
                    <i data-lucide="upload-cloud" class="w-4 h-4"></i>
                    Enviar torrent
                `;

                window.lucide?.createIcons();
            }
        }
    });
}

// LISTAGEM AUXILIAR
function renderizar(tbody, dados) {
    if (!tbody) return;

    tbody.innerHTML = dados.length
        ? dados.map(t => `
            <tr class="border-b border-white/5 hover:bg-white/[0.04] transition">

                <td class="px-5 py-4 text-left">
                    <div class="flex items-center gap-2">

                        ${isGold(t) ? `
                            <img
                                src="assets/images/free.gif"
                                alt=""
                                title="Gold"
                                class="inline-block shrink-0"
                            >
                        ` : ""}

                        <span class="text-white font-medium">
                            ${escapeHTML(t.name || t.fileName || "—")}
                        </span>

                    </div>
                </td>

                <td class="px-4 py-4 text-center text-sm text-zinc-400">
                    ${escapeHTML(t.category || "—")}
                </td>

                <td class="px-4 py-4 text-center text-zinc-400">
                    ${escapeHTML(t.downloads ?? "—")}
                </td>

                <td class="px-4 py-4 text-center text-green-400">
                    ${escapeHTML(t.seeders ?? "—")}
                </td>

                <td class="px-4 py-4 text-center text-orange-400">
                    ${escapeHTML(t.leechers ?? "—")}
                </td>

                <td class="px-4 py-4 text-center text-zinc-400">
                    ${escapeHTML(t.completed ?? "—")}
                </td>

                <td class="px-4 py-4 text-center text-zinc-400">
                    ${formatSize(t.size)}
                </td>

                <td class="px-4 py-4 text-center text-zinc-400">
                    ${escapeHTML(t.teams || "—")}
                </td>

            </tr>
        `).join("")
        : `
            <tr>
                <td colspan="8" class="text-center py-8 text-zinc-500">
                    Nenhum torrent encontrado.
                </td>
            </tr>
        `;
}

// ATUALIZAR TABELAS
function atualizarTabelas() {
    const latest = document.getElementById("latestTorrents");
    const good = document.getElementById("goodTorrents");

    const count = document.getElementById("torrentCount");
    const goldCount = document.getElementById("goodTorrentCount");

    const search = document.getElementById("searchTorrents");
    const termo = search?.value?.trim().toLowerCase() || "";

    const filtrados = torrents.filter(t =>
        [
            t.name,
            t.fileName,
            t.category,
            t.teams,
            t.uploader,
            t.tagsText,
            t.tags
        ].some(value => {
            const texto = Array.isArray(value)
                ? value.join(" ")
                : String(value || "");

            return texto.toLowerCase().includes(termo);
        })
    );

    const gold = filtrados.filter(isGold);

    renderizar(latest, filtrados);
    renderizar(good, gold);

    if (count) count.textContent = filtrados.length;
    if (goldCount) goldCount.textContent = gold.length;
}

// CARREGAR LISTA
function carregarLista() {
    const latest = document.getElementById("latestTorrents");
    const good = document.getElementById("goodTorrents");

    if (!latest && !good) return;

    if (unsubscribe) {
        unsubscribe();
        unsubscribe = null;
    }

    const q = query(
        collection(db, "torrents"),
        orderBy("createdAt", "desc"),
        limit(100)
    );

    unsubscribe = onSnapshot(
        q,
        snapshot => {
            torrents = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));

            atualizarTabelas();
        },
        error => {
            console.error("Erro ao carregar torrents:", error);
        }
    );
}

// INICIALIZAÇÃO
export function inicializarUploads() {
    inicializarArquivo();
    inicializarFormulario();

    const search = document.getElementById("searchTorrents");

    if (search && !search.dataset.initialized) {
        search.dataset.initialized = "true";
        search.addEventListener("input", atualizarTabelas);
    }

    const refresh = document.getElementById("refreshTorrents");

    if (refresh && !refresh.dataset.initialized) {
        refresh.dataset.initialized = "true";
        refresh.addEventListener("click", carregarLista);
    }

    carregarLista();
}
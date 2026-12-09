
import {
    addDoc,
    collection,
    query,
    orderBy,
    limit,
    onSnapshot,
    doc,
    updateDoc,
    deleteDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { db } from "../firebase/config.js";

// CONFIGURAÇÃO
const notificationsRef = collection(db, "notifications");
const allowedRoles = ["adm", "ops"];

let notifications = [];
let unsubscribeNotifications = null;
let notificationsStarted = false;
let documentClickInitialized = false;
let activeList = null;

// CREATE
export async function createNotification(user, notification = {}) {
    if (!user?.uid) {
        throw new Error("Usuário inválido.");
    }

    if (!allowedRoles.includes(user.role)) {
        return null;
    }

    return addDoc(notificationsRef, {
        type: notification.type || "system",
        title: notification.title || "Notificação",
        message: notification.message || "Nova notificação.",
        userId: user.uid,
        userName: user.name || user.email || "Usuário",
        userRole: user.role,
        read: false,
        createdAt: serverTimestamp()
    });
}

// READ
export function listenNotifications(callback, onError = console.error) {
    const q = query(
        notificationsRef,
        orderBy("createdAt", "desc"),
        limit(50)
    );

    return onSnapshot(q, callback, onError);
}

// UPDATE
export async function markNotificationAsRead(id) {
    if (!id) {
        throw new Error("ID obrigatório.");
    }

    await updateDoc(doc(db, "notifications", id), {
        read: true
    });
}

// DELETE
export async function deleteNotification(id) {
    if (!id) {
        throw new Error("ID obrigatório.");
    }

    await deleteDoc(doc(db, "notifications", id));
}

// TESTE
export async function testNotification(user) {
    return createNotification(user, {
        type: "test",
        title: "Teste de notificação",
        message: "O serviço está funcionando."
    });
}

// DATA
function formatDate(timestamp) {
    if (!timestamp?.toDate) {
        return "Agora";
    }

    return timestamp.toDate().toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
    });
}

// RENDERIZAÇÃO
function renderNotifications() {
    const list = document.querySelector("[data-notification-list]");
    const count = document.querySelector("[data-notification-count]");

    if (count) {
        const unread = notifications.filter(item => !item.read).length;

        count.textContent = unread > 99 ? "99+" : String(unread);
        count.classList.toggle("hidden", unread === 0);
    }

    if (!list) return;

    list.replaceChildren();

    if (!notifications.length) {
        const empty = document.createElement("p");

        empty.className =
            "py-6 text-center text-sm text-[var(--muted)]";

        empty.textContent = "Nenhuma notificação.";

        list.appendChild(empty);
        return;
    }

    notifications.forEach(item => {
        const card = document.createElement("div");

        card.className = [
            "mb-2 flex gap-3 rounded-xl border",
            "border-[var(--border)] p-3",
            item.read ? "opacity-60" : "bg-[var(--surface-2)]"
        ].join(" ");

        const content = document.createElement("div");
        content.className = "min-w-0 flex-1";

        const title = document.createElement("p");
        title.className = "text-sm font-bold text-[var(--text)]";
        title.textContent = item.title || "Notificação";

        const message = document.createElement("p");
        message.className = "mt-1 text-xs text-[var(--muted)]";
        message.textContent = item.message || "";

        const date = document.createElement("p");
        date.className = "mt-2 text-[10px] text-[var(--muted)]";
        date.textContent = formatDate(item.createdAt);

        content.append(title, message, date);

        const actions = document.createElement("div");
        actions.className = "flex flex-col gap-2";

        if (!item.read) {
            const readButton = document.createElement("button");

            readButton.type = "button";
            readButton.dataset.action = "read";
            readButton.dataset.id = item.id;
            readButton.className = "text-xs text-sky-400";
            readButton.textContent = "Lida";

            actions.appendChild(readButton);
        }

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.dataset.action = "delete";
        deleteButton.dataset.id = item.id;
        deleteButton.className = "text-xs text-red-400";
        deleteButton.textContent = "Excluir";

        actions.appendChild(deleteButton);

        card.append(content, actions);
        list.appendChild(card);
    });
}

// AÇÕES DA LISTA
function initNotificationActions(list) {
    if (!list || list.dataset.initialized === "true") {
        return;
    }

    list.dataset.initialized = "true";

    list.addEventListener("click", async event => {
        const button = event.target.closest("button[data-action]");

        if (!button || !list.contains(button)) {
            return;
        }

        const id = button.dataset.id;
        const action = button.dataset.action;

        if (!id || button.disabled) {
            return;
        }

        button.disabled = true;

        try {
            if (action === "read") {
                await markNotificationAsRead(id);
            }

            if (action === "delete") {
                await deleteNotification(id);
            }
        } catch (error) {
            console.error("Erro na ação da notificação:", error);
            button.disabled = false;
        }
    });
}

// DROPDOWN
function initDropdown() {
    const btn = document.getElementById("notificationBtn");
    const dropdown = document.getElementById("notificationDropdown");

    if (!btn || !dropdown || btn.dataset.initialized === "true") {
        return;
    }

    btn.dataset.initialized = "true";

    btn.addEventListener("click", event => {
        event.stopPropagation();

        const opening = dropdown.classList.contains("hidden");

        dropdown.classList.toggle("hidden", !opening);
        btn.setAttribute("aria-expanded", String(opening));

        if (opening) {
            dropdown.style.position = "fixed";
            dropdown.style.top =
                window.innerWidth <= 767 ? "76px" : "88px";
            dropdown.style.right = "12px";
            dropdown.style.left = "auto";
            dropdown.style.zIndex = "2147483647";
        }
    });

    dropdown.addEventListener("click", event => {
        event.stopPropagation();
    });
}

// FECHAR DROPDOWN
function initDocumentClick() {
    if (documentClickInitialized) return;

    documentClickInitialized = true;

    document.addEventListener("click", () => {
        const dropdown = document.getElementById(
            "notificationDropdown"
        );

        const btn = document.getElementById("notificationBtn");

        dropdown?.classList.add("hidden");
        btn?.setAttribute("aria-expanded", "false");
    });
}

// FIRESTORE AUTOMÁTICO
function startNotifications() {
    if (notificationsStarted) return;

    try {
        unsubscribeNotifications = listenNotifications(
            snapshot => {
                notifications = snapshot.docs.map(document => ({
                    id: document.id,
                    ...document.data()
                }));

                renderNotifications();
            },
            error => {
                console.error(
                    "Erro ao carregar notificações do Firestore:",
                    error
                );
            }
        );

        notificationsStarted = true;

        console.log("[OMDA Notifications] Monitoramento ativo.");
    } catch (error) {
        console.error(
            "[OMDA Notifications] Falha ao iniciar:",
            error
        );
    }
}

// INICIALIZAÇÃO DA INTERFACE
function initService() {
    initDropdown();
    initDocumentClick();

    const list = document.querySelector(
        "[data-notification-list]"
    );

    // Só inicializa/renderiza quando a lista é nova
    if (list && list !== activeList) {
        activeList = list;

        initNotificationActions(list);
        renderNotifications();
    }

    // Aguarda o header dinâmico
    const btn = document.getElementById("notificationBtn");
    const dropdown = document.getElementById(
        "notificationDropdown"
    );

    if (btn && dropdown) {
        startNotifications();
    }
}

// OBSERVA HEADER DINÂMICO
function observeHeader() {
    initService();

    const observer = new MutationObserver(() => {
        initService();
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
}

// INÍCIO AUTOMÁTICO DO SERVIÇO
if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        observeHeader,
        { once: true }
    );
} else {
    observeHeader();
}


import {
    initSession,
    logout
} from "../../services/sessionService.js";

let currentUser = null;

const mediaMobile = window.matchMedia("(max-width: 1023px)");

function updateAuthUI(user) {
    currentUser = user;
    renderAuthUI();
}

function renderAuthUI() {
    const mobile = mediaMobile.matches;

    document.documentElement.dataset.authState =
        currentUser ? "logged" : "guest";

    document.querySelectorAll("[data-auth]").forEach(element => {
        const auth = element.dataset.auth;
        const device = element.dataset.device;
        const display = element.dataset.display || "block";

        const authAllowed =
            auth === "all" ||
            (auth === "logged" && !!currentUser) ||
            (auth === "guest" && !currentUser);

        const deviceAllowed =
            !device ||
            (device === "mobile" && mobile) ||
            (device === "desktop" && !mobile);

        element.style.display =
            authAllowed && deviceAllowed ? display : "none";
    });

    document.querySelectorAll('[data-action="logout"]').forEach(button => {
        button.onclick = logout;
    });

    const app = document.getElementById("app");
    const loader = document.getElementById("loader");

    if (app) app.hidden = false;
    if (loader) loader.hidden = true;
}

export function initAuthUI() {
    initSession(updateAuthUI);

    mediaMobile.addEventListener("change", renderAuthUI);
}

// Permite reaplicar após carregar componentes dinamicamente.
export function refreshAuthUI() {
    renderAuthUI();
}

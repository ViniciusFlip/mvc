
import {
    signInWithEmailAndPassword,
    signInWithPopup,
    GoogleAuthProvider,
    sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
    doc,
    getDoc,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { auth, db } from "../firebase/config.js";


/* CONFIGURAÇÃO */

const ENABLE_GOOGLE_LOGIN = false; // true para habilitar login com Google, false para desabilitar


/* GOOGLE: VISIBILIDADE */

function configureGoogleLogin() {

    document.querySelectorAll(
        "#continueWithGoogle, #quickGoogleButton"
    ).forEach(button => {

        button.classList.toggle(
            "hidden",
            !ENABLE_GOOGLE_LOGIN
        );

    });

}


/* OBSERVAR COMPONENTES DINÂMICOS */

configureGoogleLogin();

const observer = new MutationObserver(() => {
    configureGoogleLogin();
});

observer.observe(document.documentElement, {
    childList: true,
    subtree: true
});


/* STATUS */

function showStatus(element, message, error = false) {

    if (!element) return;

    element.textContent = message;

    element.className = error
        ? "mt-2 min-h-[18px] text-center text-[11px] text-red-400"
        : "mt-2 min-h-[18px] text-center text-[11px] text-white/45";

}


/* USUÁRIO FIRESTORE */

async function redirectAfterLogin(user) {

    console.log("LOGIN:", user.email);
    console.log("UID:", user.uid);

    const userRef = doc(db, "users", user.uid);
    const snapshot = await getDoc(userRef);

    if (!snapshot.exists()) {

        await setDoc(userRef, {
            uid: user.uid,
            email: user.email || "",
            role: "user",
            createdAt: serverTimestamp()
        });

    }

    console.log("LOGIN CONCLUÍDO");

  window.location.assign("/?v=1796737636555&page=whome");
}


/* LOGIN E-MAIL */

async function authenticateWithEmail(
    email,
    password,
    button,
    statusElement
) {

    if (!email || !password) {

        showStatus(
            statusElement,
            "Preencha e-mail e senha.",
            true
        );

        return;

    }

    try {

        if (button) button.disabled = true;

        showStatus(statusElement, "Entrando...");

        const result = await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        await redirectAfterLogin(result.user);

    } catch (error) {

        console.error("ERRO LOGIN:", error);

        const messages = {
            "auth/invalid-credential": "E-mail ou senha incorretos.",
            "auth/wrong-password": "E-mail ou senha incorretos.",
            "auth/user-not-found": "E-mail ou senha incorretos.",
            "auth/invalid-email": "Digite um e-mail válido.",
            "auth/too-many-requests": "Muitas tentativas. Tente novamente mais tarde.",
            "auth/network-request-failed": "Verifique sua conexão."
        };

        showStatus(
            statusElement,
            messages[error.code] || "Não foi possível entrar. Tente novamente.",
            true
        );

        if (button) button.disabled = false;

    }

}


/* LOGIN GOOGLE */

async function authenticateWithGoogle(button, statusElement) {

    if (!ENABLE_GOOGLE_LOGIN) return;

    try {

        if (button) button.disabled = true;

        showStatus(statusElement, "Conectando com Google...");

        const provider = new GoogleAuthProvider();

        const result = await signInWithPopup(auth, provider);

        await redirectAfterLogin(result.user);

    } catch (error) {

        console.error("ERRO GOOGLE:", error);

        const cancelled = error.code === "auth/popup-closed-by-user";

        showStatus(
            statusElement,
            cancelled ? "" : "Não foi possível entrar com Google.",
            !cancelled
        );

        if (button) button.disabled = false;

    }

}


/* RECUPERAÇÃO DE SENHA */

async function resetPassword(email, button, statusElement) {

    if (!email) {

        showStatus(
            statusElement,
            "Informe seu e-mail primeiro.",
            true
        );

        return;

    }

    try {

        if (button) button.disabled = true;

        showStatus(statusElement, "Enviando recuperação...");

        await sendPasswordResetEmail(auth, email);

        showStatus(
            statusElement,
            "Link de recuperação enviado para seu e-mail."
        );

    } catch (error) {

        console.error("ERRO RESET:", error);

        const messages = {
            "auth/invalid-email": "Digite um e-mail válido.",
            "auth/user-not-found": "Não encontramos uma conta com esse e-mail.",
            "auth/too-many-requests": "Muitas tentativas. Tente novamente mais tarde."
        };

        showStatus(
            statusElement,
            messages[error.code] || "Não foi possível recuperar a senha.",
            true
        );

    } finally {

        if (button) button.disabled = false;

    }

}


/* LOGIN RÁPIDO: ABRIR / FECHAR */

function toggleQuickLogin(force) {

    const panel = document.getElementById("quickLoginPanel");

    if (!panel) {

        console.warn("Painel quickLoginPanel não encontrado no header.");

        return;

    }

    const isOpen = panel.dataset.open === "true";

    const open = typeof force === "boolean"
        ? force
        : !isOpen;

    panel.dataset.open = String(open);

    panel.classList.toggle("grid-rows-[1fr]", open);
    panel.classList.toggle("grid-rows-[0fr]", !open);

    panel.classList.toggle("opacity-100", open);
    panel.classList.toggle("opacity-0", !open);

    panel.setAttribute("aria-hidden", String(!open));

    document.querySelectorAll("[data-login-toggle]").forEach(button => {
        button.setAttribute("aria-expanded", String(open));
    });

    if (open) {

        setTimeout(() => {
            document.getElementById("quickEmail")?.focus();
        }, 300);

    }

}


/* EVENTOS DE CLIQUE */

document.addEventListener("click", event => {

    const toggle = event.target.closest("[data-login-toggle]");

    if (toggle) {

        event.preventDefault();

        toggleQuickLogin();

        return;

    }


    /* GOOGLE COMPLETO */

    const google = event.target.closest("#continueWithGoogle");

    if (google) {

        authenticateWithGoogle(
            google,
            document.getElementById("loginStatus")
        );

        return;

    }


    /* GOOGLE RÁPIDO */

    const quickGoogle = event.target.closest("#quickGoogleButton");

    if (quickGoogle) {

        authenticateWithGoogle(
            quickGoogle,
            document.getElementById("quickLoginStatus")
        );

        return;

    }


    /* RECUPERAÇÃO: ABRIR BOX COMPLETO */

    const resetToggle = event.target.closest("#resetPassword");

    if (resetToggle) {

        const box = document.getElementById("resetPasswordBox");

        box?.classList.toggle("hidden");

        return;

    }


    /* RECUPERAÇÃO: FORMULÁRIO COMPLETO */

    const confirmReset = event.target.closest("#confirmResetPassword");

    if (confirmReset) {

        resetPassword(
            document.getElementById("email")?.value.trim(),
            confirmReset,
            document.getElementById("loginStatus")
        );

        return;

    }


    /* RECUPERAÇÃO: LOGIN RÁPIDO */

    const quickReset = event.target.closest("#quickResetPassword");

    if (quickReset) {

        resetPassword(
            document.getElementById("quickEmail")?.value.trim(),
            quickReset,
            document.getElementById("quickLoginStatus")
        );

    }

});


/* EVENTOS DOS FORMULÁRIOS */

document.addEventListener("submit", event => {

    const form = event.target;

    /* LOGIN COMPLETO */

    if (form.id === "loginForm") {

        event.preventDefault();

        authenticateWithEmail(
            document.getElementById("email")?.value.trim(),
            document.getElementById("password")?.value,
            document.getElementById("loginButton"),
            document.getElementById("loginStatus")
        );

        return;

    }


    /* LOGIN RÁPIDO */

    if (form.id === "quickLoginForm") {

        event.preventDefault();

        authenticateWithEmail(
            document.getElementById("quickEmail")?.value.trim(),
            document.getElementById("quickPassword")?.value,
            document.getElementById("quickLoginButton"),
            document.getElementById("quickLoginStatus")
        );

    }

});


/* FUNÇÃO GLOBAL */

window.toggleQuickLogin = toggleQuickLogin;


console.log("OMDA SYSOPS v2.4 carregado.");


import { db } from "../firebase/config.js";

import {
    collection,
    query,
    where,
    getCountFromServer
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
    getAuth,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

let iniciado = false;
let unsubscribeAuth = null;

async function atualizarContador(uid) {
    const elementos = document.querySelectorAll("[data-user-uploads]");

    if (!uid) {
        elementos.forEach(element => {
            element.textContent = "0";
        });
        return;
    }

    try {
        const uploadsQuery = query(
            collection(db, "torrents"),
            where("uploaderUid", "==", uid)
        );

        const resultado = await getCountFromServer(uploadsQuery);
        const total = resultado.data().count;

        document.querySelectorAll("[data-user-uploads]").forEach(element => {
            element.textContent = total.toLocaleString("pt-BR");
        });

    } catch (error) {
        console.error("Erro ao consultar uploads:", error);
    }
}

export function inicializarUploadStats() {
    if (iniciado) return;

    iniciado = true;

    const auth = getAuth();

    unsubscribeAuth = onAuthStateChanged(auth, user => {
        atualizarContador(user?.uid || null);
    });
}

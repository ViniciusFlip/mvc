// perm.js

import { onAuthStateChanged } from
"https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import { doc, getDoc } from
"https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { auth, db } from "../../firebase/config.js";


const permissions = {

    ops: [
        "home",
        "fansubs",
        "torrents",
        "recentes",
        "mangas",
        "conquistas",
        "crc",
        "forum",
        "regras",
        "faq",
        "top10",
        "tracker-stats",
        "bank",
        "invite",
        "teams-view",
        "forums",
        "memberlist",
        "staff",
        "propagandas",
        "wiki",
        "uploads",
        "usuarios",
        "superchat",
        "perfil",
        "detalhe"
    ],

    adm: [
        "home",
        "torrents",
        "perfil"
    ],

    user: [
        "home",
        "torrents",
        "perfil"
    ]

};

function updateSidebar(role) {

    const allowed = permissions[role] || [];

    // Role no card
    const roleElement = document.querySelector("#sidebar [data-user-role]");

    if (roleElement) {
        roleElement.textContent = role;
    }

    // Itens do menu
    document.querySelectorAll("#sidebar [data-page]").forEach(item => {

        const page = item.dataset.page;

        item.classList.toggle(
            "hidden",
            !allowed.includes(page)
        );

    });

}


onAuthStateChanged(auth, async (user) => {

    if (!user) return;

    const snapshot = await getDoc(
        doc(db, "users", user.uid)
    );

    if (!snapshot.exists()) return;

    const { role } = snapshot.data();

    updateSidebar(role);

});
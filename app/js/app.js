import {
    collection,
    getDocs,
    query,
    orderBy,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { db } from "../firebase/config.js";
import { logout } from "../services/sessionService.js";
import {
    initAuthUI,
    refreshAuthUI
} from "./auth/authUI.js";
import {
    inicializarUploads, 
} from "../services/uploads.js";

import { carregarTorrents } from "../services/gtorrents.js";
import { inicializarUploadStats } from "../services/upload-stats.js";

import ChatService from "../services/chat/chatservice.js";
// =====================================================
// CONFIG
// =====================================================

const SIDEBAR_KEY = "sidebarState";

// =====================================================
// TEMA
// =====================================================
 
// =====================================================
// TEMA
// =====================================================

const THEME_KEY = "theme";

function applyTheme(theme) {
    const isDark = theme === "dark";

    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.classList.toggle("light", !isDark);

    localStorage.setItem(THEME_KEY, theme);
}

function toggleTheme() {
    const isDark = document.documentElement.classList.contains("dark");

    applyTheme(isDark ? "light" : "dark");
}

// INICIALIZAÇÃO: DARK COMO PADRÃO
applyTheme("dark");
// =====================================================
// DROPDOWN
// =====================================================

document.addEventListener("click", (event) => {
    const button = event.target.closest(".dropdown-toggle");

    if (!button) return;

    button.parentElement.classList.toggle("open");
});


 // =====================================================
 // SIDEBAR
 // =====================================================
function toggleSidebar() {
    const sidebar = document.getElementById("box-sidebar");
    const overlay = document.getElementById("sidebarOverlay");

    if (!sidebar) return;

    if (window.innerWidth < 1024) {
        const abrir = sidebar.classList.contains("-translate-x-full");

        sidebar.classList.toggle("-translate-x-full", !abrir);
        overlay?.classList.toggle("hidden", !abrir);

        return;
    }

    sidebar.classList.toggle("collapsed");
}

window.toggleSidebar = toggleSidebar;
window.toggleSidebar = toggleSidebar;
// =====================================================
// CLIQUE FORA - MOBILE
// =====================================================

document.addEventListener("click", (event) => {
    if (window.innerWidth >= 1280) return;

    const sidebar = document.getElementById("box-sidebar");
    const overlay = document.getElementById("sidebarOverlay");

    if (!sidebar || sidebar.classList.contains("-translate-x-full")) return;

    if (
        !sidebar.contains(event.target) &&
        !event.target.closest('[onclick="toggleSidebar()"]')
    ) {
        sidebar.classList.add("-translate-x-full");
        overlay?.classList.add("hidden");
    }
});

function closeMobileSidebar() {
    if (window.innerWidth >= 1280) return;

    const sidebar =
        document.getElementById("sidebar");

    if (!sidebar) return;

    sidebar.classList.add("-translate-x-full");

    updateSidebarIcon(false);
}



// =====================================================
// CLIQUE FORA - MOBILE
// =====================================================

document.addEventListener("click", (event) => {
    if (window.innerWidth >= 1280) return;

    const sidebar =
        document.getElementById("sidebar");

    if (!sidebar) return;

    if (
        sidebar.classList.contains(
            "-translate-x-full"
        )
    ) {
        return;
    }

    const clickedInside =
        sidebar.contains(event.target);

    const clickedToggle =
        event.target.closest(
            '[onclick="toggleSidebar()"]'
        );

    if (
        !clickedInside &&
        !clickedToggle
    ) {
        closeMobileSidebar();
    }
});

// =====================================================
// RESIZE
// =====================================================



// =====================================================
// USER MENU
// =====================================================

function initUserMenu() {
    const userMenuBtn =
        document.getElementById("userMenuBtn");

    const userSidebar =
        document.getElementById("user-sidebar");

    if (
        !userMenuBtn ||
        !userSidebar
    ) {
        return;
    }

    userMenuBtn.onclick = () => {
        userSidebar.classList.toggle("hidden");
    };
}

// =====================================================
// HEADER
// =====================================================

function checkHeader() {
    const headerContainer =
        document.getElementById("header");

    if (!headerContainer) return;
}

checkHeader();

window.addEventListener(
    "resize",
    checkHeader
);

// =====================================================
// SWIPER
// =====================================================


function initSwiper() {
    if (typeof Swiper === "undefined") return;

    const configs = [
        {
            selector: ".heroSwiper",
            progress: ".mobile-progress",
            counter: ".mobile-counter"
        },
        {
            selector: ".desktopHeroSwiper",
            progress: ".desktop-progress",
            counter: ".desktop-counter"
        }
    ];

    configs.forEach(config => {
        const element = document.querySelector(config.selector);

        if (!element || element.swiper) return;

        const progress = element.querySelector(config.progress);
        const counter = element.querySelector(config.counter);

        const swiper = new Swiper(element, {
            loop: true,
            effect: "fade",
            fadeEffect: {
                crossFade: true
            },
            speed: 1000,
            autoplay: {
                delay: 6500,
                disableOnInteraction: false,
                pauseOnMouseEnter: true
            },
            allowTouchMove: true,
            grabCursor: true,
            keyboard: {
                enabled: true
            },
            on: {
                init() {
                    update(this);
                },
                slideChange() {
                    update(this);
                },
                autoplayTimeLeft(swiper, time, percentage) {
                    if (progress) {
                        progress.style.width = `${(1 - percentage) * 100}%`;
                    }
                }
            }
        });

        function update(instance) {
            const current = String(instance.realIndex + 1).padStart(2, "0");
            const total = String(instance.slides.length / 1).padStart(2, "0");

            if (counter) {
                counter.textContent = `${current} / 03`;
            }

            if (progress) {
                progress.style.width = "0%";
            }
        }
    });
}

initSwiper();


// =====================================================
// USUÁRIOS
// =====================================================

 

// =====================================================
// MENU ATIVO
// =====================================================

function setActiveMenu(page) {
    document
        .querySelectorAll("[data-page]")
        .forEach((el) => {
            el.classList.remove(
                "bg-[#5864be]",
                "text-white"
            );
        });

    const active =
        document.querySelector(
            `[data-page="${page}"]`
        );

    if (active) {
        active.classList.add(
            "bg-[#5864be]",
            "text-white"
        );
    }
}

// =====================================================
// INCLUDE
// =====================================================

// =====================================
// INCLUIR COMPONENTES HTML
// =====================================

async function include(id, file) {
    const el = document.getElementById(id);

    if (!el) return false;

    try {
        const response = await fetch(file);

        if (!response.ok) {
            throw new Error(`${response.status} - ${file}`);
        }

        const html = await response.text();

        el.innerHTML = html;

        refreshAuthUI();

        return true;

    } catch (error) {
        console.error(`Erro ao incluir ${file}:`, error);
        return false;
    }
}

// =====================================
// CARREGAMENTO DOS COMPONENTES
// =====================================

async function carregarComponentes() {

    await Promise.all([

        // Componentes padrão
        include("headerContainer", "componentes/header.html"),
        include("sidebarContainer", "componentes/sidebar.html"),

        // Componentes da Hub
        include("wheader", "componentes/wheader.html"),
        include("wsidebar", "componentes/wsidebar.html"),
        include("wfooter", "componentes/wfooter.html")

     
        

    ]);
   
    // Atualiza os ícones após carregar os HTMLs
    window.lucide?.createIcons();
}


// =====================================
// INICIALIZAÇÃO
// =====================================

document.addEventListener("DOMContentLoaded", () => {
    carregarComponentes();
    initAuthUI();
});

// =====================================================
// NAVEGAÇÃO
// =====================================================

document.addEventListener(
    "click",
    (event) => {
        const link =
            event.target.closest("[data-page]");

        if (!link) return;

        event.preventDefault();

        const page =
            link.dataset.page;

        if (!page) return;

        loadPage(page);
    }
);

// =====================================================
// LOAD PAGE
// =====================================================

async function loadPage(
    page,
    updateHistory = true
) {
    if (!page) {
        page = "home";
    }

    const cleanPage =
        String(page)
            .replace(/\.html$/i, "")
            .replace(
                /[^a-zA-Z0-9_-]/g,
                ""
            );

    const content =
        document.getElementById("content");

    if (!content) {
        console.error(
            'Elemento "content" não encontrado.'
        );
        return;
    }

    content.innerHTML = `
        <div
            class="
                p-10
                flex
                items-center
                justify-center
                text-zinc-500
            "
        >
            Carregando...
        </div>
    `;

    try {
      const paginaHub = document.body.dataset.pagina === "hub";

const arquivoPagina =
    cleanPage === "home" && paginaHub
        ? "site"
        : cleanPage;

const response = await fetch(
    `./pages/${arquivoPagina}.html`,
    {
        cache: "no-cache"
    }
);
        if (!response.ok) {
            throw new Error(
                `HTTP ${response.status}`
            );
        }

        const html =
            await response.text();

        content.innerHTML = html;
// Aplica autenticação ao conteúdo recém-carregado
refreshAuthUI();

initPageHook();
    
     if (cleanPage === "whome") {
   carregarTorrents();
}
if (cleanPage === "uploads") {
    inicializarUploads();
}
        // URL
        if (updateHistory) {
            const url =
                new URL(
                    window.location.href
                );

            url.searchParams.set(
                "page",
                cleanPage
            );

            history.pushState(
                {
                    page: cleanPage
                },
                "",
                url
            );
        }

        // Menu
        setActiveMenu(cleanPage);

        // Lucide
        if (window.lucide) {
            lucide.createIcons();
        }

       

        // User menu
        initUserMenu();

        // Sidebar
        

        // HOME
        if (cleanPage === "whome") {
            requestAnimationFrame(() => {
                initSwiper();
                carregarTorrents();
               
            });
        }
 
        
        if (cleanPage === "torrents") {
            requestAnimationFrame(() => {
                 carregarTorrents();
            });
        }
        if (cleanPage === "superchat") {
  import("../services/chat/superchat.js")
    .then(({ initSuperChat }) => initSuperChat())
    .catch(console.error);
}
    } catch (error) {
        console.error(
            "Erro ao carregar página:",
            cleanPage,
            error
        );

        content.innerHTML = `
            <div
                class="
                    m-6
                    p-6
                    rounded-2xl
                    border
                    border-red-500/20
                    bg-red-500/5
                    text-red-400
                "
            >
                <p class="font-semibold">
                    Erro ao carregar a página
                </p>

                <p class="text-sm mt-2 text-red-400/70">
                    ${cleanPage}
                </p>

                <p class="text-xs mt-3 text-zinc-500">
                    Verifique se existe:
                    ./pages/${cleanPage}.html
                </p>
            </div>
        `;
    }
}

 

// =====================================================
// NOTIFICAÇÕES
// =====================================================

function loadNotifications() {
    const notificationCount =
        document.getElementById(
            "notificationCount"
        );

    const notificationList =
        document.getElementById(
            "notificationList"
        );

    if (!notificationList) {
        return;
    }

    const q =
        query(
            collection(
                db,
                "notifications"
            ),
            orderBy(
                "createdAt",
                "desc"
            )
        );

    onSnapshot(
        q,
        (snapshot) => {
            if (notificationCount) {
                notificationCount.textContent =
                    snapshot.size;

                notificationCount.classList.toggle(
                    "hidden",
                    snapshot.size === 0
                );
            }

            notificationList.innerHTML = "";

            snapshot.forEach((doc) => {
                const data =
                    doc.data();

                const loginDate =
                    data.createdAt?.toDate
                        ? data.createdAt.toDate()
                        : new Date(
                            data.createdAt
                        );

                const formattedDate =
                    loginDate.toLocaleString(
                        "pt-BR",
                        {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit"
                        }
                    );

                notificationList.innerHTML += `
                    <div
                        class="
                            p-3
                            rounded-xl
                            bg-slate-800
                            border
                            border-slate-700
                        "
                    >

                        <h4
                            class="
                                text-white
                                font-semibold
                                text-sm
                            "
                        >
                            ${data.title || ""}
                        </h4>

                        <p
                            class="
                                text-slate-400
                                text-sm
                            "
                        >
                            ${data.message || ""}
                        </p>

                        <div
                            class="
                                mt-2
                                flex
                                items-center
                                gap-2
                            "
                        >

                            <i
                                data-lucide="clock"
                                class="
                                    w-3
                                    h-3
                                    text-indigo-400
                                "
                            ></i>

                            <span
                                class="
                                    text-xs
                                    text-slate-500
                                "
                            >
                                ${formattedDate}
                            </span>

                        </div>

                    </div>
                `;
            });

            if (window.lucide) {
                lucide.createIcons();
            }
        }
    );
}

// =====================================================
// LOGOUT
// =====================================================

function initLogout() {
    document
        .querySelectorAll("[data-logout]")
        .forEach((button) => {

            button.onclick = async () => {

                const confirmed =
                    confirm(
                        "Deseja realmente sair do sistema?"
                    );

                if (!confirmed) {
                    return;
                }

                await logout();
            };

        });
}

// =====================================================
// INICIALIZAÇÃO
// =====================================================

async function init() {
    console.log(
        "Portal OMDA iniciando..."
    );

    // Componentes
    await include(
        "header",
        "./componentes/header.html"
    );

    await include(
        "footer",
        "./componentes/footer.html"
    );

    await include(
        "box-sidebar",
        "./componentes/sidebar.html"
    );

    // Depois dos includes
    // Inicializa o dropdown depois de carregar o sidebar
initSidebarDropdown();

// Depois dos includes
// Estatísticas de uploads
inicializarUploadStats();

    initUserMenu(); 

    initLogout();
    // Página inicial
    const params =
        new URLSearchParams(
            window.location.search
        );

    const initialPage =
        params.get("page") ||
        "home";

    await loadPage(
        initialPage,
        false
    );

    // Notificações
    loadNotifications();
      carregarTorrents();
       
    console.log(
        "Portal OMDA pronto."
    );
}

// =====================================================
// HISTÓRICO DO NAVEGADOR
// =====================================================

window.addEventListener(
    "popstate",
    () => {

        const params =
            new URLSearchParams(
                window.location.search
            );

        const page =
            params.get("page") ||
            "home";

        loadPage(
            page,
            false
        );
    }
);



function initSidebarDropdown() {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;

    const dropdowns = sidebar.querySelectorAll('.sidebar-dropdown');

    dropdowns.forEach(dropdown => {
        const toggle = dropdown.querySelector('.dropdown-toggle');
        const menu = dropdown.querySelector('.dropdown-menu');
        const arrow = dropdown.querySelector('.dropdown-arrow');

        if (!toggle || !menu || toggle.dataset.dropdownReady) return;

        toggle.dataset.dropdownReady = 'true';

        toggle.addEventListener('click', (e) => {
            e.preventDefault();

            const isOpen = !menu.classList.contains('hidden');

            menu.classList.toggle('hidden', isOpen);

            if (arrow) {
                arrow.classList.toggle('rotate-180', !isOpen);
            }
        });
    });
} 

function initPageHook() {
    const page = document.querySelector('[data-page-hook="hero"]');

    if (!page || window.innerWidth <= 1200) return;

    console.log('Page hook encontrado:', page.dataset.pageHook);

    const wheader = document.getElementById("wheader");
    const wsidebar = document.getElementById("wsidebar");
    const container = document.getElementById("headerContainer");

    [wheader, wsidebar, container].forEach(el => {
        if (!el) return;

        el.classList.add(
            "fixed", "top-0", "left-0", "w-full", "z-50"
        );

        el.style.backgroundColor = "transparent";
    });

    function handleScroll() {
        const active = window.scrollY >= window.innerHeight;

        if (active) {
            container.style.backgroundColor = "#32353a";
            console.log("Header: fundo vermelho ativado");
        } else {
            container.style.backgroundColor = "transparent";
        }
    }

    window.addEventListener("scroll", handleScroll);
    handleScroll();
}
// =====================================================
// GLOBAL
// =====================================================

window.loadPage =
    loadPage;

window.toggleSidebar =
    toggleSidebar;

window.toggleTheme =
    toggleTheme;
 
 
 window.carregarTorrents = 
 carregarTorrents;

 window.inicializarUploads = 
 inicializarUploads;

// =====================================================
// START
// =====================================================

init();
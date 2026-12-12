
const VERSION = '1.0.1';

// 1. TELA INICIAL
function renderHome() {
    return `
        <main class="min-h-screen bg-[#070b18] flex flex-col items-center justify-center relative overflow-hidden">

            <div class="absolute w-96 h-96 bg-indigo-600/10 blur-[120px] rounded-full"></div>

            <div class="relative flex-1 flex items-center justify-center">
                <img
                    src="./logo.png"
                    alt="Fischer"
                    class="w-48 sm:w-64 max-h-32 object-contain"
                >
            </div>

            <footer class="relative pb-7 text-[11px] tracking-widest text-slate-500">
                VERSION ${VERSION}
            </footer>

        </main>
    `;
}


// 2. ROTAS
function router() {
    const app = document.getElementById('app');
    if (!app) return;

    const path = location.hash.replace('#', '') || '/';

    const routes = {
        '/': renderHome,
        '/inicio': renderHome
    };

    app.innerHTML = (routes[path] || renderHome)();
}


// 3. INICIALIZAÇÃO
function init() {
    if (!document.getElementById('app')) return;

    window.addEventListener('hashchange', router);
    router();

    console.info(`[FISCHER CORE] v${VERSION}`);
}

init();

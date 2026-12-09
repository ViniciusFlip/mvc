const LOADER_MIN_TIME = 2000;
const startTime = Date.now();

window.addEventListener('load', () => {
    const elapsed = Date.now() - startTime;
    const remaining = Math.max(0, LOADER_MIN_TIME - elapsed);

    setTimeout(() => {
        const loader = document.getElementById('app-loader');

        if (!loader) return;

        loader.style.transition = 'opacity 300ms ease';
        loader.style.opacity = '0';

        setTimeout(() => loader.remove(), 300);
    }, remaining);
});
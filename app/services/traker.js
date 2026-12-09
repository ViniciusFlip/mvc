
import { db } from "../firebase/config.js";

import {
    collection,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

(() => {
    if (window.__omdaTrackerService) return;

    window.__omdaTrackerService = true;

    const state = {
        torrents: [],
        users: [],

        torrentsReady: false,
        usersReady: false,

        active: false,

        unsubscribeTorrents: null,
        unsubscribeUsers: null,

        observer: null
    };

    const $ = id => document.getElementById(id);

    const format = value =>
        Number(value || 0).toLocaleString("pt-BR");

    function update(id, value) {
        const element = $(id);

        if (element) {
            element.textContent = value;
        }
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function getName(torrent) {
        return torrent.name ||
            torrent.nome ||
            torrent.fileName ||
            torrent.arquivo ||
            "Torrent sem nome";
    }

    function getCategory(torrent) {
        return torrent.category ||
            torrent.tipo ||
            "Geral";
    }

    function getDate(torrent) {
        const value = torrent.criadoEm || torrent.createdAt;

        if (!value) return 0;

        if (typeof value.toDate === "function") {
            return value.toDate().getTime();
        }

        if (typeof value === "number") {
            return value;
        }

        const date = new Date(value).getTime();

        return Number.isFinite(date) ? date : 0;
    }

    function isPublished(torrent) {
        const status = String(torrent.status || "").toLowerCase();

        return ![
            "pending",
            "rejected",
            "draft",
            "disabled"
        ].includes(status);
    }

    // =====================================
    // CONNECTION STATUS
    // =====================================

    function setConnection(status, color) {
        update("trackerConnection", status);
        update("homeTrackerStatus", status);

        const dot = $("trackerConnectionDot");

        if (dot) {
            dot.className = `h-2 w-2 rounded-full ${color}`;
        }
    }

    // =====================================
    // DATA AGGREGATION
    // =====================================

    function getMetrics() {
        const published = state.torrents.filter(isPublished);

        const seeders = published.reduce(
            (sum, torrent) => sum + Number(torrent.seeders || 0),
            0
        );

        const leechers = published.reduce(
            (sum, torrent) => sum + Number(torrent.leechers || 0),
            0
        );

        const downloads = published.reduce(
            (sum, torrent) => sum + Number(torrent.downloads || 0),
            0
        );

        const activeUsers = state.users.filter(
            user => user.active === true
        ).length;

        const gold = published.filter(torrent =>
            torrent.gold === true || torrent.gold === "true"
        ).length;

        const totalPeers = seeders + leechers;

        return {
            published,
            seeders,
            leechers,
            downloads,
            activeUsers,
            gold,

            ratio: leechers
                ? (seeders / leechers).toFixed(2)
                : seeders ? "∞" : "0.00",

            seedPercent: totalPeers
                ? Math.round(seeders / totalPeers * 100)
                : 0,

            leecherPercent: totalPeers
                ? Math.round(leechers / totalPeers * 100)
                : 0
        };
    }

    // =====================================
    // HOME PREVIEW
    // =====================================

    function renderHome(metrics) {
        const values = {
            homeTrackerTorrents: format(metrics.published.length),
            homeTrackerDownloads: format(metrics.downloads),
            homeTrackerSeeders: format(metrics.seeders),
            homeTrackerLeechers: format(metrics.leechers),
            homeTrackerRatio: metrics.ratio,
            homeTrackerUsers: format(state.users.length)
        };

        Object.entries(values).forEach(([id, value]) => {
            update(id, value);
        });

        update(
            "homeTrackerStatus",
            "Connected"
        );
    }

    // =====================================
    // DASHBOARD METRICS
    // =====================================

    function renderDashboard(metrics) {
        update("trackerTorrents", format(metrics.published.length));
        update("trackerDownloads", format(metrics.downloads));
        update("trackerSeeders", format(metrics.seeders));
        update("trackerLeechers", format(metrics.leechers));

        update("trackerUsers", format(state.users.length));
        update("trackerActiveUsers", format(metrics.activeUsers));
        update("trackerGold", format(metrics.gold));
        update("trackerRatio", metrics.ratio);

        update("trackerSeederPercent", `${metrics.seedPercent}%`);
        update("trackerLeecherPercent", `${metrics.leecherPercent}%`);

        const seedBar = $("trackerSeederBar");
        const leecherBar = $("trackerLeecherBar");

        if (seedBar) {
            seedBar.style.width = `${metrics.seedPercent}%`;
        }

        if (leecherBar) {
            leecherBar.style.width = `${metrics.leecherPercent}%`;
        }

        update("trackerFirestoreStatus", "CONNECTED");
        update("trackerTorrentSync", "SYNCHRONIZED");
        update("trackerUserSync", "SYNCHRONIZED");

        const now = new Date();

        update(
            "trackerSyncTime",
            now.toLocaleTimeString("pt-BR")
        );

        update(
            "trackerLastUpdate",
            `Última sincronização: ${now.toLocaleString("pt-BR")}`
        );
    }

    // =====================================
    // ROLE DISTRIBUTION
    // =====================================

    function renderRoles() {
        const container = $("trackerRoles");

        if (!container) return;

        const roles = {};

        state.users.forEach(user => {
            const role = String(user.role || "user").toLowerCase();

            roles[role] = (roles[role] || 0) + 1;
        });

        const colors = {
            admin: "bg-red-400",
            adm: "bg-red-400",
            sysops: "bg-purple-400",
            ops: "bg-indigo-400",
            tester: "bg-amber-400",
            uploader: "bg-emerald-400",
            user: "bg-gray-400"
        };

        const entries = Object.entries(roles)
            .sort((a, b) => b[1] - a[1]);

        container.innerHTML = entries.map(([role, count]) => {
            const percent = Math.round(
                count / Math.max(state.users.length, 1) * 100
            );

            return `
                <div>
                    <div class="mb-2 flex justify-between text-[10px]">
                        <span class="font-semibold uppercase tracking-wider text-gray-400">
                            ${escapeHTML(role)}
                        </span>

                        <span class="text-gray-300">
                            ${format(count)}
                        </span>
                    </div>

                    <div class="h-1.5 overflow-hidden rounded-full bg-white/5">
                        <div
                            class="h-full rounded-full ${colors[role] || "bg-gray-400"}"
                            style="width:${percent}%">
                        </div>
                    </div>
                </div>
            `;
        }).join("") || `
            <p class="text-xs text-gray-500">
                Nenhum usuário encontrado.
            </p>
        `;
    }

    // =====================================
    // TORRENT TABLE
    // =====================================

    function renderTorrents(metrics) {
        const container = $("trackerTorrentList");

        if (!container) return;

        const recent = [...metrics.published]
            .sort((a, b) => getDate(b) - getDate(a))
            .slice(0, 10);

        if (!recent.length) {
            container.innerHTML = `
                <tr>
                    <td colspan="5" class="px-5 py-8 text-center text-gray-500">
                        Nenhum torrent publicado.
                    </td>
                </tr>
            `;
            return;
        }

        container.innerHTML = recent.map(torrent => {
            const status = String(
                torrent.status || "published"
            ).toLowerCase();

            const statusColors = {
                approved: "text-emerald-400",
                published: "text-emerald-400",
                active: "text-emerald-400",
                pending: "text-amber-400",
                rejected: "text-red-400"
            };

            return `
                <tr class="transition hover:bg-white/[.025]">

                    <td class="max-w-[240px] px-5 py-4">
                        <div
                            class="truncate font-semibold text-gray-200"
                            title="${escapeHTML(getName(torrent))}">
                            ${escapeHTML(getName(torrent))}
                        </div>
                    </td>

                    <td class="px-4 py-4 text-gray-500">
                        ${escapeHTML(getCategory(torrent))}
                    </td>

                    <td class="whitespace-nowrap px-4 py-4">
                        <span class="text-emerald-400">
                            ${format(torrent.seeders)}
                        </span>

                        <span class="mx-1 text-gray-700">/</span>

                        <span class="text-amber-400">
                            ${format(torrent.leechers)}
                        </span>
                    </td>

                    <td class="px-4 py-4 text-gray-300">
                        ${format(torrent.downloads)}
                    </td>

                    <td class="px-5 py-4 text-right">
                        <span class="text-[9px] font-bold tracking-wider ${statusColors[status] || "text-gray-400"}">
                            ${escapeHTML(status.toUpperCase())}
                        </span>
                    </td>

                </tr>
            `;
        }).join("");
    }

    // =====================================
    // GLOBAL RENDER
    // =====================================

    function render() {
        if (!state.torrentsReady || !state.usersReady) {
            return;
        }

        const metrics = getMetrics();

        // Home
        if ($("trackerHome")) {
            renderHome(metrics);
        }

        // Full dashboard
        if ($("trackerDashboard")) {
            renderDashboard(metrics);
            renderRoles();
            renderTorrents(metrics);
        }

        setConnection("Online", "bg-emerald-400");
    }

    // =====================================
    // FIRESTORE
    // =====================================

    function start() {
        if (state.active) return;

        state.active = true;

        state.torrentsReady = false;
        state.usersReady = false;

        setConnection("Connecting", "bg-yellow-500");

        update("trackerFirestoreStatus", "CONNECTING");
        update("trackerTorrentSync", "WAITING");
        update("trackerUserSync", "WAITING");

        console.info("[OMDA TRACKER] Started");

        state.unsubscribeTorrents = onSnapshot(
            collection(db, "torrents"),

            snapshot => {
                state.torrents = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                state.torrentsReady = true;

                render();
            },

            error => {
                console.error("[OMDA TRACKER] Torrents:", error);

                update("trackerTorrentSync", "ERROR");

                setConnection("Error", "bg-red-500");
            }
        );

        state.unsubscribeUsers = onSnapshot(
            collection(db, "users"),

            snapshot => {
                state.users = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                state.usersReady = true;

                render();
            },

            error => {
                console.error("[OMDA TRACKER] Users:", error);

                update("trackerUserSync", "ERROR");

                setConnection("Partial error", "bg-yellow-500");
            }
        );
    }

    function stop() {
        if (!state.active) return;

        state.unsubscribeTorrents?.();
        state.unsubscribeUsers?.();

        state.unsubscribeTorrents = null;
        state.unsubscribeUsers = null;

        state.active = false;

        state.torrentsReady = false;
        state.usersReady = false;

        state.torrents = [];
        state.users = [];

        console.info("[OMDA TRACKER] Stopped");
    }

    // =====================================
    // SPA DETECTION
    // =====================================

    function detect() {
        const hasHome = !!$("trackerHome");
        const hasDashboard = !!$("trackerDashboard");

        if (hasHome || hasDashboard) {
            if (!state.active) {
                start();
            }
        } else {
            stop();
        }
    }

    // =====================================
    // SERVICE BOOT
    // =====================================

    function boot() {
        if (!document.body) return;

        state.observer = new MutationObserver(detect);

        state.observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        detect();
    }

    if (document.body) {
        boot();
    } else {
        document.addEventListener(
            "DOMContentLoaded",
            boot,
            { once: true }
        );
    }

})();

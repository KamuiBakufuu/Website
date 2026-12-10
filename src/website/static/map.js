import { auth, sendChallenge } from "/static/auth/auth.js";
import {
    loadSubjects,
    loadSubjectMapData,
    seedTestStandings
} from "/static/points.js";

const WIDTH = 900;
const HEIGHT = 600;
let currentSubject = "bv";
let selectedOpponent = null;
let activeHoveredUserId = null;

const svg = document.getElementById("voronoi-map");
const zoomLayer = document.getElementById("zoom-layer");
const calloutLayer = document.getElementById("callout-layer");
const emptyStateEl = document.getElementById("map-empty-state");
const emptyTextEl = document.getElementById("map-empty-text");

let transform = { x: 0, y: 0, k: 1 };
let isDragging = false;
let dragStart = { x: 0, y: 0 };

function applyTransform() {
    zoomLayer.setAttribute("transform", `translate(${transform.x}, ${transform.y}) scale(${transform.k})`);
    activeHoveredUserId = null;
    hideCallout();
}

function worldToSvgView(wx, wy) {
    return [
        wx * transform.k + transform.x,
        wy * transform.k + transform.y
    ];
}

svg.addEventListener("wheel", (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.88;
    const nextK = Math.min(6, Math.max(0.6, transform.k * factor));
    const rect = svg.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * WIDTH;
    const my = ((e.clientY - rect.top) / rect.height) * HEIGHT;
    transform.x = mx - (mx - transform.x) * (nextK / transform.k);
    transform.y = my - (my - transform.y) * (nextK / transform.k);
    transform.k = nextK;
    applyTransform();
}, { passive: false });

svg.addEventListener("mousedown", (e) => {
    isDragging = true;
    dragStart = { x: e.clientX - transform.x, y: e.clientY - transform.y };
});
window.addEventListener("mousemove", (e) => {
    if (!isDragging) return;
    transform.x = e.clientX - dragStart.x;
    transform.y = e.clientY - dragStart.y;
    applyTransform();
});
window.addEventListener("mouseup", () => { isDragging = false; });

document.getElementById("reset-zoom-btn").addEventListener("click", () => {
    transform = { x: 0, y: 0, k: 1 };
    applyTransform();
});

function seededRandom(seedString) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedString.length; i++) {
        h = Math.imul(h ^ seedString.charCodeAt(i), 16777619);
    }
    return () => {
        h += h << 13; h ^= h >>> 7;
        h += h << 3; h ^= h >>> 17;
        h += h << 5;
        return (h >>> 0) / 4294967296;
    };
}

function subjectPhase(seedString) {
    let h = 0;
    for (let i = 0; i < seedString.length; i++) {
        h = (h * 31 + seedString.charCodeAt(i)) % 360;
    }
    return (h * Math.PI) / 180;
}

function polygonArea(pts) {
    if (!pts || pts.length < 3) return 0;
    let area = 0;
    for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        area += x1 * y2 - x2 * y1;
    }
    return Math.abs(area) / 2;
}

function polygonCentroid(pts) {
    let cx = 0, cy = 0, area = 0;
    for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        const f = x1 * y2 - x2 * y1;
        cx += (x1 + x2) * f;
        cy += (y1 + y2) * f;
        area += f;
    }
    if (Math.abs(area) < 1e-5) {
        return [
            pts.reduce((s, p) => s + p[0], 0) / pts.length,
            pts.reduce((s, p) => s + p[1], 0) / pts.length
        ];
    }
    return [cx / (3 * area), cy / (3 * area)];
}

function getTerritoryCenter(ownedTiles) {
    let totalArea = 0;
    let sumX = 0;
    let sumY = 0;

    ownedTiles.forEach(tile => {
        const area = polygonArea(tile.polygon) || 1;
        sumX += tile.center[0] * area;
        sumY += tile.center[1] * area;
        totalArea += area;
    });

    return [sumX / totalArea, sumY / totalArea];
}

function clipHalfPlane(pts, nx, ny, c) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const da = nx * a[0] + ny * a[1] - c;
        const db = nx * b[0] + ny * b[1] - c;
        if (da <= 0 && db <= 0) {
            out.push(b);
        } else if (da <= 0 && db > 0) {
            const t = da / (da - db);
            out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
        } else if (da > 0 && db <= 0) {
            const t = da / (da - db);
            out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
            out.push(b);
        }
    }
    return out;
}

function computeVoronoiCells(sites) {
    const box = [[0, 0], [WIDTH, 0], [WIDTH, HEIGHT], [0, HEIGHT]];
    return sites.map((si, i) => {
        let poly = box.slice();
        const [xi, yi] = si;
        for (let j = 0; j < sites.length; j++) {
            if (i === j) continue;
            const [xj, yj] = sites[j];
            const nx = 2 * (xj - xi);
            const ny = 2 * (yj - yi);
            const c = (xj * xj + yj * yj) - (xi * xi + yi * yi);
            poly = clipHalfPlane(poly, nx, ny, c);
            if (poly.length < 3) break;
        }
        return poly;
    });
}

function isLandCell(x, y, phase = 0) {
    const dx = (x - WIDTH / 2) / 375;
    const dy = (y - HEIGHT / 2) / 215;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);
    const coast = 0.87
        + 0.11 * Math.cos(2 * angle + 0.35 + phase)
        + 0.08 * Math.sin(3 * angle - 0.65 + phase)
        + 0.05 * Math.cos(5 * angle + 1.1);
    return dist <= coast;
}

function adjustColor(hex, amount) {
    const cleanHex = hex && hex.startsWith("#") ? hex.slice(1) : "471396";
    const num = parseInt(cleanHex, 16);
    const r = Math.min(255, Math.max(0, (num >> 16) + amount));
    const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + amount));
    const b = Math.min(255, Math.max(0, (num & 0x0000FF) + amount));
    return `rgb(${r}, ${g}, ${b})`;
}

function insetPolygon(pts, center, factor = 0.86) {
    return pts.map(([x, y]) => [
        center[0] + (x - center[0]) * factor,
        center[1] + (y - center[1]) * factor
    ]);
}

function buildVoronoiArchipelago(players, subjectId) {
    const rng = seededRandom(subjectId);
    const phase = subjectPhase(subjectId);

    const cols = 14;
    const rows = 10;
    let sites = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const x = ((c + 0.25 + rng() * 0.5) / cols) * WIDTH;
            const y = ((r + 0.25 + rng() * 0.5) / rows) * HEIGHT;
            sites.push([x, y]);
        }
    }

    let allPolys = computeVoronoiCells(sites);
    for (let iter = 0; iter < 4; iter++) {
        sites = sites.map((s, i) => (allPolys[i].length >= 3 ? polygonCentroid(allPolys[i]) : s));
        allPolys = computeVoronoiCells(sites);
    }

    let landTiles = [];
    sites.forEach((site, idx) => {
        const poly = allPolys[idx];
        if (poly.length >= 3 && isLandCell(site[0], site[1], phase)) {
            const center = polygonCentroid(poly);
            landTiles.push({
                id: landTiles.length,
                site,
                center,
                polygon: poly,
                neighbors: [],
                owner: null
            });
        }
    });

    for (let i = 0; i < landTiles.length; i++) {
        for (let j = i + 1; j < landTiles.length; j++) {
            let sharedVerts = 0;
            for (const [x1, y1] of landTiles[i].polygon) {
                for (const [x2, y2] of landTiles[j].polygon) {
                    if (Math.hypot(x1 - x2, y1 - y2) < 1.2) {
                        sharedVerts++;
                    }
                }
            }
            if (sharedVerts >= 2) {
                landTiles[i].neighbors.push(j);
                landTiles[j].neighbors.push(i);
            }
        }
    }

    const visited = new Set();
    let bestComp = [];
    for (let i = 0; i < landTiles.length; i++) {
        if (visited.has(i)) continue;
        const comp = [];
        const queue = [i];
        visited.add(i);
        while (queue.length > 0) {
            const curr = queue.shift();
            comp.push(curr);
            for (const nb of landTiles[curr].neighbors) {
                if (!visited.has(nb)) {
                    visited.add(nb);
                    queue.push(nb);
                }
            }
        }
        if (comp.length > bestComp.length) bestComp = comp;
    }

    const oldToNew = new Map();
    bestComp.forEach((oldIdx, newIdx) => oldToNew.set(oldIdx, newIdx));
    landTiles = bestComp.map((oldIdx, newIdx) => ({
        ...landTiles[oldIdx],
        id: newIdx,
        neighbors: landTiles[oldIdx].neighbors
            .filter(nb => oldToNew.has(nb))
            .map(nb => oldToNew.get(nb))
    }));

    const totalTiles = landTiles.length;
    const totalPoints = players.reduce((s, p) => s + p.points, 0);
    const quotas = players.map(p => Math.max(1, Math.round((p.points / totalPoints) * totalTiles)));
    let diff = totalTiles - quotas.reduce((s, q) => s + q, 0);
    while (diff !== 0) {
        if (diff > 0) {
            quotas[0]++;
            diff--;
        } else {
            const maxIdx = quotas.indexOf(Math.max(...quotas));
            if (quotas[maxIdx] > 1) {
                quotas[maxIdx]--;
                diff++;
            } else break;
        }
    }

    const chosenSeeds = [];
    players.forEach((_, pIdx) => {
        if (pIdx === 0) {
            chosenSeeds.push(Math.floor(rng() * landTiles.length));
        } else {
            let bestTile = 0;
            let bestDist = -1;
            landTiles.forEach((tile, tIdx) => {
                if (chosenSeeds.includes(tIdx)) return;
                const minD = Math.min(...chosenSeeds.map(sIdx =>
                    Math.hypot(tile.center[0] - landTiles[sIdx].center[0], tile.center[1] - landTiles[sIdx].center[1])
                ));
                if (minD > bestDist) {
                    bestDist = minD;
                    bestTile = tIdx;
                }
            });
            chosenSeeds.push(bestTile);
        }
    });

    const remaining = [...quotas];
    const frontiers = chosenSeeds.map((seedIdx, pIdx) => {
        landTiles[seedIdx].owner = players[pIdx];
        remaining[pIdx]--;
        return [seedIdx];
    });

    let progress = true;
    while (progress) {
        progress = false;
        for (let pIdx = 0; pIdx < players.length; pIdx++) {
            if (remaining[pIdx] <= 0) continue;
            const seedCenter = landTiles[chosenSeeds[pIdx]].center;
            let candidates = [];
            for (const tIdx of frontiers[pIdx]) {
                for (const nb of landTiles[tIdx].neighbors) {
                    if (!landTiles[nb].owner && !candidates.includes(nb)) {
                        candidates.push(nb);
                    }
                }
            }
            if (candidates.length === 0) {
                candidates = landTiles.filter(t => !t.owner).map(t => t.id);
            }
            if (candidates.length > 0) {
                candidates.sort((a, b) =>
                    Math.hypot(landTiles[a].center[0] - seedCenter[0], landTiles[a].center[1] - seedCenter[1]) -
                    Math.hypot(landTiles[b].center[0] - seedCenter[0], landTiles[b].center[1] - seedCenter[1])
                );
                const pick = candidates[0];
                landTiles[pick].owner = players[pIdx];
                frontiers[pIdx].push(pick);
                remaining[pIdx]--;
                progress = true;
            }
        }
    }

    landTiles.forEach(tile => {
        if (!tile.owner) {
            const nbWithOwner = tile.neighbors.find(nb => landTiles[nb].owner);
            tile.owner = nbWithOwner !== undefined ? landTiles[nbWithOwner].owner : players[0];
        }
    });

    return landTiles;
}

function hideCallout() {
    calloutLayer.classList.add("hidden");
    calloutLayer.innerHTML = "";
}

function showDynamicCallout(owner, ownedTiles) {
    const [worldCenterX, worldCenterY] = getTerritoryCenter(ownedTiles);
    const [tx, ty] = worldToSvgView(worldCenterX, worldCenterY);

    const boxW = Math.max(195, owner.username.length * 9 + 46);
    const boxH = 68;

    const offsetX = tx < WIDTH / 2 ? -boxW - 60 : 60;
    const offsetY = ty < HEIGHT / 2 ? -boxH - 42 : 42;

    const bx = Math.min(WIDTH - boxW - 14, Math.max(14, tx + offsetX));
    const by = Math.min(HEIGHT - boxH - 14, Math.max(14, ty + offsetY));

    const attachX = Math.min(bx + boxW, Math.max(bx, tx));
    const attachY = Math.min(by + boxH, Math.max(by, ty));

    calloutLayer.innerHTML = `
        <line class="pointer-line-halo" x1="${attachX}" y1="${attachY}" x2="${tx}" y2="${ty}" />
        <line class="pointer-line-black" x1="${attachX}" y1="${attachY}" x2="${tx}" y2="${ty}" />
        <circle class="pointer-dot-outer" cx="${tx}" cy="${ty}" r="6" />
        <circle class="pointer-dot-inner" cx="${tx}" cy="${ty}" r="4" />

        <rect class="callout-box-outer" x="${bx}" y="${by}" width="${boxW}" height="${boxH}" rx="10" />
        <rect class="callout-box-accent" x="${bx + 2}" y="${by + 2}" width="${boxW - 4}" height="${boxH - 4}" rx="8" />

        <circle cx="${bx + 16}" cy="${by + 19}" r="5.5" fill="${owner.color}" stroke="#000000" stroke-width="1.5" />
        <text class="callout-title" x="${bx + 28}" y="${by + 24}">${owner.username}</text>
        <text class="callout-sub" x="${bx + 12}" y="${by + 42}">${owner.points.toLocaleString("de-DE")} Punkte (${ownedTiles.length} Gebiete)</text>
        <text class="callout-highlight" x="${bx + 12}" y="${by + 58}">${owner.percentage.toFixed(1)}% der Weltkarte</text>
    `;
    calloutLayer.classList.remove("hidden");
}

async function renderSubjectMap(subjectId) {
    currentSubject = subjectId;
    activeHoveredUserId = null;
    zoomLayer.innerHTML = "";
    hideCallout();

    let players = [];
    try {
        players = await loadSubjectMapData(subjectId);
    } catch (err) {
        console.error("Fehler beim Laden der Firestore-Kartendaten:", err);
        emptyTextEl.textContent = "Verbindung zu Firestore fehlgeschlagen.";
        emptyStateEl.classList.remove("hidden");
        return;
    }

    if (!players || players.length === 0) {
        emptyTextEl.textContent = `Noch keine Punkte in "${subjectId.toUpperCase()}" vergeben.`;
        emptyStateEl.classList.remove("hidden");
        return;
    }

    emptyStateEl.classList.add("hidden");

    const tiles = buildVoronoiArchipelago(players, subjectId);

    const glowGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    glowGroup.setAttribute("class", "coast-glow");
    tiles.forEach(tile => {
        const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
        p.setAttribute("d", "M" + tile.polygon.map(pt => pt.join(",")).join("L") + "Z");
        p.setAttribute("fill", "#3b1d8f");
        glowGroup.appendChild(p);
    });
    zoomLayer.appendChild(glowGroup);

    const tilesGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    tilesGroup.setAttribute("id", "tiles-group");

    const highlightLayer = document.createElementNS("http://www.w3.org/2000/svg", "g");
    highlightLayer.setAttribute("id", "highlight-layer");

    const tileElementsByOwner = new Map();
    const tileDataByOwner = new Map();

    tiles.forEach(tile => {
        const owner = tile.owner;
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        g.setAttribute("class", "tile-group");

        if (!tileElementsByOwner.has(owner.userId)) {
            tileElementsByOwner.set(owner.userId, []);
            tileDataByOwner.set(owner.userId, []);
        }
        tileElementsByOwner.get(owner.userId).push(g);
        tileDataByOwner.get(owner.userId).push(tile);

        const basePath = document.createElementNS("http://www.w3.org/2000/svg", "path");
        basePath.setAttribute("class", "tile-base");
        basePath.setAttribute("d", "M" + tile.polygon.map(pt => pt.join(",")).join("L") + "Z");
        basePath.setAttribute("fill", adjustColor(owner.color, -28));

        const innerPoly = insetPolygon(tile.polygon, tile.center, 0.85);
        const bevelPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
        bevelPath.setAttribute("class", "tile-bevel");
        bevelPath.setAttribute("d", "M" + innerPoly.map(pt => pt.join(",")).join("L") + "Z");
        bevelPath.setAttribute("fill", owner.color);

        g.appendChild(basePath);
        g.appendChild(bevelPath);

        g.addEventListener("mouseenter", () => {
            if (activeHoveredUserId === owner.userId) return;
            activeHoveredUserId = owner.userId;

            tilesGroup.classList.add("has-hover");
            tileElementsByOwner.forEach((els, uid) => {
                els.forEach(el => el.classList.toggle("is-hovered", uid === owner.userId));
            });

            highlightLayer.innerHTML = "";
            const ownedTiles = tileDataByOwner.get(owner.userId);
            ownedTiles.forEach(ot => {
                const outline = document.createElementNS("http://www.w3.org/2000/svg", "path");
                outline.setAttribute("class", "highlight-outline");
                outline.setAttribute("d", "M" + ot.polygon.map(pt => pt.join(",")).join("L") + "Z");
                highlightLayer.appendChild(outline);
            });

            showDynamicCallout(owner, ownedTiles);
        });

        g.addEventListener("click", () => {
            openChallengeModal(owner);
        });

        tilesGroup.appendChild(g);
    });

    tilesGroup.addEventListener("mouseleave", () => {
        activeHoveredUserId = null;
        tilesGroup.classList.remove("has-hover");
        tileElementsByOwner.forEach(els => els.forEach(el => el.classList.remove("is-hovered")));
        highlightLayer.innerHTML = "";
        hideCallout();
    });

    zoomLayer.appendChild(tilesGroup);
    zoomLayer.appendChild(highlightLayer);

    const graphGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    tiles.forEach(tile => {
        tile.neighbors.forEach(nbIdx => {
            if (nbIdx <= tile.id) return;
            const nb = tiles[nbIdx];
            const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
            line.setAttribute("class", "delaunay-edge");
            line.setAttribute("x1", tile.center[0]);
            line.setAttribute("y1", tile.center[1]);
            line.setAttribute("x2", nb.center[0]);
            line.setAttribute("y2", nb.center[1]);
            graphGroup.appendChild(line);
        });
    });

    tiles.forEach(tile => {
        const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        dot.setAttribute("class", "delaunay-node");
        dot.setAttribute("cx", tile.center[0]);
        dot.setAttribute("cy", tile.center[1]);
        dot.setAttribute("r", "3.2");
        graphGroup.appendChild(dot);
    });
    zoomLayer.appendChild(graphGroup);
}

async function initSubjectTabs() {
    const tabsContainer = document.getElementById("subject-tabs");
    let subjects = [];

    try {
        subjects = await loadSubjects();
    } catch (err) {
        console.warn("Fächer konnten nicht aus Firestore geladen werden, nutze Standard-IDs:", err);
    }

    if (!subjects || subjects.length === 0) {
        subjects = [
            { id: "bv", name: "BV" },
            { id: "english", name: "Englisch" },
            { id: "german", name: "Deutsch" },
            { id: "maths", name: "Mathe" },
            { id: "physics", name: "Physik" },
            { id: "ti", name: "TI" }
        ];
    }

    tabsContainer.innerHTML = "";
    subjects.forEach((subj, idx) => {
        const btn = document.createElement("button");
        btn.className = "button" + (idx === 0 ? " active-subject" : "");
        btn.dataset.subject = subj.id;
        btn.textContent = subj.name;
        btn.addEventListener("click", () => {
            document.querySelectorAll("#subject-tabs .button").forEach(b => b.classList.remove("active-subject"));
            btn.classList.add("active-subject");
            renderSubjectMap(subj.id);
        });
        tabsContainer.appendChild(btn);
    });

    renderSubjectMap(subjects[0].id);
}

// =========================================================================
// HERAUSFORDERUNGS-MODAL MIT FIRESTORE-PRÜFUNG
// =========================================================================
function setModalFeedback(text, isError = false) {
    let feedbackEl = document.getElementById("modal-feedback");
    if (!feedbackEl) {
        feedbackEl = document.createElement("p");
        feedbackEl.id = "modal-feedback";
        feedbackEl.style.fontSize = "0.9rem";
        feedbackEl.style.marginTop = "10px";
        document.querySelector("#challenge-modal .modal-box").appendChild(feedbackEl);
    }
    feedbackEl.style.color = isError ? "#fca5a5" : "#6ee7b7";
    feedbackEl.textContent = text;
}

function openChallengeModal(player) {
    selectedOpponent = player;
    const confirmBtn = document.getElementById("confirm-challenge-btn");
    const isSelf = auth.currentUser && auth.currentUser.uid === player.userId;

    document.getElementById("modal-player-name").textContent = isSelf
        ? `${player.username} (Dein Gebiet)`
        : `${player.username} herausfordern`;

    document.getElementById("modal-stats").textContent =
        `Fach: ${currentSubject.toUpperCase()} • ${player.points.toLocaleString("de-DE")} Punkte (${player.percentage.toFixed(1)}%)`;

    confirmBtn.style.display = isSelf ? "none" : "inline-block";
    confirmBtn.disabled = false;
    setModalFeedback(isSelf ? "Dies ist dein eigenes Gebiet auf der Karte." : "", isSelf);

    document.getElementById("challenge-modal").classList.remove("hidden");
}

document.getElementById("close-modal-btn").addEventListener("click", () => {
    document.getElementById("challenge-modal").classList.add("hidden");
});

document.getElementById("confirm-challenge-btn").addEventListener("click", async () => {
    if (!selectedOpponent) return;
    const confirmBtn = document.getElementById("confirm-challenge-btn");
    confirmBtn.disabled = true;

    try {
        const res = await sendChallenge(
            selectedOpponent.userId,
            selectedOpponent.username,
            currentSubject
        );

        if (res.ok) {
            setModalFeedback(res.message, false);
            setTimeout(() => {
                document.getElementById("challenge-modal").classList.add("hidden");
            }, 1300);
        } else {
            setModalFeedback(res.message, true);
            confirmBtn.disabled = false;
        }
    } catch (err) {
        console.error("Fehler beim Senden der Herausforderung:", err);
        setModalFeedback(`Fehler beim Senden: ${err.message}`, true);
        confirmBtn.disabled = false;
    }
});

async function handleSeedTestData() {
    try {
        await seedTestStandings(currentSubject);
        await renderSubjectMap(currentSubject);
    } catch (err) {
        console.error("Konnte Testdaten nicht in Firestore schreiben:", err);
        alert("Schreiben in Firestore fehlgeschlagen – prüfe deine Firestore Security Rules.");
    }
}

document.getElementById("seed-test-btn").addEventListener("click", handleSeedTestData);
document.getElementById("empty-seed-btn").addEventListener("click", handleSeedTestData);

initSubjectTabs();
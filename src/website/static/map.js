import { 
    getFirestore, 
    doc, 
    getDoc, 
    collection, 
    getDocs 
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";

import { loadSubjectMapData } from "/static/points.js"

const WIDTH = 900;
const HEIGHT = 600;
let currentSubject = "maths";
let selectedOption = null;
const svg = d3.select("#voronoi-map");
const zoomLayer = svg.append("g").attr("class", "zoom-layer");
const db = getFirestore();

// Pan + Zoom
const zoom = d3.zoom()
    .scaleExtent([0.6, 6])
    .on("zoom", (event) => {
        zoomLayer.attr("transform", event.transform);
    });

svg.call(zoom);

document.getElementById("reset-zoom-btn").addEventListener("click", () => {
    svg.transition().duration(400).call(zoom.transform, d3.zoomIdentity);
});

// Äußere Grenze
function createContinentPolygon(cx, cy, radius, sides = 12) {
    const points = [];
    for (let i = 0; i < sides; i++) {
        const angle = (i / sides) * 2 * Math.PI;
        const r = radius * (0.92 + 0.08 * Math.sin(i * 3));
        points.push([
            cx + r * Math.cos(angle),
            cy + r * Math.sin(angle)
        ]);
    }
    return points;
}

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

async function renderSubjectMap(subjectId) {
    currentSubject = subjectId;
    zoomLayer.selectAll("*").remove();
    // const players = await loadSubjectMapData(subjectId);


    // TEMPORARY TEST DATA - remove after verifying
    const players = [
        { userId: "1", username: "MaxMustermann", color: "#FFCC00", points: 1500, percentage: 37.5 },
        { userId: "2", username: "Anna99", color: "#00E5FF", points: 1100, percentage: 27.5 },
        { userId: "3", username: "Lukas_M", color: "#FF4081", points: 800, percentage: 20.0 },
        { userId: "4", username: "SophieK", color: "#76FF03", points: 400, percentage: 10.0 },
        { userId: "5", username: "TimB", color: "#E040FB", points: 200, percentage: 5.0 }
    ];

    if (!players || players.length === 0) {
        zoomLayer.append("text")
            .attr("x", WIDTH / 2)
            .attr("y", HEIGHT / 2)
            .attr("class", "territory-label")
            .style("font-size", "18px")
            .text("Noch keine Punkte in diesem Fach vergeben!");
        return;
    }

    // D3 Hierarchie für treemap
    const root = d3.hierarchy({ name: "world", children: players })
        .sum(d => d.points);
    
    const continent = createContinentPolygon(WIDTH / 2, HEIGHT / 2, 260, 16);
    const voronoiTreemap = d3.voronoiTreemap()
        .clip(continent)
        .convergenceRatio(0.01) // Area vs point accuracy
        .prng(seededRandom(subjectId));
    voronoiTreemap(root);

    const leaves = root.leaves;
    const tooltip = document.getElementById("map-tooltip");

    const cells = zoomLayer.selectAll("g.territory")
        .data(leaves)
        .enter()
        .append("g")
        .attr("class", "territory");

    cells.append("path")
        .attr("class", "territory-cell")
        .attr("d", d => "M" + d.polygon.join("L") + "Z")
        .attr("fill", d => d.data.color || "#471396")
        .attr("fill-opacity", 0.78)
        .on("mouseenter", function (event, d) {
            d3.select(this.parentNode).raise();

            document.getElementById("tooltip-name").textContent = d.data.username
            document.getElementById("tooltip-points").textContent = '${d.data.points.toLocaleString("de-DE)} Punkte';
            document.getElementById("tooltip-percent").textContent = '${d.data.percentage.toFixed(1)}% des Gebiets';
            tooltip.classList.remove("hidden");
        })
        .on("mousemove", (event) => {
            tooltip.style.left = '${event.clientX + 15px}px';
            tooltip.style.top = '${event.clientY + 15px}px';
        })
        .on("mouseleave", () => {
            tooltip.classList.add("hidden");
        })
        .on("click", (event, d) => {
            openChallengeModal(d.data);
        })

    cells.append("text")
        .attr("class", "territory-label")
        .attr("transform", d => {
            const centroid = d3.polygonCentroid(d.polygon);
        })
        .text(d => d.data.percentage >= 4 ? d.data.username : "");
}

document.querySelectorAll("#subject-tabs .button").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll("#subject-tabs .button").forEach(b => b.classList.remove("active-subject"));
        btn.classList.add("active-subject");
        renderSubjectMap(btn.dataset.subject);
    });
});

function openChallengeModal(player) {
    selectedOpponent = player;
    document.getElementById("modal-player-name").textContent = '${player.username} herausfordern';
    document.getElementById("modal-stats").textContent = 
        'Fach: ${currentSubject.toUpperCase()} • ${player.points} Punkte (${player.percentage.toFixed(1)%';
    document.getElementById("challenge-modal").classList.remove("hidden");
}

document.getElementById("close-modal-btn").addEventListener("click", () => {
    document.getElementById("challenge-modal").classList.add("hidden");
});

document.getElementById("confirm-challenge-btn").addEventListener("click", () => {
    document.getElementById("challenge-modal").classList.add("hidden");
});

renderSubjectMap("maths");
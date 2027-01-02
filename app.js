// Keep your 3 working published Google Sheet CSV URLs here:
const SHED_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTmoD28Gbk10_c1k98NjPxlpdWfzObQcxgFIRO1cFn9DgKgygyteQ3AMgCgWO1sfVuo3rxPedHUprxa/pub?gid=0&single=true&output=csv"; // gid=0
const LOCO_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTmoD28Gbk10_c1k98NjPxlpdWfzObQcxgFIRO1cFn9DgKgygyteQ3AMgCgWO1sfVuo3rxPedHUprxa/pub?gid=490885387&single=true&output=csv"; // gid=490885387
const SPECIFIC_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTmoD28Gbk10_c1k98NjPxlpdWfzObQcxgFIRO1cFn9DgKgygyteQ3AMgCgWO1sfVuo3rxPedHUprxa/pub?gid=1062124988&single=true&output=csv"; // gid=1062124988

let sheds = [];
let locoClasses = [];
let specificLocos = [];
let currentZone = "ALL";
let isRailfanMode = false;

// --- Personal Spotting Logbook (Saved locally in browser, zero login) ---
const SPOTTED_KEY = "ir_loco_spotted_v1";
let spottedLocos = new Set(JSON.parse(localStorage.getItem(SPOTTED_KEY) || "[]"));

function saveSpotted() {
    localStorage.setItem(SPOTTED_KEY, JSON.stringify([...spottedLocos]));
}

function updateStatusBar() {
    const statusBar = document.getElementById("status-bar");
    if (!statusBar) return;
    const specPart = specificLocos.length ? ` • ${specificLocos.length} notable locos` : "";
    const spotPart = spottedLocos.size > 0 ? ` • Spotted: ${spottedLocos.size}/${specificLocos.length}` : "";
    statusBar.textContent = `Live sync active • ${sheds.length} sheds • ${locoClasses.length} class entries${specPart}${spotPart}.`;
}

// --- Minimal Inline SVG Traction Icons (Fast, Zero External Files) ---
const ICONS = {
    electric: `<svg class="traction-icon electric" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" title="Electric Traction"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>`,
    diesel: `<svg class="traction-icon diesel" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" title="Diesel Traction"><path d="M3 22V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M15 10h2a2 2 0 0 1 2 2v3a2 2 0 0 0 2 2 2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 4"/><path d="M3 22h12"/><path d="M6 10h6"/></svg>`,
    dual: `<svg class="traction-icon dual" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" title="Dual / Mixed Traction"><circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M7.5 12h2l1-2 1 4 1-2h2"/></svg>`,
};

// --- Instant ID Spotter Tells (Quick visual cue for railfans) ---
const SPOTTER_TELLS = {
    "WAP-7": "3-phase white passenger workhorse • 6,120 HP • Smooth acceleration, twin-beam headlights.",
    "WAP-5": "High-speed passenger loco • Bo-Bo wheelset (4 axles instead of 6) • Flat aero-face.",
    "WAP-4": "Classic red/grey express icon • Co-Co bogies • Tapered cab face, loud blower whine.",
    "WAG-9": "Green/yellow heavy freight workhorse • 6,120 HP (9H = heavy ballast).",
    "WAG-12": "Twin-section blue beast (12,000 HP) • Articulated 2-unit body built by Alstom.",
    "WDP-4D": "Dual-cab EMD passenger loco • 4,500 HP • Two-window windshields on both ends.",
    "WDP-4": "Single-cab EMD passenger loco • Hood at one end, often runs long-hood forward.",
    "WDG-4": "Freight EMD workhorse • Flat nose, deep rumbling 710G3B prime mover.",
    "WDG-4D": "Dual-cab freight EMD • 4,500 HP • Heavy freight haulage with better crew visibility.",
    "WDM-3D": "Classic ALCO-series • Long hood, distinct chugging exhaust & black smoke burst.",
    "WCAM-3": "Rare dual-mode CR heritage icon • Originally built for Mumbai 1.5 kV DC / 25 kV AC.",
};

function getSpotterTell(locoClass) {
    const key = Object.keys(SPOTTER_TELLS).find((k) =>
        (locoClass || "").toUpperCase().includes(k)
    );
    return key ? SPOTTER_TELLS[key] : "";
}

function getTractionIcon(tractionText) {
    const t = (tractionText || "").toUpperCase();
    const hasElec = t.includes("ELS") || t.includes("ELECTRIC") || t.includes("AC") || t.includes("DC") || t.includes("WAP") || t.includes("WAG") || t.includes("WAM") || t.includes("WCM") || t.includes("WCG") || t.includes("WCP");
    const hasDiesel = t.includes("DLS") || t.includes("DIESEL") || t.includes("WDP") || t.includes("WDG") || t.includes("WDM") || t.includes("WDS");
    if (t.includes("DUAL") || t.includes("WCAM") || (hasElec && hasDiesel)) return ICONS.dual;
    if (hasDiesel) return ICONS.diesel;
    if (hasElec) return ICONS.electric;
    return "";
}

function getLiveryClass(locoClass, specialTitle = "") {
    const c = `${locoClass} ${specialTitle}`.toUpperCase();
    if (c.includes("AMRIT BHARAT")) return "livery-amrit";
    if (c.includes("WAP-7")) return "livery-wap7";
    if (c.includes("WAP-5")) return "livery-wap5";
    if (c.includes("WAP-4")) return "livery-wap4";
    if (c.includes("WAG-12")) return "livery-wag12";
    if (c.includes("WAG-9") || c.includes("WAG-7")) return "livery-wag9";
    if (c.includes("WDP-4") || c.includes("WDG-4")) return "livery-emd";
    if (c.includes("WDM") || c.includes("WDG-3")) return "livery-alco";
    if (c.includes("WCAM") || c.includes("WCM") || c.includes("WCG") || c.includes("WCP")) return "livery-heritage";
    return "";
}

function parseCSV(text) {
    const rows = [];
    let current = "";
    let inQuotes = false;
    let row = [];

    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '"') {
            if (inQuotes && text[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === "," && !inQuotes) {
            row.push(current.trim());
            current = "";
        } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
            if (current || row.length) {
                row.push(current.trim());
                rows.push(row);
                row = [];
                current = "";
            }
            if (ch === "\r" && text[i + 1] === "\n") i++;
        } else {
            current += ch;
        }
    }
    if (current || row.length) {
        row.push(current.trim());
        rows.push(row);
    }
    return rows;
}

function isValidUrl(url) {
    return url && url.startsWith("http");
}

function renderZoneButtons() {
    const container = document.querySelector(".zone-btn")?.parentElement;
    if (!container) return;

    const zones = [...new Set(sheds.map((s) => s.zone).filter(Boolean))].sort();
    container.innerHTML = ["ALL", ...zones]
        .map(
            (z) =>
                `<button class="zone-btn ${z === currentZone ? "active" : ""}" data-zone="${z}">${z === "ALL" ? "All Zones" : z
                }</button>`
        )
        .join("");

    container.querySelectorAll(".zone-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            currentZone = btn.dataset.zone;
            container.querySelectorAll(".zone-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            render();
        });
    });
}

async function loadData() {
    const statusBar = document.getElementById("status-bar");
    try {
        const requests = [
            fetch(SHED_CSV_URL).then((r) => r.text()),
            fetch(LOCO_CSV_URL).then((r) => r.text()),
            isValidUrl(SPECIFIC_CSV_URL)
                ? fetch(SPECIFIC_CSV_URL).then((r) => r.text()).catch(() => "")
                : Promise.resolve(""),
        ];

        const [shedText, locoText, specificText] = await Promise.all(requests);

        const shedRows = parseCSV(shedText);
        sheds = shedRows
            .slice(1)
            .map((r) => ({
                code: (r[0] || "").trim(),
                name: (r[1] || "").trim(),
                type: (r[2] || "").trim(),
                zone: (r[3] || "").trim().toUpperCase(),
                division: (r[4] || "").trim(),
                state: (r[5] || "").trim(),
            }))
            .filter((s) => s.code);

        const locoRows = parseCSV(locoText);
        locoClasses = locoRows
            .slice(1)
            .map((r) => ({
                shedCode: (r[0] || "").trim(),
                locoClass: (r[1] || "").trim(),
                numberRange: (r[2] || "").trim(),
                holdingCount: (r[3] || "0").trim(),
                traction: (r[4] || "").trim(),
                hp: (r[5] || "").trim(),
                maxSpeed: (r[6] || "").trim(),
                status: (r[7] || "").trim(),
            }))
            .filter((l) => l.shedCode && l.locoClass);

        if (specificText) {
            const specificRows = parseCSV(specificText);
            specificLocos = specificRows
                .slice(1)
                .map((r) => ({
                    roadNo: (r[0] || "").trim(),
                    shedCode: (r[1] || "").trim(),
                    locoClass: (r[2] || "").trim(),
                    manufacturer: (r[3] || "").trim(),
                    status: (r[4] || "").trim(),
                    specialTitle: (r[5] || "").trim(),
                    note: (r[6] || "").trim(),
                    photoUrl: (r[7] || "").trim(),
                    transferHistory: (r[8] || "").trim(),
                    incidentTag: (r[9] || "").trim(),
                }))
                .filter((sp) => sp.roadNo);
        }

        renderZoneButtons();
        updateStatusBar();
        render();
    } catch (err) {
        statusBar.textContent =
            "Error loading Google Sheet CSV. Check if your Publish URLs are pasted correctly in app.js.";
        console.error(err);
    }
}

function getZoneForShed(code) {
    const found = sheds.find((s) => s.code.toUpperCase() === (code || "").toUpperCase());
    return found ? found.zone : "";
}

function matchesNumberRange(rangeStr, query) {
    if (!/^\d+$/.test(query)) return false;
    const qNum = parseInt(query, 10);
    const normalized = (rangeStr || "").replace(/[–—]/g, "-");
    const parts = normalized.split(/[;,]/).map((p) => p.trim()).filter(Boolean);

    return parts.some((part) => {
        const rangeMatch = part.match(/(\d+)\s*-\s*(\d+)/);
        if (rangeMatch) {
            const start = parseInt(rangeMatch[1], 10);
            const end = parseInt(rangeMatch[2], 10);
            return qNum >= start && qNum <= end;
        }
        const singleMatch = part.match(/\b(\d+)\b/);
        return singleMatch ? parseInt(singleMatch[1], 10) === qNum : false;
    });
}

// --- Instant ID Fallback Decoder (picks the most specific range first) ---
function getRangeSpan(rangeStr, query) {
    const qNum = parseInt(query, 10);
    const normalized = (rangeStr || "").replace(/[–—]/g, "-");
    const parts = normalized.split(/[;,]/).map((p) => p.trim()).filter(Boolean);
    let bestSpan = Infinity;

    parts.forEach((part) => {
        const m = part.match(/(\d+)\s*-\s*(\d+)/);
        if (m) {
            const start = parseInt(m[1], 10);
            const end = parseInt(m[2], 10);
            if (qNum >= start && qNum <= end) {
                bestSpan = Math.min(bestSpan, end - start);
            }
        }
    });
    return bestSpan;
}

function buildInstantIdCard(query, matchedClasses) {
    if (!/^\d{4,5}$/.test(query) || matchedClasses.length === 0) return "";

    // Sort so the tightest, most specific number range wins
    const sorted = [...matchedClasses].sort(
        (a, b) => getRangeSpan(a.numberRange, query) - getRangeSpan(b.numberRange, query)
    );

    const top = sorted[0];
    const icon = getTractionIcon(`${top.traction} ${top.locoClass}`);
    const sameClass = sorted.filter((m) => m.locoClass === top.locoClass);
    const probableSheds = [...new Set(sameClass.map((m) => m.shedCode))].join(", ");
    const tell = getSpotterTell(top.locoClass);

    return `
      <div class="card instant-id-card">
        <div class="card-header">
          <strong class="title-with-icon">${icon} #${query} • Likely ${top.locoClass}</strong>
          <span class="badge instant-badge">INSTANT ID</span>
        </div>
        <h3>Decoded from Number Series (${top.numberRange})</h3>
        <p><strong>Traction:</strong> ${top.traction || "—"} • <strong>Power:</strong> ${top.hp || "—"} HP • <strong>Max Speed:</strong> ${top.maxSpeed || "—"} km/h</p>
        <p><strong>Probable Shed(s):</strong> ${probableSheds}</p>
        ${tell && isRailfanMode ? `<div class="pro-details"><strong>Spotter Tell:</strong> ${tell}</div>` : ""}
      </div>
    `;
}

function render() {
    const query = document.getElementById("search-input").value.toLowerCase().trim();
    const shedGrid = document.getElementById("shed-grid");
    const locoGrid = document.getElementById("loco-grid");

    // 1. Sheds
    const filteredSheds = sheds.filter((s) => {
        const matchZone = currentZone === "ALL" || s.zone === currentZone;
        const matchQuery = `${s.code} ${s.name} ${s.type} ${s.division} ${s.state}`
            .toLowerCase()
            .includes(query);
        return matchZone && matchQuery;
    });

    document.getElementById("shed-count").textContent = filteredSheds.length;
    shedGrid.innerHTML = filteredSheds
        .map(
            (s) => `
      <div class="card">
        <div class="card-header">
          <strong class="title-with-icon">${getTractionIcon(s.type)} ${s.code}</strong>
          <span class="badge ${s.zone}">${s.zone}</span>
        </div>
        <h3>${s.name}</h3>
        <p>${s.division}${s.state ? `, ${s.state}` : ""}</p>
        ${isRailfanMode
                    ? `
          <div class="pro-details">
            <div><strong>Traction:</strong> ${s.type}</div>
            <div><strong>Zone:</strong> ${s.zone} • <strong>Division:</strong> ${s.division}</div>
          </div>
        `
                    : `<p>Type: ${s.type}</p>`
                }
      </div>
    `
        )
        .join("");

    // 2. Class Specs
    const filteredClasses = locoClasses.filter((l) => {
        const zone = getZoneForShed(l.shedCode);
        const matchZone = currentZone === "ALL" || zone === currentZone;
        const textMatch = `${l.shedCode} ${l.locoClass} ${l.numberRange} ${l.traction} ${l.hp} ${l.status}`
            .toLowerCase()
            .includes(query);
        const rangeMatch = matchesNumberRange(l.numberRange, query);
        return matchZone && (textMatch || rangeMatch);
    });

    // 3. Specific / Notable Locos
    const filteredSpecific = specificLocos.filter((sp) => {
        const zone = getZoneForShed(sp.shedCode);
        const matchZone = currentZone === "ALL" || !zone || zone === currentZone;
        const textMatch = `${sp.roadNo} ${sp.shedCode} ${sp.locoClass} ${sp.manufacturer} ${sp.status} ${sp.specialTitle} ${sp.note} ${sp.transferHistory} ${sp.incidentTag}`
            .toLowerCase()
            .includes(query);
        if (showSpottedOnly && !spottedLocos.has(sp.roadNo)) return false;
        return matchZone && textMatch;
    });

    document.getElementById("loco-count").textContent =
        filteredClasses.length + filteredSpecific.length;

    const instantCard =
        filteredSpecific.length === 0 ? buildInstantIdCard(query, filteredClasses) : "";

    const specificCards = filteredSpecific.map((sp) => {
        const zone = getZoneForShed(sp.shedCode);
        const liveryClass = getLiveryClass(sp.locoClass, sp.specialTitle);
        const icon = getTractionIcon(sp.locoClass);
        const isSpotted = spottedLocos.has(sp.roadNo);
        return `
      <div class="card notable-card ${liveryClass}${isSpotted ? " spotted-card" : ""}">
        ${isValidUrl(sp.photoUrl)
                ? `<div class="loco-photo-wrap"><img class="loco-photo" src="${sp.photoUrl}" alt="${sp.locoClass} #${sp.roadNo}" loading="lazy" onerror="this.parentElement.style.display='none'" /></div>`
                : ""
            }
        <div class="card-header">
          <strong class="title-with-icon">${icon} #${sp.roadNo} • ${sp.locoClass}</strong>
          <div style="display:flex;align-items:center;gap:6px;">
            <button class="spot-btn ${isSpotted ? "is-spotted" : ""}" data-road="${sp.roadNo}" title="Mark as spotted">
              ${isSpotted ? "✓ Spotted" : "+ Spot"}
            </button>
            <span class="badge ${zone}">${sp.shedCode || "IR"}</span>
          </div>
        </div>
        ${sp.specialTitle ? `<h3>${sp.specialTitle}</h3>` : ""}
        ${sp.incidentTag ? `<div class="incident-pill">${sp.incidentTag}</div>` : ""}
        ${sp.status ? `<p>Status: <strong>${sp.status}</strong></p>` : ""}
        ${sp.manufacturer ? `<p>Manufacturer: ${sp.manufacturer}</p>` : ""}
        ${sp.transferHistory ? `<div class="transfer-line"><strong>Transfer:</strong> ${sp.transferHistory}</div>` : ""}
        ${sp.note && isRailfanMode ? `<p class="pro-details">${sp.note}</p>` : ""}
      </div>
    `;
    });

    const classCards = filteredClasses.map((l) => {
        const zone = getZoneForShed(l.shedCode);
        const isZeroHolding = l.holdingCount === "0" || !l.holdingCount;
        const liveryClass = getLiveryClass(l.locoClass);
        const icon = getTractionIcon(`${l.traction} ${l.locoClass}`);
        return `
      <div class="card ${liveryClass}${isZeroHolding ? " retired-card" : ""}">
        <div class="card-header">
          <strong class="title-with-icon">${icon} ${l.locoClass}</strong>
          <span class="badge ${zone}">${l.shedCode}</span>
        </div>
        <h3>${l.numberRange}</h3>
        <p>Status: <strong>${l.status || "—"}</strong> • Holding: <strong>${l.holdingCount || "0"
            }</strong></p>
        ${isRailfanMode
                ? `
          <div class="pro-details">
            <div><strong>Traction:</strong> ${l.traction}</div>
            <div><strong>Power:</strong> ${l.hp || "—"} HP • <strong>Max Speed:</strong> ${l.maxSpeed || "—"
                } km/h</div>
          </div>
        `
                : `<p>${l.traction}</p>`
            }
      </div>
    `;
    });

    locoGrid.innerHTML = [instantCard, ...specificCards, ...classCards].join("");

    // Bind Spotting Logbook buttons
    locoGrid.querySelectorAll(".spot-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const road = btn.dataset.road;
            if (spottedLocos.has(road)) {
                spottedLocos.delete(road);
            } else {
                spottedLocos.add(road);
            }
            saveSpotted();
            updateStatusBar();
            render();
        });
    });
}

document.getElementById("search-input").addEventListener("input", render);

document.getElementById("btn-passenger").addEventListener("click", (e) => {
    isRailfanMode = false;
    e.target.classList.add("active");
    document.getElementById("btn-railfan").classList.remove("active");
    render();
});

document.getElementById("btn-railfan").addEventListener("click", (e) => {
    isRailfanMode = true;
    e.target.classList.add("active");
    document.getElementById("btn-passenger").classList.remove("active");
    render();
});

loadData();
// --- One-Tap UPI Copy Button (Footer + Floating Button) ---
const UPI_ID = "sanchitair1@okaxis"; // Keep your real UPI ID here

["btn-copy-upi", "fab-upi"].forEach((id) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    const originalHTML = btn.innerHTML;
    btn.addEventListener("click", () => {
        navigator.clipboard.writeText(UPI_ID).then(() => {
            btn.textContent = `✓ UPI Copied (${UPI_ID})`;
            setTimeout(() => {
                btn.innerHTML = originalHTML;
            }, 2500);
        });
    });
});
// --- Spotted Only Filter & Export Log ---
let showSpottedOnly = false;

const spottedOnlyBtn = document.getElementById("btn-spotted-only");
if (spottedOnlyBtn) {
    spottedOnlyBtn.addEventListener("click", () => {
        showSpottedOnly = !showSpottedOnly;
        spottedOnlyBtn.classList.toggle("active", showSpottedOnly);
        spottedOnlyBtn.textContent = showSpottedOnly ? "★ Showing Spotted Only" : "★ Show Spotted Only";
        render();
    });
}

const exportLogBtn = document.getElementById("btn-export-log");
if (exportLogBtn) {
    exportLogBtn.addEventListener("click", () => {
        const list = [...spottedLocos].sort();
        if (list.length === 0) {
            exportLogBtn.textContent = "No locos spotted yet";
            setTimeout(() => (exportLogBtn.textContent = "📋 Copy My Log"), 2000);
            return;
        }
        const text = `My Indian Railways Spotted Log (${list.length}):\n${list.join(", ")}`;
        navigator.clipboard.writeText(text).then(() => {
            exportLogBtn.textContent = `✓ Copied ${list.length} locos`;
            setTimeout(() => (exportLogBtn.textContent = "📋 Copy My Log"), 2500);
        });
    });
}
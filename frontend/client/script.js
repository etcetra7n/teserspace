
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const colorPalette = document.getElementById('color-palette');
const statusDiv = document.getElementById('status');
const api = "https://teserspace-1095351832297.europe-west1.run.app";

// Available colors - organized by hue for easy selection
const COLORS = [
    // Row 1: Grayscale
    "#FFFFFF", "#E4E4E4", "#C4C4C4", "#888888", "#555555", "#333333", "#222222", "#111111", "#000000",
    // Row 2: Reds
    "#FF6B6B", "#FF4500", "#FF0000", "#E53935", "#BE0039", "#8B0000", "#5C0000",
    // Row 3: Pinks / Magentas
    "#FFC0CB", "#FFA7D1", "#FF99AA", "#FF69B4", "#FF1493", "#E91E63", "#AD1457",
    // Row 4: Oranges
    "#FFE4B5", "#FFB470", "#FFA800", "#FF8C00", "#FF6600", "#E65100", "#BF360C",
    // Row 5: Browns
    "#D2B48C", "#C4A574", "#9C6926", "#8B4513", "#6D482F", "#5D4037", "#3E2723",
    // Row 6: Yellows
    "#FFFFE0", "#FFF8B8", "#FFFF00", "#FFD635", "#FFC107", "#FFB300", "#F57F17",
    // Row 7: Lime / Yellow-Greens
    "#F0FFF0", "#CCFF90", "#B2FF59", "#76FF03", "#64DD17", "#AEEA00", "#9E9D24",
    // Row 8: Greens
    "#7EED56", "#4CAF50", "#00CC78", "#00E676", "#00C853", "#2E7D32", "#1B5E20",
    // Row 9: Teals / Cyans
    "#E0FFFF", "#51E9F4", "#00FFFF", "#00E5FF", "#00BCD4", "#00756F", "#006064",
    // Row 10: Blues
    "#94B3FF", "#00A3FF", "#3690EA", "#2196F3", "#1976D2", "#2450A4", "#0D47A1",
    // Row 11: Indigos / Deep Blues
    "#7C4DFF", "#651FFF", "#6200EA", "#493AC1", "#311B92", "#1A237E", "#000051",
    // Row 12: Purples / Violets
    "#C2A5E5", "#B44AC0", "#9C27B0", "#811E9F", "#7B1FA2", "#6A1B9A", "#4A148C"
];

let selectedColor = COLORS[0];

// Build color palette
COLORS.forEach(color => {
    const swatch = document.createElement('div');
    swatch.className = 'color-swatch' + (color === selectedColor ? ' selected' : '');
    swatch.style.backgroundColor = color;
    swatch.dataset.color = color;
    swatch.title = color;
    swatch.addEventListener('click', () => {
        document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
        swatch.classList.add('selected');
        selectedColor = color;
        statusDiv.textContent = `COLOR SELECTED: ${color}`;
    });
    colorPalette.appendChild(swatch);
});

// Configuration
const WIDTH = 128;
const HEIGHT = 80;

// State
let pixels = [];

async function loadCanvas() {
    try {
        const res = await fetch(api+'/fetch');
        const data = await res.json();
        
        // Clear canvas with dark background
        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        // Draw pixels
        Object.entries(data.data || {}).forEach(([index, color]) => {
            // Only draw pixels within the current bounds
            const x = index.split('_')[0];
            const y = index.split('_')[1];
            const p = { x: parseInt(x), y: parseInt(y), color: `#${color}` };
            if (p.x < WIDTH && p.y < HEIGHT) {
                ctx.fillStyle = p.color;
                ctx.fillRect(p.x, p.y, 1, 1);
            }
        });
        
        // Update sync indicator
        const syncIndicator = document.getElementById('sync-indicator');
        if (syncIndicator) {
            syncIndicator.textContent = 'LIVE';
            syncIndicator.style.color = '#00ff88';
        }
    } catch (err) {
        console.error("Failed to load canvas", err);
        statusDiv.textContent = "ERROR: CANVAS SYNC FAILED";
        const syncIndicator = document.getElementById('sync-indicator');
        if (syncIndicator) {
            syncIndicator.textContent = 'OFFLINE';
            syncIndicator.style.color = '#ff4444';
        }
    }
}

async function placePixel(x, y, color) {
    if (localStorage.getItem("virtual_id") === null){
        localStorage.setItem("virtual_id", crypto.randomUUID())
    }
    const virtual_id = localStorage.getItem("virtual_id");

    statusDiv.textContent = "TRANSMITTING PIXEL DATA...";
    
    try {
        const res = await fetch(api+'/post', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ index: `${x}_${y}`, color: color.replace('#', ''), virtual_id })
        });

        if (res.ok) {
            // Optimistic update
            ctx.fillStyle = color;
            ctx.fillRect(x, y, 1, 1);
            statusDiv.textContent = `PIXEL PLACED AT [${x}, ${y}] — RETURN IN 24H`;
        } else {
            const err = await res.json();
            if (res.status === 429) {
                const totalSeconds = err.detail.nextAvailable;
                const hours = Math.floor(totalSeconds / 3600);
                const minutes = Math.floor((totalSeconds % 3600) / 60);
                statusDiv.textContent = `COOLDOWN: ${hours} Hr ${minutes} Min`;
            } else {
                statusDiv.textContent = "ERROR: " + (err.message || "UNKNOWN FAILURE");
            }
        }
    } catch (err) {
        console.error(err);
        statusDiv.textContent = "ERROR: NETWORK FAILURE";
    }
}

// Confirmation popup elements
const confirmPopup = document.getElementById('confirm-popup');
const confirmBtn = document.getElementById('confirm-btn');
const cancelBtn = document.getElementById('cancel-btn');
const popupCoordsValue = document.getElementById('popup-coords-value');

let pendingPixel = null;
let originalPixelColor = null;

function getPixelColor(x, y) {
    const imageData = ctx.getImageData(x, y, 1, 1).data;
    // Convert RGB to hex
    const r = imageData[0].toString(16).padStart(2, '0');
    const g = imageData[1].toString(16).padStart(2, '0');
    const b = imageData[2].toString(16).padStart(2, '0');
    return `#${r}${g}${b}`.toUpperCase();
}

function showPreview(x, y, color) {
    // Save original color before preview
    originalPixelColor = getPixelColor(x, y);
    // Draw preview pixel
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
}

function restoreOriginalPixel(x, y) {
    if (originalPixelColor !== null) {
        ctx.fillStyle = originalPixelColor;
        ctx.fillRect(x, y, 1, 1);
        originalPixelColor = null;
    }
}

function showConfirmPopup(x, y, canvasX, canvasY) {
    // If there's an existing pending pixel, restore it first
    if (pendingPixel && originalPixelColor !== null) {
        restoreOriginalPixel(pendingPixel.x, pendingPixel.y);
    }
    
    pendingPixel = { x, y };
    popupCoordsValue.textContent = `[${x}, ${y}]`;
    
    // Show preview of the pixel change
    showPreview(x, y, selectedColor);
    
    // Calculate popup position relative to canvas wrapper
    const canvasWrapper = document.getElementById('canvas-wrapper');
    const wrapperRect = canvasWrapper.getBoundingClientRect();
    
    // Position popup to the right of the clicked pixel
    let popupX = canvasX + 15;
    let popupY = canvasY - 20;
    
    // Ensure popup stays within canvas wrapper bounds
    const popupWidth = 170;
    const popupHeight = 100;
    
    if (popupX + popupWidth > wrapperRect.width - 10) {
        popupX = canvasX - popupWidth - 15;
        confirmPopup.style.setProperty('--arrow-side', 'right');
        confirmPopup.classList.add('popup-left');
    } else {
        confirmPopup.classList.remove('popup-left');
    }
    
    if (popupY < 10) popupY = 10;
    if (popupY + popupHeight > wrapperRect.height - 10) {
        popupY = wrapperRect.height - popupHeight - 10;
    }
    
    confirmPopup.style.left = `${popupX}px`;
    confirmPopup.style.top = `${popupY}px`;
    confirmPopup.classList.remove('hidden');
    
    statusDiv.textContent = `AWAITING CONFIRMATION FOR [${x}, ${y}]`;
}

function hideConfirmPopup(restorePixel = false) {
    if (restorePixel && pendingPixel) {
        restoreOriginalPixel(pendingPixel.x, pendingPixel.y);
    }
    confirmPopup.classList.add('hidden');
    pendingPixel = null;
    originalPixelColor = null;
}

confirmBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (pendingPixel) {
        // Don't restore - keep the preview, then place the actual pixel
        placePixel(pendingPixel.x, pendingPixel.y, selectedColor);
        hideConfirmPopup(false);
    }
});

cancelBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    hideConfirmPopup(true); // Restore original pixel
    statusDiv.textContent = 'PIXEL PLACEMENT CANCELLED';
});

// Close popup when clicking outside
document.addEventListener('click', (e) => {
    if (!confirmPopup.contains(e.target) && e.target !== canvas) {
        hideConfirmPopup(true); // Restore original pixel
    }
});

canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / (rect.width / WIDTH));
    const y = Math.floor((e.clientY - rect.top) / (rect.height / HEIGHT));

    if (x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT) {
        // Calculate position for popup (relative to canvas wrapper)
        const canvasWrapper = document.getElementById('canvas-wrapper');
        const wrapperRect = canvasWrapper.getBoundingClientRect();
        const canvasX = e.clientX - wrapperRect.left;
        const canvasY = e.clientY - wrapperRect.top;
        
        showConfirmPopup(x, y, canvasX, canvasY);
    }
});

// Initial load
loadCanvas();

// Poll every 10 seconds for updates
setInterval(loadCanvas, 10000);

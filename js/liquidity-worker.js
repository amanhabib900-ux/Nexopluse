/* NexoPulse – Liquidity Overlay Web Worker (Float32Array Ring Buffers, Walls, Spoofing Filter & VPVR) */
const MAX_FRAMES = 60;
const BINS = 24;
// Float32Array ring buffer storing flattened [frames x BINS] normalized depth density
let heatRing = new Float32Array(MAX_FRAMES * BINS);
let headIdx = 0;
let frameCount = 0;
let wallStreak = new Map(); // priceKey -> consecutive frames seen

self.onmessage = function (evt) {
  const { type, payload } = evt.data || {};
  if (type === 'RESET') {
    heatRing = new Float32Array(MAX_FRAMES * BINS);
    headIdx = 0;
    frameCount = 0;
    wallStreak.clear();
    return;
  }
  if (type === 'FRAME' && payload) {
    const t0 = performance.now();
    const out = processFrame(payload);
    const workerMs = performance.now() - t0;
    self.postMessage({ type: 'PROCESSED', result: { ...out, workerMs } });
  }
};

function median(arr) {
  if (!arr.length) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function processFrame({ bids, asks, minPrice, maxPrice, wallMult, spoofFilter }) {
  const mult = Number(wallMult || 3);
  const bList = Array.isArray(bids) ? bids : [];
  const aList = Array.isArray(asks) ? asks : [];
  const all = bList.concat(aList);
  const qtys = all.map((x) => x.qty).filter((q) => q > 0);
  const med = median(qtys) || 0.0001;

  // Populate Float32Array ring row for depth heatmap
  const span = Math.max(1e-9, maxPrice - minPrice);
  const rowOffset = headIdx * BINS;
  let maxBin = 0.0001;
  for (let b = 0; b < BINS; b++) heatRing[rowOffset + b] = 0;
  for (const lv of all) {
    const bi = Math.max(0, Math.min(BINS - 1, Math.floor(((lv.price - minPrice) / span) * (BINS - 1))));
    const next = heatRing[rowOffset + bi] + lv.qty;
    heatRing[rowOffset + bi] = next;
    if (next > maxBin) maxBin = next;
  }
  for (let b = 0; b < BINS; b++) heatRing[rowOffset + b] = heatRing[rowOffset + b] / maxBin;
  headIdx = (headIdx + 1) % MAX_FRAMES;
  if (frameCount < MAX_FRAMES) frameCount++;

  // Detect Bid-Ask Walls (2x / 3x / 5x median) with consecutive-frame spoofing filter
  const seenKeys = new Set();
  const walls = [];
  const scanSide = (list, side) => {
    for (const lv of list) {
      if (lv.qty >= med * mult) {
        const key = `${side}_${lv.price.toFixed(2)}`;
        seenKeys.add(key);
        const streak = (wallStreak.get(key) || 0) + 1;
        wallStreak.set(key, streak);
        const spoofFiltered = Boolean(spoofFilter) && streak < 3;
        if (!spoofFiltered) {
          walls.push({ side, price: lv.price, qty: lv.qty, ratio: lv.qty / med, streak });
        }
      }
    }
  };
  scanSide(bList, 'bid');
  scanSide(aList, 'ask');
  for (const k of Array.from(wallStreak.keys())) {
    if (!seenKeys.has(k)) wallStreak.delete(k);
  }

  // Approximate Volume Profile Nodes (POC / VAH / VAL + buy/sell delta)
  const vpBins = new Float32Array(BINS);
  const deltaBins = new Float32Array(BINS);
  let totalVol = 0;
  for (const lv of bList) {
    const bi = Math.max(0, Math.min(BINS - 1, Math.floor(((lv.price - minPrice) / span) * (BINS - 1))));
    vpBins[bi] += lv.qty; deltaBins[bi] += lv.qty; totalVol += lv.qty;
  }
  for (const lv of aList) {
    const bi = Math.max(0, Math.min(BINS - 1, Math.floor(((lv.price - minPrice) / span) * (BINS - 1))));
    vpBins[bi] += lv.qty; deltaBins[bi] -= lv.qty; totalVol += lv.qty;
  }
  let pocBin = 0;
  for (let b = 1; b < BINS; b++) if (vpBins[b] > vpBins[pocBin]) pocBin = b;
  // Expand value area around POC until ~70% of volume covered
  let lo = pocBin, hi = pocBin, vaVol = vpBins[pocBin];
  while (vaVol < totalVol * 0.7 && (lo > 0 || hi < BINS - 1)) {
    const lVol = lo > 0 ? vpBins[lo - 1] : -1;
    const hVol = hi < BINS - 1 ? vpBins[hi + 1] : -1;
    if (hVol >= lVol && hi < BINS - 1) { hi++; vaVol += vpBins[hi]; }
    else if (lo > 0) { lo--; vaVol += vpBins[lo]; }
    else break;
  }
  const priceOfBin = (bi) => minPrice + ((bi + 0.5) / BINS) * span;

  // Send compact ordered Float32Array snapshot (latest row first from right)
  const heatCol = new Float32Array(BINS);
  const lastRow = (headIdx - 1 + MAX_FRAMES) % MAX_FRAMES;
  for (let b = 0; b < BINS; b++) heatCol[b] = heatRing[lastRow * BINS + b];

  return {
    heatCol,
    bins: BINS,
    frameCount,
    walls: walls.sort((a, b) => b.ratio - a.ratio).slice(0, 6),
    poc: priceOfBin(pocBin),
    vah: priceOfBin(hi),
    val: priceOfBin(lo),
    deltaBins: Array.from(deltaBins),
    vpBins: Array.from(vpBins)
  };
}

const DATA_GOV_RESOURCE_ID = '9ef84268-d588-465a-a308-a864a43d0070';
const CACHE_TTL_MS = 30 * 60 * 1000;
const govCache = new Map();

const STATE_ALIASES = {
  'uttar pradesh': 'UP',
  'up': 'UP',
  'maharashtra': 'Maharashtra',
  'punjab': 'Punjab',
  'delhi': 'Delhi',
  'nct of delhi': 'Delhi',
  'new delhi': 'Delhi',
  'karnataka': 'Karnataka',
  'rajasthan': 'Rajasthan',
  'gujarat': 'Gujarat',
  'bihar': 'Bihar',
  'haryana': 'Haryana',
  'tamil nadu': 'Tamil Nadu',
  'telangana': 'Telangana',
  'west bengal': 'West Bengal',
  'madhya pradesh': 'Madhya Pradesh',
  'mp': 'Madhya Pradesh'
};

const CONDITION_MULTIPLIER = {
  'FAQ (Fair Average Quality)': 1.0,
  'Grade A (Sorted & Graded)': 1.1,
  'Organic Certified': 1.25
};

const OFFICIAL_GOV_BENCHMARKS = [
  { commodity: 'Wheat', market: 'Azadpur Mandi', city: 'New Delhi', area: 'Azadpur', state: 'Delhi', minPrice: 2200, maxPrice: 2550, modalPrice: 2380, unitWeightKg: 100, variety: 'Sharbati / Lokwan', grade: 'FAQ', trend: 'up' },
  { commodity: 'Rice (Paddy)', market: 'Mandi Gobindgarh', city: 'Ludhiana', area: 'Gobindgarh', state: 'Punjab', minPrice: 2150, maxPrice: 2450, modalPrice: 2300, unitWeightKg: 100, variety: 'Basmati 1121', grade: 'FAQ', trend: 'stable' },
  { commodity: 'Basmati Rice', market: 'Amritsar Bhagtanwala', city: 'Amritsar', area: 'Bhagtanwala', state: 'Punjab', minPrice: 7200, maxPrice: 9200, modalPrice: 8200, unitWeightKg: 100, variety: 'Organic Basmati', grade: 'Grade A', trend: 'up' },
  { commodity: 'Potato', market: 'Agra Mandi', city: 'Agra', area: 'Sikandra', state: 'UP', minPrice: 950, maxPrice: 1250, modalPrice: 1100, unitWeightKg: 100, variety: 'Chipsona / Local', grade: 'FAQ', trend: 'down' },
  { commodity: 'Onion', market: 'Lasalgaon APMC', city: 'Nashik', area: 'Lasalgaon', state: 'Maharashtra', minPrice: 1550, maxPrice: 1950, modalPrice: 1750, unitWeightKg: 100, variety: 'Red Nashik', grade: 'FAQ', trend: 'up' },
  { commodity: 'Mango', market: 'Vashi APMC', city: 'Mumbai', area: 'Navi Mumbai', state: 'Maharashtra', minPrice: 9000, maxPrice: 14000, modalPrice: 11500, unitWeightKg: 100, variety: 'Alphonso (Ratnagiri)', grade: 'Grade A', trend: 'up' },
  { commodity: 'Tomato', market: 'Pune Gultekdi APMC', city: 'Pune', area: 'Market Yard', state: 'Maharashtra', minPrice: 1800, maxPrice: 2600, modalPrice: 2200, unitWeightKg: 100, variety: 'Hybrid Local', grade: 'FAQ', trend: 'stable' },
  { commodity: 'Tomato', market: 'Kolar APMC', city: 'Kolar', area: 'Kolar Town', state: 'Karnataka', minPrice: 1400, maxPrice: 2000, modalPrice: 1700, unitWeightKg: 100, variety: 'Nati / Hybrid', grade: 'FAQ', trend: 'down' },
  { commodity: 'Vegetables', market: 'KR Market / Yeshwanthpur', city: 'Bengaluru', area: 'Yeshwanthpur', state: 'Karnataka', minPrice: 2800, maxPrice: 4200, modalPrice: 3500, unitWeightKg: 100, variety: 'Seasonal Greens', grade: 'FAQ', trend: 'stable' },
  { commodity: 'Mustard', market: 'Alwar Krishi Upaj Mandi', city: 'Alwar', area: 'Alwar Town', state: 'Rajasthan', minPrice: 5100, maxPrice: 5650, modalPrice: 5400, unitWeightKg: 100, variety: 'Yellow / Black Mustard', grade: 'FAQ', trend: 'up' },
  { commodity: 'Mustard Oil', market: 'Jaipur Muhana Mandi', city: 'Jaipur', area: 'Muhana', state: 'Rajasthan', minPrice: 17500, maxPrice: 21500, modalPrice: 19500, unitWeightKg: 100, variety: 'Kachi Ghani Cold Pressed', grade: 'Grade A', trend: 'up' },
  { commodity: 'Sugarcane', market: 'Muzaffarnagar Mandi', city: 'Muzaffarnagar', area: 'Mandi Sthal', state: 'UP', minPrice: 3400, maxPrice: 3750, modalPrice: 3600, unitWeightKg: 100, variety: 'FRP / SAP Benchmark', grade: 'FAQ', trend: 'stable' },
  { commodity: 'Groundnut', market: 'Gondal APMC', city: 'Rajkot', area: 'Gondal', state: 'Gujarat', minPrice: 5400, maxPrice: 6100, modalPrice: 5800, unitWeightKg: 100, variety: 'Bold Gujarat', grade: 'FAQ', trend: 'up' },
  { commodity: 'Maize', market: 'Gulabbagh Mandi', city: 'Purnia', area: 'Gulabbagh', state: 'Bihar', minPrice: 1850, maxPrice: 2200, modalPrice: 2050, unitWeightKg: 100, variety: 'Yellow Maize', grade: 'FAQ', trend: 'stable' },
  { commodity: 'Cotton', market: 'Sirsa Mandi', city: 'Sirsa', area: 'Sirsa Town', state: 'Haryana', minPrice: 6300, maxPrice: 6900, modalPrice: 6600, unitWeightKg: 100, variety: 'Narma Long Staple', grade: 'FAQ', trend: 'down' },
  { commodity: 'Turmeric', market: 'Erode / Sangli Mandi', city: 'Erode', area: 'Perundurai', state: 'Tamil Nadu', minPrice: 14500, maxPrice: 18500, modalPrice: 16500, unitWeightKg: 100, variety: 'Salem / Erode Finger', grade: 'Grade A', trend: 'up' },
  { commodity: 'Turmeric', market: 'Sangli APMC', city: 'Sangli', area: 'Market Yard', state: 'Maharashtra', minPrice: 15000, maxPrice: 19000, modalPrice: 17000, unitWeightKg: 100, variety: 'Rajapuri Organic', grade: 'Grade A', trend: 'up' },
  { commodity: 'Milk', market: 'Anand / Amul Cooperative Rate', city: 'Anand', area: 'Anand Town', state: 'Gujarat', minPrice: 4800, maxPrice: 5800, modalPrice: 5300, unitWeightKg: 100, variety: 'Fresh Cow Milk (4% Fat)', grade: 'FAQ', trend: 'stable' },
  { commodity: 'Honey', market: 'Indore Herbal & Forest Mandi', city: 'Indore', area: 'Chhavni', state: 'Madhya Pradesh', minPrice: 28000, maxPrice: 36000, modalPrice: 32000, unitWeightKg: 100, variety: 'Raw Forest Honey', grade: 'Grade A', trend: 'up' },
  { commodity: 'Rice (Paddy)', market: 'Bowenpally / Suryapet', city: 'Hyderabad', area: 'Bowenpally', state: 'Telangana', minPrice: 2100, maxPrice: 2480, modalPrice: 2290, unitWeightKg: 100, variety: 'Sona Masoori', grade: 'FAQ', trend: 'stable' },
  { commodity: 'Potato', market: 'Sealdah / Hooghly Mandi', city: 'Kolkata', area: 'Koley Market', state: 'West Bengal', minPrice: 1100, maxPrice: 1450, modalPrice: 1280, unitWeightKg: 100, variety: 'Jyoti Potato', grade: 'FAQ', trend: 'stable' }
];

function normalizeState(raw = '') {
  const key = String(raw).trim().toLowerCase();
  if (!key) return '';
  return STATE_ALIASES[key] || String(raw).trim();
}

function normalizeCommoditySearch(text = '') {
  const lower = String(text).toLowerCase();
  if (lower.includes('basmati')) return 'Basmati Rice';
  if (lower.includes('rice') || lower.includes('paddy')) return 'Rice (Paddy)';
  if (lower.includes('mango')) return 'Mango';
  if (lower.includes('tomato')) return 'Tomato';
  if (lower.includes('onion')) return 'Onion';
  if (lower.includes('potato')) return 'Potato';
  if (lower.includes('mustard oil') || lower.includes('oil')) return 'Mustard Oil';
  if (lower.includes('mustard')) return 'Mustard';
  if (lower.includes('turmeric') || lower.includes('spice')) return 'Turmeric';
  if (lower.includes('milk') || lower.includes('dairy')) return 'Milk';
  if (lower.includes('honey')) return 'Honey';
  if (lower.includes('vegetable') || lower.includes('greens')) return 'Vegetables';
  if (lower.includes('wheat') || lower.includes('grain')) return 'Wheat';
  return String(text).trim();
}

function enrichBenchmark(item, condition = 'FAQ (Fair Average Quality)', sourceLabel = null, officialUrl = 'https://agmarknet.gov.in/') {
  const factor = CONDITION_MULTIPLIER[condition] || 1.0;
  const arrivalDate = item.arrivalDate || new Date().toISOString().slice(0, 10);
  const minQ = Math.round(item.minPrice * factor);
  const maxQ = Math.round(item.maxPrice * factor);
  const modalQ = Math.round(item.modalPrice * factor);

  return {
    commodity: item.commodity,
    market: item.market,
    city: item.city || item.market,
    area: item.area || item.city || item.market,
    state: item.state,
    variety: item.variety || 'Local',
    grade: item.grade || 'FAQ',
    condition,
    arrivalDate,
    minPrice: minQ,
    maxPrice: maxQ,
    modalPrice: modalQ,
    perKgMin: Number((minQ / 100).toFixed(2)),
    perKgModal: Number((modalQ / 100).toFixed(2)),
    perKgMax: Number((maxQ / 100).toFixed(2)),
    recommendedFarmerPrice: Number((modalQ / 100).toFixed(2)),
    recommendedCustomerCap: Number(((modalQ / 100) * 1.12).toFixed(2)),
    trend: item.trend || 'stable',
    source: sourceLabel || 'AGMARKNET Reference Benchmark (India)',
    officialUrl
  };
}

async function fetchLiveDataGovRecords({ state = '', commodity = '' }) {
  const apiKey = process.env.DATA_GOV_API_KEY;
  if (!apiKey) return null;

  const cacheKey = `${state}|${commodity}`;
  const cached = govCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const params = new URLSearchParams({
    'api-key': apiKey,
    format: 'json',
    limit: '25'
  });
  if (state) params.set('filters[state]', state);
  if (commodity) params.set('filters[commodity]', commodity);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`https://api.data.gov.in/resource/${DATA_GOV_RESOURCE_ID}?${params.toString()}`, {
      signal: controller.signal
    });
    if (!res.ok) return null;
    const json = await res.json();
    const records = Array.isArray(json.records) ? json.records : [];
    if (!records.length) return null;

    const mapped = records
      .map(r => ({
        commodity: r.commodity || commodity || 'Produce',
        market: r.market || r.district || 'APMC Mandi',
        city: r.district || r.market || '',
        area: r.market || '',
        state: normalizeState(r.state || state),
        variety: r.variety || 'FAQ',
        grade: r.grade || 'FAQ',
        arrivalDate: r.arrival_date || new Date().toISOString().slice(0, 10),
        minPrice: Number(r.min_price) || 0,
        maxPrice: Number(r.max_price) || 0,
        modalPrice: Number(r.modal_price) || 0,
        trend: 'stable'
      }))
      .filter(r => r.modalPrice > 0);

    if (mapped.length) {
      govCache.set(cacheKey, { ts: Date.now(), data: mapped });
      return mapped;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function getGovRegionalPrices({ state = '', city = '', area = '', commodity = '', condition = 'FAQ (Fair Average Quality)' }) {
  const normState = normalizeState(state);
  const normCommodity = normalizeCommoditySearch(commodity);
  const live = await fetchLiveDataGovRecords({ state: normState, commodity: normCommodity });

  if (live && live.length) {
    return {
      isLiveGovApi: true,
      source: 'AGMARKNET Live (data.gov.in)',
      officialUrl: 'https://agmarknet.gov.in/',
      records: live.map(r => enrichBenchmark(r, condition, 'AGMARKNET Live (data.gov.in)', 'https://agmarknet.gov.in/'))
    };
  }

  let matches = [...OFFICIAL_GOV_BENCHMARKS];
  if (normState) {
    const byState = matches.filter(m => m.state.toLowerCase() === normState.toLowerCase());
    if (byState.length) matches = byState;
  }
  if (city) {
    const needle = city.trim().toLowerCase();
    const byCity = matches.filter(
      m => m.city.toLowerCase().includes(needle) || m.market.toLowerCase().includes(needle) || m.area.toLowerCase().includes(needle)
    );
    if (byCity.length) matches = byCity;
  }
  if (normCommodity) {
    const needle = normCommodity.toLowerCase();
    const byComm = matches.filter(m => m.commodity.toLowerCase().includes(needle));
    if (byComm.length) {
      matches = byComm;
    } else {
      // Fallback across all states for the requested commodity
      const globalComm = OFFICIAL_GOV_BENCHMARKS.filter(m => m.commodity.toLowerCase().includes(needle));
      if (globalComm.length) matches = globalComm;
    }
  }

  const areaNote = area ? `${area} (${city || normState || 'India'})` : (city || normState || 'All India');
  return {
    isLiveGovApi: false,
    regionLabel: areaNote,
    source: 'AGMARKNET Reference Benchmark (Set DATA_GOV_API_KEY for daily data.gov.in live sync)',
    officialUrl: 'https://agmarknet.gov.in/',
    records: matches.map(r => enrichBenchmark(r, condition))
  };
}

function calculatePlatformFee(subtotal) {
  const value = Number(subtotal) || 0;
  if (value <= 0) return 0;
  // Minimal 2% platform maintenance fee, clamped between ₹5 and ₹25
  return Math.min(25, Math.max(5, Math.round(value * 0.02)));
}

function getRegionalWarehouse({ state = '', city = '', area = '' }) {
  const normState = normalizeState(state);
  const cleanCity = String(city || '').trim();
  const cleanArea = String(area || '').trim();
  if (cleanCity && normState) {
    return `${cleanCity} Regional Agri-Warehouse (${normState})`;
  }
  if (normState) {
    return `${normState} Central Agri-Warehouse`;
  }
  if (cleanArea) {
    return `${cleanArea} Regional Agri-Warehouse`;
  }
  return 'Regional Agri-Warehouse Hub';
}

function calculateTransportBreakdown({ farmerState = '', farmerCity = '', deliveryState = '', deliveryCity = '', deliveryArea = '', subtotal = 0 }) {
  const fState = normalizeState(farmerState).toLowerCase();
  const dState = normalizeState(deliveryState).toLowerCase();
  const fCity = String(farmerCity || '').trim().toLowerCase();
  const dCity = String(deliveryCity || '').trim().toLowerCase();
  const warehouseName = getRegionalWarehouse({ state: deliveryState || farmerState, city: deliveryCity || farmerCity, area: deliveryArea });

  let tier = 'regional';
  let transportFee = 49;
  let tierLabel = `Warehouse → Customer (${warehouseName})`;
  let eta = '1–2 days';

  if (dCity && fCity && dCity === fCity) {
    tier = 'local';
    transportFee = 25;
    tierLabel = `Local Warehouse Pickup → Customer (${warehouseName})`;
    eta = 'Same day / Next day';
  } else if (dState && fState && dState !== fState) {
    tier = 'interstate';
    transportFee = 89;
    tierLabel = `Inter-State Cold/Dry Warehouse → Customer (${warehouseName})`;
    eta = '3–5 days';
  } else if (!dState && !dCity) {
    tier = 'regional';
    transportFee = subtotal >= 1500 ? 0 : 49;
    tierLabel = subtotal >= 1500
      ? `Free Warehouse → Customer Delivery (Order ≥ ₹1,500)`
      : `Regional Warehouse → Customer (${warehouseName})`;
    eta = '1–3 days';
  }

  const farmerPayout = Number(Number(subtotal).toFixed(2));
  const platformFee = calculatePlatformFee(farmerPayout);

  return {
    tier,
    tierLabel,
    warehouseName,
    eta,
    farmerPayout,
    transportFee,
    platformFee,
    total: Number((farmerPayout + transportFee + platformFee).toFixed(2))
  };
}

async function reverseGeocode(lat, lon) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&zoom=14&addressdetails=1`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'AgriTradeHub/1.0 (https://github.com/ameydongre10/AgriTradeHub)',
        'Accept-Language': 'en'
      }
    });
    if (!res.ok) throw new Error('Reverse geocoding unavailable');
    const data = await res.json();
    const addr = data.address || {};
    const state = normalizeState(addr.state || '');
    const city = addr.city || addr.town || addr.state_district || addr.county || '';
    const area = addr.suburb || addr.neighbourhood || addr.village || addr.town || city || '';
    return {
      state,
      city,
      area,
      country: addr.country || '',
      displayName: data.display_name || `${area}, ${city}, ${state}`
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  normalizeState,
  getGovRegionalPrices,
  calculatePlatformFee,
  getRegionalWarehouse,
  calculateTransportBreakdown,
  reverseGeocode
};

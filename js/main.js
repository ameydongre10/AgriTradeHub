// ===== THEME MANAGER =====
const THEME_KEY = 'ath_theme';

function getTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  return saved === 'dark' ? 'dark' : 'light';
}

function setTheme(theme) {
  const clean = theme === 'dark' ? 'dark' : 'light';
  localStorage.setItem(THEME_KEY, clean);
  document.documentElement.setAttribute('data-theme', clean);
  const switcher = document.getElementById('theme-switcher');
  if (switcher) switcher.value = clean;
}

function mountThemeSwitcher() {
  const navRight = document.querySelector('.nav-right');
  if (!navRight || document.getElementById('theme-switcher')) return;

  const select = document.createElement('select');
  select.id = 'theme-switcher';
  select.className = 'theme-select';
  select.setAttribute('aria-label', 'Select Theme');
  select.innerHTML = `
    <option value="light">☀️ Light</option>
    <option value="dark">🌙 Dark</option>
  `;
  select.value = getTheme();
  select.addEventListener('change', e => setTheme(e.target.value));
  navRight.prepend(select);
}

// Apply saved theme immediately to avoid flash
document.documentElement.setAttribute('data-theme', getTheme());

// ===== UTILITY FUNCTIONS =====
function $(sel, ctx = document) { return ctx.querySelector(sel); }
function $$(sel, ctx = document) { return [...ctx.querySelectorAll(sel)]; }

function t(key, fallback) {
  return window.I18N ? I18N.t(key, fallback) : (fallback || key);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showAlert(msg, type = 'success') {
  const existing = $('.alert');
  if (existing) existing.remove();
  const div = document.createElement('div');
  div.className = `alert alert-${type}`;
  div.textContent = msg;
  const target = $('.dashboard-content') || $('.form-container') || $('.section') || document.body;
  target.prepend(div);
  setTimeout(() => div.remove(), 4500);
}

function formatPrice(p) {
  return '₹' + Number(p).toLocaleString('en-IN');
}

function renderStars(rating) {
  const r = Number(rating) || 0;
  const full = Math.floor(r);
  const half = r % 1 >= 0.5;
  let s = '';
  for (let i = 0; i < full; i++) s += '★';
  if (half) s += '⯪';
  s += '☆'.repeat(5 - full - (half ? 1 : 0));
  return s;
}

function getCart() {
  try { return JSON.parse(localStorage.getItem('ath_cart')) || []; } catch { return []; }
}

function saveCart(cart) {
  localStorage.setItem('ath_cart', JSON.stringify(cart));
  updateCartBadge();
}

function updateCartBadge() {
  const cart = getCart();
  const count = cart.reduce((s, i) => s + i.qty, 0);
  $$('.cart-count').forEach(el => { el.textContent = count; });
}

function getSavedRegion() {
  try {
    return JSON.parse(localStorage.getItem('ath_region')) || { state: '', city: '', area: '' };
  } catch {
    return { state: '', city: '', area: '' };
  }
}

function saveRegion(region) {
  const clean = {
    state: String(region.state || '').trim(),
    city: String(region.city || '').trim(),
    area: String(region.area || '').trim()
  };
  localStorage.setItem('ath_region', JSON.stringify(clean));
  return clean;
}

async function detectLiveLocation(btnEl, onDetected) {
  if (!navigator.geolocation) {
    showAlert('Geolocation is not supported by your browser. Please select State/City manually.', 'error');
    return;
  }
  const origText = btnEl ? btnEl.textContent : '';
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.textContent = 'Detecting...';
  }
  navigator.geolocation.getCurrentPosition(
    async pos => {
      try {
        const loc = await API.reverseGeocode(pos.coords.latitude, pos.coords.longitude);
        const saved = saveRegion(loc);
        showAlert(`Live location detected: ${[saved.area, saved.city, saved.state].filter(Boolean).join(', ')}`, 'success');
        if (onDetected) await onDetected(saved);
      } catch (err) {
        showAlert(err.message || 'Could not match coordinates to city/state. Please pick manually.', 'error');
      } finally {
        if (btnEl) {
          btnEl.disabled = false;
          btnEl.textContent = origText;
        }
      }
    },
    err => {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = origText;
      }
      showAlert(`Location permission denied or unavailable (${err.message}). Please choose State/City manually.`, 'error');
    },
    { enableHighAccuracy: false, timeout: 8000 }
  );
}

function isFarmerUser() {
  const user = API.getUser();
  return Boolean(user && API.isAuthenticated() && user.role === 'farmer');
}

function isCustomerUser() {
  const user = API.getUser();
  return Boolean(user && API.isAuthenticated() && user.role === 'customer');
}

function updateUserUI() {
  const user = API.getUser();
  $$('.auth-buttons').forEach(el => {
    if (user && API.isAuthenticated()) {
      const roleLabel = user.role === 'farmer' ? '👨‍🌾' : '👤';
      const profileBadge = user.role === 'farmer'
        ? `<a href="dashboard.html" class="btn btn-outline btn-sm">${roleLabel} ${escapeHtml(user.name)}</a>`
        : `<span class="btn btn-outline btn-sm" style="cursor:default;">${roleLabel} ${escapeHtml(user.name)}</span>`;
      el.innerHTML = `${profileBadge}
                      <button class="btn btn-sm btn-danger" onclick="API.logout()">${escapeHtml(t('nav.logout', 'Logout'))}</button>`;
    } else {
      el.innerHTML = `<a href="login.html" class="btn btn-outline btn-sm">${escapeHtml(t('nav.login', 'Login'))}</a>
                      <a href="register.html" class="btn btn-primary btn-sm">${escapeHtml(t('nav.register', 'Register'))}</a>`;
    }
  });
  updateCartBadge();
}

// Separate Farmer vs Customer navigation & page guards
function applyRoleInterface() {
  const user = API.getUser();
  const loggedIn = Boolean(user && API.isAuthenticated());
  const page = document.body.dataset.page;
  const currentFile = window.location.pathname.split('/').pop() || 'index.html';

  if (loggedIn && page === 'auth') {
    window.location.replace(user.role === 'farmer' ? 'dashboard.html' : 'products.html');
    return false;
  }

  if (loggedIn && user.role === 'farmer' && (page === 'cart' || page === 'orders')) {
    window.location.replace('dashboard.html');
    return false;
  }

  const nav = $('.nav');
  const navRight = nav?.querySelector('.nav-right');
  if (nav && navRight) {
    [...nav.children].forEach(child => {
      if (!child.classList.contains('nav-right')) child.remove();
    });

    const links = [];
    if (loggedIn && user.role === 'farmer') {
      links.push({ href: 'dashboard.html', label: t('nav.dashboard', 'Dashboard'), active: page === 'dashboard' });
      links.push({ href: 'mandi-prices.html', label: t('nav.mandi', 'Mandi Prices'), active: page === 'mandi' });
      links.push({ href: 'dashboard.html#orders', label: t('nav.incoming_orders', 'Incoming Orders'), active: false });
    } else if (loggedIn && user.role === 'customer') {
      links.push({ href: 'index.html', label: t('nav.home', 'Home'), active: page === 'home' });
      links.push({ href: 'products.html', label: t('nav.products', 'Products'), active: page === 'products' });
      links.push({ href: 'mandi-prices.html', label: t('nav.mandi', 'Mandi Prices'), active: page === 'mandi' });
      links.push({ href: 'orders.html', label: t('nav.my_orders', 'My Orders'), active: page === 'orders' });
    } else {
      links.push({ href: 'index.html', label: t('nav.home', 'Home'), active: page === 'home' });
      links.push({ href: 'products.html', label: t('nav.products', 'Products'), active: page === 'products' });
      links.push({ href: 'mandi-prices.html', label: t('nav.mandi', 'Mandi Prices'), active: page === 'mandi' });
      links.push({ href: 'orders.html', label: t('nav.orders', 'Orders'), active: page === 'orders' });
    }

    links.forEach(item => {
      const a = document.createElement('a');
      a.href = item.href;
      a.textContent = item.label;
      if (item.active || currentFile === item.href) a.classList.add('active');
      a.addEventListener('click', () => nav.classList.remove('open'));
      nav.insertBefore(a, navRight);
    });
  }

  $$('.cart-badge').forEach(el => {
    el.style.display = loggedIn && user.role === 'farmer' ? 'none' : '';
  });

  if (loggedIn) {
    $$('a[href^="register.html"]').forEach(a => {
      a.style.display = 'none';
    });
  }

  if (page === 'home') {
    const heroButtons = $('.hero-buttons');
    const heroTitle = $('.hero-content h1');
    const heroSub = $('.hero-content p');
    if (loggedIn && user.role === 'farmer') {
      if (heroTitle) heroTitle.textContent = `Welcome, ${user.name} (Farmer Portal)`;
      if (heroSub) heroSub.textContent = 'Manage your farm inventory, keep private stock visible only to you, verify regional government prices, and track transparent farmer payouts.';
      if (heroButtons) {
        heroButtons.innerHTML = `
          <a href="dashboard.html" class="btn btn-secondary btn-lg">📊 Open Farmer Dashboard</a>
          <a href="mandi-prices.html" class="btn btn-outline btn-lg">📈 Live Mandi Prices</a>
        `;
      }
      const featuredSection = $('#featured-products');
      if (featuredSection) featuredSection.style.display = 'none';
    } else if (loggedIn && user.role === 'customer') {
      if (heroButtons) {
        heroButtons.innerHTML = `
          <a href="products.html" class="btn btn-secondary btn-lg">${escapeHtml(t('hero.browse', 'Browse Products'))}</a>
          <a href="orders.html" class="btn btn-outline btn-lg">${escapeHtml(t('nav.my_orders', 'My Orders'))}</a>
        `;
      }
    }
  }

  const logo = $('.logo');
  if (logo && loggedIn && user.role === 'farmer') {
    logo.href = 'dashboard.html';
  }

  updateUserUI();
  return true;
}

// ===== STATE CACHES =====
let cachedProducts = [];
let dashboardProducts = [];
let regionalGovRecords = [];
let lastFarmerGovLookup = null;

// ===== MOBILE NAV =====
document.addEventListener('DOMContentLoaded', () => {
  setTheme(getTheme());
  mountThemeSwitcher();
  const shouldContinue = applyRoleInterface();
  if (!shouldContinue) return;

  const toggle = $('.mobile-toggle');
  const nav = $('.nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => nav.classList.toggle('open'));
  }

  window.addEventListener('ath:langchange', () => {
    applyRoleInterface();
    const page = document.body.dataset.page;
    if (page === 'products' && cachedProducts.length) renderProducts(cachedProducts);
    if (page === 'dashboard') {
      const formId = $('#prod-id')?.value;
      const titleEl = $('#product-form-title');
      const submitEl = $('#prod-submit-btn');
      if (titleEl) titleEl.textContent = formId ? t('dash.edit_title', 'Edit Product') : t('dash.add_title', 'Add New Product');
      if (submitEl) submitEl.textContent = formId ? t('dash.update_product', 'Update Product') : t('dash.save_product', 'Save Product');
    }
  });
});

// ===== HOME PAGE =====
async function initHome() {
  if (!isFarmerUser()) {
    await renderFeaturedProducts();
  }
  await renderMandiPreview();
  setupTestimonials();
}

async function renderFeaturedProducts() {
  const grid = $('#featured-products .grid');
  if (!grid) return;
  let products = [];
  try {
    products = await API.getProducts();
  } catch {
    products = MOCK.products;
  }
  cachedProducts = products;
  grid.innerHTML = products.slice(0, 4).map(p => productCardHtml(p)).join('');
}

async function renderMandiPreview() {
  const tbody = $('#mandi-preview tbody');
  if (!tbody) return;
  let prices = [];
  try {
    const res = await API.getGovPrices();
    prices = res.records || [];
  } catch {
    prices = MOCK.mandiPrices;
  }
  tbody.innerHTML = prices.slice(0, 5).map(m => {
    const trendClass = m.trend === 'up' ? 'price-up' : m.trend === 'down' ? 'price-down' : 'price-stable';
    const arrow = m.trend === 'up' ? '▲' : m.trend === 'down' ? '▼' : '◆';
    return `<tr>
      <td>${escapeHtml(m.commodity)}</td>
      <td>${escapeHtml(m.market)}</td>
      <td>${formatPrice(m.minPrice)}</td>
      <td>${formatPrice(m.maxPrice)}</td>
      <td class="${trendClass}">${formatPrice(m.modalPrice)} <small>${arrow}</small></td>
    </tr>`;
  }).join('');
}

function setupTestimonials() {
  const container = $('#testimonials .features-grid');
  if (!container) return;
  const testimonials = [
    { name: 'Rajesh Kumar', role: 'Farmer, Punjab', text: 'AgriTradeHub shows me official gov rates and lets me keep 100% of my produce price!', icon: '👨‍🌾' },
    { name: 'Priya Sharma', role: 'Customer, Delhi', text: 'Full transport transparency and direct farm produce at fair regional gov-benchmarked prices!', icon: '👩‍💼' },
    { name: 'Amit Singh', role: 'Farmer, Maharashtra', text: 'Checking live mandi prices by city before listing helps me earn fair value every harvest.', icon: '👨‍🌾' }
  ];
  container.innerHTML = testimonials.map(item => `
    <div class="feature-card">
      <div class="feature-icon">${item.icon}</div>
      <h3>${escapeHtml(item.name)}</h3>
      <p style="font-size:0.85rem;color:#888;margin-bottom:8px">${escapeHtml(item.role)}</p>
      <p>"${escapeHtml(item.text)}"</p>
    </div>
  `).join('');
}

function findGovMatchForProduct(product) {
  if (!regionalGovRecords.length && !product.govModalPrice) return null;
  const nameLower = String(product.name || '').toLowerCase();
  const match = regionalGovRecords.find(r => {
    const c = r.commodity.toLowerCase().split(' ')[0];
    return nameLower.includes(c) || c.includes(nameLower.split(' ')[0]);
  });
  if (match) return match;
  if (product.govModalPrice > 0) {
    return {
      perKgModal: Number(product.govModalPrice),
      city: product.regionCity || 'Regional',
      state: product.regionState || 'India',
      source: product.govSource || 'AGMARKNET Reference'
    };
  }
  return null;
}

function getWarehouseLabel(region = {}) {
  const city = String(region.city || '').trim();
  const state = String(region.state || '').trim();
  if (city && state) return `${city} Regional Agri-Warehouse (${state})`;
  if (state) return `${state} Central Agri-Warehouse`;
  return 'Regional Agri-Warehouse Hub';
}

function productCardHtml(p, includeDesc = false) {
  const farmerView = isFarmerUser();
  const privateBadge = p.visibility === 'private'
    ? `<span class="visibility-badge vis-private" style="margin-bottom:8px;">🔒 ${escapeHtml(t('products.private_badge', 'Private (Only Me)'))}</span>`
    : '';
  const originText = [p.regionCity, p.regionState].filter(Boolean).join(', ');
  const region = getSavedRegion();
  const activeWarehouse = getWarehouseLabel(region.state || region.city ? region : { city: p.regionCity, state: p.regionState });
  const govMatch = findGovMatchForProduct(p);
  const govComparisonHtml = govMatch
    ? `<div style="font-size:0.78rem;margin:4px 0 8px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
         <span class="gov-tag">🏛️ Area Gov Rate: ${formatPrice(govMatch.perKgModal)}/${escapeHtml(p.unit)}</span>
         <span class="gov-tag gov-fair-tag">🏭 ${escapeHtml(activeWarehouse)}</span>
       </div>`
    : `<div style="font-size:0.78rem;margin:4px 0 8px;">
         <span class="gov-tag gov-fair-tag">🏭 ${escapeHtml(activeWarehouse)}</span>
       </div>`;

  const buyButton = farmerView
    ? `<span style="font-size:0.8rem;color:var(--text-light);">Stock: ${Number(p.stock)} ${escapeHtml(p.unit)}</span>`
    : `<button class="btn btn-primary btn-sm" onclick="event.stopPropagation(); addToCart(${p.id})">${escapeHtml(t('products.add_cart', 'Add to Cart'))}</button>`;

  return `
    <div class="card product-card" onclick="viewProduct(${p.id})">
      <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" class="card-img" loading="lazy">
      <div class="card-body">
        ${privateBadge}
        <div class="farmer-seller-tag">👨‍🌾 ${escapeHtml(t('products.sold_by', 'Sold by'))}: ${escapeHtml(p.farmer)}${originText ? ` · ${escapeHtml(originText)}` : ''}</div>
        <div class="card-meta">
          <span>📦 ${Number(p.stock)} ${escapeHtml(p.unit)}</span>
          <span class="rating">${renderStars(p.rating)} (${Number(p.reviews) || 0})</span>
        </div>
        <h3 class="card-title">${escapeHtml(p.name)}</h3>
        ${govComparisonHtml}
        ${includeDesc ? `<p class="card-text">${escapeHtml((p.description || '').slice(0, 60))}...</p>` : ''}
        <div class="card-footer">
          <span class="card-price">${formatPrice(p.price)}/${escapeHtml(p.unit)}</span>
          ${buyButton}
        </div>
      </div>
    </div>
  `;
}

function viewProduct(id) {
  window.location.href = `products.html?id=${id}`;
}

// ===== PRODUCT LISTING =====
async function initProducts() {
  if (isFarmerUser()) {
    const section = $('.section');
    if (section && !$('.role-banner')) {
      const banner = document.createElement('div');
      banner.className = 'role-banner';
      banner.innerHTML = `
        <span>👨‍🌾 Logged in as <strong>Farmer</strong>. Buying is disabled for farmer accounts — manage your inventory in the Farmer Dashboard.</span>
        <a href="dashboard.html" class="btn btn-primary btn-sm">Go to Dashboard</a>
      `;
      section.prepend(banner);
    }
  }

  setupCustomerRegionBar();

  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  if (id) {
    await showProductDetail(parseInt(id, 10));
    return;
  }
  await refreshRegionalGovContext();
  await loadAndRenderProducts();
  setupProductFilters();
}

function setupCustomerRegionBar() {
  const stateEl = $('#cust-state');
  const cityEl = $('#cust-city');
  const areaEl = $('#cust-area');
  const btn = $('#cust-locate-btn');
  const statusEl = $('#cust-region-status');
  if (!stateEl || !cityEl) return;

  const saved = getSavedRegion();
  if (saved.state) stateEl.value = saved.state;
  if (saved.city) cityEl.value = saved.city;
  if (areaEl && saved.area) areaEl.value = saved.area;

  const updateLabel = () => {
    const cur = saveRegion({ state: stateEl.value, city: cityEl.value, area: areaEl?.value || '' });
    const text = [cur.area, cur.city, cur.state].filter(Boolean).join(', ');
    if (statusEl) {
      statusEl.textContent = text
        ? `🏭 Serving via ${getWarehouseLabel(cur)} · Area Gov-Aligned Pricing`
        : '🏭 Regional Warehouse Pricing (Select Area/City for exact local rate)';
    }
  };
  updateLabel();

  const onRegionChange = async () => {
    updateLabel();
    await refreshRegionalGovContext();
    renderProducts(cachedProducts);
  };

  stateEl.addEventListener('change', onRegionChange);
  cityEl.addEventListener('change', onRegionChange);
  if (areaEl) areaEl.addEventListener('change', onRegionChange);

  if (btn) {
    btn.addEventListener('click', () => {
      detectLiveLocation(btn, async loc => {
        if (loc.state) stateEl.value = loc.state;
        if (loc.city) cityEl.value = loc.city;
        if (areaEl && loc.area) areaEl.value = loc.area;
        updateLabel();
        await refreshRegionalGovContext();
        renderProducts(cachedProducts);
      });
    });
  }
}

async function refreshRegionalGovContext() {
  const region = getSavedRegion();
  try {
    const res = await API.getGovPrices({
      state: region.state,
      city: region.city,
      area: region.area
    });
    regionalGovRecords = res.records || [];
  } catch {
    regionalGovRecords = [];
  }
}

function populateFarmerFilter(products) {
  const farmerSelect = $('#farmer-filter');
  if (!farmerSelect) return;
  const current = farmerSelect.value;
  const farmers = [...new Set(products.map(p => p.farmer).filter(Boolean))].sort();
  farmerSelect.innerHTML = `<option value="">${escapeHtml(t('products.all_farmers', 'All Farmers'))}</option>` +
    farmers.map(f => `<option value="${escapeHtml(f)}">👨‍🌾 ${escapeHtml(f)}</option>`).join('');
  if (farmers.includes(current)) farmerSelect.value = current;
}

async function loadAndRenderProducts(filters = {}) {
  const grid = $('#product-grid');
  if (!grid) return;
  grid.innerHTML = `<div class="loading"><div class="spinner"></div><p>Loading products...</p></div>`;
  try {
    const apiFilters = { q: filters.q || '', category: filters.category || '', sort: filters.sort || '' };
    cachedProducts = await API.getProducts(apiFilters);
  } catch {
    cachedProducts = filterMockProducts(filters);
  }

  if (!filters.farmer) {
    populateFarmerFilter(cachedProducts);
  }

  const visible = filters.farmer
    ? cachedProducts.filter(p => p.farmer === filters.farmer)
    : cachedProducts;

  renderProducts(visible);
}

function filterMockProducts({ q = '', category = '', sort = '' } = {}) {
  let list = [...MOCK.products];
  if (q) {
    const needle = q.toLowerCase();
    list = list.filter(p => p.name.toLowerCase().includes(needle) || p.farmer.toLowerCase().includes(needle));
  }
  if (category) list = list.filter(p => p.category === category);
  if (sort === 'price-low') list.sort((a, b) => a.price - b.price);
  else if (sort === 'price-high') list.sort((a, b) => b.price - a.price);
  else if (sort === 'rating') list.sort((a, b) => b.rating - a.rating);
  else if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}

function renderProducts(products) {
  const grid = $('#product-grid');
  if (!grid) return;
  if (!products.length) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">📦</div><h3>No products found</h3><p>Try adjusting your search or filters</p></div>`;
    return;
  }
  grid.innerHTML = products.map(p => productCardHtml(p, true)).join('');
}

function setupProductFilters() {
  const search = $('#search-input');
  const category = $('#category-filter');
  const farmer = $('#farmer-filter');
  const sort = $('#sort-filter');
  if (!search || !category || !sort) return;

  const trigger = () => {
    loadAndRenderProducts({
      q: search.value.trim(),
      category: category.value,
      farmer: farmer ? farmer.value : '',
      sort: sort.value
    });
  };

  search.addEventListener('input', trigger);
  category.addEventListener('change', trigger);
  if (farmer) farmer.addEventListener('change', trigger);
  sort.addEventListener('change', trigger);
}

async function showProductDetail(id) {
  const container = $('#product-grid');
  if (!container) return;

  await refreshRegionalGovContext();
  let p = null;
  let reviews = [];
  let quote = null;
  const region = getSavedRegion();
  try {
    p = await API.getProduct(id);
    reviews = await API.getReviews(id);
    quote = await API.getTransportQuote({
      items: [{ productId: id, qty: 1 }],
      deliveryState: region.state,
      deliveryCity: region.city
    });
  } catch (err) {
    if (err.status === 403 || err.status === 404) {
      container.innerHTML = `<div class="empty-state"><div class="empty-icon">🔒</div><h3>Access Restricted</h3><p>${escapeHtml(err.message)}</p><a href="products.html" class="btn btn-primary" style="margin-top:16px;">Back to Products</a></div>`;
      return;
    }
    p = MOCK.products.find(x => x.id === id);
  }

  if (!p) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📦</div><h3>Product not found</h3><a href="products.html" class="btn btn-primary" style="margin-top:16px;">Back to Products</a></div>`;
    return;
  }

  cachedProducts = [p];
  document.title = `${p.name} - AgriTradeHub`;
  const privateNotice = p.visibility === 'private'
    ? `<span class="visibility-badge vis-private" style="margin-bottom:10px;">🔒 Private — Visible to you only</span>`
    : '';
  const originText = [p.regionArea, p.regionCity, p.regionState].filter(Boolean).join(', ');
  const govMatch = findGovMatchForProduct(p);
  const farmerView = isFarmerUser();
  const buyActionHtml = farmerView
    ? `<a href="dashboard.html" class="btn btn-primary btn-lg">📊 Back to Farmer Dashboard</a>`
    : `<button class="btn btn-primary btn-lg" onclick="addToCart(${p.id})">🛒 ${escapeHtml(t('products.add_cart', 'Add to Cart'))}</button>
       <a href="products.html" class="btn btn-outline btn-lg">← Back to Products</a>`;

  container.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:32px;background:var(--bg-white);border-radius:var(--radius);padding:24px;box-shadow:var(--shadow);grid-column:1 / -1;">
      <div>
        <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" style="width:100%;border-radius:var(--radius-sm);max-height:400px;object-fit:cover;">
      </div>
      <div>
        ${privateNotice}
        <h1 style="font-size:1.8rem;color:var(--primary-dark);margin-bottom:8px;">${escapeHtml(p.name)}</h1>
        <div class="farmer-seller-tag">👨‍🌾 ${escapeHtml(t('products.sold_by', 'Sold by'))}: ${escapeHtml(p.farmer)}${originText ? ` (${escapeHtml(originText)})` : ''}</div>
        <div class="card-meta" style="margin-bottom:12px">
          <span>Quality: ${escapeHtml(p.conditionGrade || 'FAQ')}</span>
          <span class="rating">${renderStars(p.rating)} (${Number(p.reviews) || 0} reviews)</span>
        </div>
        <p style="margin-bottom:16px;color:var(--text-light);">${escapeHtml(p.description)}</p>
        <div style="font-size:2rem;font-weight:700;color:var(--primary);margin-bottom:12px;">${formatPrice(p.price)}/${escapeHtml(p.unit)}</div>
        <div style="margin-bottom:16px;color:var(--text-light);">📦 Stock: ${Number(p.stock)} ${escapeHtml(p.unit)}</div>

        <div class="transparency-box" style="margin-bottom:18px;">
          <strong style="color:var(--primary-dark);display:block;margin-bottom:6px;">🔍 Warehouse &amp; Price Transparency</strong>
          <div class="transparency-row highlight"><span>👨‍🌾 Farmer receives (100% of item price)</span><span>${formatPrice(p.price)}/${escapeHtml(p.unit)}</span></div>
          <div class="transparency-row"><span>🏭 Dispatch Model</span><span>${escapeHtml(getWarehouseLabel(region.state || region.city ? region : { city: p.regionCity, state: p.regionState }))} → Customer</span></div>
          <div class="transparency-row"><span>🛠️ Minimal Platform Maintenance Fee</span><span>2% (₹5 – ₹25 cap)</span></div>
          ${govMatch ? `<div class="transparency-row"><span>🏛️ Official Gov Area Rate (${escapeHtml(govMatch.city || govMatch.state || 'India')})</span><span>${formatPrice(govMatch.perKgModal)}/${escapeHtml(p.unit)} <a href="https://agmarknet.gov.in/" target="_blank" rel="noopener noreferrer" style="color:var(--primary);">↗</a></span></div>` : ''}
          ${quote ? `<div class="transparency-row"><span>🚚 Warehouse → Customer Transport</span><span>${formatPrice(quote.transportFee)} (${escapeHtml(quote.eta)})</span></div>` : ''}
        </div>

        <div style="display:flex;gap:12px;flex-wrap:wrap;">
          ${buyActionHtml}
        </div>
        <div style="margin-top:24px;">
          <h3 style="margin-bottom:12px;color:var(--primary-dark);">Customer Reviews</h3>
          <div id="product-reviews"></div>
          ${API.isAuthenticated() && !farmerView ? `
            <form id="review-form" style="margin-top:16px;">
              <div class="form-group">
                <label for="review-rating">Your Rating</label>
                <select id="review-rating">
                  <option value="5">5 ★ - Excellent</option>
                  <option value="4">4 ★ - Good</option>
                  <option value="3">3 ★ - Average</option>
                  <option value="2">2 ★ - Poor</option>
                  <option value="1">1 ★ - Very Poor</option>
                </select>
              </div>
              <div class="form-group">
                <textarea id="review-text" placeholder="Write your review..." required></textarea>
              </div>
              <button type="submit" class="btn btn-primary btn-sm">Submit Review</button>
            </form>
          ` : ''}
        </div>
      </div>
    </div>
  `;

  const reviewsContainer = $('#product-reviews');
  if (reviewsContainer) {
    reviewsContainer.innerHTML = reviews.length
      ? reviews.map(r => `
          <div class="review-card">
            <div class="review-header">
              <span class="review-author">${escapeHtml(r.author)}</span>
              <span class="review-date">${escapeHtml(r.date)}</span>
            </div>
            <div class="rating" style="margin-bottom:4px;">${renderStars(r.rating)}</div>
            <p class="review-text">${escapeHtml(r.text)}</p>
          </div>
        `).join('')
      : '<p style="color:var(--text-light);font-size:0.9rem;">No reviews yet.</p>';
  }

  const reviewForm = $('#review-form');
  if (reviewForm) {
    reviewForm.addEventListener('submit', async e => {
      e.preventDefault();
      try {
        await API.addReview(p.id, {
          rating: Number($('#review-rating').value),
          text: $('#review-text').value.trim()
        });
        showAlert('Review submitted!', 'success');
        await showProductDetail(p.id);
      } catch (err) {
        showAlert(err.message || 'Failed to add review', 'error');
      }
    });
  }
}

// ===== CART & PAYMENT CHECKOUT (CUSTOMER ONLY) =====
async function initCart() {
  if (isFarmerUser()) {
    window.location.replace('dashboard.html');
    return;
  }
  await renderCart();
}

async function renderCart() {
  const container = $('#cart-items');
  const summary = $('#cart-summary');
  if (!container) return;

  let cart = getCart();
  if (API.isAuthenticated() && isCustomerUser()) {
    try {
      const serverCart = await API.getCart();
      if (serverCart.length > 0) {
        cart = serverCart.map(i => ({ id: i.productId || i.id, qty: i.qty || i.quantity, product: i }));
        localStorage.setItem('ath_cart', JSON.stringify(cart.map(c => ({ id: c.id, qty: c.qty }))));
        updateCartBadge();
      }
    } catch {
      // keep local cart
    }
  }

  if (cart.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🛒</div><h3>Your cart is empty</h3><p>Browse products and add items to your cart</p><a href="products.html" class="btn btn-primary" style="margin-top:16px;">Browse Products</a></div>`;
    if (summary) summary.innerHTML = '';
    return;
  }

  if (!cachedProducts.length) {
    try {
      cachedProducts = await API.getProducts();
    } catch {
      cachedProducts = MOCK.products;
    }
  }

  let subtotal = 0;
  container.innerHTML = cart.map(item => {
    const p = item.product || cachedProducts.find(x => Number(x.id) === Number(item.id));
    if (!p) return '';
    const total = Number(p.price) * Number(item.qty);
    subtotal += total;
    return `
      <div class="cart-item">
        <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}">
        <div class="cart-item-info">
          <h4>${escapeHtml(p.name)}</h4>
          <p>${formatPrice(p.price)}/${escapeHtml(p.unit)} ${p.farmer ? `· 👨‍🌾 ${escapeHtml(p.farmer)}` : ''}</p>
        </div>
        <div class="cart-item-qty">
          <button onclick="updateCartQty(${item.id}, -1)">−</button>
          <span>${item.qty}</span>
          <button onclick="updateCartQty(${item.id}, 1)">+</button>
        </div>
        <div class="cart-item-price">${formatPrice(total)}</div>
        <button class="btn btn-danger btn-sm" onclick="removeFromCart(${item.id})">✕</button>
      </div>
    `;
  }).join('');

  if (summary) {
    const region = getSavedRegion();
    const fallbackPlatformFee = Math.min(25, Math.max(5, Math.round(subtotal * 0.02)));
    const fallbackTransportFee = subtotal >= 1500 ? 0 : 49;
    let quote = {
      farmerPayout: subtotal,
      transportFee: fallbackTransportFee,
      platformFee: fallbackPlatformFee,
      warehouseName: getWarehouseLabel(region),
      tierLabel: fallbackTransportFee === 0 ? 'Free Warehouse → Customer Delivery (Order ≥ ₹1,500)' : `Regional Warehouse → Customer (${getWarehouseLabel(region)})`,
      eta: '1–3 days',
      total: subtotal + fallbackTransportFee + fallbackPlatformFee
    };
    try {
      quote = await API.getTransportQuote({
        items: cart.map(i => ({ productId: i.id, qty: i.qty })),
        deliveryState: region.state,
        deliveryCity: region.city,
        deliveryArea: region.area
      });
    } catch {
      // fallback quote above
    }

    summary.innerHTML = `
      <div class="cart-summary">
        <h3>Checkout &amp; Cost Transparency</h3>

        <div style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="font-size:0.88rem;">📍 Delivery Area (Warehouse Dispatch)</strong>
            <button type="button" class="btn btn-outline btn-sm" id="cart-locate-btn" style="padding:3px 8px;font-size:0.78rem;">📍 Live Location</button>
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <select id="cart-state">
              <option value="">Select State</option>
              ${['Maharashtra', 'Punjab', 'Delhi', 'UP', 'Karnataka', 'Gujarat', 'Rajasthan', 'Bihar', 'Haryana', 'Tamil Nadu', 'Telangana', 'West Bengal', 'Madhya Pradesh']
                .map(s => `<option value="${s}" ${region.state === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <input type="text" id="cart-city" value="${escapeHtml(region.city)}" placeholder="City / Town" style="padding:8px 10px;border:1.5px solid var(--gray-light);border-radius:6px;font-size:0.85rem;">
            <input type="text" id="cart-area" value="${escapeHtml(region.area)}" placeholder="Area / Locality" style="padding:8px 10px;border:1.5px solid var(--gray-light);border-radius:6px;font-size:0.85rem;">
          </div>
        </div>

        <div class="transparency-box" style="margin-bottom:14px;">
          <div class="transparency-row highlight">
            <span>👨‍🌾 Farmer Direct Payout (100%)</span>
            <span>${formatPrice(quote.farmerPayout)}</span>
          </div>
          <div class="transparency-row">
            <span>🚚 ${escapeHtml(quote.tierLabel)}</span>
            <span>${quote.transportFee === 0 ? 'FREE' : formatPrice(quote.transportFee)}</span>
          </div>
          <div class="transparency-row">
            <span>🛠️ Minimal Platform Maintenance (2%, ₹5–₹25)</span>
            <span>${formatPrice(quote.platformFee)}</span>
          </div>
          <div class="transparency-row" style="font-size:0.8rem;color:var(--text-light);">
            <span>Estimated Delivery</span>
            <span>${escapeHtml(quote.eta)}</span>
          </div>
          <div class="summary-row total" style="margin-top:8px;padding-top:8px;">
            <span>Total Payable</span>
            <span>${formatPrice(quote.total)}</span>
          </div>
        </div>

        <strong style="font-size:0.88rem;">💳 Select Payment Method</strong>
        <div class="payment-options">
          <label class="payment-option"><input type="radio" name="pay-method" value="UPI" checked> 📱 UPI / QR</label>
          <label class="payment-option"><input type="radio" name="pay-method" value="Card"> 💳 Card</label>
          <label class="payment-option"><input type="radio" name="pay-method" value="NetBanking"> 🏦 Net Banking</label>
          <label class="payment-option"><input type="radio" name="pay-method" value="COD"> 💵 Cash on Delivery</label>
        </div>

        <button class="btn btn-primary btn-lg btn-block" onclick="checkout()">Pay &amp; Place Order (${formatPrice(quote.total)})</button>
        <a href="products.html" class="btn btn-outline btn-sm btn-block" style="margin-top:8px;">Continue Shopping</a>
      </div>
    `;

    const stateSel = $('#cart-state');
    const cityInp = $('#cart-city');
    const areaInp = $('#cart-area');
    const locBtn = $('#cart-locate-btn');

    const updateCartRegion = async () => {
      saveRegion({ state: stateSel.value, city: cityInp.value, area: areaInp.value });
      await renderCart();
    };
    stateSel?.addEventListener('change', updateCartRegion);
    cityInp?.addEventListener('change', updateCartRegion);
    areaInp?.addEventListener('change', () => saveRegion({ state: stateSel.value, city: cityInp.value, area: areaInp.value }));
    locBtn?.addEventListener('click', () => {
      detectLiveLocation(locBtn, async () => {
        await renderCart();
      });
    });
  }
}

async function addToCart(productId) {
  if (isFarmerUser()) {
    showAlert('Farmer accounts cannot buy products. Use a Customer account to purchase.', 'error');
    return;
  }

  let cart = getCart();
  const existing = cart.find(i => Number(i.id) === Number(productId));
  if (existing) existing.qty += 1;
  else cart.push({ id: Number(productId), qty: 1 });
  saveCart(cart);

  if (API.isAuthenticated()) {
    try {
      await API.addToCart(productId, 1);
    } catch (err) {
      showAlert(err.message || 'Could not add item to cart', 'error');
      return;
    }
  }
  showAlert('Item added to cart!', 'success');
  if (document.body.dataset.page === 'cart') await renderCart();
}

async function updateCartQty(productId, delta) {
  let cart = getCart();
  const item = cart.find(i => Number(i.id) === Number(productId));
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) cart = cart.filter(i => Number(i.id) !== Number(productId));
  saveCart(cart);
  if (API.isAuthenticated()) {
    try {
      await API.updateCartItem(productId, item.qty > 0 ? item.qty : 0);
    } catch {
      // ignore if offline
    }
  }
  await renderCart();
}

async function removeFromCart(productId) {
  const cart = getCart().filter(i => Number(i.id) !== Number(productId));
  saveCart(cart);
  if (API.isAuthenticated()) {
    try {
      await API.removeFromCart(productId);
    } catch {
      // ignore if offline
    }
  }
  await renderCart();
}

async function checkout() {
  const user = API.getUser();
  if (!user) {
    showAlert('Please login as a Customer to checkout', 'error');
    setTimeout(() => { window.location.href = 'login.html'; }, 1200);
    return;
  }
  if (user.role === 'farmer') {
    showAlert('Farmer accounts cannot place buyer orders.', 'error');
    return;
  }
  const cart = getCart();
  if (cart.length === 0) return;

  const paymentMethod = $('input[name="pay-method"]:checked')?.value || 'UPI';
  const region = saveRegion({
    state: $('#cart-state')?.value || getSavedRegion().state,
    city: $('#cart-city')?.value || getSavedRegion().city,
    area: $('#cart-area')?.value || getSavedRegion().area
  });

  const items = cart.map(i => ({ productId: i.id, qty: i.qty }));
  try {
    await API.placeOrder({
      items,
      paymentMethod,
      deliveryState: region.state,
      deliveryCity: region.city,
      deliveryArea: region.area
    });
    localStorage.removeItem('ath_cart');
    updateCartBadge();
    showAlert(
      paymentMethod === 'COD'
        ? 'Order placed with Cash on Delivery! 🎉'
        : `Payment successful via ${paymentMethod}! Order placed 🎉`,
      'success'
    );
    setTimeout(() => { window.location.href = 'orders.html'; }, 1200);
  } catch (err) {
    showAlert(err.message || 'Checkout failed. Please check your connection.', 'error');
  }
}

// ===== ORDERS & TRANSPARENT TRACKING (CUSTOMER) =====
const ORDER_STATUS_META = {
  pending: { label: 'Order Placed', msg: 'Waiting for the farmer to accept and send produce to the regional warehouse.' },
  confirmed: { label: 'Confirmed by Farmer', msg: 'Farmer accepted your order! Produce is moving to the Regional Agri-Warehouse.' },
  shipped: { label: 'Shipped', msg: 'Dispatched & shipped from the Regional Agri-Warehouse.' },
  out_for_delivery: { label: 'Out for Delivery', msg: 'Delivery partner is on the way to your address today!' },
  delivered: { label: 'Delivered', msg: 'Delivered! Thank you for supporting Indian farmers directly.' },
  cancelled: { label: 'Cancelled', msg: 'This order was cancelled.' }
};

function formatOrderStatus(status) {
  return (ORDER_STATUS_META[status] && ORDER_STATUS_META[status].label) || status;
}

function trackingStepsHtml(status) {
  if (status === 'cancelled') {
    return `<div style="margin:10px 0;padding:8px 12px;border-radius:6px;background:#fbe9e7;color:#c62828;font-size:0.84rem;font-weight:600;">❌ Order Cancelled</div>`;
  }
  const steps = ['pending', 'confirmed', 'shipped', 'out_for_delivery', 'delivered'];
  const labels = ['1. Placed', '2. Confirmed', '3. Shipped', '4. Out for Delivery', '5. Delivered'];
  const idx = Math.max(0, steps.indexOf(status));
  const summaryMsg = ORDER_STATUS_META[status]?.msg || '';
  return `
    <div class="tracking-steps">
      ${steps.map((s, i) => {
        const cls = i < idx ? 'done' : i === idx ? 'active' : '';
        return `<div class="track-step ${cls}">${labels[i]}</div>`;
      }).join('')}
    </div>
    ${summaryMsg ? `<div class="tracking-summary-banner">🚚 ${escapeHtml(summaryMsg)}</div>` : ''}
  `;
}

async function payPendingOrder(orderId, method) {
  try {
    await API.payOrder(orderId, method);
    showAlert(`Payment completed for ${orderId} via ${method}!`, 'success');
    await renderOrders();
  } catch (err) {
    showAlert(err.message || 'Payment failed', 'error');
  }
}

async function initOrders() {
  if (isFarmerUser()) {
    window.location.replace('dashboard.html#orders');
    return;
  }
  await renderOrders();
}

async function renderOrders() {
  const container = $('#orders-list');
  if (!container) return;

  if (!API.isAuthenticated()) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🔒</div><h3>Login Required</h3><p>Please login as a Customer to view your orders</p><a href="login.html" class="btn btn-primary" style="margin-top:16px;">Login</a></div>`;
    return;
  }

  let orders = [];
  try {
    orders = await API.getOrders();
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><h3>Could not load orders</h3><p>${escapeHtml(err.message)}</p></div>`;
    return;
  }

  if (orders.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><h3>No orders yet</h3><p>Start shopping to see your orders here</p><a href="products.html" class="btn btn-primary" style="margin-top:16px;">Browse Products</a></div>`;
    return;
  }

  container.innerHTML = orders.map(o => {
    const isPaid = o.paymentStatus === 'paid';
    const payBadge = isPaid
      ? `<span class="payment-badge pay-paid">✅ Paid (${escapeHtml(o.paymentMethod)}${o.paymentRef ? ` · ${escapeHtml(o.paymentRef)}` : ''})</span>`
      : `<span class="payment-badge pay-pending">💳 ${escapeHtml(o.paymentMethod === 'COD' ? 'Cash on Delivery (Unpaid)' : 'Payment Pending')}</span>`;
    const deliveryLoc = [o.deliveryArea, o.deliveryCity, o.deliveryState].filter(Boolean).join(', ');
    const payNowActions = !isPaid && o.status !== 'cancelled'
      ? `<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
           <span style="font-size:0.84rem;color:var(--text-light);">Pay online now:</span>
           <button class="btn btn-primary btn-sm" onclick="payPendingOrder('${escapeHtml(o.id)}', 'UPI')">📱 Pay via UPI</button>
           <button class="btn btn-outline btn-sm" onclick="payPendingOrder('${escapeHtml(o.id)}', 'Card')">💳 Pay via Card</button>
         </div>`
      : '';

    return `
      <div class="order-card">
        <div class="order-header">
          <div>
            <span class="order-id">${escapeHtml(o.id)}</span>
            <span style="margin-left:12px;font-size:0.9rem;color:var(--text-light);">${escapeHtml(o.date)}</span>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            ${payBadge}
            <span class="order-status status-${escapeHtml(o.status)}">${escapeHtml(formatOrderStatus(o.status))}</span>
          </div>
        </div>

        ${trackingStepsHtml(o.status)}

        <div class="order-items">
          ${o.items.map(i => `
            <div class="order-item">
              <span>${escapeHtml(i.name)} × ${Number(i.qty)}</span>
              <span>${formatPrice(Number(i.price) * Number(i.qty))}</span>
            </div>
          `).join('')}
        </div>

        <div class="transparency-box">
          <div class="transparency-row highlight">
            <span>👨‍🌾 Farmer Direct Payout (100% produce value)</span>
            <span>${formatPrice(o.farmerPayout)}</span>
          </div>
          <div class="transparency-row">
            <span>🏭 Warehouse Dispatch Hub</span>
            <span>${escapeHtml(o.warehouseName || 'Regional Agri-Warehouse')}</span>
          </div>
          <div class="transparency-row">
            <span>🚚 Warehouse → Customer Transport</span>
            <span>${o.transportFee === 0 ? 'FREE' : formatPrice(o.transportFee)}</span>
          </div>
          <div class="transparency-row">
            <span>🛠️ Minimal Platform Maintenance Fee</span>
            <span>${formatPrice(o.platformFee || 0)}</span>
          </div>
          ${deliveryLoc ? `<div class="transparency-row"><span>📍 Delivery Destination</span><span>${escapeHtml(deliveryLoc)}</span></div>` : ''}
        </div>

        ${payNowActions}
        <div class="order-total">Total Paid / Payable: ${formatPrice(o.total)}</div>
      </div>
    `;
  }).join('');
}

// ===== LOGIN / REGISTER =====
function initAuth() {
  const loginForm = $('#login-form');
  const registerForm = $('#register-form');

  if (loginForm) {
    loginForm.addEventListener('submit', async e => {
      e.preventDefault();
      const email = $('#login-email').value.trim();
      const password = $('#login-password').value;
      try {
        const user = await API.login(email, password);
        showAlert('Login successful!', 'success');
        setTimeout(() => {
          window.location.href = user.role === 'farmer' ? 'dashboard.html' : 'products.html';
        }, 600);
      } catch (err) {
        showAlert(err.message || 'Invalid email or password', 'error');
      }
    });
  }

  if (registerForm) {
    const roleBtns = $$('.role-toggle button');
    const urlRole = new URLSearchParams(window.location.search).get('role');
    if (urlRole === 'farmer' || urlRole === 'customer') {
      roleBtns.forEach(b => {
        b.classList.toggle('active', b.dataset.role === urlRole);
      });
    }

    roleBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        roleBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    registerForm.addEventListener('submit', async e => {
      e.preventDefault();
      const name = $('#reg-name').value.trim();
      const email = $('#reg-email').value.trim();
      const password = $('#reg-password').value;
      const phone = $('#reg-phone')?.value.trim() || '';
      const role = $('.role-toggle .active')?.dataset?.role || 'customer';
      try {
        const user = await API.register({ name, email, password, role, phone });
        showAlert('Registration successful!', 'success');
        setTimeout(() => {
          window.location.href = user.role === 'farmer' ? 'dashboard.html' : 'products.html';
        }, 600);
      } catch (err) {
        showAlert(err.message || 'Registration failed', 'error');
      }
    });
  }
}

// ===== DASHBOARD (FARMER ONLY) =====
async function initDashboard() {
  const user = API.getUser();
  const content = $('.dashboard-content');
  if (!user || !API.isAuthenticated() || user.role !== 'farmer') {
    if (user && API.isAuthenticated() && user.role === 'customer') {
      window.location.replace('products.html');
      return;
    }
    if (content) {
      content.innerHTML = `<div class="empty-state"><div class="empty-icon">🔒</div><h3>Farmer Dashboard</h3><p>Please login with a Farmer account to add and manage your own products</p><a href="login.html" class="btn btn-primary" style="margin-top:16px;">Login as Farmer</a></div>`;
    }
    return;
  }

  const avatarEl = $('#dash-avatar');
  const nameEl = $('#dash-name');
  if (avatarEl) avatarEl.textContent = user.avatar || user.name.slice(0, 2).toUpperCase();
  if (nameEl) nameEl.textContent = user.name;

  setupDashboardNav();
  setupFarmerProductForm();
  await refreshDashboard();
}

function setupDashboardNav() {
  const links = $$('.dashboard-nav a[href^="#"]');
  links.forEach(link => {
    link.addEventListener('click', () => {
      links.forEach(l => l.classList.remove('active'));
      link.classList.add('active');
      if (link.getAttribute('href') === '#add-product') {
        $('#prod-name')?.focus();
      }
    });
  });

  const jumpAdd = $('#jump-add-product');
  if (jumpAdd) {
    jumpAdd.addEventListener('click', () => {
      resetFarmerProductForm();
      setTimeout(() => $('#prod-name')?.focus(), 100);
    });
  }
}

async function fetchFarmerGovBenchmark() {
  const box = $('#farmer-gov-content');
  if (!box) return;
  const commodity = $('#prod-name')?.value.trim() || $('#prod-category')?.value || '';
  const state = $('#prod-state')?.value || '';
  const city = $('#prod-city')?.value.trim() || '';
  const area = $('#prod-area')?.value.trim() || '';
  const condition = $('#prod-condition')?.value || 'FAQ (Fair Average Quality)';

  box.innerHTML = 'Checking official AGMARKNET rates for your region...';
  try {
    const res = await API.getGovPrices({ state, city, area, commodity, condition });
    const records = res.records || [];
    if (!records.length) {
      box.innerHTML = 'No exact regional match found. Try choosing your State or a standard commodity name (e.g. Wheat, Tomato, Onion, Rice).';
      lastFarmerGovLookup = null;
      return;
    }
    const top = records[0];
    lastFarmerGovLookup = top;
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center;">
        <div>
          <strong>${escapeHtml(top.commodity)}</strong> (${escapeHtml(top.variety)}) · <span>${escapeHtml(top.market)}, ${escapeHtml(top.state)}</span><br>
          <span style="font-size:0.85rem;color:var(--text-light);">
            Gov Min: <strong>₹${top.perKgMin}/kg</strong> ·
            Gov Modal: <strong style="color:var(--primary-dark);">₹${top.perKgModal}/kg</strong> (₹${top.modalPrice}/qtl) ·
            Gov Max: <strong>₹${top.perKgMax}/kg</strong> ·
            Date: ${escapeHtml(top.arrivalDate)}
          </span><br>
          <span class="gov-tag" style="margin-top:6px;">${escapeHtml(top.source)}</span>
          <a href="${escapeHtml(top.officialUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:0.8rem;color:var(--primary);margin-left:8px;">Verify on agmarknet.gov.in ↗</a>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="apply-gov-price-btn">
          Apply Fair Gov Price (₹${top.recommendedFarmerPrice}/kg)
        </button>
      </div>
    `;

    $('#apply-gov-price-btn')?.addEventListener('click', () => {
      const priceInput = $('#prod-price');
      if (priceInput) {
        priceInput.value = top.recommendedFarmerPrice;
        showAlert(`Applied Gov regional modal rate ₹${top.recommendedFarmerPrice}/kg`, 'success');
      }
    });
  } catch (err) {
    box.innerHTML = `Could not fetch gov rate: ${escapeHtml(err.message)}`;
  }
}

function resolveClientCropImage(name = '', category = 'others') {
  const lower = String(name).toLowerCase();
  const rules = [
    { keywords: ['wheat', 'gehu', 'atta', 'dalia'], image: 'images/crops/wheat.jpg' },
    { keywords: ['rice', 'paddy', 'basmati', 'chawal'], image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&h=300&fit=crop' },
    { keywords: ['maize', 'corn', 'makka', 'bhutta'], image: 'images/crops/maize.jpg' },
    { keywords: ['potato', 'aloo', 'batata'], image: 'images/crops/potato.jpg' },
    { keywords: ['apple', 'seb'], image: 'images/crops/apple.jpg' },
    { keywords: ['dal', 'lentil', 'pulse', 'chana', 'moong', 'toor', 'arhar', 'urad', 'gram', 'rajma'], image: 'images/crops/pulses.jpg' },
    { keywords: ['mango', 'alphonso', 'aam'], image: 'https://images.unsplash.com/photo-1553279768-865429fa0078?w=400&h=300&fit=crop' },
    { keywords: ['tomato', 'tamatar'], image: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400&h=300&fit=crop' },
    { keywords: ['mustard', 'oil', 'tel'], image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&h=300&fit=crop' },
    { keywords: ['turmeric', 'haldi', 'spice', 'masala'], image: 'https://images.unsplash.com/photo-1615485500834-bc10199bc727?w=400&h=300&fit=crop' },
    { keywords: ['milk', 'doodh', 'dairy', 'ghee', 'paneer'], image: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&h=300&fit=crop' },
    { keywords: ['honey', 'shahad'], image: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&h=300&fit=crop' }
  ];
  for (const r of rules) {
    if (r.keywords.some(kw => lower.includes(kw))) return r.image;
  }
  const catDefaults = {
    grains: 'images/crops/wheat.jpg',
    fruits: 'images/crops/apple.jpg',
    vegetables: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&h=300&fit=crop',
    oils: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&h=300&fit=crop',
    spices: 'https://images.unsplash.com/photo-1615485500834-bc10199bc727?w=400&h=300&fit=crop',
    dairy: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&h=300&fit=crop',
    others: 'images/crops/pulses.jpg'
  };
  return catDefaults[category] || catDefaults.others;
}

function updateFarmerImagePreview() {
  const preview = $('#prod-image-preview');
  if (!preview) return;
  const custom = $('#prod-image')?.value.trim();
  const name = $('#prod-name')?.value.trim() || '';
  const category = $('#prod-category')?.value || 'others';
  const resolved = custom || resolveClientCropImage(name, category);
  const label = custom ? 'Using custom image URL' : `Auto-selected image for ${name || category}`;
  preview.innerHTML = `
    <img src="${escapeHtml(resolved)}" alt="Crop preview" style="width:64px;height:48px;object-fit:cover;border-radius:6px;border:1px solid var(--gray-light);">
    <span>${escapeHtml(label)}</span>
  `;
}

function setupFarmerProductForm() {
  const form = $('#farmer-product-form');
  const cancelBtn = $('#prod-cancel-btn');
  const locateBtn = $('#farmer-locate-btn');
  const checkGovBtn = $('#check-gov-rate-btn');
  if (!form) return;

  const savedRegion = getSavedRegion();
  if (savedRegion.state && $('#prod-state')) $('#prod-state').value = savedRegion.state;
  if (savedRegion.city && $('#prod-city')) $('#prod-city').value = savedRegion.city;
  if (savedRegion.area && $('#prod-area')) $('#prod-area').value = savedRegion.area;

  if (locateBtn) {
    locateBtn.addEventListener('click', () => {
      detectLiveLocation(locateBtn, async loc => {
        if (loc.state && $('#prod-state')) $('#prod-state').value = loc.state;
        if (loc.city && $('#prod-city')) $('#prod-city').value = loc.city;
        if (loc.area && $('#prod-area')) $('#prod-area').value = loc.area;
        await fetchFarmerGovBenchmark();
      });
    });
  }

  checkGovBtn?.addEventListener('click', fetchFarmerGovBenchmark);
  $('#prod-state')?.addEventListener('change', fetchFarmerGovBenchmark);
  $('#prod-condition')?.addEventListener('change', fetchFarmerGovBenchmark);
  $('#prod-category')?.addEventListener('change', () => {
    fetchFarmerGovBenchmark();
    updateFarmerImagePreview();
  });

  let timer = null;
  $('#prod-name')?.addEventListener('input', () => {
    updateFarmerImagePreview();
    clearTimeout(timer);
    timer = setTimeout(fetchFarmerGovBenchmark, 400);
  });
  $('#prod-image')?.addEventListener('input', updateFarmerImagePreview);

  fetchFarmerGovBenchmark();
  updateFarmerImagePreview();

  if (cancelBtn) {
    cancelBtn.addEventListener('click', resetFarmerProductForm);
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const id = $('#prod-id').value;
    const payload = {
      name: $('#prod-name').value.trim(),
      category: $('#prod-category').value,
      conditionGrade: $('#prod-condition')?.value || 'FAQ (Fair Average Quality)',
      regionState: $('#prod-state')?.value || '',
      regionCity: $('#prod-city')?.value.trim() || '',
      regionArea: $('#prod-area')?.value.trim() || '',
      govModalPrice: lastFarmerGovLookup ? lastFarmerGovLookup.perKgModal : 0,
      govSource: lastFarmerGovLookup ? lastFarmerGovLookup.source : 'AGMARKNET Reference Benchmark (India)',
      price: Number($('#prod-price').value),
      unit: $('#prod-unit').value,
      stock: Number($('#prod-stock').value),
      visibility: $('#prod-visibility').value,
      image: $('#prod-image').value.trim(),
      description: $('#prod-desc').value.trim()
    };

    try {
      if (id) {
        await API.updateProduct(id, payload);
        showAlert('Product updated!', 'success');
      } else {
        await API.createProduct(payload);
        showAlert(
          payload.visibility === 'private'
            ? 'Private product added! Only you can view or manage it.'
            : 'Public product added to the marketplace!',
          'success'
        );
      }
      resetFarmerProductForm();
      await refreshDashboard();
    } catch (err) {
      if (err.status === 401) {
        API.clearAuth();
        showAlert('Session expired. Please login again.', 'error');
        setTimeout(() => { window.location.href = 'login.html'; }, 1200);
        return;
      }
      showAlert(err.message || 'Failed to save product', 'error');
    }
  });
}

function resetFarmerProductForm() {
  const form = $('#farmer-product-form');
  if (!form) return;
  form.reset();
  $('#prod-id').value = '';
  $('#prod-visibility').value = 'private';
  const savedRegion = getSavedRegion();
  if (savedRegion.state && $('#prod-state')) $('#prod-state').value = savedRegion.state;
  if (savedRegion.city && $('#prod-city')) $('#prod-city').value = savedRegion.city;
  if (savedRegion.area && $('#prod-area')) $('#prod-area').value = savedRegion.area;
  $('#product-form-title').textContent = t('dash.add_title', 'Add New Product');
  $('#prod-submit-btn').textContent = t('dash.save_product', 'Save Product');
  $('#prod-cancel-btn').style.display = 'none';
  updateFarmerImagePreview();
}

function editFarmerProduct(id) {
  const p = dashboardProducts.find(item => Number(item.id) === Number(id));
  if (!p) return;
  $('#prod-id').value = p.id;
  $('#prod-name').value = p.name;
  $('#prod-category').value = p.category;
  if ($('#prod-condition')) $('#prod-condition').value = p.conditionGrade || 'FAQ (Fair Average Quality)';
  if ($('#prod-state')) $('#prod-state').value = p.regionState || '';
  if ($('#prod-city')) $('#prod-city').value = p.regionCity || '';
  if ($('#prod-area')) $('#prod-area').value = p.regionArea || '';
  $('#prod-price').value = p.price;
  $('#prod-unit').value = p.unit;
  $('#prod-stock').value = p.stock;
  $('#prod-visibility').value = p.visibility || 'private';
  $('#prod-image').value = p.image || '';
  $('#prod-desc').value = p.description || '';
  $('#product-form-title').textContent = t('dash.edit_title', 'Edit Product');
  $('#prod-submit-btn').textContent = t('dash.update_product', 'Update Product');
  $('#prod-cancel-btn').style.display = 'inline-flex';
  $('#add-product')?.scrollIntoView({ behavior: 'smooth' });
  $('#prod-name')?.focus();
  fetchFarmerGovBenchmark();
  updateFarmerImagePreview();
}

async function toggleProductVisibility(id) {
  const p = dashboardProducts.find(item => Number(item.id) === Number(id));
  if (!p) return;
  const nextVis = p.visibility === 'private' ? 'public' : 'private';
  try {
    await API.updateProduct(id, { ...p, visibility: nextVis });
    showAlert(
      nextVis === 'private'
        ? `"${p.name}" is now Private (visible only to you).`
        : `"${p.name}" is now Public (visible to everyone).`,
      'success'
    );
    await refreshDashboard();
  } catch (err) {
    showAlert(err.message || 'Failed to update visibility', 'error');
  }
}

async function deleteFarmerProduct(id) {
  const p = dashboardProducts.find(item => Number(item.id) === Number(id));
  if (!p) return;
  try {
    await API.deleteProduct(id);
    showAlert(`Deleted "${p.name}".`, 'success');
    await refreshDashboard();
  } catch (err) {
    showAlert(err.message || 'Failed to delete product', 'error');
  }
}

async function updateFarmerOrderStatus(orderId, status) {
  try {
    await API.updateOrderStatus(orderId, status);
    showAlert(`Order ${orderId} marked as ${status}.`, 'success');
    await refreshDashboard();
  } catch (err) {
    showAlert(err.message || 'Failed to update order status', 'error');
  }
}

async function refreshDashboard() {
  try {
    const [stats, products, orders] = await Promise.all([
      API.getDashboardStats(),
      API.getMyProducts(),
      API.getMyOrders()
    ]);
    dashboardProducts = products;
    renderDashboardStats(stats);
    renderDashboardProducts(products);
    renderDashboardOrders(orders);
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      API.clearAuth();
      window.location.href = 'login.html';
      return;
    }
    showAlert(`Cannot reach backend API (${API.BASE}): ${err.message}`, 'error');
  }
}

function renderDashboardStats(s) {
  const grid = $('#stats-grid');
  if (!grid || !s) return;
  grid.innerHTML = `
    <div class="stat-card"><div class="stat-number">${s.totalProducts}</div><div class="stat-label">My Products</div></div>
    <div class="stat-card"><div class="stat-number">${s.privateProducts ?? 0}</div><div class="stat-label">Private (Only Me)</div></div>
    <div class="stat-card"><div class="stat-number">${s.totalOrders}</div><div class="stat-label">Total Orders</div></div>
    <div class="stat-card"><div class="stat-number">${formatPrice(s.totalRevenue)}</div><div class="stat-label">Total Revenue</div></div>
    <div class="stat-card"><div class="stat-number">${s.avgRating} ★</div><div class="stat-label">Average Rating</div></div>
    <div class="stat-card"><div class="stat-number">${s.pendingOrders}</div><div class="stat-label">Pending Orders</div></div>
  `;
}

function renderDashboardProducts(products) {
  const tbody = $('#dashboard-products tbody');
  if (!tbody) return;
  if (!products.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-light);padding:24px;">You haven't added any products yet. Use the "Add New Product" form above.</td></tr>`;
    return;
  }
  tbody.innerHTML = products.map(p => {
    const isPrivate = p.visibility !== 'public';
    const visBadge = isPrivate
      ? `<span class="visibility-badge vis-private">🔒 Only Me</span>`
      : `<span class="visibility-badge vis-public">🌐 Public</span>`;
    const region = [p.regionCity, p.regionState].filter(Boolean).join(', ');
    return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px;">
            <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" style="width:48px;height:36px;object-fit:cover;border-radius:6px;flex-shrink:0;">
            <div>
              <strong>${escapeHtml(p.name)}</strong>
              ${region ? `<br><small style="color:var(--text-light);">📍 ${escapeHtml(region)}</small>` : ''}
            </div>
          </div>
        </td>
        <td>
          ${formatPrice(p.price)}/${escapeHtml(p.unit)}
          ${p.govModalPrice > 0 ? `<br><small style="color:var(--primary-dark);">Gov: ${formatPrice(p.govModalPrice)}/${escapeHtml(p.unit)}</small>` : ''}
        </td>
        <td>${Number(p.stock)}</td>
        <td>${visBadge}</td>
        <td>${Number(p.rating) || 0} ★</td>
        <td style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="toggleProductVisibility(${p.id})">${isPrivate ? 'Make Public' : 'Make Private'}</button>
          <button class="btn btn-primary btn-sm" onclick="editFarmerProduct(${p.id})">Edit</button>
          <button class="btn btn-danger btn-sm" onclick="deleteFarmerProduct(${p.id})">Delete</button>
        </td>
      </tr>
    `;
  }).join('');
}

function renderDashboardOrders(orders) {
  const container = $('#dashboard-orders-list');
  if (!container) return;

  const pendingCount = orders.filter(o => o.status === 'pending').length;
  const ordersNavLink = $('.dashboard-nav a[href="#orders"]');
  if (ordersNavLink) {
    const labelSpan = ordersNavLink.querySelector('span');
    if (labelSpan) {
      labelSpan.textContent = pendingCount > 0 ? `Orders (${pendingCount} New)` : t('dash.orders', 'Orders');
    }
  }

  if (!orders.length) {
    container.innerHTML = `<div class="empty-state" style="padding:24px;"><p>No incoming customer order requests for your products yet.</p></div>`;
    return;
  }

  const orderedList = [...orders].sort((a, b) => (a.status === 'pending' ? -1 : 0) - (b.status === 'pending' ? -1 : 0));
  container.innerHTML = orderedList.map(o => {
    const dest = [o.deliveryArea, o.deliveryCity, o.deliveryState].filter(Boolean).join(', ');
    const payStatus = o.paymentStatus === 'paid'
      ? `✅ Paid (${escapeHtml(o.paymentMethod)})`
      : `💳 ${escapeHtml(o.paymentMethod || 'Pending')}`;
    const isPending = o.status === 'pending';
    const quickAction = isPending
      ? `<button class="btn btn-primary btn-sm" onclick="updateFarmerOrderStatus('${escapeHtml(o.id)}', 'confirmed')">✅ Accept &amp; Send to Warehouse</button>`
      : o.status === 'confirmed'
        ? `<button class="btn btn-secondary btn-sm" onclick="updateFarmerOrderStatus('${escapeHtml(o.id)}', 'shipped')">📦 Mark Shipped</button>`
        : o.status === 'shipped'
          ? `<button class="btn btn-secondary btn-sm" onclick="updateFarmerOrderStatus('${escapeHtml(o.id)}', 'out_for_delivery')">🚚 Mark Out for Delivery</button>`
          : o.status === 'out_for_delivery'
            ? `<button class="btn btn-primary btn-sm" onclick="updateFarmerOrderStatus('${escapeHtml(o.id)}', 'delivered')">🎉 Mark Delivered</button>`
            : '';

    return `
      <div class="order-card" style="margin-bottom:12px;${isPending ? 'border-left:4px solid var(--secondary);' : ''}">
        <div class="order-header">
          <div>
            <span class="order-id">${escapeHtml(o.id)}</span>
            ${isPending ? `<span class="payment-badge pay-pending" style="margin-left:8px;">🔔 New Order Request</span>` : ''}
            <span style="margin-left:10px;font-size:0.85rem;color:var(--text-light);">${escapeHtml(o.date)} · ${payStatus}</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${quickAction}
            <span class="order-status status-${escapeHtml(o.status)}">${escapeHtml(formatOrderStatus(o.status))}</span>
            <select onchange="updateFarmerOrderStatus('${escapeHtml(o.id)}', this.value)" style="padding:4px 8px;border-radius:6px;border:1px solid var(--gray-light);font-size:0.82rem;">
              ${['pending', 'confirmed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'].map(st =>
                `<option value="${st}" ${o.status === st ? 'selected' : ''}>${escapeHtml(formatOrderStatus(st))}</option>`
              ).join('')}
            </select>
          </div>
        </div>
        <div style="font-size:0.9rem;color:var(--text-light);margin-bottom:8px;">
          ${o.items.map(i => `${escapeHtml(i.name)} × ${Number(i.qty)}`).join(', ')}
        </div>
        <div class="transparency-box">
          <div class="transparency-row highlight">
            <span>👨‍🌾 Your Farmer Payout (100% produce value)</span>
            <span>${formatPrice(o.farmerPayout)}</span>
          </div>
          <div class="transparency-row">
            <span>🏭 Warehouse Hub</span>
            <span>${escapeHtml(o.warehouseName || 'Regional Agri-Warehouse')}</span>
          </div>
          <div class="transparency-row">
            <span>🚚 Warehouse → Customer Transport (paid by buyer)</span>
            <span>${formatPrice(o.transportFee)}</span>
          </div>
          <div class="transparency-row">
            <span>🛠️ Minimal Platform Maintenance (paid by buyer)</span>
            <span>${formatPrice(o.platformFee || 0)}</span>
          </div>
          ${dest ? `<div class="transparency-row"><span>📍 Customer Delivery Area</span><span>${escapeHtml(dest)}</span></div>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

// ===== MANDI & OFFICIAL GOV REGIONAL PRICES =====
async function initMandiPrices() {
  const saved = getSavedRegion();
  if (saved.state && $('#mandi-state')) $('#mandi-state').value = saved.state;
  if (saved.city && $('#mandi-city')) $('#mandi-city').value = saved.city;

  const locateBtn = $('#mandi-locate-btn');
  locateBtn?.addEventListener('click', () => {
    detectLiveLocation(locateBtn, async loc => {
      if (loc.state && $('#mandi-state')) $('#mandi-state').value = loc.state;
      if (loc.city && $('#mandi-city')) $('#mandi-city').value = loc.city;
      await loadAndRenderMandi({
        commodity: $('#mandi-search')?.value.trim() || '',
        state: $('#mandi-state')?.value || '',
        city: $('#mandi-city')?.value.trim() || '',
        condition: $('#mandi-condition')?.value || 'FAQ (Fair Average Quality)'
      });
    });
  });

  await loadAndRenderMandi({
    state: $('#mandi-state')?.value || '',
    city: $('#mandi-city')?.value.trim() || '',
    condition: $('#mandi-condition')?.value || 'FAQ (Fair Average Quality)'
  });
  setupMandiFilters();
}

async function loadAndRenderMandi(filters = {}) {
  const tbody = $('#mandi-table tbody');
  const sourceBadge = $('#mandi-gov-source');
  if (!tbody) return;
  let prices = [];
  let sourceLabel = 'AGMARKNET Reference Benchmark';
  try {
    const res = await API.getGovPrices({
      commodity: filters.commodity || filters.q || '',
      state: filters.state || '',
      city: filters.city || '',
      condition: filters.condition || 'FAQ (Fair Average Quality)'
    });
    prices = res.records || [];
    sourceLabel = res.source || sourceLabel;
  } catch {
    prices = MOCK.mandiPrices.filter(m => {
      const q = (filters.commodity || filters.q || '').toLowerCase();
      if (q && !m.commodity.toLowerCase().includes(q)) return false;
      if (filters.state && m.state !== filters.state) return false;
      return true;
    }).map(m => ({
      ...m,
      variety: 'Local',
      perKgModal: Number((m.modalPrice / 100).toFixed(2)),
      arrivalDate: new Date().toISOString().slice(0, 10)
    }));
  }

  if (sourceBadge) sourceBadge.textContent = `Source: ${sourceLabel}`;

  if (!prices.length) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-light);padding:24px;">No official mandi records matched this filter.</td></tr>`;
    return;
  }

  tbody.innerHTML = prices.map(m => {
    const trendClass = m.trend === 'up' ? 'price-up' : m.trend === 'down' ? 'price-down' : 'price-stable';
    const arrow = m.trend === 'up' ? '▲' : m.trend === 'down' ? '▼' : '◆';
    return `<tr>
      <td><strong>${escapeHtml(m.commodity)}</strong><br><small style="color:var(--text-light);">${escapeHtml(m.variety || 'FAQ')}</small></td>
      <td>${escapeHtml(m.market)}</td>
      <td>${escapeHtml(m.state)}</td>
      <td>${formatPrice(m.minPrice)}</td>
      <td>${formatPrice(m.maxPrice)}</td>
      <td class="${trendClass}">${formatPrice(m.modalPrice)} ${arrow}<br><small>(₹${m.perKgModal ?? (m.modalPrice / 100).toFixed(2)}/kg)</small></td>
      <td>${escapeHtml(m.arrivalDate || '')}</td>
    </tr>`;
  }).join('');
}

function setupMandiFilters() {
  const search = $('#mandi-search');
  const stateFilter = $('#mandi-state');
  const cityFilter = $('#mandi-city');
  const conditionFilter = $('#mandi-condition');
  if (!search || !stateFilter) return;

  const trigger = () => loadAndRenderMandi({
    commodity: search.value.trim(),
    state: stateFilter.value,
    city: cityFilter?.value.trim() || '',
    condition: conditionFilter?.value || 'FAQ (Fair Average Quality)'
  });

  search.addEventListener('input', trigger);
  stateFilter.addEventListener('change', trigger);
  cityFilter?.addEventListener('input', trigger);
  conditionFilter?.addEventListener('change', trigger);
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  if (page === 'home') initHome();
  else if (page === 'products') initProducts();
  else if (page === 'cart') initCart();
  else if (page === 'orders') initOrders();
  else if (page === 'auth') initAuth();
  else if (page === 'dashboard') initDashboard();
  else if (page === 'mandi') initMandiPrices();
});

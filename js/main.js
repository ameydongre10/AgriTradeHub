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

  // Redirect already-logged-in users away from Login / Register pages
  if (loggedIn && page === 'auth') {
    window.location.replace(user.role === 'farmer' ? 'dashboard.html' : 'products.html');
    return false;
  }

  // Farmers cannot access buyer cart or buyer orders pages
  if (loggedIn && user.role === 'farmer' && (page === 'cart' || page === 'orders')) {
    window.location.replace('dashboard.html');
    return false;
  }

  // Build role-specific navigation bar
  const nav = $('.nav');
  const navRight = nav?.querySelector('.nav-right');
  if (nav && navRight) {
    // Remove existing top-level nav links before nav-right
    [...nav.children].forEach(child => {
      if (!child.classList.contains('nav-right')) child.remove();
    });

    const links = [];
    if (loggedIn && user.role === 'farmer') {
      // Farmer interface: Dashboard + Mandi Prices + Incoming Orders (NO buying/cart links)
      links.push({ href: 'dashboard.html', label: t('nav.dashboard', 'Dashboard'), active: page === 'dashboard' });
      links.push({ href: 'mandi-prices.html', label: t('nav.mandi', 'Mandi Prices'), active: page === 'mandi' });
      links.push({ href: 'dashboard.html#orders', label: t('nav.incoming_orders', 'Incoming Orders'), active: false });
    } else if (loggedIn && user.role === 'customer') {
      // Customer interface: Home + Browse Products + Mandi Prices + My Orders
      links.push({ href: 'index.html', label: t('nav.home', 'Home'), active: page === 'home' });
      links.push({ href: 'products.html', label: t('nav.products', 'Products'), active: page === 'products' });
      links.push({ href: 'mandi-prices.html', label: t('nav.mandi', 'Mandi Prices'), active: page === 'mandi' });
      links.push({ href: 'orders.html', label: t('nav.my_orders', 'My Orders'), active: page === 'orders' });
    } else {
      // Guest interface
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

  // Hide shopping cart completely for farmers
  $$('.cart-badge').forEach(el => {
    el.style.display = loggedIn && user.role === 'farmer' ? 'none' : '';
  });

  // Hide "Become a Seller" / register links in footer for already logged-in users
  if (loggedIn) {
    $$('a[href^="register.html"]').forEach(a => {
      a.style.display = 'none';
    });
  }

  // Adjust Home page hero & sections by role
  if (page === 'home') {
    const heroButtons = $('.hero-buttons');
    const heroTitle = $('.hero-content h1');
    const heroSub = $('.hero-content p');
    if (loggedIn && user.role === 'farmer') {
      if (heroTitle) heroTitle.textContent = `Welcome, ${user.name} (Farmer Portal)`;
      if (heroSub) heroSub.textContent = 'Manage your farm inventory, keep private stock visible only to you, track incoming buyer orders, and check live mandi rates.';
      if (heroButtons) {
        heroButtons.innerHTML = `
          <a href="dashboard.html" class="btn btn-secondary btn-lg">📊 Open Farmer Dashboard</a>
          <a href="mandi-prices.html" class="btn btn-outline btn-lg">📈 Live Mandi Prices</a>
        `;
      }
      // Farmers do not see a buyer "Featured Products" storefront on home
      const featuredSection = $('#featured-products');
      if (featuredSection) featuredSection.style.display = 'none';
    } else if (loggedIn && user.role === 'customer') {
      // Logged-in customer must NEVER see "Start Selling"
      if (heroButtons) {
        heroButtons.innerHTML = `
          <a href="products.html" class="btn btn-secondary btn-lg">${escapeHtml(t('hero.browse', 'Browse Products'))}</a>
          <a href="orders.html" class="btn btn-outline btn-lg">${escapeHtml(t('nav.my_orders', 'My Orders'))}</a>
        `;
      }
    }
  }

  // Logo destination: farmers go to dashboard, customers/guests go to home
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

// ===== MOBILE NAV =====
document.addEventListener('DOMContentLoaded', () => {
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
    prices = await API.getMandiPrices();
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
    { name: 'Rajesh Kumar', role: 'Farmer, Punjab', text: 'AgriTradeHub helped me get fair prices for my produce. No more middlemen!', icon: '👨‍🌾' },
    { name: 'Priya Sharma', role: 'Customer, Delhi', text: 'Fresh farm produce delivered to my doorstep. Amazing quality and prices!', icon: '👩‍💼' },
    { name: 'Amit Singh', role: 'Farmer, Maharashtra', text: 'The mandi price feature helps me decide when and where to sell. Very useful!', icon: '👨‍🌾' }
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

function productCardHtml(p, includeDesc = false) {
  const farmerView = isFarmerUser();
  const privateBadge = p.visibility === 'private'
    ? `<span class="visibility-badge vis-private" style="margin-bottom:8px;">🔒 ${escapeHtml(t('products.private_badge', 'Private (Only Me)'))}</span>`
    : '';
  const buyButton = farmerView
    ? `<span style="font-size:0.8rem;color:var(--text-light);">Stock: ${Number(p.stock)} ${escapeHtml(p.unit)}</span>`
    : `<button class="btn btn-primary btn-sm" onclick="event.stopPropagation(); addToCart(${p.id})">${escapeHtml(t('products.add_cart', 'Add to Cart'))}</button>`;

  return `
    <div class="card product-card" onclick="viewProduct(${p.id})">
      <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" class="card-img" loading="lazy">
      <div class="card-body">
        ${privateBadge}
        <div class="farmer-seller-tag">👨‍🌾 ${escapeHtml(t('products.sold_by', 'Sold by'))}: ${escapeHtml(p.farmer)}</div>
        <div class="card-meta">
          <span>📦 ${Number(p.stock)} ${escapeHtml(p.unit)}</span>
          <span class="rating">${renderStars(p.rating)} (${Number(p.reviews) || 0})</span>
        </div>
        <h3 class="card-title">${escapeHtml(p.name)}</h3>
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

  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  if (id) {
    await showProductDetail(parseInt(id, 10));
    return;
  }
  await loadAndRenderProducts();
  setupProductFilters();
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

  let p = null;
  let reviews = [];
  try {
    p = await API.getProduct(id);
    reviews = await API.getReviews(id);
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
        <div class="farmer-seller-tag">👨‍🌾 ${escapeHtml(t('products.sold_by', 'Sold by'))}: ${escapeHtml(p.farmer)}</div>
        <div class="card-meta" style="margin-bottom:12px">
          <span class="rating">${renderStars(p.rating)} (${Number(p.reviews) || 0} reviews)</span>
        </div>
        <p style="margin-bottom:16px;color:var(--text-light);">${escapeHtml(p.description)}</p>
        <div style="font-size:2rem;font-weight:700;color:var(--primary);margin-bottom:20px;">${formatPrice(p.price)}/${escapeHtml(p.unit)}</div>
        <div style="margin-bottom:20px;color:var(--text-light);">📦 Stock: ${Number(p.stock)} ${escapeHtml(p.unit)}</div>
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

// ===== CART (CUSTOMER ONLY) =====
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
      // keep local cart if offline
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
          <p>${formatPrice(p.price)}/${escapeHtml(p.unit)}</p>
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
    const shipping = subtotal > 500 ? 0 : 49;
    const total = subtotal + shipping;
    summary.innerHTML = `
      <h3>Order Summary</h3>
      <div class="summary-row"><span>Subtotal</span><span>${formatPrice(subtotal)}</span></div>
      <div class="summary-row"><span>Shipping</span><span>${shipping === 0 ? 'FREE' : formatPrice(shipping)}</span></div>
      <div class="summary-row total"><span>Total</span><span>${formatPrice(total)}</span></div>
      <button class="btn btn-primary btn-lg btn-block" onclick="checkout()" style="margin-top:20px;">Proceed to Checkout</button>
      <a href="products.html" class="btn btn-outline btn-sm btn-block" style="margin-top:8px;">Continue Shopping</a>
    `;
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

  const items = cart.map(i => ({ productId: i.id, qty: i.qty }));
  try {
    await API.placeOrder({ items });
    localStorage.removeItem('ath_cart');
    updateCartBadge();
    showAlert('Order placed successfully! 🎉', 'success');
    setTimeout(() => { window.location.href = 'orders.html'; }, 1200);
  } catch (err) {
    showAlert(err.message || 'Checkout failed. Please check your connection.', 'error');
  }
}

// ===== ORDERS (CUSTOMER) =====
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

  container.innerHTML = orders.map(o => `
    <div class="order-card">
      <div class="order-header">
        <div>
          <span class="order-id">${escapeHtml(o.id)}</span>
          <span style="margin-left:12px;font-size:0.9rem;color:var(--text-light);">${escapeHtml(o.date)}</span>
        </div>
        <span class="order-status status-${escapeHtml(o.status)}">${escapeHtml(o.status.charAt(0).toUpperCase() + o.status.slice(1))}</span>
      </div>
      <div class="order-items">
        ${o.items.map(i => `
          <div class="order-item">
            <span>${escapeHtml(i.name)} × ${Number(i.qty)}</span>
            <span>${formatPrice(Number(i.price) * Number(i.qty))}</span>
          </div>
        `).join('')}
      </div>
      <div class="order-total">Total: ${formatPrice(o.total)}</div>
    </div>
  `).join('');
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

function setupFarmerProductForm() {
  const form = $('#farmer-product-form');
  const cancelBtn = $('#prod-cancel-btn');
  if (!form) return;

  if (cancelBtn) {
    cancelBtn.addEventListener('click', resetFarmerProductForm);
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const id = $('#prod-id').value;
    const payload = {
      name: $('#prod-name').value.trim(),
      category: $('#prod-category').value,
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
  $('#product-form-title').textContent = t('dash.add_title', 'Add New Product');
  $('#prod-submit-btn').textContent = t('dash.save_product', 'Save Product');
  $('#prod-cancel-btn').style.display = 'none';
}

function editFarmerProduct(id) {
  const p = dashboardProducts.find(item => Number(item.id) === Number(id));
  if (!p) return;
  $('#prod-id').value = p.id;
  $('#prod-name').value = p.name;
  $('#prod-category').value = p.category;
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
    return `
      <tr>
        <td>${escapeHtml(p.name)}</td>
        <td>${formatPrice(p.price)}/${escapeHtml(p.unit)}</td>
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
  if (!orders.length) {
    container.innerHTML = `<div class="empty-state" style="padding:24px;"><p>No incoming orders for your products yet.</p></div>`;
    return;
  }
  container.innerHTML = orders.map(o => `
    <div class="order-card" style="margin-bottom:12px;">
      <div class="order-header">
        <div>
          <span class="order-id">${escapeHtml(o.id)}</span>
          <span style="margin-left:10px;font-size:0.85rem;color:var(--text-light);">${escapeHtml(o.date)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="order-status status-${escapeHtml(o.status)}">${escapeHtml(o.status)}</span>
          <select onchange="updateFarmerOrderStatus('${escapeHtml(o.id)}', this.value)" style="padding:4px 8px;border-radius:6px;border:1px solid var(--gray-light);font-size:0.82rem;">
            ${['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'].map(st =>
              `<option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>`
            ).join('')}
          </select>
        </div>
      </div>
      <div style="font-size:0.9rem;color:var(--text-light);">
        ${o.items.map(i => `${escapeHtml(i.name)} × ${Number(i.qty)}`).join(', ')} · <strong>${formatPrice(o.total)}</strong>
      </div>
    </div>
  `).join('');
}

// ===== MANDI PRICES =====
async function initMandiPrices() {
  await loadAndRenderMandi();
  setupMandiFilters();
}

async function loadAndRenderMandi(filters = {}) {
  const tbody = $('#mandi-table tbody');
  if (!tbody) return;
  let prices = [];
  try {
    prices = await API.getMandiPrices(filters);
  } catch {
    prices = MOCK.mandiPrices.filter(m => {
      if (filters.q && !m.commodity.toLowerCase().includes(filters.q.toLowerCase())) return false;
      if (filters.state && m.state !== filters.state) return false;
      return true;
    });
  }
  tbody.innerHTML = prices.map(m => {
    const trendClass = m.trend === 'up' ? 'price-up' : m.trend === 'down' ? 'price-down' : 'price-stable';
    const arrow = m.trend === 'up' ? '▲' : m.trend === 'down' ? '▼' : '◆';
    return `<tr>
      <td>${escapeHtml(m.commodity)}</td>
      <td>${escapeHtml(m.market)}</td>
      <td>${escapeHtml(m.state)}</td>
      <td>${formatPrice(m.minPrice)}</td>
      <td>${formatPrice(m.maxPrice)}</td>
      <td class="${trendClass}">${formatPrice(m.modalPrice)} ${arrow}</td>
    </tr>`;
  }).join('');
}

function setupMandiFilters() {
  const search = $('#mandi-search');
  const stateFilter = $('#mandi-state');
  if (!search || !stateFilter) return;

  const trigger = () => loadAndRenderMandi({
    q: search.value.trim(),
    state: stateFilter.value
  });

  search.addEventListener('input', trigger);
  stateFilter.addEventListener('change', trigger);
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  if (!API.isAuthenticated() && document.body.dataset.page === 'dashboard') {
    // Allow initDashboard to render the Farmer login prompt
  }
  const page = document.body.dataset.page;
  if (page === 'home') initHome();
  else if (page === 'products') initProducts();
  else if (page === 'cart') initCart();
  else if (page === 'orders') initOrders();
  else if (page === 'auth') initAuth();
  else if (page === 'dashboard') initDashboard();
  else if (page === 'mandi') initMandiPrices();
});

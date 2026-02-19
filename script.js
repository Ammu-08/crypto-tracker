// API Configuration
const API_BASE = 'https://api.coingecko.com/api/v3';
const UPDATE_INTERVAL = 30000; // 30 seconds

// State Management
let cryptoData = [];
let filteredData = [];
let currentCurrency = 'usd';
let updateTimer = null;
let previousPrices = {};

// DOM Elements
const cryptoGrid = document.getElementById('cryptoGrid');
const searchInput = document.getElementById('searchInput');
const sortSelect = document.getElementById('sortSelect');
const refreshBtn = document.getElementById('refreshBtn');
const themeToggle = document.getElementById('themeToggle');
const loadingSpinner = document.getElementById('loadingSpinner');
const errorMessage = document.getElementById('errorMessage');
const retryBtn = document.getElementById('retryBtn');
const currencyBtns = document.querySelectorAll('.currency-btn');

// Currency Symbols
const currencySymbols = {
    usd: '$',
    eur: '€',
    inr: '₹'
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchCryptoData();
    setupEventListeners();
    startAutoUpdate();
});

// Theme Management
function initTheme() {
    const savedTheme = localStorage.getItem('cryptoTheme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        themeToggle.textContent = '☀️';
    }
}

function toggleTheme() {
    document.body.classList.toggle('light-theme');
    const isLight = document.body.classList.contains('light-theme');
    themeToggle.textContent = isLight ? '☀️' : '🌙';
    localStorage.setItem('cryptoTheme', isLight ? 'light' : 'dark');
}

// Event Listeners
function setupEventListeners() {
    themeToggle.addEventListener('click', toggleTheme);
    refreshBtn.addEventListener('click', handleRefresh);
    searchInput.addEventListener('input', handleSearch);
    sortSelect.addEventListener('change', handleSort);
    retryBtn.addEventListener('click', fetchCryptoData);
    
    currencyBtns.forEach(btn => {
        btn.addEventListener('click', () => handleCurrencyChange(btn.dataset.currency));
    });
}

// Fetch Crypto Data
async function fetchCryptoData() {
    try {
        showLoading();
        hideError();
        
        const [marketData, globalData] = await Promise.all([
            fetch(`${API_BASE}/coins/markets?vs_currency=${currentCurrency}&order=market_cap_desc&per_page=50&sparkline=false&price_change_percentage=24h`).then(r => r.json()),
            fetch(`${API_BASE}/global`).then(r => r.json())
        ]);
        
        cryptoData = marketData;
        filteredData = [...cryptoData];
        
        updateMarketOverview(globalData.data);
        renderCryptoCards();
        hideLoading();
        
    } catch (error) {
        console.error('Error fetching data:', error);
        showError('Failed to load cryptocurrency data. Please try again.');
        hideLoading();
    }
}

// Update Market Overview
function updateMarketOverview(data) {
    const marketCap = formatLargeNumber(data.total_market_cap[currentCurrency]);
    const volume = formatLargeNumber(data.total_volume[currentCurrency]);
    const btcDom = data.market_cap_percentage.btc.toFixed(1);
    const activeCryptos = data.active_cryptocurrencies;
    
    animateValue('totalMarketCap', currencySymbols[currentCurrency] + marketCap);
    animateValue('total24hVolume', currencySymbols[currentCurrency] + volume);
    animateValue('btcDominance', btcDom + '%');
    animateValue('activeCryptos', activeCryptos.toLocaleString());
}

// Render Crypto Cards
function renderCryptoCards() {
    cryptoGrid.innerHTML = '';
    
    filteredData.forEach((crypto, index) => {
        const card = createCryptoCard(crypto);
        card.style.animationDelay = `${index * 0.05}s`;
        cryptoGrid.appendChild(card);
    });
}

// Create Crypto Card
function createCryptoCard(crypto) {
    const card = document.createElement('div');
    card.className = 'crypto-card';
    
    const priceChange = crypto.price_change_percentage_24h || 0;
    const isPositive = priceChange >= 0;
    const changeClass = isPositive ? 'positive' : 'negative';
    const changeIcon = isPositive ? '↑' : '↓';
    
    // Check for price flash
    const priceFlash = getPriceFlash(crypto.id, crypto.current_price);
    
    card.innerHTML = `
        <div class="crypto-header">
            <img src="${crypto.image}" alt="${crypto.name}" class="crypto-logo">
            <div class="crypto-info">
                <h3>${crypto.name}</h3>
                <span class="crypto-symbol">${crypto.symbol}</span>
            </div>
        </div>
        <div class="crypto-price ${priceFlash}">${currencySymbols[currentCurrency]}${formatPrice(crypto.current_price)}</div>
        <div class="crypto-change ${changeClass}">
            <span>${changeIcon}</span>
            <span>${Math.abs(priceChange).toFixed(2)}%</span>
        </div>
        <div class="crypto-details">
            <div class="detail-item">
                <span class="detail-label">Market Cap</span>
                <span class="detail-value">${currencySymbols[currentCurrency]}${formatLargeNumber(crypto.market_cap)}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Volume (24h)</span>
                <span class="detail-value">${currencySymbols[currentCurrency]}${formatLargeNumber(crypto.total_volume)}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">High (24h)</span>
                <span class="detail-value">${currencySymbols[currentCurrency]}${formatPrice(crypto.high_24h)}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Low (24h)</span>
                <span class="detail-value">${currencySymbols[currentCurrency]}${formatPrice(crypto.low_24h)}</span>
            </div>
        </div>
    `;
    
    // Store current price for next comparison
    previousPrices[crypto.id] = crypto.current_price;
    
    return card;
}

// Get Price Flash Animation
function getPriceFlash(cryptoId, currentPrice) {
    if (!previousPrices[cryptoId]) return '';
    
    const prevPrice = previousPrices[cryptoId];
    if (currentPrice > prevPrice) return 'flash-green';
    if (currentPrice < prevPrice) return 'flash-red';
    return '';
}

// Handle Search
function handleSearch(e) {
    const query = e.target.value.toLowerCase().trim();
    
    if (!query) {
        filteredData = [...cryptoData];
    } else {
        filteredData = cryptoData.filter(crypto => 
            crypto.name.toLowerCase().includes(query) || 
            crypto.symbol.toLowerCase().includes(query)
        );
    }
    
    renderCryptoCards();
}

// Handle Sort
function handleSort() {
    const sortBy = sortSelect.value;
    
    filteredData.sort((a, b) => {
        switch(sortBy) {
            case 'price':
                return b.current_price - a.current_price;
            case 'market_cap':
                return b.market_cap - a.market_cap;
            case 'change':
                return (b.price_change_percentage_24h || 0) - (a.price_change_percentage_24h || 0);
            case 'volume':
                return b.total_volume - a.total_volume;
            default:
                return 0;
        }
    });
    
    renderCryptoCards();
}

// Handle Currency Change
function handleCurrencyChange(currency) {
    currentCurrency = currency;
    
    currencyBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.currency === currency);
    });
    
    fetchCryptoData();
}

// Handle Refresh
function handleRefresh() {
    refreshBtn.classList.add('spinning');
    fetchCryptoData().finally(() => {
        setTimeout(() => refreshBtn.classList.remove('spinning'), 1000);
    });
}

// Auto Update
function startAutoUpdate() {
    updateTimer = setInterval(() => {
        fetchCryptoData();
    }, UPDATE_INTERVAL);
}

// Format Functions
function formatPrice(price) {
    if (price >= 1) {
        return price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 });
}

function formatLargeNumber(num) {
    if (num >= 1e12) return (num / 1e12).toFixed(2) + 'T';
    if (num >= 1e9) return (num / 1e9).toFixed(2) + 'B';
    if (num >= 1e6) return (num / 1e6).toFixed(2) + 'M';
    if (num >= 1e3) return (num / 1e3).toFixed(2) + 'K';
    return num.toFixed(2);
}

function animateValue(elementId, newValue) {
    const element = document.getElementById(elementId);
    if (element) {
        element.style.transition = 'all 0.3s ease';
        element.textContent = newValue;
    }
}

// UI State Functions
function showLoading() {
    loadingSpinner.classList.add('show');
    cryptoGrid.style.display = 'none';
}

function hideLoading() {
    loadingSpinner.classList.remove('show');
    cryptoGrid.style.display = 'grid';
}

function showError(message) {
    errorMessage.classList.add('show');
    document.getElementById('errorText').textContent = message;
}

function hideError() {
    errorMessage.classList.remove('show');
}

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (updateTimer) clearInterval(updateTimer);
});

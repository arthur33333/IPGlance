/* ===================================================
   PAGE D'ACCUEIL : détection IP, carte, FAQ
=================================================== */
let leafletMap = null;
let mapMarker = null;
let ipData = null;
let ipv6Data = null;

document.addEventListener('DOMContentLoaded', function () {
  fetchIPData();
});

/* ---------- IP DATA FETCHING ---------- */
async function fetchIPData() {
  showLoadingState();
  hideErrorState();
  updateHeroStatus('Detecting your IP address…', false);

  try {
    const ipResponse = await fetchWithTimeout('https://api.ipify.org?format=json', 10000);
    if (!ipResponse.ok) throw new Error('The IP detection service returned HTTP ' + ipResponse.status);
    const ipPayload = await ipResponse.json();
    const publicIP = (ipPayload.ip || '').trim();
    if (!publicIP) throw new Error('The IP detection service returned no IP address.');

    let geo = null;
    try {
      const geoResponse = await fetchWithTimeout('https://ipapi.co/' + encodeURIComponent(publicIP) + '/json/', 8000);
      if (geoResponse.ok) {
        const candidate = await geoResponse.json();
        if (!candidate.error && candidate.ip) geo = candidate;
      }
    } catch (e) {
      console.warn('Primary geolocation provider unavailable:', e);
    }

    if (!geo) {
      try {
        const backupResponse = await fetchWithTimeout('https://ipwho.is/' + encodeURIComponent(publicIP), 8000);
        if (backupResponse.ok) {
          const b = await backupResponse.json();
          if (b.success !== false && b.ip) {
            geo = {
              ip: b.ip,
              org: (b.connection && (b.connection.isp || b.connection.org)) || '',
              city: b.city || '',
              region: b.region || '',
              country_name: b.country || '',
              country_code: b.country_code || '',
              continent_code: (b.continent_code || ''),
              timezone: (b.timezone && (b.timezone.id || b.timezone)) || '',
              latitude: b.latitude,
              longitude: b.longitude,
              proxy: b.security ? !!(b.security.proxy || b.security.vpn || b.security.tor) : undefined,
              mobile: undefined,
              hosting: b.security ? !!b.security.hosting : undefined,
              currency: b.currency ? (b.currency.code || '') : ''
            };
          }
        }
      } catch (e) {
        console.warn('Backup geolocation provider unavailable:', e);
      }
    }

    ipData = Object.assign({ ip: publicIP }, geo || {});
    ipData.ip = publicIP;
    populateDashboard(ipData);
    initOrUpdateMap(ipData.latitude, ipData.longitude);

    try {
      ipv6Data = await fetchIPv6();
      setIPv6(ipv6Data);
    } catch (e) {
      setIPv6(null);
    }

    updateHeroStatus(geo ? 'Connected — IP detected' : 'IP detected — location details unavailable', true);
  } catch (err) {
    console.warn('IP fetch error:', err);
    showErrorState(err.message || 'Could not detect your public IP. Please check your connection and retry.');
    updateHeroStatus('Detection failed', false);
  }
}

async function fetchIPv6() {
  const res = await fetchWithTimeout('https://api64.ipify.org?format=json', 6000);
  if (!res.ok) return null;
  const data = await res.json();
  const ip = (data.ip || '').trim();
  return ip.includes(':') ? ip : null;
}

function fetchWithTimeout(url, ms) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), ms);
  return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(id));
}

/* ---------- POPULATE DASHBOARD ---------- */
function populateDashboard(d) {
  const ipv4 = d.ip || null;
  if (ipv4 && !ipv4.includes(':')) {
    setText('ipv4-display', ipv4);
    setStatus('ipv4-status-badge', 'success', '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Detected');
    showElement('copy-ipv4-btn');
  } else if (ipv4 && ipv4.includes(':')) {
    setText('ipv4-display', null);
    setIPv6(ipv4);
    setStatus('ipv4-status-badge', 'warning', '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Not available (IPv6 only?)');
    document.getElementById('ipv4-display').innerHTML = '<span class="ip-na">Not available on this connection. Your ISP may use IPv6-only addressing or CGNAT.</span>';
  } else {
    setText('ipv4-display', null);
    setStatus('ipv4-status-badge', 'warning', '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Not available');
    document.getElementById('ipv4-display').innerHTML = '<span class="ip-na">IPv4 not detected on this connection.</span>';
  }

  setText('info-isp', d.org || d.isp || 'Unknown');
  setText('info-city', d.city || 'Unknown');
  setText('info-region', d.region || 'Unknown');
  setText('info-country', d.country_name ? (d.country_name + ' (' + (d.country_code || '') + ')') : 'Unknown');
  setText('info-continent', d.continent_code || 'Unknown');
  setText('info-timezone', d.timezone || 'Unknown');
  setText('info-lat', d.latitude !== undefined && d.latitude !== null ? d.latitude : 'Unknown');
  setText('info-lon', d.longitude !== undefined && d.longitude !== null ? d.longitude : 'Unknown');

  setText('info-proxy', typeof d.proxy !== 'undefined' ? (d.proxy ? '⚠ Detected' : 'Not detected') : 'Unknown');
  setText('info-mobile', typeof d.mobile !== 'undefined' ? (d.mobile ? 'Yes (cellular)' : 'No') : 'Unknown');
  setText('info-hosting', typeof d.hosting !== 'undefined' ? (d.hosting ? 'Yes (datacenter)' : 'No') : 'Unknown');
  setText('info-currency', d.currency || 'Unknown');

  setStatus('status-badge', 'success', '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Data Retrieved');
  document.getElementById('data-display').style.display = '';
}

function setIPv6(ip) {
  if (ip) {
    setText('ipv6-display', ip);
    setStatus('ipv6-status-badge', 'success', '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Detected');
    showElement('copy-ipv6-btn');
  } else {
    document.getElementById('ipv6-display').className = 'ip-value';
    document.getElementById('ipv6-display').innerHTML = '<span class="ip-na">Not available — Your ISP or network may not support IPv6 yet.</span>';
    setStatus('ipv6-status-badge', 'warning', '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Not enabled');
  }
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('skeleton', 'sk');
  el.textContent = value !== null && value !== undefined ? value : '—';
}

function setStatus(id, type, html) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = 'badge badge-' + type;
  el.innerHTML = html;
}

function showElement(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = '';
}

/* ---------- LOADING / ERROR STATES ---------- */
function showLoadingState() {
  ['ipv4-display', 'ipv6-display'].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) { el.className = 'ip-value skeleton'; el.textContent = 'Loading…'; }
  });
  ['info-isp','info-city','info-region','info-country','info-continent',
   'info-timezone','info-lat','info-lon','info-proxy','info-mobile','info-hosting','info-currency'].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) { el.className = 'info-item-value skeleton sk'; el.textContent = '—'; }
  });
  ['copy-ipv4-btn','copy-ipv6-btn'].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
  setStatus('status-badge', 'info', '<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Detecting…');
  setStatus('ipv4-status-badge', 'info', '<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Detecting');
  setStatus('ipv6-status-badge', 'info', '<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Detecting');
  document.getElementById('data-display').style.display = '';
  document.getElementById('error-state').classList.remove('visible');
}

function showErrorState(msg) {
  document.getElementById('error-msg').textContent = msg || 'Could not retrieve IP information. Please check your connection and try again.';
  document.getElementById('error-state').classList.add('visible');
  document.getElementById('data-display').style.display = 'none';
  setStatus('status-badge', 'error', '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Error');
}

function hideErrorState() {
  document.getElementById('error-state').classList.remove('visible');
  document.getElementById('data-display').style.display = '';
}

function updateHeroStatus(msg, success) {
  const el = document.getElementById('hero-status-text');
  if (el) el.textContent = msg;
  const badge = el ? el.closest('.hero-badge') : null;
  if (badge) {
    badge.style.background = success ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)';
    badge.style.borderColor = success ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)';
    badge.style.color = success ? '#10b981' : '#ef4444';
  }
}

/* ---------- INTERACTIVE MAP (Leaflet) ---------- */
function initOrUpdateMap(lat, lon) {
  const mapEl = document.getElementById('leaflet-map');
  const fallbackEl = document.getElementById('map-fallback');

  if (lat === undefined || lat === null || lon === undefined || lon === null || isNaN(parseFloat(lat)) || isNaN(parseFloat(lon))) {
    if (mapEl) mapEl.style.display = 'none';
    if (fallbackEl) fallbackEl.style.display = 'flex';
    return;
  }

  lat = parseFloat(lat);
  lon = parseFloat(lon);

  if (mapEl) mapEl.style.display = '';
  if (fallbackEl) fallbackEl.style.display = 'none';

  function tryInit() {
    if (typeof L === 'undefined') {
      setTimeout(tryInit, 200);
      return;
    }
    if (!leafletMap) {
      leafletMap = L.map('leaflet-map', { center: [lat, lon], zoom: 10, zoomControl: true, attributionControl: true });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
      }).addTo(leafletMap);
    } else {
      leafletMap.setView([lat, lon], 10);
    }

    if (mapMarker) {
      mapMarker.setLatLng([lat, lon]);
    } else {
      const markerIcon = L.divIcon({
        className: '',
        html: '<div style="width:40px;height:40px;background:linear-gradient(135deg,#1e6ab4,#06b6d4);border-radius:50%;display:flex;align-items:center;justify-content:center;color:white;font-size:18px;box-shadow:0 0 0 6px rgba(6,182,212,0.25),0 4px 12px rgba(0,0,0,0.4);"><i class=\'fa-solid fa-location-dot\'></i></div>',
        iconSize: [40, 40],
        iconAnchor: [20, 40],
        popupAnchor: [0, -42]
      });

      mapMarker = L.marker([lat, lon], { icon: markerIcon })
        .addTo(leafletMap)
        .bindPopup(
          '<div style="font-family:Inter,sans-serif;padding:4px;">' +
          '<strong style="color:#0f2040;">Approximate IP Location</strong><br>' +
          '<small style="color:#475569;">Not your exact address</small><br><br>' +
          '<span style="font-size:0.85rem;color:#334155;">Lat: ' + lat.toFixed(4) + ' / Lon: ' + lon.toFixed(4) + '</span>' +
          '</div>',
          { maxWidth: 220 }
        )
        .openPopup();
    }
  }

  tryInit();
}

/* ---------- COPY TO CLIPBOARD ---------- */
function copyToClipboard(textElementId, btnId) {
  const el = document.getElementById(textElementId);
  const btn = document.getElementById(btnId);
  if (!el || !btn) return;
  const text = el.textContent.trim();
  if (!text || text === '—' || text.includes('Not available') || text.includes('Loading')) return;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function () {
      showCopied(btn);
    }).catch(function () {
      fallbackCopy(text, btn);
    });
  } else {
    fallbackCopy(text, btn);
  }
}

function fallbackCopy(text, btn) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed'; ta.style.left = '-9999px';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); showCopied(btn); } catch (e) {}
  document.body.removeChild(ta);
}

function showCopied(btn) {
  const orig = btn.innerHTML;
  btn.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Copied!';
  btn.classList.add('copied');
  setTimeout(function () { btn.innerHTML = orig; btn.classList.remove('copied'); }, 2000);
}

/* ---------- FAQ ACCORDION ---------- */
function toggleFaq(btn) {
  const item = btn.closest('.faq-item');
  const isOpen = item.classList.contains('open');
  document.querySelectorAll('.faq-item.open').forEach(function (i) {
    i.classList.remove('open');
    i.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
  });
  if (!isOpen) {
    item.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
  }
}

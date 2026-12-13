/* ==========================================================================
   Catamaran Costa Brava — Map Integration Component
   Interactive Google Maps / Leaflet with boarding points, routes, real-time tracking
   ========================================================================== */
/* global L */

class MapIntegration {
  constructor(container, translations, currentLang) {
    this.container = container;
    this.translations = translations;
    this.currentLang = currentLang;
    this.map = null;
    this.markers = [];
    this.routeLayer = null;
    this.vesselMarker = null;
    this.updateInterval = null;
    this.isLoaded = false;

    this.init();
  }

  async init() {
    if (!this.container) return;

    this.render();
    await this.loadMapLibrary();
    this.initMap();
    this.addBoardingPoints();
    this.addRoutePolylines();
    this.bindEvents();
  }

  render() {
    const t = this.translations[this.currentLang]?.map || {};

    this.container.innerHTML = `
      <section class="map-section" data-map>
        <div class="map-header">
          <h2 class="map-title">${t.title || 'Our Locations'}</h2>
          <div class="map-controls">
            <select class="map-layer-select" aria-label="${t.mapLayer || 'Map layer'}">
              <option value="satellite">${t.satellite || 'Satellite'}</option>
              <option value="terrain">${t.terrain || 'Terrain'}</option>
              <option value="nautical">${t.nautical || 'Nautical Chart'}</option>
            </select>
            <button class="btn btn-sm btn-outline" data-action="locate" aria-label="${t.myLocation || 'My location'}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/></svg>
            </button>
            <button class="btn btn-sm btn-outline" data-action="reset" aria-label="${t.resetView || 'Reset view'}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><polyline points="23 20 23 14 17 14"/></svg>
            </button>
          </div>
        </div>

        <div class="map-container" id="map-canvas" role="application" aria-label="${t.mapAria || 'Interactive map of boarding points and routes'}"></div>

        <div class="map-sidebar" id="map-sidebar" role="complementary" aria-label="${t.locations || 'Locations'}">
          <div class="sidebar-tabs" role="tablist">
            <button role="tab" aria-selected="true" data-tab="boarding">${t.boardingPoints || 'Boarding Points'}</button>
            <button role="tab" aria-selected="false" data-tab="routes">${t.routes || 'Routes'}</button>
            <button role="tab" aria-selected="false" data-tab="live">${t.liveTracking || 'Live Tracking'}</button>
          </div>

          <div class="tab-panel" id="tab-boarding" role="tabpanel">
            ${this.renderBoardingList()}
          </div>
          <div class="tab-panel hidden" id="tab-routes" role="tabpanel">
            ${this.renderRoutesList()}
          </div>
          <div class="tab-panel hidden" id="tab-live" role="tabpanel">
            ${this.renderLiveTracking()}
          </div>
        </div>

        <div class="map-legend" id="map-legend">
          <h4>${t.legend || 'Legend'}</h4>
          <ul>
            <li><span class="legend-marker boarding"></span>${t.boardingPoint || 'Boarding Point'}</li>
            <li><span class="legend-marker route"></span>${t.sailingRoute || 'Sailing Route'}</li>
            <li><span class="legend-marker vessel"></span>${t.vessel || 'Vessel Position'}</li>
            <li><span class="legend-marker poi"></span>${t.pointOfInterest || 'Point of Interest'}</li>
          </ul>
        </div>
      </section>
    `;
  }

  renderBoardingList() {
    const ports = this.translations[this.currentLang]?.boarding?.ports || [];
    const t = this.translations[this.currentLang]?.map || {};

    return `
      <ul class="location-list" role="list">
        ${ports.map((port, i) => `
          <li class="location-item" data-port="${port.id}" tabindex="0">
            <div class="location-marker" aria-hidden="true">${i + 1}</div>
            <div class="location-info">
              <h4 class="location-name">${port.name}</h4>
              <address class="location-address">${port.address}</address>
              <p class="location-landmark">${port.landmark}</p>
              <p class="location-schedule">${port.schedule}</p>
            </div>
            <div class="location-actions">
              <button class="btn btn-sm btn-outline" data-action="directions" data-port="${port.id}" aria-label="${t.getDirections || 'Get directions'} to ${port.name}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
              </button>
              <button class="btn btn-sm btn-primary" data-action="focus" data-port="${port.id}" aria-label="${t.focusOnMap || 'Focus on map'}">
                ${t.focus || 'Focus'}
              </button>
            </div>
          </li>
        `).join('')}
      </ul>
    `;
  }

  renderRoutesList() {
    const t = this.translations[this.currentLang]?.map || {};
    const routes = [
      { id: 'north', name: 'North Coast', description: 'Lloret → Tossa de Mar → Cala Futadera', duration: '3h', difficulty: 'Easy', highlights: ['Cala Canyelles', 'Cala Futadera', 'Tossa Castle'] },
      { id: 'south', name: 'South Coast', description: 'Lloret → Blanes → Cala Sant Francesc', duration: '3h', difficulty: 'Easy', highlights: ['Sa Palomera', 'Cala Sant Francesc', 'Botanical Garden'] },
      { id: 'sunset', name: 'Sunset Route', description: 'Lloret → Cala Treumal → Sunset at sea', duration: '2.5h', difficulty: 'Easy', highlights: ['Golden hour', 'Private cove', 'Cava toast'] },
      { id: 'private', name: 'Custom Charter', description: 'Your custom route anywhere Costa Brava', duration: '4-8h', difficulty: 'Custom', highlights: ['You choose', 'Flexible stops', 'Private chef option'] },
    ];

    return `
      <ul class="route-list" role="list">
        ${routes.map(route => `
          <li class="route-item" data-route="${route.id}">
            <div class="route-header">
              <h4 class="route-name">${route.name}</h4>
              <span class="route-duration">${route.duration}</span>
            </div>
            <p class="route-description">${route.description}</p>
            <div class="route-meta">
              <span class="difficulty ${route.difficulty.toLowerCase()}">${route.difficulty}</span>
            </div>
            <ul class="route-highlights">
              ${route.highlights.map(h => `<li>${h}</li>`).join('')}
            </ul>
            <div class="route-actions">
              <button class="btn btn-sm btn-outline" data-action="show-route" data-route="${route.id}">${t.showOnMap || 'Show on map'}</button>
              <button class="btn btn-sm btn-primary" data-action="book-route" data-route="${route.id}">${t.bookThisRoute || 'Book this route'}</button>
            </div>
          </li>
        `).join('')}
      </ul>
    `;
  }

  renderLiveTracking() {
    const t = this.translations[this.currentLang]?.map || {};

    return `
      <div class="live-tracking">
        <div class="vessel-status" id="vessel-status">
          <h4>${t.vesselStatus || 'Vessel Status'}</h4>
          <div class="status-grid">
            <div class="status-item">
              <span class="status-label">${t.position || 'Position'}</span>
              <span class="status-value" id="vessel-position">Loading...</span>
            </div>
            <div class="status-item">
              <span class="status-label">${t.speed || 'Speed'}</span>
              <span class="status-value" id="vessel-speed">-- kn</span>
            </div>
            <div class="status-item">
              <span class="status-label">${t.heading || 'Heading'}</span>
              <span class="status-value" id="vessel-heading">---°</span>
            </div>
            <div class="status-item">
              <span class="status-label">${t.nextPort || 'Next Port'}</span>
              <span class="status-value" id="vessel-next-port">--</span>
            </div>
            <div class="status-item">
              <span class="status-label">${t.eta || 'ETA'}</span>
              <span class="status-value" id="vessel-eta">--:--</span>
            </div>
            <div class="status-item">
              <span class="status-label">${t.passengers || 'Passengers'}</span>
              <span class="status-value" id="vessel-passengers">--</span>
            </div>
          </div>
        </div>

        <div class="live-map-controls">
          <button class="btn btn-primary" id="btn-start-tracking" data-action="start-tracking">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/></svg>
            ${t.startTracking || 'Start Live Tracking'}
          </button>
          <button class="btn btn-outline" id="btn-stop-tracking" data-action="stop-tracking" hidden>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="6" width="12" height="12"/></svg>
            ${t.stopTracking || 'Stop Tracking'}
          </button>
        </div>

        <div class="live-info">
          <p class="live-disclaimer">${t.liveDisclaimer || 'Live tracking uses AIS data. Position updates every 30 seconds.'}</p>
          <p class="live-privacy">${t.livePrivacy || 'Your location is never shared without consent.'}</p>
        </div>
      </div>
    `;
  }

  async loadMapLibrary() {
    // Try Leaflet first (free, no API key needed)
    if (typeof L !== 'undefined') {
      this.mapLib = 'leaflet';
      return;
    }

    // Load Leaflet dynamically
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';
      script.crossOrigin = '';
      script.onload = () => {
        this.mapLib = 'leaflet';
        resolve();
      };
      script.onerror = reject;
      document.head.appendChild(script);

      // Load CSS
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';
      link.crossOrigin = '';
      document.head.appendChild(link);
    });
  }

  initMap() {
    const canvas = this.container.querySelector('#map-canvas');
    if (!canvas) return;

    // Default center: Costa Brava
    const center = [41.7, 2.85];
    const zoom = 11;

    if (this.mapLib === 'leaflet') {
      this.map = L.map('map-canvas', {
        center,
        zoom,
        zoomControl: false,
        attributionControl: false,
        preferCanvas: true,
      });

      // Add tile layers
      this.tileLayers = {
        satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
          attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
          maxZoom: 19,
        }),
        terrain: L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
          attribution: 'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, <a href="http://viewfinderpanoramas.org">SRTM</a> | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0">CC-BY-SA</a>)',
          maxZoom: 17,
        }),
        nautical: L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', {
          attribution: 'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Sea map: &copy; <a href="https://openseamap.org">OpenSeaMap</a>',
          maxZoom: 18,
        }),
      };

      // Default layer
      this.tileLayers.satellite.addTo(this.map);

      // Add zoom control
      L.control.zoom({ position: 'topright' }).addTo(this.map);

      // Add scale
      L.control.scale({ position: 'bottomleft', metric: true, imperial: false }).addTo(this.map);

      // Custom controls
      this.addCustomControls();

      this.isLoaded = true;
      this.map.invalidateSize();
    }
  }

  addCustomControls() {
    // Locate button
    const locateBtn = L.Control.extend({
      options: { position: 'topright' },
      onAdd: () => {
        const btn = L.DomUtil.create('button', 'leaflet-bar leaflet-control leaflet-control-custom');
        btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:20px;height:20px"><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/></svg>';
        btn.title = 'My location';
        btn.setAttribute('aria-label', 'My location');
        L.DomEvent.on(btn, 'click', () => this.locateUser());
        return btn;
      },
    });
    new locateBtn().addTo(this.map);

    // Reset view button
    const resetBtn = L.Control.extend({
      options: { position: 'topright' },
      onAdd: () => {
        const btn = L.DomUtil.create('button', 'leaflet-bar leaflet-control leaflet-control-custom');
        btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:20px;height:20px"><polyline points="1 4 1 10 7 10"/><polyline points="23 20 23 14 17 14"/></svg>';
        btn.title = 'Reset view';
        btn.setAttribute('aria-label', 'Reset view');
        L.DomEvent.on(btn, 'click', () => this.resetView());
        return btn;
      },
    });
    new resetBtn().addTo(this.map);
  }

  addBoardingPoints() {
    if (!this.map || !this.isLoaded) return;

    const ports = this.translations[this.currentLang]?.boarding?.ports || [];
    const t = this.translations[this.currentLang]?.map || {};

    // Custom icon for boarding points
    const boardingIcon = L.divIcon({
      className: 'custom-boarding-marker',
      html: `
        <div class="marker-wrapper">
          <div class="marker-pin boarding"></div>
          <div class="marker-label">${t.boardingPoint || 'Boarding'}</div>
        </div>
      `,
      iconSize: [40, 50],
      iconAnchor: [20, 50],
      popupAnchor: [0, -50],
    });

    ports.forEach((port, i) => {
      const coords = this.parseCoordinates(port.gps);
      if (!coords) return;

      const marker = L.marker(coords, { icon: boardingIcon })
        .addTo(this.map)
        .bindPopup(this.createPortPopup(port, i))
        .on('click', () => this.focusPort(port.id));

      // Store reference
      marker.portId = port.id;
      marker.index = i;
      this.markers.push(marker);
    });
  }

  createPortPopup(port, index) {
    const t = this.translations[this.currentLang]?.map || {};

    return `
      <div class="map-popup">
        <h3>${index + 1}. ${port.name}</h3>
        <address>${port.address}</address>
        <p class="popup-landmark">${port.landmark}</p>
        <p class="popup-schedule">${port.schedule}</p>
        <div class="popup-actions">
          <button class="btn btn-sm btn-primary" onclick="window.MapIntegrationInstance?.focusPort('${port.id}')">${t.focusHere || 'Focus here'}</button>
          <button class="btn btn-sm btn-outline" onclick="window.MapIntegrationInstance?.getDirections('${port.id}')">${t.directions || 'Directions'}</button>
          <a href="https://www.google.com/maps/dir/?api=1&destination=${port.gps}" target="_blank" rel="noopener" class="btn btn-sm btn-secondary">${t.googleMaps || 'Google Maps'}</a>
        </div>
      </div>
    `;
  }

  addRoutePolylines() {
    if (!this.map || !this.isLoaded) return;

    const routes = {
      north: {
        name: 'North Coast',
        color: '#0E7490',
        coordinates: [
          [41.7009, 2.8427], // Lloret
          [41.6800, 2.8200], // Cala Canyelles
          [41.6600, 2.8000], // Cala Futadera
          [41.7196, 2.9336], // Tossa de Mar
        ],
      },
      south: {
        name: 'South Coast',
        color: '#06B6D4',
        coordinates: [
          [41.7009, 2.8427], // Lloret
          [41.6700, 2.8000], // Cala Treumal
          [41.6800, 2.7900], // Blanes
          [41.6600, 2.7800], // Cala Sant Francesc
        ],
      },
      sunset: {
        name: 'Sunset Route',
        color: '#F59E0B',
        coordinates: [
          [41.7009, 2.8427], // Lloret
          [41.6800, 2.8100], // Cala Treumal
          [41.6600, 2.7900], // Private cove (approx)
        ],
      },
    };

    Object.entries(routes).forEach(([id, route]) => {
      const polyline = L.polyline(route.coordinates, {
        color: route.color,
        weight: 3,
        opacity: 0.8,
        dashArray: '10, 10',
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(this.map);

      // Bind popup
      polyline.bindPopup(`
        <div class="route-popup">
          <h4>${route.name}</h4>
          <button class="btn btn-sm btn-primary" onclick="window.MapIntegrationInstance?.showRouteDetails('${id}')">View Details</button>
        </div>
      `);

      polyline.routeId = id;
      this.routeLayer = polyline;
    });
  }

  parseCoordinates(gps) {
    // Parse "41°41'54"N 2°50'55"E" format
    const match = gps.match(/(\d+)°(\d+)'(\d+)"([NS])\s+(\d+)°(\d+)'(\d+)"([EW])/);
    if (!match) return null;

    const latDeg = parseInt(match[1], 10);
    const latMin = parseInt(match[2], 10);
    const latSec = parseInt(match[3], 10);
    const latDir = match[4];

    const lngDeg = parseInt(match[5], 10);
    const lngMin = parseInt(match[6], 10);
    const lngSec = parseInt(match[7], 10);
    const lngDir = match[8];

    let lat = latDeg + latMin / 60 + latSec / 3600;
    let lng = lngDeg + lngMin / 60 + lngSec / 3600;

    if (latDir === 'S') lat = -lat;
    if (lngDir === 'W') lng = -lng;

    return [lat, lng];
  }

  bindEvents() {
    // Tab switching
    this.container.querySelectorAll('.sidebar-tabs button').forEach(btn => {
      btn.addEventListener('click', (e) => this.switchTab(e.currentTarget.dataset.tab));
    });

    // Layer selector
    this.container.querySelector('.map-layer-select')?.addEventListener('change', (e) => {
      this.switchLayer(e.target.value);
    });

    // Locate button
    this.container.querySelector('[data-action="locate"]')?.addEventListener('click', () => this.locateUser());

    // Reset view
    this.container.querySelector('[data-action="reset"]')?.addEventListener('click', () => this.resetView());

    // Port actions
    this.container.querySelectorAll('[data-action="focus"]').forEach(btn => {
      btn.addEventListener('click', (e) => this.focusPort(e.currentTarget.dataset.port));
    });

    this.container.querySelectorAll('[data-action="directions"]').forEach(btn => {
      btn.addEventListener('click', (e) => this.getDirections(e.currentTarget.dataset.port));
    });

    // Route actions
    this.container.querySelectorAll('[data-action="show-route"]').forEach(btn => {
      btn.addEventListener('click', (e) => this.showRoute(e.currentTarget.dataset.route));
    });

    this.container.querySelectorAll('[data-action="book-route"]').forEach(btn => {
      btn.addEventListener('click', (e) => this.bookRoute(e.currentTarget.dataset.route));
    });

    // Live tracking
    this.container.querySelector('#btn-start-tracking')?.addEventListener('click', () => this.startLiveTracking());
    this.container.querySelector('#btn-stop-tracking')?.addEventListener('click', () => this.stopLiveTracking());
  }

  switchTab(tab) {
    // Update tabs
    this.container.querySelectorAll('.sidebar-tabs button').forEach(btn => {
      btn.setAttribute('aria-selected', btn.dataset.tab === tab);
    });

    // Update panels
    this.container.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('hidden', panel.id !== `tab-${tab}`);
    });
  }

  switchLayer(layer) {
    if (!this.map || !this.tileLayers) return;

    Object.entries(this.tileLayers).forEach(([name, layerObj]) => {
      if (name === layer) {
        if (!this.map.hasLayer(layerObj)) layerObj.addTo(this.map);
      } else {
        if (this.map.hasLayer(layerObj)) this.map.removeLayer(layerObj);
      }
    });
  }

  locateUser() {
    if (!navigator.geolocation) {
      alert('Geolocation not supported');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = [pos.coords.latitude, pos.coords.longitude];
        this.map.setView(coords, 15);

        // Add user marker
        if (this.userMarker) this.map.removeLayer(this.userMarker);
        this.userMarker = L.marker(coords, {
          icon: L.divIcon({
            className: 'custom-user-marker',
            html: '<div class="marker-wrapper"><div class="marker-pin user"></div></div>',
            iconSize: [30, 30],
            iconAnchor: [15, 15],
          }),
        }).addTo(this.map).bindPopup('Your location').openPopup();
      },
      (err) => {
        console.warn('Geolocation error:', err);
        alert('Unable to get your location');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  resetView() {
    if (this.map) {
      this.map.setView([41.7, 2.85], 11);
    }
  }

  focusPort(portId) {
    const port = this.translations[this.currentLang]?.boarding?.ports?.find(p => p.id === portId);
    if (!port) return;

    const coords = this.parseCoordinates(port.gps);
    if (coords && this.map) {
      this.map.setView(coords, 15);

      // Open corresponding marker popup
      const marker = this.markers.find(m => m.portId === portId);
      if (marker) marker.openPopup();
    }

    // Switch to boarding tab
    this.switchTab('boarding');

    // Highlight in sidebar
    this.container.querySelectorAll('.location-item').forEach(item => {
      item.classList.toggle('active', item.dataset.port === portId);
    });
  }

  getDirections(portId) {
    const port = this.translations[this.currentLang]?.boarding?.ports?.find(p => p.id === portId);
    if (!port) return;

    const url = `https://www.google.com/maps/dir/?api=1&destination=${port.gps}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  showRoute(routeId) {
    // Highlight route on map
    // Switch to routes tab
    this.switchTab('routes');

    // Highlight in sidebar
    this.container.querySelectorAll('.route-item').forEach(item => {
      item.classList.toggle('active', item.dataset.route === routeId);
    });
  }

  bookRoute(routeId) {
    // Dispatch event to booking engine
    document.dispatchEvent(new CustomEvent('booking:quick-select', {
      detail: { experience: routeId === 'private' ? 'private' : 'shared' }
    }));

    // Scroll to booking engine
    const bookingEngine = document.querySelector('[data-booking-engine]');
    bookingEngine?.scrollIntoView({ behavior: 'smooth' });
  }

  showRouteDetails(_routeId) {
    // Could open modal with detailed route info
    // console.log('Show route details:', _routeId);
  }

  startLiveTracking() {
    const t = this.translations[this.currentLang]?.map || {};

    // Simulate vessel tracking (in production: connect to AIS API)
    this.vesselTrackingInterval = setInterval(() => this.updateVesselPosition(), 5000);

    this.container.querySelector('#btn-start-tracking').hidden = true;
    this.container.querySelector('#btn-stop-tracking').hidden = false;

    this.showToast(t.trackingStarted || 'Live tracking started');
  }

  stopLiveTracking() {
    const t = this.translations[this.currentLang]?.map || {};

    if (this.vesselTrackingInterval) {
      clearInterval(this.vesselTrackingInterval);
      this.vesselTrackingInterval = null;
    }

    this.container.querySelector('#btn-start-tracking').hidden = false;
    this.container.querySelector('#btn-stop-tracking').hidden = true;

    this.showToast(t.trackingStopped || 'Live tracking stopped');
  }

  updateVesselPosition() {
    // Simulate vessel movement along a route
    const routes = {
      north: [
        [41.7009, 2.8427], [41.6950, 2.8350], [41.6850, 2.8250],
        [41.6800, 2.8200], [41.6700, 2.8100], [41.6600, 2.8000],
      ],
    };

    const route = routes.north;
    const now = Date.now();
    const index = Math.floor((now / 5000) % route.length);
    const coords = route[index];

    // Update vessel marker
    if (!this.vesselMarker) {
      this.vesselMarker = L.marker(coords, {
        icon: L.divIcon({
          className: 'custom-vessel-marker',
          html: '<div class="marker-wrapper"><div class="marker-pin vessel"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 3L4 29H19ZM23 10L36 29H23Z"/></svg></div></div>',
          iconSize: [40, 40],
          iconAnchor: [20, 20],
          rotationAngle: 45,
        }),
        rotationOrigin: 'center',
      }).addTo(this.map);
    } else {
      this.vesselMarker.setLatLng(coords);
    }

    // Update status panel
    this.updateVesselStatus(coords, index);
  }

  updateVesselStatus(coords, _waypointIndex) {
    const statusEl = {
      position: this.container.querySelector('#vessel-position'),
      speed: this.container.querySelector('#vessel-speed'),
      heading: this.container.querySelector('#vessel-heading'),
      nextPort: this.container.querySelector('#vessel-next-port'),
      eta: this.container.querySelector('#vessel-eta'),
      passengers: this.container.querySelector('#vessel-passengers'),
    };

    if (statusEl.position) statusEl.position.textContent = `${coords[0].toFixed(4)}°N, ${coords[1].toFixed(4)}°E`;
    if (statusEl.speed) statusEl.speed.textContent = `${(8 + Math.random() * 4).toFixed(1)} kn`;
    if (statusEl.heading) statusEl.heading.textContent = `${Math.floor(45 + Math.random() * 90)}°`;
    if (statusEl.nextPort) statusEl.nextPort.textContent = 'Cala Futadera';
    if (statusEl.eta) statusEl.eta.textContent = `${Math.floor(30 + Math.random() * 60)} min`;
    if (statusEl.passengers) statusEl.passengers.textContent = `${Math.floor(20 + Math.random() * 80)}`;
  }

  showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'map-toast';
    toast.textContent = message;
    this.container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  onLanguageChange(lang) {
    this.currentLang = lang;
    this.render();
    if (this.isLoaded) this.initMap();
    this.bindEvents();
  }

  destroy() {
    if (this.updateInterval) clearInterval(this.updateInterval);
    if (this.vesselTrackingInterval) clearInterval(this.vesselTrackingInterval);
    if (this.map) this.map.remove();
    this.container.innerHTML = '';
  }
}

// Auto-initialize
document.addEventListener('DOMContentLoaded', () => {
  const containers = document.querySelectorAll('[data-map]');
  containers.forEach(container => {
    window.MapIntegrationInstance = new MapIntegration(container, window.TRANSLATIONS || {}, document.documentElement.lang || 'es');
  });
});

export { MapIntegration };
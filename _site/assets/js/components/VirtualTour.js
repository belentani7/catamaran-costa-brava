/* ==========================================================================
   Catamaran Costa Brava — Virtual Tour Component
   360° panoramic views, hotspot navigation, deck exploration, VR mode
   ========================================================================== */

class VirtualTour {
  constructor(container, translations, currentLang) {
    this.container = container;
    this.translations = translations;
    this.currentLang = currentLang;
    this.viewer = null;
    this.currentScene = null;
    this.scenes = {};
    this.hotspots = [];
    this.isVRMode = false;
    this.autoRotate = true;
    this.autoRotateSpeed = 0.5;

    this.init();
  }

  async init() {
    if (!this.container) return;

    this.defineScenes();
    this.render();
    await this.loadViewerLibrary();
    this.initViewer();
    this.bindEvents();
  }

  defineScenes() {
    // Define all panoramic scenes for the catamaran
    this.scenes = {
      'bow-nets': {
        id: 'bow-nets',
        title: 'Bow Nets',
        titleES: 'Redes de Proa',
        description: 'Relax on the trampoline nets at the bow with stunning sea views',
        descriptionES: 'Relájate en las redes trampolín de proa con vistas al mar espectaculares',
        image: '/assets/img/tour/bow-nets.jpg',
        thumbnail: '/assets/img/tour/thumbs/bow-nets.jpg',
        yaw: 0,
        pitch: 0,
        fov: 90,
        hotspots: [
          { yaw: 0.5, pitch: 0.1, target: 'salon', label: 'Go to Salon', labelES: 'Ir al Salón' },
          { yaw: -0.8, pitch: -0.1, target: 'stern-deck', label: 'Go to Stern Deck', labelES: 'Ir a Popa' },
          { yaw: 0, pitch: -0.5, target: 'flybridge', label: 'Go to Flybridge', labelES: 'Ir al Flybridge' },
        ],
      },
      'salon': {
        id: 'salon',
        title: 'Main Salon',
        titleES: 'Salón Principal',
        description: 'Spacious indoor salon with panoramic windows and bar',
        descriptionES: 'Amplio salón interior con ventanales panorámicos y barra',
        image: '/assets/img/tour/salon.jpg',
        thumbnail: '/assets/img/tour/thumbs/salon.jpg',
        yaw: 0,
        pitch: 0,
        fov: 95,
        hotspots: [
          { yaw: -0.5, pitch: 0, target: 'bow-nets', label: 'Go to Bow Nets', labelES: 'Ir a Redes de Proa' },
          { yaw: 0.8, pitch: 0.1, target: 'galley', label: 'Go to Galley', labelES: 'Ir a Cocina' },
          { yaw: 0, pitch: 0.3, target: 'stern-deck', label: 'Go to Stern Deck', labelES: 'Ir a Popa' },
        ],
      },
      'galley': {
        id: 'galley',
        title: 'Galley & Bar',
        titleES: 'Cocina y Bar',
        description: 'Professional galley with premium bar and dining area',
        descriptionES: 'Cocina profesional con bar premium y zona de comedor',
        image: '/assets/img/tour/galley.jpg',
        thumbnail: '/assets/img/tour/thumbs/galley.jpg',
        yaw: 0,
        pitch: 0,
        fov: 100,
        hotspots: [
          { yaw: -0.8, pitch: 0, target: 'salon', label: 'Back to Salon', labelES: 'Volver al Salón' },
        ],
      },
      'stern-deck': {
        id: 'stern-deck',
        title: 'Stern Deck',
        titleES: 'Cubierta de Popa',
        description: 'Large aft deck with dining table, shade, and water access',
        descriptionES: 'Gran cubierta de popa con mesa de comedor, sombra y acceso al agua',
        image: '/assets/img/tour/stern-deck.jpg',
        thumbnail: '/assets/img/tour/thumbs/stern-deck.jpg',
        yaw: 0,
        pitch: 0,
        fov: 110,
        hotspots: [
          { yaw: 0, pitch: -0.2, target: 'salon', label: 'Go to Salon', labelES: 'Ir al Salón' },
          { yaw: -0.5, pitch: 0.2, target: 'slide', label: 'Go to Water Slide', labelES: 'Ir al Tobogán' },
          { yaw: 0.5, pitch: 0.1, target: 'swim-platform', label: 'Go to Swim Platform', labelES: 'Ir a Plataforma de Baño' },
        ],
      },
      'flybridge': {
        id: 'flybridge',
        title: 'Flybridge',
        titleES: 'Flybridge',
        description: 'Upper deck with helm station, sunbeds, and 360° views',
        descriptionES: 'Cubierta superior con puesto de gobierno, camas solares y vistas 360°',
        image: '/assets/img/tour/flybridge.jpg',
        thumbnail: '/assets/img/tour/thumbs/flybridge.jpg',
        yaw: 0,
        pitch: 0,
        fov: 120,
        hotspots: [
          { yaw: 0, pitch: 0.5, target: 'bow-nets', label: 'Down to Bow Nets', labelES: 'Bajar a Redes de Proa' },
        ],
      },
      'swim-platform': {
        id: 'swim-platform',
        title: 'Swim Platform',
        titleES: 'Plataforma de Baño',
        description: 'Hydraulic swim platform with ladder and shower',
        descriptionES: 'Plataforma de baño hidráulica con escalera y ducha',
        image: '/assets/img/tour/swim-platform.jpg',
        thumbnail: '/assets/img/tour/thumbs/swim-platform.jpg',
        yaw: 0,
        pitch: 0,
        fov: 90,
        hotspots: [
          { yaw: -0.5, pitch: -0.1, target: 'stern-deck', label: 'Back to Stern Deck', labelES: 'Volver a Cubierta de Popa' },
        ],
      },
      'slide': {
        id: 'slide',
        title: 'Water Slide',
        titleES: 'Tobogán de Agua',
        description: 'Inflatable water slide from top deck to sea',
        descriptionES: 'Tobogán hinchable de cubierta superior al mar',
        image: '/assets/img/tour/slide.jpg',
        thumbnail: '/assets/img/tour/thumbs/slide.jpg',
        yaw: 0,
        pitch: 0,
        fov: 100,
        hotspots: [
          { yaw: 0.5, pitch: -0.1, target: 'stern-deck', label: 'Back to Stern Deck', labelES: 'Volver a Cubierta de Popa' },
        ],
      },
      'master-cabin': {
        id: 'master-cabin',
        title: 'Master Cabin',
        titleES: 'Camarote Principal',
        description: 'Luxury master cabin with queen bed, ensuite bathroom, and sea view',
        descriptionES: 'Camarote principal de lujo con cama queen, baño privado y vista al mar',
        image: '/assets/img/tour/master-cabin.jpg',
        thumbnail: '/assets/img/tour/thumbs/master-cabin.jpg',
        yaw: 0,
        pitch: 0,
        fov: 95,
        hotspots: [
          { yaw: 0, pitch: 0.3, target: 'stern-deck', label: 'Exit to Deck', labelES: 'Salir a Cubierta' },
        ],
      },
      'vip-cabin': {
        id: 'vip-cabin',
        title: 'VIP Cabin',
        titleES: 'Camarote VIP',
        description: 'Exclusive VIP cabin with premium amenities',
        descriptionES: 'Camarote VIP exclusivo con amenidades premium',
        image: '/assets/img/tour/vip-cabin.jpg',
        thumbnail: '/assets/img/tour/thumbs/vip-cabin.jpg',
        yaw: 0,
        pitch: 0,
        fov: 95,
        hotspots: [
          { yaw: 0, pitch: 0.3, target: 'stern-deck', label: 'Exit to Deck', labelES: 'Salir a Cubierta' },
        ],
      },
    };
  }

  render() {
    const t = this.translations[this.currentLang]?.virtualTour || {};

    this.container.innerHTML = `
      <section class="virtual-tour" data-virtual-tour>
        <div class="tour-header">
          <h2 class="tour-title">${t.title || 'Virtual Tour'}</h2>
          <p class="tour-subtitle">${t.subtitle || 'Explore the catamaran in 360°'}</p>

          <div class="tour-controls">
            <button class="btn btn-sm btn-outline" id="btn-fullscreen" aria-label="${t.fullscreen || 'Fullscreen'}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>
            </button>
            <button class="btn btn-sm btn-outline" id="btn-vr" aria-label="${t.vrMode || 'VR Mode'}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M7 12h10M7 16h10"/></svg>
            </button>
            <button class="btn btn-sm btn-outline" id="btn-autotate" aria-label="${t.autoRotate || 'Auto-rotate'}" aria-pressed="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
            </button>
            <button class="btn btn-sm btn-outline" id="btn-gyro" aria-label="${t.gyroscope || 'Gyroscope'}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83"/></svg>
            </button>
          </div>
        </div>

        <div class="tour-viewer" id="tour-viewer" role="application" aria-label="${t.viewerAria || '360° panoramic viewer'}"></div>

        <div class="tour-ui">
          <div class="scene-info" id="scene-info">
            <h3 class="scene-title" id="scene-title">${t.selectScene || 'Select a location to begin'}</h3>
            <p class="scene-description" id="scene-description">${t.startExploring || 'Click on a thumbnail to start exploring'}</p>
          </div>

          <div class="scene-thumbnails" id="scene-thumbnails" role="list" aria-label="${t.locations || 'Locations'}">
            ${Object.entries(this.scenes).map(([id, scene]) => `
              <button class="scene-thumb ${id === this.currentScene ? 'active' : ''}" data-scene="${id}" role="listitem" aria-label="${this.currentLang === 'ES' ? scene.titleES : scene.title}">
                <img src="${scene.thumbnail}" alt="" loading="lazy">
                <span class="thumb-label">${this.currentLang === 'ES' ? scene.titleES : scene.title}</span>
              </button>
            `).join('')}
          </div>

          <div class="tour-minimap" id="tour-minimap" aria-label="${t.minimap || 'Tour map'}">
            <canvas id="minimap-canvas"></canvas>
            <div class="minimap-legend">
              <span class="legend-item current" data-scene="bow-nets"></span>
              <span class="legend-item" data-scene="salon"></span>
              <span class="legend-item" data-scene="galley"></span>
              <span class="legend-item" data-scene="stern-deck"></span>
              <span class="legend-item" data-scene="flybridge"></span>
              <span class="legend-item" data-scene="swim-platform"></span>
              <span class="legend-item" data-scene="slide"></span>
              <span class="legend-item" data-scene="master-cabin"></span>
              <span class="legend-item" data-scene="vip-cabin"></span>
            </div>
          </div>
        </div>

        <div class="tour-hotspot-tooltip" id="hotspot-tooltip" role="tooltip" hidden>
          <span class="tooltip-label"></span>
          <span class="tooltip-action">${t.clickToNavigate || 'Click to navigate'}</span>
        </div>

        <div class="tour-loading" id="tour-loading" hidden>
          <div class="spinner"></div>
          <p>${t.loading || 'Loading panoramic view...'}</p>
        </div>
      </section>
    `;
  }

  async loadViewerLibrary() {
    // Load Photo Sphere Viewer (PSV) - lightweight 360° viewer
    if (window.PhotoSphereViewer) return;

    return new Promise((resolve, reject) => {
      // Load CSS
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://cdn.jsdelivr.net/npm/photo-sphere-viewer@5.0.0/dist/photo-sphere-viewer.min.css';
      document.head.appendChild(link);

      // Load JS
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/photo-sphere-viewer@5.0.0/dist/photo-sphere-viewer.min.js';
      script.onload = () => resolve();
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  initViewer() {
    const viewerContainer = this.container.querySelector('#tour-viewer');
    if (!viewerContainer || !window.PhotoSphereViewer) return;

    const PSV = window.PhotoSphereViewer;

    this.viewer = new PSV.Viewer({
      container: viewerContainer,
      panorama: null,
      caption: '',
      navbar: false, // We use custom UI
      touchmoveTwoFingers: true,
      mousewheel: true,
      moveSpeed: 2,
      zoomSpeed: 50,
      defaultZoomLvl: 50,
      minFov: 30,
      maxFov: 120,
      fisheye: true,
      transition: {
        duration: 1500,
        easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
      },
      loadingImg: '/assets/img/tour/loading.svg',
      size: {
        width: '100%',
        height: '100%',
      },
      // VR support
      enableVr: true,
      // Gyroscope
      gyroscope: true,
      // Auto-rotate
      autorotate: {
        enabled: this.autoRotate,
        speed: this.autoRotateSpeed,
        pauseOnHover: true,
      },
    });

    // Load first scene
    const firstSceneId = Object.keys(this.scenes)[0];
    this.loadScene(firstSceneId);

    // Event listeners
    this.viewer.on('panorama-load-start', () => {
      this.container.querySelector('#tour-loading').hidden = false;
    });

    this.viewer.on('panorama-loaded', () => {
      this.container.querySelector('#tour-loading').hidden = true;
      this.updateMinimap();
    });

    this.viewer.on('position-updated', (data) => {
      this.updateHotspotVisibility(data.yaw, data.pitch);
    });

    this.viewer.on('click', (_e) => {
      // Hide tooltip on background click
      this.hideTooltip();
    });

    // Load thumbnails
    this.preloadThumbnails();
  }

  preloadThumbnails() {
    Object.values(this.scenes).forEach(scene => {
      const img = new Image();
      img.src = scene.thumbnail;
    });
  }

  loadScene(sceneId) {
    const scene = this.scenes[sceneId];
    if (!scene || !this.viewer) return;

    this.currentScene = sceneId;

    // Update viewer
    this.viewer.setPanorama(scene.image, {
      yaw: scene.yaw,
      pitch: scene.pitch,
      fov: scene.fov,
      transition: true,
    });

    // Update UI
    this.updateSceneInfo(scene);
    this.updateThumbnails();
    this.updateMinimap();
    this.loadHotspots(scene);
  }

  updateSceneInfo(scene) {
    const titleEl = this.container.querySelector('#scene-title');
    const descEl = this.container.querySelector('#scene-description');

    if (titleEl) titleEl.textContent = this.currentLang === 'ES' ? scene.titleES : scene.title;
    if (descEl) descEl.textContent = this.currentLang === 'ES' ? scene.descriptionES : scene.description;

    // Update scene title in viewer
    if (this.viewer) {
      this.viewer.setCaption(this.currentLang === 'ES' ? scene.titleES : scene.title);
    }
  }

  updateThumbnails() {
    this.container.querySelectorAll('.scene-thumb').forEach(thumb => {
      thumb.classList.toggle('active', thumb.dataset.scene === this.currentScene);
    });
  }

  updateMinimap() {
    const canvas = this.container.querySelector('#minimap-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const size = 200;
    canvas.width = size;
    canvas.height = size;

    // Clear
    ctx.clearRect(0, 0, size, size);

    // Draw connections between scenes
    const scenePositions = {
      'bow-nets': { x: 0.5, y: 0.15 },
      'salon': { x: 0.5, y: 0.35 },
      'galley': { x: 0.7, y: 0.35 },
      'stern-deck': { x: 0.5, y: 0.55 },
      'flybridge': { x: 0.5, y: 0.05 },
      'swim-platform': { x: 0.35, y: 0.65 },
      'slide': { x: 0.65, y: 0.65 },
      'master-cabin': { x: 0.3, y: 0.55 },
      'vip-cabin': { x: 0.7, y: 0.55 },
    };

    // Draw connections
    const connections = [
      ['bow-nets', 'salon'],
      ['bow-nets', 'stern-deck'],
      ['bow-nets', 'flybridge'],
      ['salon', 'galley'],
      ['salon', 'stern-deck'],
      ['stern-deck', 'swim-platform'],
      ['stern-deck', 'slide'],
      ['stern-deck', 'master-cabin'],
      ['stern-deck', 'vip-cabin'],
    ];

    ctx.strokeStyle = 'rgba(16, 116, 144, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);

    connections.forEach(([from, to]) => {
      const p1 = scenePositions[from];
      const p2 = scenePositions[to];
      if (p1 && p2) {
        ctx.beginPath();
        ctx.moveTo(p1.x * size, p1.y * size);
        ctx.lineTo(p2.x * size, p2.y * size);
        ctx.stroke();
      }
    });

    // Draw scene nodes
    Object.entries(scenePositions).forEach(([id, pos]) => {
      const isCurrent = id === this.currentScene;

      ctx.beginPath();
      ctx.arc(pos.x * size, pos.y * size, isCurrent ? 10 : 8, 0, Math.PI * 2);
      ctx.fillStyle = isCurrent ? '#0E7490' : '#fff';
      ctx.fill();
      ctx.strokeStyle = isCurrent ? '#0E7490' : '#0E7490';
      ctx.lineWidth = isCurrent ? 3 : 2;
      ctx.stroke();

      // Label
      ctx.fillStyle = '#0E7490';
      ctx.font = '10px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(id.substring(0, 3).toUpperCase(), pos.x * size, pos.y * size + 20);
    });
  }

  loadHotspots(scene) {
    // Remove existing hotspots
    if (this.viewer) {
      this.viewer.removeAllHotspots();
    }

    // Add new hotspots
    scene.hotspots.forEach((hotspot, index) => {
      this.viewer.addHotspot({
        id: `hotspot-${index}`,
        yaw: hotspot.yaw,
        pitch: hotspot.pitch,
        radius: 0.05,
        distance: 1.5,
        tooltip: this.currentLang === 'ES' ? hotspot.labelES : hotspot.label,
        data: { target: hotspot.target },
        style: {
          background: 'rgba(14, 116, 144, 0.9)',
          color: '#fff',
          padding: '8px 12px',
          borderRadius: '4px',
          fontSize: '14px',
          fontWeight: '500',
          whiteSpace: 'nowrap',
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
        },
        onClick: (hotspot) => this.navigateToScene(hotspot.data.target),
      });
    });
  }

  navigateToScene(targetSceneId) {
    if (this.scenes[targetSceneId]) {
      this.loadScene(targetSceneId);
    }
  }

  // ========== EVENT BINDING ==========

  bindEvents() {
    // Thumbnail navigation
    this.container.querySelectorAll('.scene-thumb').forEach(thumb => {
      thumb.addEventListener('click', (e) => {
        this.loadScene(e.currentTarget.dataset.scene);
      });
    });

    // Control buttons
    this.container.querySelector('#btn-fullscreen')?.addEventListener('click', () => this.toggleFullscreen());
    this.container.querySelector('#btn-vr')?.addEventListener('click', () => this.toggleVR());
    this.container.querySelector('#btn-autotate')?.addEventListener('click', (e) => this.toggleAutoRotate(e.currentTarget));
    this.container.querySelector('#btn-gyro')?.addEventListener('click', () => this.toggleGyro());

    // Minimap navigation
    this.container.querySelectorAll('.minimap-legend .legend-item').forEach(item => {
      item.addEventListener('click', () => this.loadScene(item.dataset.scene));
    });

    // Keyboard navigation
    this.container.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.exitFullscreen();
      if (e.key === 'ArrowLeft') this.navigateAdjacent(-1);
      if (e.key === 'ArrowRight') this.navigateAdjacent(1);
    });
  }

  toggleFullscreen() {
    const viewerContainer = this.container.querySelector('#tour-viewer');
    if (!viewerContainer) return;

    if (!document.fullscreenElement) {
      viewerContainer.requestFullscreen().catch(console.warn);
    } else {
      document.exitFullscreen();
    }
  }

  exitFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    }
  }

  toggleVR() {
    if (this.viewer) {
      this.viewer.toggleVr();
    }
  }

  toggleAutoRotate(btn) {
    this.autoRotate = !this.autoRotate;
    if (this.viewer) {
      this.viewer.setAutorotate(this.autoRotate);
    }
    btn.setAttribute('aria-pressed', this.autoRotate);
    btn.classList.toggle('active', this.autoRotate);
  }

  toggleGyro() {
    if (this.viewer) {
      this.viewer.toggleGyroscope();
    }
  }

  navigateAdjacent(direction) {
    const sceneIds = Object.keys(this.scenes);
    const currentIndex = sceneIds.indexOf(this.currentScene);
    const newIndex = (currentIndex + direction + sceneIds.length) % sceneIds.length;
    this.loadScene(sceneIds[newIndex]);
  }

  hideTooltip() {
    const tooltip = this.container.querySelector('#hotspot-tooltip');
    if (tooltip) tooltip.hidden = true;
  }

  onLanguageChange(lang) {
    this.currentLang = lang;
    this.render();
    if (this.viewer) {
      this.initViewer();
    }
    this.bindEvents();
  }

  destroy() {
    if (this.viewer) {
      this.viewer.destroy();
      this.viewer = null;
    }
    this.container.innerHTML = '';
  }
}

// Auto-initialize
document.addEventListener('DOMContentLoaded', () => {
  const containers = document.querySelectorAll('[data-virtual-tour]');
  containers.forEach(container => {
    window.VirtualTourInstance = new VirtualTour(container, window.TRANSLATIONS || {}, document.documentElement.lang || 'es');
  });
});

export { VirtualTour };
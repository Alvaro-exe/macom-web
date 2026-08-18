/* ==========================================================================
   MACOM - Main Application Orchestrator & Tactical C2 Controller
   ========================================================================== */

import { TacCommsAudioEngine } from './audioEngine.js';
import { MacomStorage } from './storage.js';
import { PilotRosterManager } from './pilots.js';
import { DocumentManager } from './documents.js';
import { ATCConsoleManager } from './atc.js';

class MacomApp {
  constructor() {
    this.audioEngine = new TacCommsAudioEngine();
    this.storage = new MacomStorage();
    this.rosterManager = null;
    this.docManager = null;
    this.atcManager = null;

    this.activeTab = 'radios';
    this.callsign = "HALCÓN-01";
  }

  async init() {
    // 1. Initialize Subsystems
    this.docManager = new DocumentManager(this.storage);
    this.rosterManager = new PilotRosterManager(this.storage, (pilot) => {
      this.switchTab('docs');
      this.docManager.openCreateModalForPilot(pilot);
    });

    this.atcManager = new ATCConsoleManager(this.storage, this.audioEngine, (freq) => {
      this.switchTab('radios');
      const targetCard = Array.from(document.querySelectorAll('.freq-card')).find(c => c.dataset.freq === freq);
      if (targetCard) targetCard.click();
    });

    // 2. Setup UI Elements & Navigation
    this.setupNavigation();
    this.setupClock();
    this.setupRadarCanvas();
    this.setupRadioUI();

    // 3. Render Initial Data
    this.rosterManager.renderRoster();
    this.docManager.renderDocsList();

    const firstDoc = this.storage.getDocuments()[0];
    if (firstDoc) {
      this.docManager.renderDocViewer(firstDoc);
    }
  }

  setupNavigation() {
    const navButtons = document.querySelectorAll('.nav-btn');
    navButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const targetTab = btn.dataset.tab;
        this.switchTab(targetTab);
      });
    });
  }

  switchTab(tabId) {
    this.activeTab = tabId;

    // Update Nav Buttons State
    document.querySelectorAll('.nav-btn').forEach(btn => {
      if (btn.dataset.tab === tabId) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // Update Tab Content Panes
    document.querySelectorAll('.tab-pane').forEach(pane => {
      if (pane.id === `tab-${tabId}`) {
        pane.classList.add('active');
      } else {
        pane.classList.remove('active');
      }
    });

    if (tabId === 'pilots') {
      this.rosterManager.renderRoster();
    } else if (tabId === 'docs') {
      this.docManager.renderDocsList();
    } else if (tabId === 'atc') {
      this.atcManager.renderFlightStrips();
    }
  }

  setupClock() {
    const zuluClockEl = document.getElementById('zulu-clock');
    const updateTime = () => {
      const now = new Date();
      const hours = String(now.getUTCHours()).padStart(2, '0');
      const mins = String(now.getUTCMinutes()).padStart(2, '0');
      const secs = String(now.getUTCSeconds()).padStart(2, '0');
      if (zuluClockEl) {
        zuluClockEl.textContent = `${hours}:${mins}:${secs} ZULU`;
      }
    };
    updateTime();
    setInterval(updateTime, 1000);
  }

  setupRadarCanvas() {
    const canvas = document.getElementById('radar-bg');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width = canvas.width = window.innerWidth;
    let height = canvas.height = window.innerHeight;

    window.addEventListener('resize', () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    let angle = 0;
    const targets = [
      { x: 0.3, y: 0.4, label: "TGT-104 (EF2000)" },
      { x: 0.7, y: 0.25, label: "TGT-209 (F18)" },
      { x: 0.55, y: 0.7, label: "TGT-088 (A400M)" }
    ];

    const drawRadar = () => {
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const radius = Math.min(width, height) * 0.45;

      // Radar Concentric Circles
      ctx.strokeStyle = 'rgba(0, 230, 153, 0.12)';
      ctx.lineWidth = 1;
      for (let r = 0.2; r <= 1; r += 0.2) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius * r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Radar Crosshairs
      ctx.beginPath();
      ctx.moveTo(cx - radius, cy);
      ctx.lineTo(cx + radius, cy);
      ctx.moveTo(cx, cy - radius);
      ctx.lineTo(cx, cy + radius);
      ctx.stroke();

      // Radar Sweep Line
      angle += 0.015;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, angle, angle + 0.15);
      ctx.lineTo(cx, cy);
      ctx.fillStyle = 'rgba(0, 230, 153, 0.08)';
      ctx.fill();

      // Targets
      targets.forEach(tgt => {
        const tx = width * tgt.x;
        const ty = height * tgt.y;

        ctx.fillStyle = '#00e699';
        ctx.beginPath();
        ctx.arc(tx, ty, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '10px "JetBrains Mono"';
        ctx.fillStyle = 'rgba(0, 230, 153, 0.7)';
        ctx.fillText(tgt.label, tx + 8, ty + 3);
      });

      requestAnimationFrame(drawRadar);
    };

    drawRadar();
  }

  setupRadioUI() {
    const btnPtt = document.getElementById('btn-ptt');
    const btnMute = document.getElementById('btn-toggle-mute');
    const btnDeafen = document.getElementById('btn-toggle-deafen');
    const btnLeave = document.getElementById('btn-leave-radio');
    const vfdFreqValue = document.getElementById('vfd-freq-val');
    const vfdBandTag = document.getElementById('vfd-band-tag');
    const radioStatusLed = document.getElementById('radio-status-led');
    const volumeSlider = document.getElementById('volume-slider');

    // Audio Engine Callbacks
    this.audioEngine.onStatusChange = () => {
      if (radioStatusLed) {
        radioStatusLed.className = 'status-led';
        if (!this.audioEngine.isConnected) {
          radioStatusLed.classList.remove('online');
        } else if (this.audioEngine.isTransmitting) {
          radioStatusLed.classList.add('tx');
        } else if (this.audioEngine.isDeafened) {
          radioStatusLed.classList.add('deafened');
        } else {
          radioStatusLed.classList.add('online');
        }
      }

      if (btnMute) {
        if (this.audioEngine.isMuted) btnMute.classList.add('active-mute');
        else btnMute.classList.remove('active-mute');
      }

      if (btnDeafen) {
        if (this.audioEngine.isDeafened) btnDeafen.classList.add('active-deafen');
        else btnDeafen.classList.remove('active-deafen');
      }

      if (btnLeave) {
        if (!this.audioEngine.isConnected) {
          btnLeave.textContent = "🔌 CONECTAR";
          btnLeave.classList.add('btn-amber');
        } else {
          btnLeave.textContent = "🚪 IRSE DE LA RADIO";
          btnLeave.classList.remove('btn-amber');
        }
      }
    };

    // Initialize Audio Engine on first user interaction
    const initAudioOnClick = async () => {
      await this.audioEngine.init();
      window.removeEventListener('click', initAudioOnClick);
    };
    window.addEventListener('click', initAudioOnClick);

    // Frequency Cards Preset Selector
    const freqCards = document.querySelectorAll('.freq-card');
    freqCards.forEach(card => {
      card.addEventListener('click', () => {
        freqCards.forEach(c => c.classList.remove('active'));
        card.classList.add('active');

        const freq = card.dataset.freq;
        const name = card.dataset.name;

        if (vfdFreqValue) vfdFreqValue.textContent = freq;
        if (vfdBandTag) vfdBandTag.textContent = name;

        this.audioEngine.setFrequency(freq);
      });
    });

    // PTT Press and Release Events
    if (btnPtt) {
      btnPtt.addEventListener('mousedown', async () => {
        await this.audioEngine.init();
        this.audioEngine.startTransmission(this.callsign);
        btnPtt.classList.add('transmitting');
      });

      window.addEventListener('mouseup', () => {
        if (this.audioEngine.isTransmitting) {
          this.audioEngine.stopTransmission(this.callsign);
          btnPtt.classList.remove('transmitting');
        }
      });
    }

    // Keybind for PTT (Spacebar hold)
    window.addEventListener('keydown', async (e) => {
      if (e.code === 'Space' && !e.repeat && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        await this.audioEngine.init();
        this.audioEngine.startTransmission(this.callsign);
        if (btnPtt) btnPtt.classList.add('transmitting');
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        if (this.audioEngine.isTransmitting) {
          this.audioEngine.stopTransmission(this.callsign);
          if (btnPtt) btnPtt.classList.remove('transmitting');
        }
      }
    });

    // Mute Toggle
    if (btnMute) {
      btnMute.addEventListener('click', async () => {
        await this.audioEngine.init();
        this.audioEngine.toggleMute();
      });
    }

    // Deafen Toggle
    if (btnDeafen) {
      btnDeafen.addEventListener('click', async () => {
        await this.audioEngine.init();
        this.audioEngine.toggleDeafen();
      });
    }

    // Leave / Reconnect Radio
    if (btnLeave) {
      btnLeave.addEventListener('click', () => {
        if (this.audioEngine.isConnected) {
          this.audioEngine.leaveRadio();
        } else {
          this.audioEngine.reconnectRadio();
        }
      });
    }

    // Volume Slider
    if (volumeSlider) {
      volumeSlider.addEventListener('input', (e) => {
        this.audioEngine.setVolume(parseFloat(e.target.value));
      });
    }

    // Setup Visualizer Canvas
    this.setupVisualizerCanvas();
  }

  setupVisualizerCanvas() {
    const canvas = document.getElementById('audio-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const draw = () => {
      requestAnimationFrame(draw);

      const width = canvas.width = canvas.clientWidth;
      const height = canvas.height = canvas.clientHeight;

      ctx.clearRect(0, 0, width, height);

      if (!this.audioEngine.analyser || !this.audioEngine.isConnected) {
        ctx.strokeStyle = 'rgba(56, 75, 108, 0.3)';
        ctx.beginPath();
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.stroke();
        return;
      }

      const bufferLength = this.audioEngine.analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      this.audioEngine.analyser.getByteFrequencyData(dataArray);

      const barWidth = (width / bufferLength) * 2.5;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * height;

        const isTx = this.audioEngine.isTransmitting;
        ctx.fillStyle = isTx ? `rgba(255, 51, 68, ${0.4 + dataArray[i]/255})` : `rgba(0, 230, 153, ${0.3 + dataArray[i]/255})`;
        ctx.fillRect(x, height - barHeight, barWidth, barHeight);

        x += barWidth + 1;
      }
    };

    draw();
  }
}

// Start App when DOM ready
document.addEventListener('DOMContentLoaded', () => {
  const app = new MacomApp();
  app.init();
});

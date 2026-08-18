/* ==========================================================================
   MACOM - Air Traffic Control (ATC) Console Component
   ========================================================================== */

export class ATCConsoleManager {
  constructor(storage, audioEngine, onSwitchFrequency) {
    this.storage = storage;
    this.audioEngine = audioEngine;
    this.onSwitchFrequency = onSwitchFrequency;

    this.isUnlocked = false;
    this.passwordRequired = "ATC2026";

    this.atcContainerEl = document.getElementById('atc-workspace-container');
    this.stripsListEl = document.getElementById('flight-strips-list');
    this.alarmOverlayEl = document.getElementById('scramble-alarm-overlay');

    this.setupEventListeners();
  }

  setupEventListeners() {
    // Password Unlock Form
    const formUnlock = document.getElementById('form-atc-login');
    if (formUnlock) {
      formUnlock.addEventListener('submit', (e) => {
        e.preventDefault();
        const inputPass = document.getElementById('atc-password-input').value;
        this.verifyPassword(inputPass);
      });
    }

    // Trigger Emergency Alarm Button
    const btnAlarm = document.getElementById('btn-atc-alarm');
    if (btnAlarm) {
      btnAlarm.addEventListener('click', () => {
        if (!this.isUnlocked) {
          alert("Debes identificarte con la contraseña de ATC para accionar la alarma.");
          return;
        }
        if (confirm("⚠️ ¿ACTIVAR ALERTA DE SCRAMBLE E INTERCEPCIÓN EN EL SECTOR ALARMA?")) {
          this.audioEngine.triggerATCAlarm("¡ALERTA DE SCRAMBLE E INTERCEPCIÓN EN PROCESO!");
        }
      });
    }

    // Close Emergency Alarm Overlay
    const btnCloseAlarm = document.getElementById('btn-close-alarm-overlay');
    if (btnCloseAlarm) {
      btnCloseAlarm.addEventListener('click', () => {
        if (this.alarmOverlayEl) {
          this.alarmOverlayEl.classList.remove('active');
        }
      });
    }

    // Audio Engine Alarm Received Callback
    this.audioEngine.onAlarmTriggered = (msg) => {
      this.showAlarmOverlay(msg);
    };

    // New Flight Strip Button
    const btnNewStrip = document.getElementById('btn-add-flight-strip');
    if (btnNewStrip) {
      btnNewStrip.addEventListener('click', () => this.handleCreateStrip());
    }
  }

  verifyPassword(pass) {
    if (pass === this.passwordRequired) {
      this.isUnlocked = true;
      const statusBadge = document.getElementById('atc-lock-badge');
      if (statusBadge) {
        statusBadge.textContent = "🔓 OPERADOR ATC AUTENTICADO";
        statusBadge.className = "atc-lock-badge unlocked";
      }

      // Hide login overlay / enable UI
      const loginModal = document.getElementById('atc-login-box');
      if (loginModal) loginModal.style.display = 'none';

      const mainPanel = document.getElementById('atc-controls-content');
      if (mainPanel) mainPanel.style.opacity = '1';

      this.renderFlightStrips();
    } else {
      alert("❌ Contraseña incorrecta. Acceso restringido a personal de Control de Tráfico Aéreo (ATC).");
    }
  }

  renderFlightStrips() {
    if (!this.stripsListEl) return;

    const strips = this.storage.getFlightStrips();
    this.stripsListEl.innerHTML = '';

    if (strips.length === 0) {
      this.stripsListEl.innerHTML = `
        <div style="text-align: center; padding: 2rem; color: var(--text-dim); font-family: var(--font-mono);">
          No hay tiras de vuelo activas. Presiona "+ CREAR TIRA DE VUELO" para registrar una aeronave.
        </div>
      `;
      return;
    }

    strips.forEach(strip => {
      const card = document.createElement('div');
      const statusClass = strip.status === 'EN TIERRA' ? 'status-tierra' :
                          strip.status === 'DESPEGANDO' ? 'status-despegando' :
                          strip.status === 'EN MISIÓN' ? 'status-mision' : 'status-aterrizando';

      card.className = `flight-strip-card ${statusClass}`;
      card.innerHTML = `
        <div class="strip-callsign-box">
          <span class="strip-callsign">${strip.callsign || 'N/A'}</span>
          <span class="strip-pilot-name">${strip.pilotName || 'Piloto'}</span>
        </div>

        <div class="strip-info-box">
          <span class="strip-label">AERONAVE / ESCUADRÓN</span>
          <span style="color: #fff; font-weight: bold;">${strip.aeronave}</span>
          <span style="color: var(--text-dim);">${strip.squadron || 'Escuadrón'}</span>
        </div>

        <div class="strip-info-box">
          <span class="strip-label">PISTA & ALTITUD</span>
          <span style="color: var(--color-secondary);">${strip.pista || 'Pista 27R'}</span>
          <span style="color: var(--color-amber);">${strip.altitud || 'FL100'}</span>
        </div>

        <div class="strip-info-box">
          <span class="strip-label">ESTADO DE VUELO</span>
          <select class="strip-select-status" ${!this.isUnlocked ? 'disabled' : ''}>
            <option value="EN TIERRA" ${strip.status === 'EN TIERRA' ? 'selected' : ''}>EN TIERRA</option>
            <option value="DESPEGANDO" ${strip.status === 'DESPEGANDO' ? 'selected' : ''}>DESPEGANDO</option>
            <option value="EN MISIÓN" ${strip.status === 'EN MISIÓN' ? 'selected' : ''}>EN MISIÓN</option>
            <option value="ATERRIZANDO" ${strip.status === 'ATERRIZANDO' ? 'selected' : ''}>ATERRIZANDO</option>
          </select>
        </div>

        <div style="display: flex; gap: 0.4rem; justify-content: flex-end;">
          <button class="btn-tactical btn-radio-atc-tune" style="font-size: 0.75rem; padding: 0.3rem 0.5rem;" title="Sintonizar Radio">
            📻 RADIO
          </button>
          <button class="btn-tactical btn-danger btn-strip-delete" style="font-size: 0.75rem; padding: 0.3rem 0.5rem;" ${!this.isUnlocked ? 'disabled' : ''}>
            🗑️
          </button>
        </div>
      `;

      // Status change listener
      const selectStatus = card.querySelector('.strip-select-status');
      selectStatus.addEventListener('change', (e) => {
        this.storage.updateFlightStripStatus(strip.id, e.target.value);
        this.renderFlightStrips();
      });

      // Quick Radio Tune listener
      const btnTune = card.querySelector('.btn-radio-atc-tune');
      btnTune.addEventListener('click', () => {
        if (this.onSwitchFrequency) {
          this.onSwitchFrequency(strip.frecuencia || '225--380MHz');
        }
      });

      // Delete Strip listener
      const btnDel = card.querySelector('.btn-strip-delete');
      btnDel.addEventListener('click', () => {
        if (confirm(`¿Eliminar tira de vuelo de ${strip.callsign}?`)) {
          this.storage.deleteFlightStrip(strip.id);
          this.renderFlightStrips();
        }
      });

      this.stripsListEl.appendChild(card);
    });
  }

  handleCreateStrip() {
    if (!this.isUnlocked) {
      alert("Solo el personal autorizado de ATC con contraseña puede gestionar tiras de vuelo.");
      return;
    }

    const callsign = prompt("Indicativo del vuelo / Callsign (ej. HALCÓN-01):", "HALCÓN-01");
    if (!callsign) return;

    const aeronave = prompt("Modelo de Aeronave:", "EF-2000 Eurofighter Typhoon");
    const pista = prompt("Pista asignada (ej. Pista 27R):", "Pista 27R");
    const altitud = prompt("Altitud / Nivel de vuelo (ej. FL150):", "FL150 (15.000 ft)");

    this.storage.addFlightStrip({
      callsign,
      pilotName: "Piloto Asignado",
      aeronave: aeronave || "Caza Táctico",
      squadron: "Escuadrón 141",
      pista: pista || "Pista 27R",
      altitud: altitud || "FL100",
      status: "EN MISIÓN",
      frecuencia: "225--380MHz"
    });

    this.renderFlightStrips();
  }

  showAlarmOverlay(message) {
    if (!this.alarmOverlayEl) return;
    const msgEl = document.getElementById('scramble-alarm-msg');
    if (msgEl) msgEl.textContent = message;
    this.alarmOverlayEl.classList.add('active');
  }
}

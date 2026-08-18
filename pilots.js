/* ==========================================================================
   MACOM - Pilot Roster & Personnel Manager Component
   ========================================================================== */

export class PilotRosterManager {
  constructor(storage, onSelectPilotForDoc) {
    this.storage = storage;
    this.onSelectPilotForDoc = onSelectPilotForDoc;
    this.selectedPilotId = null;

    this.rosterGridEl = document.getElementById('pilots-grid');
    this.addPilotModalEl = document.getElementById('modal-add-pilot');
    this.pilotDetailModalEl = document.getElementById('modal-pilot-detail');
    
    this.setupEventListeners();
  }

  setupEventListeners() {
    // Open Add Pilot Modal
    const btnOpenAdd = document.getElementById('btn-open-add-pilot');
    if (btnOpenAdd) {
      btnOpenAdd.addEventListener('click', () => this.openAddModal());
    }

    // Close Add Pilot Modal
    const btnCloseAdd = document.getElementById('btn-close-add-pilot');
    if (btnCloseAdd) {
      btnCloseAdd.addEventListener('click', () => this.closeAddModal());
    }

    // Submit Add Pilot Form
    const formAddPilot = document.getElementById('form-add-pilot');
    if (formAddPilot) {
      formAddPilot.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleAddPilotSubmit(formAddPilot);
      });
    }

    // Close Detail Modal
    const btnCloseDetail = document.getElementById('btn-close-pilot-detail');
    if (btnCloseDetail) {
      btnCloseDetail.addEventListener('click', () => this.closeDetailModal());
    }
  }

  renderRoster() {
    if (!this.rosterGridEl) return;

    const pilots = this.storage.getPilots();
    this.rosterGridEl.innerHTML = '';

    if (pilots.length === 0) {
      this.rosterGridEl.innerHTML = `
        <div class="form-group full-width" style="text-align: center; padding: 3rem; color: var(--text-dim);">
          <p style="font-family: var(--font-mono); font-size: 1.1rem;">No hay pilotos registrados en el sistema.</p>
          <p style="font-size: 0.9rem; margin-top: 0.5rem;">Presiona "AÑADIR PILOTO" para registrar personal de vuelo.</p>
        </div>
      `;
      return;
    }

    pilots.forEach(pilot => {
      const card = document.createElement('div');
      card.className = 'pilot-card';
      card.dataset.id = pilot.id;

      const docs = this.storage.getDocumentsByPilot(pilot.id);

      card.innerHTML = `
        <div class="pilot-card-top">
          <div class="pilot-avatar" style="border-color: ${pilot.avatarColor || '#00e699'}; color: ${pilot.avatarColor || '#00e699'};">
            ${pilot.name ? pilot.name.substring(0, 2).toUpperCase() : 'PL'}
          </div>
          <div class="pilot-info-primary">
            <h4>${pilot.rank} ${pilot.name}</h4>
            <div class="pilot-callsign">"${pilot.nickname || pilot.indicativo}"</div>
          </div>
        </div>

        <div class="pilot-details-grid">
          <div class="detail-item">
            <span class="detail-lbl">INDICATIVO</span>
            <span class="detail-val">${pilot.indicativo || pilot.nickname}</span>
          </div>
          <div class="detail-item">
            <span class="detail-lbl">ESTADO</span>
            <span class="detail-val" style="color: ${pilot.status === 'EN SERVICIO' ? 'var(--color-primary)' : pilot.status === 'EN MISIÓN' ? 'var(--color-amber)' : 'var(--text-dim)'}">${pilot.status}</span>
          </div>
          <div class="detail-item">
            <span class="detail-lbl">ESCUADRÓN</span>
            <span class="detail-val">${pilot.squadron || 'N/A'}</span>
          </div>
          <div class="detail-item">
            <span class="detail-lbl">DOCUMENTOS</span>
            <span class="detail-val">${docs.length} Informes</span>
          </div>
        </div>

        <div class="pilot-card-actions">
          <button class="btn-tactical btn-add-doc-for-pilot" style="flex:1; font-size: 0.8rem; padding: 0.4rem 0.6rem;">
            📄 AÑADIR DOCUMENTO
          </button>
          <button class="btn-tactical btn-secondary btn-view-pilot" style="font-size: 0.8rem; padding: 0.4rem 0.6rem;">
            🔍 VER
          </button>
        </div>
      `;

      // Click event for Add Document
      const btnAddDoc = card.querySelector('.btn-add-doc-for-pilot');
      btnAddDoc.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.onSelectPilotForDoc) {
          this.onSelectPilotForDoc(pilot);
        }
      });

      // Click event for Detail
      const btnView = card.querySelector('.btn-view-pilot');
      btnView.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openDetailModal(pilot);
      });

      card.addEventListener('click', () => {
        this.openDetailModal(pilot);
      });

      this.rosterGridEl.appendChild(card);
    });
  }

  openAddModal() {
    if (this.addPilotModalEl) {
      this.addPilotModalEl.classList.add('active');
    }
  }

  closeAddModal() {
    if (this.addPilotModalEl) {
      this.addPilotModalEl.classList.remove('active');
    }
  }

  handleAddPilotSubmit(form) {
    const formData = new FormData(form);
    const pilotData = {
      name: formData.get('pilot-name'),
      nickname: formData.get('pilot-nickname'),
      rank: formData.get('pilot-rank'),
      indicativo: formData.get('pilot-indicativo'),
      squadron: formData.get('pilot-squadron'),
      wing: formData.get('pilot-wing'),
      status: formData.get('pilot-status') || 'EN SERVICIO',
      avatarColor: formData.get('pilot-color') || '#00e699'
    };

    if (!pilotData.name || !pilotData.rank) {
      alert("Por favor rellena el nombre y el rango del piloto.");
      return;
    }

    this.storage.addPilot(pilotData);
    form.reset();
    this.closeAddModal();
    this.renderRoster();
  }

  openDetailModal(pilot) {
    this.selectedPilotId = pilot.id;
    const bodyEl = document.getElementById('pilot-detail-body');
    const docs = this.storage.getDocumentsByPilot(pilot.id);

    if (bodyEl) {
      bodyEl.innerHTML = `
        <div style="display: flex; gap: 1.5rem; align-items: center; background: rgba(8, 12, 20, 0.6); padding: 1rem; border-radius: 6px; border: 1px solid var(--border-color); margin-bottom: 1.5rem;">
          <div class="pilot-avatar" style="width: 64px; height: 64px; font-size: 1.8rem; border-color: ${pilot.avatarColor}">
            ${pilot.name.substring(0, 2).toUpperCase()}
          </div>
          <div>
            <h3 style="font-family: var(--font-display); font-size: 1.4rem; color: var(--color-primary);">${pilot.rank} ${pilot.name}</h3>
            <p style="font-family: var(--font-mono); color: var(--color-amber); font-weight: bold;">Indicativo: ${pilot.indicativo || pilot.nickname}</p>
            <p style="font-size: 0.85rem; color: var(--text-dim);">${pilot.wing} | ${pilot.squadron}</p>
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
          <h4 style="font-family: var(--font-display); color: var(--color-secondary);">DOCUMENTS REGISTRADOS (${docs.length})</h4>
          <button class="btn-tactical btn-add-doc-modal-inner" style="font-size: 0.8rem;">+ AÑADIR DOCUMENTO</button>
        </div>

        <div style="display: flex; flex-direction: column; gap: 0.75rem;">
          ${docs.length === 0 ? '<p style="color: var(--text-dim); font-size: 0.9rem;">Este piloto aún no tiene documentos asignados.</p>' : ''}
          ${docs.map(doc => `
            <div style="background: rgba(15,23,42,0.8); border: 1px solid rgba(56,75,108,0.4); border-radius: 6px; padding: 0.75rem 1rem; display: flex; justify-content: space-between; align-items: center;">
              <div>
                <div style="font-family: var(--font-display); font-weight: bold; color: var(--color-primary);">${doc.title || doc.type}</div>
                <div style="font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-dim);">${new Date(doc.date).toLocaleString('es-ES')}</div>
              </div>
              <span class="badge-count" style="background: var(--color-secondary); color: #000;">${doc.type}</span>
            </div>
          `).join('')}
        </div>
      `;

      const btnAddFromModal = bodyEl.querySelector('.btn-add-doc-modal-inner');
      if (btnAddFromModal) {
        btnAddFromModal.addEventListener('click', () => {
          this.closeDetailModal();
          if (this.onSelectPilotForDoc) {
            this.onSelectPilotForDoc(pilot);
          }
        });
      }
    }

    if (this.pilotDetailModalEl) {
      this.pilotDetailModalEl.classList.add('active');
    }
  }

  closeDetailModal() {
    if (this.pilotDetailModalEl) {
      this.pilotDetailModalEl.classList.remove('active');
    }
  }
}

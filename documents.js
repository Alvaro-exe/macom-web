/* ==========================================================================
   MACOM - Document Manager & Official Report Generator (PDF + Print)
   ========================================================================== */

import { AIRCRAFT_PRESETS } from './storage.js';

export class DocumentManager {
  constructor(storage) {
    this.storage = storage;
    this.currentDoc = null;
    this.selectedPilotForNewDoc = null;

    this.docsListEl = document.getElementById('docs-list');
    this.docViewerEl = document.getElementById('doc-paper-container');
    this.modalCreateDocEl = document.getElementById('modal-create-doc');
    this.formCreateDocEl = document.getElementById('form-create-doc');

    this.setupEventListeners();
  }

  setupEventListeners() {
    // Document Type Selector Change in Modal
    const selectDocType = document.getElementById('doc-type-select');
    if (selectDocType) {
      selectDocType.addEventListener('change', (e) => {
        this.renderFormFieldsForType(e.target.value);
      });
    }

    // Modal Close
    const btnClose = document.getElementById('btn-close-create-doc');
    if (btnClose) {
      btnClose.addEventListener('click', () => this.closeCreateModal());
    }

    // Submit New Document Form
    if (this.formCreateDocEl) {
      this.formCreateDocEl.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleCreateDocSubmit();
      });
    }

    // PDF Download Button
    const btnDownloadPdf = document.getElementById('btn-download-pdf');
    if (btnDownloadPdf) {
      btnDownloadPdf.addEventListener('click', () => this.downloadAsPdf());
    }

    // Print Document Button
    const btnPrintDoc = document.getElementById('btn-print-doc');
    if (btnPrintDoc) {
      btnPrintDoc.addEventListener('click', () => this.printDocument());
    }
  }

  openCreateModalForPilot(pilot) {
    this.selectedPilotForNewDoc = pilot;
    const modalTitle = document.getElementById('modal-doc-pilot-title');
    if (modalTitle) {
      modalTitle.textContent = `AÑADIR DOCUMENTO A: ${pilot.rank} ${pilot.name} (${pilot.indicativo || pilot.nickname})`;
    }

    // Pre-fill pilot select or type
    const selectDocType = document.getElementById('doc-type-select');
    if (selectDocType) {
      selectDocType.value = 'SALIDA';
      this.renderFormFieldsForType('SALIDA');
    }

    if (this.modalCreateDocEl) {
      this.modalCreateDocEl.classList.add('active');
    }
  }

  closeCreateModal() {
    if (this.modalCreateDocEl) {
      this.modalCreateDocEl.classList.remove('active');
    }
  }

  renderFormFieldsForType(type) {
    const container = document.getElementById('dynamic-doc-fields');
    if (!container) return;

    const pilot = this.selectedPilotForNewDoc || {
      name: '',
      rank: '',
      indicativo: '',
      squadron: '',
      wing: ''
    };

    const currentZuluTime = new Date().toISOString().substring(11, 16) + ' ZULU';

    const aircraftOptionsHtml = AIRCRAFT_PRESETS.map(ac => `<option value="${ac}">${ac}</option>`).join('');

    let fieldsHtml = '';

    // Standard Pilot Auto-filled Fields (1 to 6)
    const baseHeaderHtml = `
      <div class="form-group">
        <label>1. Nombre / Apodo</label>
        <input type="text" name="f_1_nombre" class="form-control" value="${pilot.name} ${pilot.nickname ? '("' + pilot.nickname + '")' : ''}" required>
      </div>
      <div class="form-group">
        <label>2. Rango</label>
        <input type="text" name="f_2_rango" class="form-control" value="${pilot.rank}" required>
      </div>
      <div class="form-group">
        <label>3. Indicativo (Callsign)</label>
        <input type="text" name="f_3_indicativo" class="form-control" value="${pilot.indicativo || pilot.nickname}" required>
      </div>
      <div class="form-group">
        <label>4. Escuadrón</label>
        <input type="text" name="f_4_escuadron" class="form-control" value="${pilot.squadron || ''}" required>
      </div>
      <div class="form-group">
        <label>5. Ala</label>
        <input type="text" name="f_5_ala" class="form-control" value="${pilot.wing || ''}" required>
      </div>
      <div class="form-group">
        <label>6. Aeronave</label>
        <select name="f_6_aeronave" class="form-control" required>
          ${aircraftOptionsHtml}
        </select>
      </div>
    `;

    if (type === 'SALIDA') {
      fieldsHtml = baseHeaderHtml + `
        <div class="form-group">
          <label>7. Puerta / Hangar</label>
          <input type="text" name="f_7_puerta" class="form-control" value="Puerta Hangar H-02" required>
        </div>
        <div class="form-group">
          <label>8. Armamento cargado</label>
          <input type="text" name="f_8_armamento_cargado" class="form-control" value="4x IRIS-T, 4x METEOR, Cañón BK-27" required>
        </div>
        <div class="form-group">
          <label>9. Combustible cargado</label>
          <input type="text" name="f_9_combustible_cargado" class="form-control" value="7.800 Litros JP-8" required>
        </div>
        <div class="form-group">
          <label>10. Hora de salida</label>
          <input type="text" name="f_10_hora_salida" class="form-control" value="${currentZuluTime}" required>
        </div>
        <div class="form-group full-width">
          <label>11. Motivo de salida</label>
          <textarea name="f_11_motivo_salida" class="form-control" required>Patrulla de Cobertura Aérea Táctica (CAP) y Scramble de Entrenamiento Sector Alfa.</textarea>
        </div>
        <div class="form-group">
          <label>12. Mando al cargo</label>
          <input type="text" name="f_12_mando_cargo" class="form-control" value="Gral. de Brigada MACOM" required>
        </div>
        <div class="form-group">
          <label>13. ATC</label>
          <input type="text" name="f_13_atc" class="form-control" value="Torrejón TWR 118.300 MHz" required>
        </div>
      `;
    } else if (type === 'LLEGADA') {
      fieldsHtml = baseHeaderHtml + `
        <div class="form-group">
          <label>7. Armamento restante</label>
          <input type="text" name="f_7_armamento_restante" class="form-control" value="4x IRIS-T, 4x METEOR, Cañón 100%" required>
        </div>
        <div class="form-group">
          <label>8. Combustible restante</label>
          <input type="text" name="f_8_combustible_restante" class="form-control" value="1.450 Litros" required>
        </div>
        <div class="form-group">
          <label>9. Hora de llegada</label>
          <input type="text" name="f_9_hora_llegada" class="form-control" value="${currentZuluTime}" required>
        </div>
        <div class="form-group full-width">
          <label>10. Incidencias</label>
          <textarea name="f_10_incidencias" class="form-control" required>Sin novedades durante la misión. Sistemas de a bordo y radar operando al 100%.</textarea>
        </div>
        <div class="form-group">
          <label>11. Mando al cargo</label>
          <input type="text" name="f_11_mando_cargo" class="form-control" value="Gral. de Brigada MACOM" required>
        </div>
        <div class="form-group">
          <label>12. ATC</label>
          <input type="text" name="f_12_atc" class="form-control" value="Torrejón TWR 118.300 MHz" required>
        </div>
      `;
    } else if (type === 'ARMAS') {
      fieldsHtml = baseHeaderHtml + `
        <div class="form-group">
          <label>7. Armamento cargado</label>
          <input type="text" name="f_7_armamento_cargado" class="form-control" value="4x IRIS-T, 4x METEOR" required>
        </div>
        <div class="form-group">
          <label>8. Armamento usado</label>
          <input type="text" name="f_8_armamento_usado" class="form-control" value="2x IRIS-T, 150 proyectiles 27mm" required>
        </div>
        <div class="form-group">
          <label>9. Nº Enemigos derribados</label>
          <input type="number" name="f_9_enemigos_derribados" class="form-control" value="1" min="0" required>
        </div>
        <div class="form-group">
          <label>10. Modelos derribados</label>
          <input type="text" name="f_10_modelos_derribados" class="form-control" value="Caza Hostil Desconocido" required>
        </div>
        <div class="form-group">
          <label>11. Eyecciones enemigas confirmadas</label>
          <input type="text" name="f_11_eyecciones_confirmadas" class="form-control" value="1 Confirmada por AWACS" required>
        </div>
        <div class="form-group">
          <label>12. Daños provocados</label>
          <input type="text" name="f_12_danos_provocados" class="form-control" value="Destrucción total de objetivo hostil" required>
        </div>
        <div class="form-group">
          <label>13. Daños recibidos</label>
          <input type="text" name="f_13_danos_recibidos" class="form-control" value="Ninguno / 0%" required>
        </div>
        <div class="form-group">
          <label>14. Mando al cargo</label>
          <input type="text" name="f_14_mando_cargo" class="form-control" value="Gral. de Brigada MACOM" required>
        </div>
        <div class="form-group">
          <label>15. ATC</label>
          <input type="text" name="f_15_atc" class="form-control" value="Torrejón Control" required>
        </div>
        <div class="form-group">
          <label>16. Marco operativo</label>
          <input type="text" name="f_16_marco_operativo" class="form-control" value="Operación Defensa Espacio Aéreo Sector Sur" required>
        </div>
      `;
    } else if (type === 'SINIESTRALIDAD') {
      fieldsHtml = baseHeaderHtml + `
        <div class="form-group">
          <label>7. Tipo de incidente</label>
          <input type="text" name="f_7_tipo_incidente" class="form-control" value="Fallo Técnico de Planta Motora nº2" required>
        </div>
        <div class="form-group">
          <label>8. Eyección confirmada</label>
          <select name="f_8_eyeccion" class="form-control" required>
            <option value="NO">NO</option>
            <option value="SÍ">SÍ</option>
          </select>
        </div>
        <div class="form-group">
          <label>9. Aterrizaje de emergencia</label>
          <select name="f_9_aterrizaje_emergencia" class="form-control" required>
            <option value="SÍ">SÍ</option>
            <option value="NO">NO</option>
          </select>
        </div>
        <div class="form-group">
          <label>10. Daños de la aeronave</label>
          <input type="text" name="f_10_danos_aeronave" class="form-control" value="Fallo mecánico en turbina / Estructura intacta" required>
        </div>
        <div class="form-group full-width">
          <label>11. Motivo del accidente</label>
          <input type="text" name="f_11_motivo_accidente" class="form-control" value="Ingestión de ave durante maniobra de aproximación" required>
        </div>
        <div class="form-group full-width">
          <label>12. Exposición de hechos</label>
          <textarea name="f_12_exposicion_hechos" class="form-control" required>Durante el descenso a 3.000 pies se percibió vibración anormal en motor izquierdo seguida de alarma de fuego. Se declaró Mayday y se realizó aterrizaje de emergencia exitoso.</textarea>
        </div>
        <div class="form-group full-width">
          <label>13. Observaciones</label>
          <textarea name="f_13_observaciones" class="form-control" required>Aeronave asegurada por equipo de bomberos de base. Piloto ileso.</textarea>
        </div>
        <div class="form-group">
          <label>14. Mando al cargo</label>
          <input type="text" name="f_14_mando_cargo" class="form-control" value="Gral. de Brigada MACOM" required>
        </div>
        <div class="form-group">
          <label>15. ATC</label>
          <input type="text" name="f_15_atc" class="form-control" value="Torrejón TWR 118.300 MHz" required>
        </div>
        <div class="form-group">
          <label>16. Marco operativo</label>
          <input type="text" name="f_16_marco_operativo" class="form-control" value="Entrenamiento Intercepción BVR" required>
        </div>
      `;
    }

    container.innerHTML = fieldsHtml;
  }

  handleCreateDocSubmit() {
    if (!this.selectedPilotForNewDoc) {
      alert("Debes seleccionar un piloto para asociar el documento.");
      return;
    }

    const form = this.formCreateDocEl;
    const formData = new FormData(form);
    const type = formData.get('doc-type-select') || 'SALIDA';

    let fields = [];
    let title = '';

    if (type === 'SALIDA') {
      title = `Informe de Salida - ${formData.get('f_6_aeronave')}`;
      fields = [
        { num: '1', label: 'Nombre / Apodo', value: formData.get('f_1_nombre') },
        { num: '2', label: 'Rango', value: formData.get('f_2_rango') },
        { num: '3', label: 'Indicativo', value: formData.get('f_3_indicativo') },
        { num: '4', label: 'Escuadrón', value: formData.get('f_4_escuadron') },
        { num: '5', label: 'Ala', value: formData.get('f_5_ala') },
        { num: '6', label: 'Aeronave', value: formData.get('f_6_aeronave') },
        { num: '7', label: 'Puerta', value: formData.get('f_7_puerta') },
        { num: '8', label: 'Armamento cargado', value: formData.get('f_8_armamento_cargado') },
        { num: '9', label: 'Combustible cargado', value: formData.get('f_9_combustible_cargado') },
        { num: '10', label: 'Hora de salida', value: formData.get('f_10_hora_salida') },
        { num: '11', label: 'Motivo de salida', value: formData.get('f_11_motivo_salida'), fullRow: true },
        { num: '12', label: 'Mando al cargo', value: formData.get('f_12_mando_cargo') },
        { num: '13', label: 'ATC', value: formData.get('f_13_atc') }
      ];
    } else if (type === 'LLEGADA') {
      title = `Informe de Vuelo (Llegada) - ${formData.get('f_6_aeronave')}`;
      fields = [
        { num: '1', label: 'Nombre / Apodo', value: formData.get('f_1_nombre') },
        { num: '2', label: 'Rango', value: formData.get('f_2_rango') },
        { num: '3', label: 'Indicativo', value: formData.get('f_3_indicativo') },
        { num: '4', label: 'Escuadrón', value: formData.get('f_4_escuadron') },
        { num: '5', label: 'Ala', value: formData.get('f_5_ala') },
        { num: '6', label: 'Aeronave', value: formData.get('f_6_aeronave') },
        { num: '7', label: 'Armamento restante', value: formData.get('f_7_armamento_restante') },
        { num: '8', label: 'Combustible restante', value: formData.get('f_8_combustible_restante') },
        { num: '9', label: 'Hora de llegada', value: formData.get('f_9_hora_llegada') },
        { num: '10', label: 'Incidencias', value: formData.get('f_10_incidencias'), fullRow: true },
        { num: '11', label: 'Mando al cargo', value: formData.get('f_11_mando_cargo') },
        { num: '12', label: 'ATC', value: formData.get('f_12_atc') }
      ];
    } else if (type === 'ARMAS') {
      title = `Informe de Uso de Armas - ${formData.get('f_6_aeronave')}`;
      fields = [
        { num: '1', label: 'Nombre / Apodo', value: formData.get('f_1_nombre') },
        { num: '2', label: 'Rango', value: formData.get('f_2_rango') },
        { num: '3', label: 'Indicativo', value: formData.get('f_3_indicativo') },
        { num: '4', label: 'Escuadrón', value: formData.get('f_4_escuadron') },
        { num: '5', label: 'Ala', value: formData.get('f_5_ala') },
        { num: '6', label: 'Aeronave', value: formData.get('f_6_aeronave') },
        { num: '7', label: 'Armamento cargado', value: formData.get('f_7_armamento_cargado') },
        { num: '8', label: 'Armamento usado', value: formData.get('f_8_armamento_usado') },
        { num: '9', label: 'Número Enemigos derribados', value: formData.get('f_9_enemigos_derribados') },
        { num: '10', label: 'Modelos derribados', value: formData.get('f_10_modelos_derribados') },
        { num: '11', label: 'Eyecciones enemigas confirmadas', value: formData.get('f_11_eyecciones_confirmadas') },
        { num: '12', label: 'Daños provocados', value: formData.get('f_12_danos_provocados') },
        { num: '13', label: 'Daños recibidos', value: formData.get('f_13_danos_recibidos') },
        { num: '14', label: 'Mando al cargo', value: formData.get('f_14_mando_cargo') },
        { num: '15', label: 'ATC', value: formData.get('f_15_atc') },
        { num: '16', label: 'Marco operativo', value: formData.get('f_16_marco_operativo') }
      ];
    } else if (type === 'SINIESTRALIDAD') {
      title = `Informe de Siniestralidad - ${formData.get('f_6_aeronave')}`;
      fields = [
        { num: '1', label: 'Nombre / Apodo', value: formData.get('f_1_nombre') },
        { num: '2', label: 'Rango', value: formData.get('f_2_rango') },
        { num: '3', label: 'Indicativo', value: formData.get('f_3_indicativo') },
        { num: '4', label: 'Escuadrón', value: formData.get('f_4_escuadron') },
        { num: '5', label: 'Ala', value: formData.get('f_5_ala') },
        { num: '6', label: 'Aeronave', value: formData.get('f_6_aeronave') },
        { num: '7', label: 'Tipo de incidente', value: formData.get('f_7_tipo_incidente') },
        { num: '8', label: 'Eyección confirmada', value: formData.get('f_8_eyeccion') },
        { num: '9', label: 'Aterrizaje de emergencia', value: formData.get('f_9_aterrizaje_emergencia') },
        { num: '10', label: 'Daños de la aeronave', value: formData.get('f_10_danos_aeronave') },
        { num: '11', label: 'Motivo del accidente', value: formData.get('f_11_motivo_accidente'), fullRow: true },
        { num: '12', label: 'Exposición de hechos', value: formData.get('f_12_exposicion_hechos'), fullRow: true },
        { num: '13', label: 'Observaciones', value: formData.get('f_13_observaciones'), fullRow: true },
        { num: '14', label: 'Mando al cargo', value: formData.get('f_14_mando_cargo') },
        { num: '15', label: 'ATC', value: formData.get('f_15_atc') },
        { num: '16', label: 'Marco operativo', value: formData.get('f_16_marco_operativo') }
      ];
    }

    const newDoc = this.storage.addDocument({
      type,
      title,
      pilotId: this.selectedPilotForNewDoc.id,
      fields
    });

    this.closeCreateModal();
    this.renderDocsList();
    this.renderDocViewer(newDoc);
  }

  renderDocsList() {
    if (!this.docsListEl) return;

    const docs = this.storage.getDocuments();
    this.docsListEl.innerHTML = '';

    if (docs.length === 0) {
      this.docsListEl.innerHTML = `<p style="color: var(--text-dim); font-size: 0.85rem; padding: 1rem;">No hay documentos registrados.</p>`;
      return;
    }

    docs.forEach(doc => {
      const item = document.createElement('div');
      item.className = `doc-item-card ${this.currentDoc && this.currentDoc.id === doc.id ? 'active' : ''}`;
      
      item.innerHTML = `
        <div class="doc-item-title">${doc.title || ('Informe de ' + doc.type)}</div>
        <div class="doc-item-meta">
          <span>${doc.fields ? doc.fields[0].value : 'Piloto'}</span>
          <span>${new Date(doc.date).toLocaleDateString('es-ES')}</span>
        </div>
      `;

      item.addEventListener('click', () => {
        this.renderDocViewer(doc);
        this.renderDocsList();
      });

      this.docsListEl.appendChild(item);
    });
  }

  renderDocViewer(doc) {
    this.currentDoc = doc;
    if (!this.docViewerEl) return;

    const typeBannerName = doc.type === 'SALIDA' ? 'INFORME DE SALIDA OPERATIVA' :
                           doc.type === 'LLEGADA' ? 'INFORME DE VUELO (LLEGADA Y DEBRIEFING)' :
                           doc.type === 'ARMAS' ? 'INFORME DE EMPLEO Y USO DE ARMAMENTO' :
                           'INFORME TÁCTICO DE SINIESTRALIDAD E INCIDENTE';

    let fieldsGridHtml = '';

    if (doc.fields && Array.isArray(doc.fields)) {
      fieldsGridHtml = doc.fields.map(f => `
        <div class="paper-field-item ${f.fullRow ? 'full-row' : ''}">
          <span class="paper-field-num">${f.num}. ${f.label}</span>
          <span class="paper-field-value">${f.value || 'N/A'}</span>
        </div>
      `).join('');
    } else {
      // Fallback for older mock format
      fieldsGridHtml = `
        <div class="paper-field-item"><span class="paper-field-num">1. Nombre</span><span class="paper-field-value">${doc.pilotName || 'Carlos García'}</span></div>
        <div class="paper-field-item"><span class="paper-field-num">2. Rango</span><span class="paper-field-value">${doc.rank || 'Capitán'}</span></div>
        <div class="paper-field-item"><span class="paper-field-num">3. Indicativo</span><span class="paper-field-value">${doc.indicativo || 'HALCÓN-01'}</span></div>
        <div class="paper-field-item"><span class="paper-field-num">4. Escuadrón</span><span class="paper-field-value">${doc.squadron || 'Escuadrón 141'}</span></div>
        <div class="paper-field-item"><span class="paper-field-num">5. Ala</span><span class="paper-field-value">${doc.wing || 'Ala 14'}</span></div>
        <div class="paper-field-item"><span class="paper-field-num">6. Aeronave</span><span class="paper-field-value">${doc.aeronave || 'EF-2000 Eurofighter'}</span></div>
        <div class="paper-field-item"><span class="paper-field-num">7. Puerta/Armamento</span><span class="paper-field-value">${doc.puerta || doc.armamentoCargado || 'Hangar H-04'}</span></div>
        <div class="paper-field-item"><span class="paper-field-num">8. Combustible</span><span class="paper-field-value">${doc.combustibleCargado || '7.500 Litros'}</span></div>
        <div class="paper-field-item"><span class="paper-field-num">9. Hora</span><span class="paper-field-value">${doc.horaSalida || '08:00 ZULU'}</span></div>
        <div class="paper-field-item full-row"><span class="paper-field-num">10. Motivo/Detalles</span><span class="paper-field-value">${doc.motivoSalida || 'Misión Táctica'}</span></div>
        <div class="paper-field-item"><span class="paper-field-num">11. Mando</span><span class="paper-field-value">${doc.mandoAlCargo || 'MACOM C2'}</span></div>
        <div class="paper-field-item"><span class="paper-field-num">12. ATC</span><span class="paper-field-value">${doc.atc || 'Torrejón TWR'}</span></div>
      `;
    }

    this.docViewerEl.innerHTML = `
      <div class="doc-paper" id="doc-paper-printable">
        <div class="paper-header">
          <div class="paper-emblem">
            <div class="paper-macom-seal">
              EJÉRCITO<br>DEL AIRE
            </div>
            <div class="paper-title-box">
              <h3>MANDO AÉREO DE COMBATE (MACOM)</h3>
              <p>ESTADO MAYOR - CENTRO DE OPERACIONES AÉREAS (AOC)</p>
            </div>
          </div>
          <div class="paper-classification">RESERVADO / SECT-01</div>
        </div>

        <div class="paper-doc-type-banner">
          ${typeBannerName}
        </div>

        <div class="paper-fields-grid">
          ${fieldsGridHtml}
        </div>

        <div class="paper-footer">
          <div class="paper-stamp-box">
            <div class="paper-stamp-text">SELLO OFICIAL REGISTRO MACOM</div>
            <div style="font-family: 'JetBrains Mono'; font-size: 0.65rem; color: #64748b; margin-top: 0.2rem;">REF: ${doc.id.toUpperCase()}</div>
          </div>
          <div class="paper-signature-line">
            Firma del Mando al Cargo / Autoridad
          </div>
        </div>
      </div>
    `;
  }

  downloadAsPdf() {
    if (!this.currentDoc) {
      alert("Selecciona un documento para descargar.");
      return;
    }

    const element = document.getElementById('doc-paper-printable');
    if (!element) return;

    // Use html2pdf.js options
    const opt = {
      margin:       [0.4, 0.4, 0.4, 0.4],
      filename:     `MACOM_${this.currentDoc.type}_${this.currentDoc.id}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true },
      jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
    };

    if (window.html2pdf) {
      window.html2pdf().set(opt).from(element).save();
    } else {
      window.print();
    }
  }

  printDocument() {
    window.print();
  }
}

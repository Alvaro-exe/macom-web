/* ==========================================================================
   MACOM - Database Storage Layer (LocalStorage & Catalog Presets)
   ========================================================================== */

export const AIRCRAFT_PRESETS = [
  "EF-2000 Eurofighter Typhoon (C.16)",
  "C.15 / CE.15 F-18 Hornet",
  "A400M Atlas (T.23)",
  "C-101 Aviojet (E.25)",
  "F-5M Freedom Fighter (AE.9)",
  "Airbus A330 MRTT (TK.24)",
  "NH90 Caiman (HT.29)",
  "MQ-9 Predator B (NR.05)",
  "Super Tucano (A-29)"
];

export const RANKS_PRESETS = [
  "General de Brigada",
  "Coronel",
  "Teniente Coronel",
  "Comandante",
  "Capitán",
  "Teniente",
  "Alférez"
];

export const SQUADRON_PRESETS = [
  "Escuadrón 141",
  "Escuadrón 111",
  "Escuadrón 121",
  "Escuadrón 151",
  "Escuadrón 351",
  "Escuadrón 481"
];

export const WINGS_PRESETS = [
  "Ala 14 (Base Aérea de Albacete)",
  "Ala 11 (Base Aérea de Morón)",
  "Ala 12 (Base Aérea de Torrejón)",
  "Ala 15 (Base Aérea de Zaragoza)",
  "Ala 35 (Base Aérea de Getafe)",
  "Ala 48 (Base Aérea de Cuatro Vientos)"
];

// Clean empty database - pilots and documents created by user!
const INITIAL_PILOTS = [];
const INITIAL_DOCUMENTS = [];

const INITIAL_FLIGHT_STRIPS = [
  {
    id: "fs_01",
    callsign: "HALCÓN-01",
    pilotName: "Capt. Carlos García",
    aeronave: "EF-2000 Eurofighter",
    squadron: "Escuadrón 141",
    pista: "Pista 27R",
    altitud: "FL180 (18.000 ft)",
    status: "EN MISIÓN",
    frecuencia: "225--380MHz"
  }
];

export class MacomStorage {
  constructor() {
    this.initStorage();
  }

  initStorage() {
    if (!localStorage.getItem('macom_pilots_initialized_v2')) {
      localStorage.setItem('macom_pilots', JSON.stringify(INITIAL_PILOTS));
      localStorage.setItem('macom_docs', JSON.stringify(INITIAL_DOCUMENTS));
      localStorage.setItem('macom_flight_strips', JSON.stringify(INITIAL_FLIGHT_STRIPS));
      localStorage.setItem('macom_pilots_initialized_v2', 'true');
    }
  }

  // PILOTS CRUD
  getPilots() {
    try {
      return JSON.parse(localStorage.getItem('macom_pilots')) || [];
    } catch {
      return [];
    }
  }

  getPilotById(id) {
    const pilots = this.getPilots();
    return pilots.find(p => p.id === id);
  }

  addPilot(pilotData) {
    const pilots = this.getPilots();
    const newPilot = {
      id: "p_" + Date.now(),
      name: pilotData.name,
      nickname: pilotData.nickname || pilotData.name,
      rank: pilotData.rank || "Teniente",
      indicativo: pilotData.indicativo || (pilotData.nickname + "-01"),
      squadron: pilotData.squadron || SQUADRON_PRESETS[0],
      wing: pilotData.wing || WINGS_PRESETS[0],
      status: pilotData.status || "EN SERVICIO",
      avatarColor: pilotData.avatarColor || "#00e699",
      createdAt: new Date().toISOString()
    };
    pilots.unshift(newPilot);
    localStorage.setItem('macom_pilots', JSON.stringify(pilots));

    // Also auto-create a Flight Strip for ATC
    this.addFlightStrip({
      callsign: newPilot.indicativo,
      pilotName: `${newPilot.rank} ${newPilot.name}`,
      aeronave: "EF-2000 Eurofighter",
      squadron: newPilot.squadron,
      pista: "Pista 27R",
      altitud: "En Tierra (0 ft)",
      status: "EN TIERRA",
      frecuencia: "225--380MHz"
    });

    return newPilot;
  }

  deletePilot(id) {
    let pilots = this.getPilots();
    pilots = pilots.filter(p => p.id !== id);
    localStorage.setItem('macom_pilots', JSON.stringify(pilots));
  }

  // DOCUMENTS CRUD
  getDocuments() {
    try {
      return JSON.parse(localStorage.getItem('macom_docs')) || [];
    } catch {
      return [];
    }
  }

  getDocumentsByPilot(pilotId) {
    const docs = this.getDocuments();
    return docs.filter(d => d.pilotId === pilotId);
  }

  addDocument(docData) {
    const docs = this.getDocuments();
    const newDoc = {
      id: "doc_" + Date.now(),
      date: new Date().toISOString(),
      ...docData
    };
    docs.unshift(newDoc);
    localStorage.setItem('macom_docs', JSON.stringify(docs));
    return newDoc;
  }

  deleteDocument(id) {
    let docs = this.getDocuments();
    docs = docs.filter(d => d.id !== id);
    localStorage.setItem('macom_docs', JSON.stringify(docs));
  }

  // ATC FLIGHT STRIPS CRUD
  getFlightStrips() {
    try {
      return JSON.parse(localStorage.getItem('macom_flight_strips')) || [];
    } catch {
      return INITIAL_FLIGHT_STRIPS;
    }
  }

  addFlightStrip(stripData) {
    const strips = this.getFlightStrips();
    const newStrip = {
      id: "fs_" + Date.now(),
      ...stripData
    };
    strips.unshift(newStrip);
    localStorage.setItem('macom_flight_strips', JSON.stringify(strips));
    return newStrip;
  }

  updateFlightStripStatus(id, newStatus) {
    const strips = this.getFlightStrips();
    const strip = strips.find(s => s.id === id);
    if (strip) {
      strip.status = newStatus;
      localStorage.setItem('macom_flight_strips', JSON.stringify(strips));
    }
  }

  deleteFlightStrip(id) {
    let strips = this.getFlightStrips();
    strips = strips.filter(s => s.id !== id);
    localStorage.setItem('macom_flight_strips', JSON.stringify(strips));
  }
}

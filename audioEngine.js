/* ==========================================================================
   MACOM - Tac-Comms Web Audio Processing & Voice Radio Engine
   ========================================================================== */

export class TacCommsAudioEngine {
  constructor() {
    this.audioCtx = null;
    this.micStream = null;
    this.micSource = null;
    this.bandpassLow = null;
    this.bandpassHigh = null;
    this.distortionNode = null;
    this.staticNoiseNode = null;
    this.staticGain = null;
    this.masterGain = null;
    this.analyser = null;

    // Communication States
    this.activeFreq = "225--380MHz";
    this.isTransmitting = false;
    this.isMuted = false;
    this.isDeafened = false;
    this.isConnected = true;
    this.masterVolume = 0.8;
    this.squelchLevel = 0.3;

    // Inter-tab / Peer Broadcast Channel
    this.broadcastChannel = null;
    this.mediaRecorder = null;
    
    // Callbacks
    this.onStatusChange = null;
    this.onUserSpeaking = null;
    this.onAlarmTriggered = null;
  }

  // Initialize Web Audio Context
  async init() {
    if (this.audioCtx) return;

    const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
    this.audioCtx = new AudioCtxClass();

    // Create Master Analyser Node (For VU-Meter Visualizer)
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 256;

    // Master Output Gain
    this.masterGain = this.audioCtx.createGain();
    this.masterGain.gain.value = this.masterVolume;
    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.audioCtx.destination);

    // Static Noise Generator Setup
    this.setupStaticNoise();

    // Setup Broadcast Channel for Tab-to-Tab communications
    this.setupBroadcast();

    this.isConnected = true;
    if (this.onStatusChange) this.onStatusChange();
  }

  // Setup Radio RF Static Noise Generator Buffer
  setupStaticNoise() {
    if (!this.audioCtx) return;

    const bufferSize = this.audioCtx.sampleRate * 2; // 2 seconds buffer
    const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1; // White noise
    }

    this.staticNoiseNode = this.audioCtx.createBufferSource();
    this.staticNoiseNode.buffer = buffer;
    this.staticNoiseNode.loop = true;

    // Filter static noise to sound like analog RF squelch hiss
    const noiseFilter = this.audioCtx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 1800;
    noiseFilter.Q.value = 1.5;

    this.staticGain = this.audioCtx.createGain();
    this.staticGain.gain.value = 0.02; // Soft background hiss when connected

    this.staticNoiseNode.connect(noiseFilter);
    noiseFilter.connect(this.staticGain);
    this.staticGain.connect(this.masterGain);

    this.staticNoiseNode.start();
  }

  // Setup Inter-Tab Communication BroadcastChannel
  setupBroadcast() {
    this.broadcastChannel = new BroadcastChannel('macom_radio_freqs');
    
    this.broadcastChannel.onmessage = async (event) => {
      const { type, freq, data, sender, callsign, message } = event.data;

      // Handle Emergency ATC Alarm Siren Event (Always triggers across channels)
      if (type === 'ATC_ALARM_TRIGGERED') {
        this.playScrambleSiren();
        if (this.onAlarmTriggered) this.onAlarmTriggered(message || "¡ALERTA SCRAMBLE ACTIVADA POR ATC!");
        return;
      }

      // Ignore messages if on a different frequency or deafened
      if (freq !== this.activeFreq || this.isDeafened || !this.isConnected) return;

      if (type === 'AUDIO_CHUNK') {
        this.playRemoteAudio(data);
        if (this.onUserSpeaking) this.onUserSpeaking(callsign || sender, true);
      } else if (type === 'PTT_START') {
        this.playSquelchClick(true);
        if (this.onUserSpeaking) this.onUserSpeaking(callsign || sender, true);
      } else if (type === 'PTT_STOP') {
        this.playRogerBeep();
        if (this.onUserSpeaking) this.onUserSpeaking(callsign || sender, false);
      }
    };
  }

  // Broadcast Emergency Alarm Siren to All Clients
  triggerATCAlarm(message = "¡ALERTA SCRAMBLE MILITAR DECLARADA POR CONTROL ATC!") {
    this.playScrambleSiren();
    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage({
        type: 'ATC_ALARM_TRIGGERED',
        message
      });
    }
    if (this.onAlarmTriggered) this.onAlarmTriggered(message);
  }

  // Play Synthetic Military Scramble Siren Sound FX
  playScrambleSiren() {
    if (!this.audioCtx) return;

    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }

    const now = this.audioCtx.currentTime;
    const duration = 4.5; // 4.5 seconds siren

    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();

    osc.type = 'sawtooth';
    
    // Frequency sweep (600Hz <-> 1100Hz repeating siren)
    for (let t = 0; t < duration; t += 0.8) {
      osc.frequency.setValueAtTime(600, now + t);
      osc.frequency.linearRampToValueAtTime(1100, now + t + 0.4);
      osc.frequency.linearRampToValueAtTime(600, now + t + 0.8);
    }

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + duration);
  }

  // Play incoming audio chunk from another tab with Military Radio Filters applied
  async playRemoteAudio(arrayBuffer) {
    if (!this.audioCtx || this.isDeafened) return;
    try {
      const audioBuffer = await this.audioCtx.decodeAudioData(arrayBuffer);
      const source = this.audioCtx.createBufferSource();
      source.buffer = audioBuffer;

      // Apply Radio Filter Chain
      const { highpass, lowpass } = this.createRadioFilterChain();
      source.connect(highpass);
      lowpass.connect(this.masterGain);

      source.start();
    } catch (e) {
      console.warn("Audio decode error:", e);
    }
  }

  // Create Biquad Bandpass Filter (400Hz Highpass - 3200Hz Lowpass)
  createRadioFilterChain() {
    const highpass = this.audioCtx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 450;

    const lowpass = this.audioCtx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 3000;

    const overdrive = this.audioCtx.createWaveShaper();
    overdrive.curve = this.makeDistortionCurve(12);

    highpass.connect(lowpass);
    lowpass.connect(overdrive);

    return { highpass, lowpass: overdrive };
  }

  makeDistortionCurve(amount = 20) {
    const k = typeof amount === 'number' ? amount : 50;
    const n_samples = 44100;
    const curve = new Float32Array(n_samples);
    const deg = Math.PI / 180;
    for (let i = 0; i < n_samples; ++i) {
      const x = (i * 2) / n_samples - 1;
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  // Start Transmission (Push-To-Talk PTT)
  async startTransmission(callsign = "PILOTO") {
    if (!this.isConnected || this.isMuted || this.isTransmitting) return;

    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.isTransmitting = true;

      // Play local squelch click sound
      this.playSquelchClick(true);

      // Broadcast PTT Start event to other tabs
      if (this.broadcastChannel) {
        this.broadcastChannel.postMessage({
          type: 'PTT_START',
          freq: this.activeFreq,
          sender: this.broadcastChannel.name,
          callsign
        });
      }

      // Record mic audio stream chunks and broadcast
      this.mediaRecorder = new MediaRecorder(this.micStream);
      this.mediaRecorder.ondataavailable = async (event) => {
        if (event.data.size > 0 && this.broadcastChannel && this.isTransmitting) {
          const buffer = await event.data.arrayBuffer();
          this.broadcastChannel.postMessage({
            type: 'AUDIO_CHUNK',
            freq: this.activeFreq,
            data: buffer,
            sender: this.broadcastChannel.name,
            callsign
          });
        }
      };
      this.mediaRecorder.start(250); // Send audio every 250ms

      if (this.onStatusChange) this.onStatusChange();
    } catch (err) {
      console.error("Mic access denied or error:", err);
      alert("Error al acceder al micrófono. Por favor permite los permisos de audio en tu navegador.");
    }
  }

  // Stop Transmission (Release PTT)
  stopTransmission(callsign = "PILOTO") {
    if (!this.isTransmitting) return;

    this.isTransmitting = false;

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }

    if (this.micStream) {
      this.micStream.getTracks().forEach(track => track.stop());
      this.micStream = null;
    }

    // Play tactical Roger Beep upon release
    this.playRogerBeep();

    // Broadcast PTT Stop event
    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage({
        type: 'PTT_STOP',
        freq: this.activeFreq,
        sender: this.broadcastChannel.name,
        callsign
      });
    }

    if (this.onStatusChange) this.onStatusChange();
  }

  // Synthesize Squelch Opening/Closing Click FX
  playSquelchClick(isOpening = true) {
    if (!this.audioCtx || this.isDeafened) return;

    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isOpening ? 1200 : 800, this.audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(300, this.audioCtx.currentTime + 0.04);

    gain.gain.setValueAtTime(0.2, this.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.04);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start();
    osc.stop(this.audioCtx.currentTime + 0.05);
  }

  // Synthesize Tactical Military "Roger Beep" Tone
  playRogerBeep() {
    if (!this.audioCtx || this.isDeafened) return;

    const now = this.audioCtx.currentTime;

    const osc1 = this.audioCtx.createOscillator();
    const osc2 = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();

    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(1400, now);
    osc2.frequency.setValueAtTime(1800, now + 0.08);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.setValueAtTime(0.15, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc1.stop(now + 0.08);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.18);
  }

  // Set Active Radio Frequency / Sector
  setFrequency(freq) {
    this.activeFreq = freq;
    if (this.staticGain) {
      this.staticGain.gain.setValueAtTime(0.08, this.audioCtx ? this.audioCtx.currentTime : 0);
      this.staticGain.gain.exponentialRampToValueAtTime(0.02, (this.audioCtx ? this.audioCtx.currentTime : 0) + 0.5);
    }
    this.playSquelchClick(true);
    if (this.onStatusChange) this.onStatusChange();
  }

  // Toggle Mute Microphone
  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.isMuted && this.isTransmitting) {
      this.stopTransmission();
    }
    if (this.onStatusChange) this.onStatusChange();
    return this.isMuted;
  }

  // Toggle Deafen Audio Reception
  toggleDeafen() {
    this.isDeafened = !this.isDeafened;
    if (this.staticGain) {
      this.staticGain.gain.value = this.isDeafened ? 0 : 0.02;
    }
    if (this.onStatusChange) this.onStatusChange();
    return this.isDeafened;
  }

  // Leave / Disconnect Radio Channel
  leaveRadio() {
    if (this.isTransmitting) {
      this.stopTransmission();
    }
    this.isConnected = false;
    if (this.staticGain) {
      this.staticGain.gain.value = 0;
    }
    if (this.onStatusChange) this.onStatusChange();
  }

  // Reconnect Radio Channel
  reconnectRadio() {
    this.isConnected = true;
    if (this.staticGain && !this.isDeafened) {
      this.staticGain.gain.value = 0.02;
    }
    this.playSquelchClick(true);
    if (this.onStatusChange) this.onStatusChange();
  }

  // Set Volume
  setVolume(vol) {
    this.masterVolume = vol;
    if (this.masterGain) {
      this.masterGain.gain.value = vol;
    }
  }
}

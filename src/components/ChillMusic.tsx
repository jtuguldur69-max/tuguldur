import React, { useState, useEffect, useRef } from "react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Music,
  CloudRain,
  Flame,
  Coffee,
  Sliders,
  RotateCcw,
  Sparkles,
  Disc,
  ListMusic,
  Disc2,
  Radio,
  SlidersHorizontal,
  Headphones
} from "lucide-react";

interface ChillMusicProps {
  triggerToast: (msg: string) => void;
}

// Chords definitions (frequencies for beautiful jazz/lofi minor 7th and major 7th chords)
// Each chord is an array of frequencies: [Root, Third, Fifth, Seventh, Ninth]
const CHORDS_PRESETS = {
  dreamy: [
    [130.81, 164.81, 196.00, 246.94, 293.66], // Cmaj9
    [110.00, 138.59, 164.81, 207.65, 246.94], // Amaj9
    [146.83, 174.61, 220.00, 261.63, 293.66], // Dmin9
    [98.00, 123.47, 146.83, 196.00, 220.00]    // G7sus4
  ],
  sunset: [
    [146.83, 174.61, 220.00, 261.63, 293.66], // Dmin9
    [98.00, 116.54, 146.83, 174.61, 220.00],  // Gmin9
    [130.81, 164.81, 196.00, 246.94, 293.66], // Cmaj9
    [116.54, 146.83, 174.61, 220.00, 261.63]  // Bbmaj9
  ],
  midnight: [
    [110.00, 130.81, 164.81, 196.00, 220.00], // Amin7
    [146.83, 174.61, 220.00, 261.63, 293.66], // Dmin9
    [164.81, 196.00, 246.94, 293.66, 329.63], // Emin9
    [110.00, 130.81, 164.81, 196.00, 220.00]  // Amin7
  ]
};

const MELODY_SCALES = {
  pentatonic: [220.00, 246.94, 277.18, 329.63, 369.99, 440.00, 493.88, 554.37, 659.25], // Major Pentatonic
  minorPentatonic: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25] // Minor Pentatonic
};

export const ChillMusic: React.FC<ChillMusicProps> = ({ triggerToast }) => {
  // Web Audio Context reference
  const audioCtxRef = useRef<AudioContext | null>(null);

  // States
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<"sunset" | "dreamy" | "midnight">("sunset");
  const [bpm, setBpm] = useState(65);
  const [isMuted, setIsMuted] = useState(false);

  // Mixer sliders
  const [volumeChords, setVolumeChords] = useState(0.4);
  const [volumeBeat, setVolumeBeat] = useState(0.3);
  const [volumeMelody, setVolumeMelody] = useState(0.5);
  const [volumeRain, setVolumeRain] = useState(0.15);
  const [volumeVinyl, setVolumeVinyl] = useState(0.1);

  // Interactive Sequencer state (8 steps of melody grid)
  const [sequencerGrid, setSequencerGrid] = useState<boolean[][]>(
    Array.from({ length: 5 }, () => Array(8).fill(false))
  );
  const [currentStep, setCurrentStep] = useState(0);

  // Ambient sound state trackers
  const [rainEnabled, setRainEnabled] = useState(true);
  const [vinylEnabled, setVinylEnabled] = useState(true);

  // Node references for runtime adjustments
  const chordsGainNodeRef = useRef<GainNode | null>(null);
  const beatGainNodeRef = useRef<GainNode | null>(null);
  const melodyGainNodeRef = useRef<GainNode | null>(null);
  const rainGainNodeRef = useRef<GainNode | null>(null);
  const vinylGainNodeRef = useRef<GainNode | null>(null);
  const masterGainNodeRef = useRef<GainNode | null>(null);

  // Play loop intervals/timers
  const schedulerTimerRef = useRef<number | null>(null);
  const nextNoteTimeRef = useRef<number>(0);
  const stepCountRef = useRef<number>(0);

  // Canvas visualizer refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  // Initialize Web Audio nodes
  const initAudio = () => {
    if (audioCtxRef.current) return;

    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioContextClass();
    audioCtxRef.current = ctx;

    // Master output chain
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(isMuted ? 0 : 0.8, ctx.currentTime);
    masterGain.connect(ctx.destination);
    masterGainNodeRef.current = masterGain;

    // Analyser Node for interactive waveform
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.connect(masterGain);
    analyserRef.current = analyser;

    // Create sub-mixers
    const chordsGain = ctx.createGain();
    chordsGain.gain.setValueAtTime(volumeChords, ctx.currentTime);
    chordsGain.connect(analyser);
    chordsGainNodeRef.current = chordsGain;

    const beatGain = ctx.createGain();
    beatGain.gain.setValueAtTime(volumeBeat, ctx.currentTime);
    beatGain.connect(analyser);
    beatGainNodeRef.current = beatGain;

    const melodyGain = ctx.createGain();
    melodyGain.gain.setValueAtTime(volumeMelody, ctx.currentTime);
    melodyGain.connect(analyser);
    melodyGainNodeRef.current = melodyGain;

    // Ambient sources with white/pink noise generators
    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(rainEnabled ? volumeRain : 0, ctx.currentTime);
    rainGain.connect(analyser);
    rainGainNodeRef.current = rainGain;
    setupRainGenerator(ctx, rainGain);

    const vinylGain = ctx.createGain();
    vinylGain.gain.setValueAtTime(vinylEnabled ? volumeVinyl : 0, ctx.currentTime);
    vinylGain.connect(analyser);
    vinylGainNodeRef.current = vinylGain;
    setupVinylGenerator(ctx, vinylGain);
  };

  // Noise generators for organic ambient textures
  const setupRainGenerator = (ctx: AudioContext, destination: AudioNode) => {
    // Generate 2 seconds of pink/white noise
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    
    // Pinkish/White noise filter logic
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Pink filter coefficients
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
      output[i] = pink * 0.05; // lower volume level
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    // Highpass filter for rain droplet illusion
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1200, ctx.currentTime);
    filter.Q.setValueAtTime(1.5, ctx.currentTime);

    noiseSource.connect(filter);
    filter.connect(destination);
    noiseSource.start();
  };

  const setupVinylGenerator = (ctx: AudioContext, destination: AudioNode) => {
    // Vinyl record crackles generator using periodic pulses and pops
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      // Crackling static hiss
      let sample = (Math.random() * 2 - 1) * 0.004;
      
      // Random loud scratch crackle pops
      if (Math.random() < 0.00015) {
        sample += (Math.random() > 0.5 ? 0.25 : -0.25);
      }
      
      output[i] = sample;
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    // Lowpass filter to muffle the scratches and static
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(450, ctx.currentTime);

    noiseSource.connect(filter);
    filter.connect(destination);
    noiseSource.start();
  };

  // Synth sounds generators
  const playChordNotes = (ctx: AudioContext, freqs: number[], startTime: number, duration: number) => {
    if (!chordsGainNodeRef.current) return;

    freqs.forEach((freq, idx) => {
      // Warm sine/triangle wave blend for lofi electric piano vibe
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, startTime);

      // Lowpass filter to make electric piano chords super warm and mellow
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(400 + idx * 80, startTime);

      osc.connect(filter);
      filter.connect(oscGain);
      oscGain.connect(chordsGainNodeRef.current!);

      // Envelope: Soft attack, slow decay and release
      const attack = 0.15;
      const release = 0.8;
      
      oscGain.gain.setValueAtTime(0, startTime);
      oscGain.gain.linearRampToValueAtTime(0.12, startTime + attack);
      oscGain.gain.setValueAtTime(0.12, startTime + duration - release);
      oscGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.start(startTime);
      osc.stop(startTime + duration);
    });
  };

  const playSynthesizedBeat = (ctx: AudioContext, step: number, startTime: number) => {
    if (!beatGainNodeRef.current) return;

    // Beat logic:
    // Step 0, 4: Warm Kick Drum
    // Step 2, 6: Warm Snare / Noise Clap
    // Step 1, 3, 5, 7: Hi-hat / Shaker

    const isKick = step === 0 || step === 4;
    const isSnare = step === 2 || step === 6;
    const isHat = step % 2 === 1;

    if (isKick) {
      // Soft kick synthesis (rapid exponential pitch drop)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(110, startTime);
      osc.frequency.exponentialRampToValueAtTime(45, startTime + 0.15);

      gain.gain.setValueAtTime(0.65, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.2);

      osc.connect(gain);
      gain.connect(beatGainNodeRef.current);

      osc.start(startTime);
      osc.stop(startTime + 0.22);
    } else if (isSnare) {
      // Smooth lofi snare synthesis using filtered short noise pulse
      const bufferSize = ctx.sampleRate * 0.18;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(180, startTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.25, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.15);

      noiseSource.connect(filter);
      filter.connect(gain);
      gain.connect(beatGainNodeRef.current);

      noiseSource.start(startTime);
      noiseSource.stop(startTime + 0.18);
    } else if (isHat) {
      // Soft hihat
      const bufferSize = ctx.sampleRate * 0.04;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.setValueAtTime(6000, startTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.08, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.03);

      noiseSource.connect(filter);
      filter.connect(gain);
      gain.connect(beatGainNodeRef.current);

      noiseSource.start(startTime);
      noiseSource.stop(startTime + 0.04);
    }
  };

  const playMelodyNote = (ctx: AudioContext, freq: number, startTime: number, duration: number) => {
    if (!melodyGainNodeRef.current) return;

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    // Soft warm triangle/sine blend
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1200, startTime);

    // Dynamic echo/reverb simulator using delayed secondary note
    const delayOsc = ctx.createOscillator();
    const delayGain = ctx.createGain();

    delayOsc.type = "sine";
    delayOsc.frequency.setValueAtTime(freq, startTime + 0.18);

    osc.connect(filter);
    filter.connect(oscGain);
    oscGain.connect(melodyGainNodeRef.current);

    delayOsc.connect(delayGain);
    delayGain.connect(melodyGainNodeRef.current);

    // Envelopes
    oscGain.gain.setValueAtTime(0, startTime);
    oscGain.gain.linearRampToValueAtTime(0.18, startTime + 0.05);
    oscGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    delayGain.gain.setValueAtTime(0, startTime + 0.18);
    delayGain.gain.linearRampToValueAtTime(0.06, startTime + 0.22);
    delayGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.18 + duration);

    osc.start(startTime);
    osc.stop(startTime + duration);

    delayOsc.start(startTime + 0.18);
    delayOsc.stop(startTime + 0.18 + duration);
  };

  // Live Sequencer/Scheduler Clock Loop
  const runScheduler = () => {
    if (!audioCtxRef.current) return;
    const ctx = audioCtxRef.current;

    // Keep scheduling ahead of hardware time
    const lookAheadTime = 0.2; // seconds
    const intervalTime = 80; // ms

    const scheduleNextNotes = () => {
      while (nextNoteTimeRef.current < ctx.currentTime + lookAheadTime) {
        const time = nextNoteTimeRef.current;
        const step = stepCountRef.current % 8;

        // 1. Play active chord on Step 0 and Step 4
        if (step === 0 || step === 4) {
          const presetChords = CHORDS_PRESETS[currentTrack];
          const chordIndex = Math.floor(stepCountRef.current / 4) % presetChords.length;
          const currentChord = presetChords[chordIndex];
          
          // Play duration is 4 beats (step duration * 4)
          const stepSeconds = 60 / bpm / 2; // eighth notes
          playChordNotes(ctx, currentChord, time, stepSeconds * 3.8);
        }

        // 2. Play synthesized beat (drum hits)
        playSynthesizedBeat(ctx, step, time);

        // 3. Play user customized grid melody sequencer notes
        const scale = currentTrack === "midnight" ? MELODY_SCALES.minorPentatonic : MELODY_SCALES.pentatonic;
        for (let row = 0; row < 5; row++) {
          if (sequencerGrid[row][step]) {
            // Map row indices (0 to 4) to pentatonic notes in scale
            const noteFreq = scale[row + 2]; // select middle notes
            const stepSeconds = 60 / bpm / 2;
            playMelodyNote(ctx, noteFreq, time, stepSeconds * 0.95);
          }
        }

        // Advance to next step
        const stepDuration = 60 / bpm / 2; // eighth notes
        nextNoteTimeRef.current += stepDuration;
        stepCountRef.current++;

        // Update step index state in sync with UI
        setTimeout(() => {
          setCurrentStep(step);
        }, (time - ctx.currentTime) * 1000);
      }

      schedulerTimerRef.current = window.setTimeout(scheduleNextNotes, intervalTime);
    };

    scheduleNextNotes();
  };

  // Volume slider handlers
  useEffect(() => {
    if (chordsGainNodeRef.current && audioCtxRef.current) {
      chordsGainNodeRef.current.gain.setValueAtTime(volumeChords, audioCtxRef.current.currentTime);
    }
  }, [volumeChords]);

  useEffect(() => {
    if (beatGainNodeRef.current && audioCtxRef.current) {
      beatGainNodeRef.current.gain.setValueAtTime(volumeBeat, audioCtxRef.current.currentTime);
    }
  }, [volumeBeat]);

  useEffect(() => {
    if (melodyGainNodeRef.current && audioCtxRef.current) {
      melodyGainNodeRef.current.gain.setValueAtTime(volumeMelody, audioCtxRef.current.currentTime);
    }
  }, [volumeMelody]);

  useEffect(() => {
    if (rainGainNodeRef.current && audioCtxRef.current) {
      rainGainNodeRef.current.gain.setValueAtTime(rainEnabled ? volumeRain : 0, audioCtxRef.current.currentTime);
    }
  }, [volumeRain, rainEnabled]);

  useEffect(() => {
    if (vinylGainNodeRef.current && audioCtxRef.current) {
      vinylGainNodeRef.current.gain.setValueAtTime(vinylEnabled ? volumeVinyl : 0, audioCtxRef.current.currentTime);
    }
  }, [volumeVinyl, vinylEnabled]);

  useEffect(() => {
    if (masterGainNodeRef.current && audioCtxRef.current) {
      masterGainNodeRef.current.gain.setValueAtTime(isMuted ? 0 : 0.8, audioCtxRef.current.currentTime);
    }
  }, [isMuted]);

  // Handle Play/Pause
  const togglePlayStop = () => {
    initAudio();

    if (isPlaying) {
      // Pause
      if (schedulerTimerRef.current) {
        clearTimeout(schedulerTimerRef.current);
        schedulerTimerRef.current = null;
      }
      setIsPlaying(false);
      triggerToast("⏸️ Chill Beats түр зогслоо.");
    } else {
      // Resume Audio Context if suspended (browser security)
      if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume();
      }

      nextNoteTimeRef.current = audioCtxRef.current!.currentTime + 0.05;
      stepCountRef.current = 0;
      setIsPlaying(true);
      runScheduler();
      triggerToast("🎵 Chill Beats эхэллээ! Сонсож амраарай.");
    }
  };

  // Change Track Preset
  const handleTrackChange = (track: "sunset" | "dreamy" | "midnight") => {
    setCurrentTrack(track);
    let trackName = "Sunset Breeze 🌅";
    let speed = 64;
    if (track === "dreamy") {
      trackName = "Dreamy Cloud ☁️";
      speed = 58;
    } else if (track === "midnight") {
      trackName = "Midnight Cafe ☕";
      speed = 70;
    }
    setBpm(speed);
    triggerToast(`🎧 Трэк солигдлоо: ${trackName}`);
  };

  // Helper: Trigger random cozy melody note
  const playRandomMelodyNote = () => {
    initAudio();
    if (audioCtxRef.current) {
      if (audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume();
      }
      const scale = currentTrack === "midnight" ? MELODY_SCALES.minorPentatonic : MELODY_SCALES.pentatonic;
      const freq = scale[Math.floor(Math.random() * scale.length)];
      playMelodyNote(audioCtxRef.current, freq, audioCtxRef.current.currentTime, 0.8);
    }
  };

  // Clear step sequencer grid
  const clearSequencer = () => {
    setSequencerGrid(Array.from({ length: 5 }, () => Array(8).fill(false)));
    triggerToast("🧹 Секвенсорын бүх цэгийг цэвэрлэлээ.");
  };

  // Randomize step sequencer grid
  const randomizeSequencer = () => {
    setSequencerGrid(
      Array.from({ length: 5 }, () => 
        Array.from({ length: 8 }, () => Math.random() < 0.35)
      )
    );
    triggerToast("🎲 Санамсаргүй хөгжмийн хэмнэл үүсгэлээ!");
  };

  // Toggle cell on the step sequencer grid
  const toggleSequencerCell = (row: number, col: number) => {
    initAudio();
    const updated = sequencerGrid.map((r, rIdx) =>
      r.map((val, cIdx) => {
        if (rIdx === row && cIdx === col) {
          const nextVal = !val;
          // Play preview of selected frequency
          if (nextVal && audioCtxRef.current) {
            const scale = currentTrack === "midnight" ? MELODY_SCALES.minorPentatonic : MELODY_SCALES.pentatonic;
            const freq = scale[row + 2];
            playMelodyNote(audioCtxRef.current, freq, audioCtxRef.current.currentTime, 0.3);
          }
          return nextVal;
        }
        return val;
      })
    );
    setSequencerGrid(updated);
  };

  // Canvas visualizer animation logic
  useEffect(() => {
    let animId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const bufferLength = 32;
    const dataArray = new Uint8Array(bufferLength);

    const drawVisualizer = () => {
      animId = requestAnimationFrame(drawVisualizer);

      const width = canvas.width;
      const height = canvas.height;

      ctx.clearRect(0, 0, width, height);

      if (analyserRef.current && isPlaying) {
        analyserRef.current.getByteFrequencyData(dataArray);
      } else {
        // Flatline idle wave
        for (let i = 0; i < bufferLength; i++) {
          dataArray[i] = 20 + Math.sin(Date.now() * 0.004 + i * 0.5) * 8;
        }
      }

      // Draw beautiful lofi audio bars
      const barWidth = (width / bufferLength) * 1.5;
      let barHeight;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        barHeight = (dataArray[i] / 255) * height * 0.75;
        
        // Custom colorful gradient for ambient vibes
        let color = "rgba(244, 63, 94, 0.25)"; // rose
        if (currentTrack === "sunset") {
          color = `rgba(249, 115, 22, ${0.15 + (dataArray[i] / 255) * 0.5})`; // warm orange
        } else if (currentTrack === "midnight") {
          color = `rgba(139, 92, 246, ${0.15 + (dataArray[i] / 255) * 0.5})`; // moody purple
        } else {
          color = `rgba(14, 165, 233, ${0.15 + (dataArray[i] / 255) * 0.5})`; // dreamy sky blue
        }

        ctx.fillStyle = color;
        // Rounded bars or smooth pillars
        ctx.fillRect(x, height - barHeight, barWidth - 2, barHeight);

        // Mirror visual effect
        ctx.fillRect(width - x - barWidth, height - barHeight, barWidth - 2, barHeight);

        x += barWidth;
      }
    };

    drawVisualizer();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [isPlaying, currentTrack]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (schedulerTimerRef.current) {
        clearTimeout(schedulerTimerRef.current);
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
      }
    };
  }, []);

  return (
    <div className="w-full max-w-4xl mx-auto bg-white/70 backdrop-blur-xl border border-gray-100/80 rounded-3xl p-6 shadow-xl relative overflow-hidden select-none" id="cozy-chill-station">
      
      {/* Background visual ambience matching the track */}
      <div className={`absolute inset-0 pointer-events-none opacity-5 transition-all duration-1000 ${
        currentTrack === "sunset" 
          ? "bg-gradient-to-tr from-amber-500 via-orange-600 to-rose-700" 
          : currentTrack === "midnight" 
          ? "bg-gradient-to-tr from-indigo-900 via-slate-900 to-purple-800" 
          : "bg-gradient-to-tr from-sky-400 via-teal-500 to-indigo-600"
      }`} />

      {/* Header Panel */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-gray-100 pb-5 relative z-10">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-black text-white rounded-2xl shadow-sm">
            <Headphones className="w-6 h-6 animate-pulse text-rose-400" />
          </div>
          <div>
            <h2 className="font-serif text-2xl text-black font-semibold flex items-center gap-1.5">
              Cozy Aethera Radio <span className="text-xs bg-rose-100 text-rose-600 px-2 py-0.5 rounded-full font-mono font-bold uppercase animate-pulse">Lofi Live</span>
            </h2>
            <p className="text-xs text-gray-400">Шууд хөтөч дээрээ өөрийн амрах хөгжмийг тохируулан бүтээж сонсоорой!</p>
          </div>
        </div>

        {/* Muted and playback triggers */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsMuted(!isMuted)}
            className={`p-2.5 rounded-xl border transition-all ${
              isMuted 
                ? "bg-red-50 border-red-100 text-red-500" 
                : "bg-gray-50 hover:bg-gray-100 border-gray-100 text-gray-600"
            }`}
          >
            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
          
          <button
            onClick={togglePlayStop}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-2xl font-semibold transition-all shadow-md active:scale-97 cursor-pointer ${
              isPlaying 
                ? "bg-black text-white hover:bg-neutral-800" 
                : "bg-rose-600 text-white hover:bg-rose-700"
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4 fill-white" /> Сонсохыг зогсоох
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-white animate-bounce" /> Хөгжим Эхлүүлэх
              </>
            )}
          </button>
        </div>
      </div>

      {/* Grid Layout of Player */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 relative z-10">
        
        {/* LHS: Playback control & Active tape/vinyl visualizer */}
        <div className="lg:col-span-5 bg-gray-50/80 border border-gray-100 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
          <div>
            <span className="text-[9px] font-mono font-black text-slate-400 block uppercase tracking-wider mb-2">Одоо тоглож буй (Current Track)</span>
            
            {/* Custom Track Selector Buttons */}
            <div className="grid grid-cols-3 gap-2 mb-5">
              {(["sunset", "dreamy", "midnight"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => handleTrackChange(t)}
                  className={`py-2 px-1 text-center rounded-xl text-xs font-medium border transition-all truncate ${
                    currentTrack === t 
                      ? "bg-white text-black border-gray-200 font-bold shadow-xs" 
                      : "bg-transparent text-gray-500 border-transparent hover:bg-gray-100"
                  }`}
                >
                  {t === "sunset" ? "🌅 Sunset" : t === "dreamy" ? "☁️ Dreamy" : "☕ Midnight"}
                </button>
              ))}
            </div>

            {/* Cozy spinning Vinyl Visualizer Frame */}
            <div className="relative w-44 h-44 mx-auto my-3 flex items-center justify-center">
              <div className={`absolute inset-0 rounded-full bg-neutral-900 border-4 border-neutral-800 shadow-xl flex items-center justify-center overflow-hidden transition-transform duration-[4000s] linear ${
                isPlaying ? "rotate-360" : ""
              }`}>
                {/* Vinyl Grooves pattern */}
                <div className="absolute inset-2 rounded-full border border-neutral-700/30" />
                <div className="absolute inset-4 rounded-full border border-neutral-700/20" />
                <div className="absolute inset-8 rounded-full border border-neutral-700/30" />
                <div className="absolute inset-12 rounded-full border border-neutral-700/25" />
                <div className="absolute inset-16 rounded-full border border-neutral-700/20" />

                {/* Track Center Badge */}
                <div className={`w-16 h-16 rounded-full flex flex-col items-center justify-center text-center p-1 relative z-10 ${
                  currentTrack === "sunset" 
                    ? "bg-gradient-to-tr from-amber-400 to-rose-500" 
                    : currentTrack === "midnight" 
                    ? "bg-gradient-to-tr from-indigo-500 to-purple-600" 
                    : "bg-gradient-to-tr from-teal-400 to-sky-500"
                }`}>
                  <span className="text-white text-[9px] font-bold tracking-tight">AETHERA</span>
                  <span className="text-[14px]">💿</span>
                </div>
              </div>
              
              {/* Arm Needle */}
              <div className={`absolute top-0 right-2 w-16 h-20 origin-top-left transition-transform duration-500 ease-out pointer-events-none ${
                isPlaying ? "rotate-12" : "-rotate-12"
              }`}>
                <div className="w-1 bg-slate-400 h-16 ml-3 transform rotate-6 border border-slate-300" />
                <div className="w-3 h-3 bg-slate-500 rounded-sm -mt-2 ml-2 shadow-xs" />
              </div>
            </div>

            {/* Micro Audio waveform display */}
            <div className="mt-4">
              <canvas
                ref={canvasRef}
                width={200}
                height={40}
                className="w-full h-10 bg-slate-100 rounded-xl"
              />
            </div>
          </div>

          <div className="border-t border-gray-100 pt-4 mt-4">
            {/* Quick interactive play note button */}
            <button
              onClick={playRandomMelodyNote}
              className="w-full bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-800 text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 active:scale-97 transition-all font-medium"
            >
              <Sparkles className="w-4 h-4 text-rose-500" /> 🎹 Санамсаргүй аялгуу дарах
            </button>
          </div>
        </div>

        {/* RHS: Mixer Sliders & Interactive Step Sequencer */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          
          {/* Audio Channels Mixer */}
          <div className="bg-gray-50/80 border border-gray-100 rounded-2xl p-5">
            <span className="text-[9px] font-mono font-black text-slate-400 block uppercase tracking-wider mb-4">ХӨГЖМИЙН ХОЛИГЧ (MIXER)</span>
            
            <div className="space-y-3">
              {/* Chord Volume */}
              <div>
                <div className="flex justify-between items-center text-xs text-gray-500 mb-1">
                  <span className="flex items-center gap-1 font-medium"><Music className="w-3.5 h-3.5 text-indigo-500" /> Төгөлдөр хуур (Chords)</span>
                  <span className="font-mono">{Math.round(volumeChords * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.8"
                  step="0.05"
                  value={volumeChords}
                  onChange={(e) => setVolumeChords(parseFloat(e.target.value))}
                  className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-neutral-800"
                />
              </div>

              {/* Beat Volume */}
              <div>
                <div className="flex justify-between items-center text-xs text-gray-500 mb-1">
                  <span className="flex items-center gap-1 font-medium"><Disc2 className="w-3.5 h-3.5 text-amber-500" /> Бөмбөр (Lofi Beats)</span>
                  <span className="font-mono">{Math.round(volumeBeat * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.8"
                  step="0.05"
                  value={volumeBeat}
                  onChange={(e) => setVolumeBeat(parseFloat(e.target.value))}
                  className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-neutral-800"
                />
              </div>

              {/* Melody Volume */}
              <div>
                <div className="flex justify-between items-center text-xs text-gray-500 mb-1">
                  <span className="flex items-center gap-1 font-medium"><Sparkles className="w-3.5 h-3.5 text-rose-500" /> Аялгуу (Melody Synth)</span>
                  <span className="font-mono">{Math.round(volumeMelody * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.8"
                  step="0.05"
                  value={volumeMelody}
                  onChange={(e) => setVolumeMelody(parseFloat(e.target.value))}
                  className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-neutral-800"
                />
              </div>

              {/* Ambient Rain Volume */}
              <div>
                <div className="flex justify-between items-center text-xs text-gray-500 mb-1">
                  <span className="flex items-center gap-1.5 font-medium">
                    <button 
                      onClick={() => setRainEnabled(!rainEnabled)}
                      className={`text-[10px] uppercase font-mono tracking-tighter px-1.5 py-0.5 rounded transition-all ${
                        rainEnabled ? "bg-cyan-100 text-cyan-600" : "bg-gray-200 text-gray-400"
                      }`}
                    >
                      {rainEnabled ? "ON" : "OFF"}
                    </button>
                    <CloudRain className="w-3.5 h-3.5 text-cyan-500" /> Борооны чимээ (Rain)
                  </span>
                  <span className="font-mono">{Math.round(volumeRain * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.4"
                  step="0.02"
                  value={volumeRain}
                  disabled={!rainEnabled}
                  onChange={(e) => setVolumeRain(parseFloat(e.target.value))}
                  className={`w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-cyan-500 ${!rainEnabled ? "opacity-30" : ""}`}
                />
              </div>

              {/* Ambient Vinyl Scratches Volume */}
              <div>
                <div className="flex justify-between items-center text-xs text-gray-500 mb-1">
                  <span className="flex items-center gap-1.5 font-medium">
                    <button 
                      onClick={() => setVinylEnabled(!vinylEnabled)}
                      className={`text-[10px] uppercase font-mono tracking-tighter px-1.5 py-0.5 rounded transition-all ${
                        vinylEnabled ? "bg-amber-100 text-amber-700" : "bg-gray-200 text-gray-400"
                      }`}
                    >
                      {vinylEnabled ? "ON" : "OFF"}
                    </button>
                    <Flame className="w-3.5 h-3.5 text-amber-500" /> Пянзны зураас (Vinyl Static)
                  </span>
                  <span className="font-mono">{Math.round(volumeVinyl * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.3"
                  step="0.02"
                  value={volumeVinyl}
                  disabled={!vinylEnabled}
                  onChange={(e) => setVolumeVinyl(parseFloat(e.target.value))}
                  className={`w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-amber-600 ${!vinylEnabled ? "opacity-30" : ""}`}
                />
              </div>
            </div>
          </div>

          {/* Step Sequencer Grid (Step Sequencer) */}
          <div className="bg-gray-50/80 border border-gray-100 rounded-2xl p-5">
            <div className="flex justify-between items-center mb-4">
              <div>
                <span className="text-[9px] font-mono font-black text-slate-400 block uppercase tracking-wider">ИНТЕРАКТИВ СЕКВЕНСОР (8 STEPS)</span>
                <p className="text-[10px] text-gray-400">Цэгүүд дээр дарж өөрийн гэсэн аялгууны давтамжийг зохионо уу.</p>
              </div>

              {/* Reset / Random Buttons */}
              <div className="flex gap-1.5">
                <button
                  onClick={randomizeSequencer}
                  className="bg-white hover:bg-neutral-100 text-slate-700 text-[10px] font-bold font-mono px-2.5 py-1.5 rounded-lg border border-slate-200 flex items-center gap-1 active:scale-95"
                >
                  🎲 Загвар үүсгэх
                </button>
                <button
                  onClick={clearSequencer}
                  className="bg-white hover:bg-neutral-100 text-slate-700 text-[10px] font-bold font-mono px-2.5 py-1.5 rounded-lg border border-slate-200 flex items-center gap-1 active:scale-95"
                >
                  <RotateCcw className="w-3 h-3 text-red-400" /> Цэвэрлэх
                </button>
              </div>
            </div>

            {/* BPM slider control */}
            <div className="flex items-center gap-4 bg-white border border-gray-100 rounded-xl px-3 py-2 mb-4">
              <SlidersHorizontal className="w-4 h-4 text-gray-400" />
              <div className="flex-1 flex items-center justify-between text-xs font-mono">
                <span>ХЭМНЭЛ (BPM): <strong className="text-black font-bold">{bpm}</strong></span>
                <input
                  type="range"
                  min="50"
                  max="110"
                  step="1"
                  value={bpm}
                  onChange={(e) => setBpm(parseInt(e.target.value))}
                  className="w-2/3 h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-neutral-800"
                />
              </div>
            </div>

            {/* 5x8 Sequencer Matrix Grid */}
            <div className="grid grid-rows-5 gap-1.5">
              {sequencerGrid.map((rowArr, rowIdx) => (
                <div key={rowIdx} className="grid grid-cols-8 gap-1.5">
                  {rowArr.map((active, stepIdx) => {
                    // Decide color scheme based on active state and play position indicator
                    const isPlayingStep = stepIdx === currentStep && isPlaying;
                    let cellBg = "bg-white border-gray-100 hover:bg-gray-100";
                    if (active) {
                      cellBg = currentTrack === "sunset" 
                        ? "bg-gradient-to-r from-orange-400 to-rose-500 border-orange-500 hover:opacity-90"
                        : currentTrack === "midnight"
                        ? "bg-gradient-to-r from-purple-500 to-indigo-600 border-purple-600 hover:opacity-90"
                        : "bg-gradient-to-r from-teal-400 to-sky-500 border-teal-500 hover:opacity-90";
                    }

                    return (
                      <button
                        key={stepIdx}
                        onClick={() => toggleSequencerCell(rowIdx, stepIdx)}
                        className={`h-10 rounded-lg border-2 flex items-center justify-center transition-all relative ${cellBg} ${
                          isPlayingStep ? "scale-105 shadow-md ring-2 ring-neutral-400" : ""
                        }`}
                      >
                        {/* Interactive Dot */}
                        {active && <span className="w-2 h-2 rounded-full bg-white block animate-pulse" />}
                        {isPlayingStep && (
                          <span className="absolute bottom-0 left-0 right-0 h-1 bg-neutral-900 rounded-b-md" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="flex justify-between items-center text-[10px] font-mono text-gray-400 mt-3 px-1">
              <span>ӨНДӨР ДАВТАМЖ (HIGH)</span>
              <span>БАГА ДАВТАМЖ (LOW)</span>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};

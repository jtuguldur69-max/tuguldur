import React, { useState, useEffect, useRef } from "react";
import { 
  Shield, 
  Activity, 
  Zap, 
  Crosshair, 
  RefreshCw, 
  Volume2, 
  VolumeX, 
  Compass, 
  Trophy, 
  Flame, 
  ChevronsUp,
  Skull,
  Play,
  RotateCcw
} from "lucide-react";

interface FPSGameProps {
  onScoreChange: (score: number) => void;
  onHighScoreChange: (highScore: number) => void;
  triggerToast: (msg: string) => void;
}

// Map configuration (16x16 grid: 1 = Wall, 2 = Blue Wall, 3 = Cyber Wall, 0 = Empty)
const MAP_SIZE = 16;
const MAP = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,0,0,0,0,0,2,0,0,0,0,0,0,0,0,1],
  [1,0,3,3,0,0,2,0,1,1,1,1,0,3,0,1],
  [1,0,3,0,0,0,0,0,0,0,0,1,0,3,0,1],
  [1,0,3,0,1,1,2,1,1,0,0,1,0,3,0,1],
  [1,0,0,0,1,0,0,0,2,0,0,0,0,3,0,1],
  [1,2,2,0,1,0,3,0,2,2,2,2,2,2,0,1],
  [1,0,0,0,0,0,3,0,0,0,0,0,0,0,0,1],
  [1,0,1,1,1,0,3,3,3,3,0,1,1,1,0,1],
  [1,0,1,0,0,0,0,0,0,3,0,1,0,0,0,1],
  [1,0,1,0,2,2,2,2,0,3,0,1,0,2,2,1],
  [1,0,0,0,2,0,0,2,0,0,0,0,0,2,0,1],
  [1,3,3,0,2,0,0,2,2,2,2,2,0,2,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,2,0,0,0,1],
  [1,0,3,3,3,3,3,3,3,3,0,2,2,2,0,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
];

// Weapon profiles
interface Weapon {
  name: string;
  emoji: string;
  damage: number;
  ammoCost: number;
  rateOfFire: number; // ms
  color: string;
  flashColor: string;
  beamWidth: number;
}

const WEAPONS: Weapon[] = [
  { name: "Laser Pistol", emoji: "🔫", damage: 25, ammoCost: 1, rateOfFire: 300, color: "#38bdf8", flashColor: "rgba(56, 189, 248, 0.6)", beamWidth: 3 },
  { name: "Plasma Shotgun", emoji: "🔥", damage: 70, ammoCost: 3, rateOfFire: 850, color: "#f59e0b", flashColor: "rgba(245, 158, 11, 0.7)", beamWidth: 8 },
  { name: "Supernova Cannon", emoji: "⚡", damage: 120, ammoCost: 5, rateOfFire: 1200, color: "#ec4899", flashColor: "rgba(236, 72, 153, 0.8)", beamWidth: 15 }
];

// Sprite entities on map (Pickups and Monsters)
interface SpriteEntity {
  id: number;
  x: number;
  y: number;
  type: "drone" | "guard" | "boss" | "medkit" | "ammo" | "armor" | "explosion";
  health: number;
  maxHealth: number;
  emoji: string;
  color: string;
  size: number;
  isDead: boolean;
  alert: boolean;
  animFrame: number;
  deathTick: number;
}

// Synth engine using Web Audio API
class FPSSoundEngine {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;

  private init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  playLaser(freqStart = 880, freqEnd = 220, duration = 0.15, type: OscillatorType = "sawtooth") {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, this.ctx.currentTime + duration);
      gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + duration);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {}
  }

  playExplosion() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.type = "triangle";
      osc.frequency.setValueAtTime(180, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(10, this.ctx.currentTime + 0.5);
      gain.gain.setValueAtTime(0.35, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.5);
    } catch (e) {}
  }

  playHurt() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(120, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(50, this.ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.2);
    } catch (e) {}
  }

  playPowerup() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const notes = [330, 440, 660, 880];
      notes.forEach((f, i) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, this.ctx!.currentTime + i * 0.06);
        gain.gain.setValueAtTime(0.15, this.ctx!.currentTime + i * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx!.currentTime + i * 0.06 + 0.15);
        osc.start(this.ctx!.currentTime + i * 0.06);
        osc.stop(this.ctx!.currentTime + i * 0.06 + 0.15);
      });
    } catch (e) {}
  }

  playVictory() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
      notes.forEach((f, i) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, this.ctx!.currentTime + i * 0.08);
        gain.gain.setValueAtTime(0.2, this.ctx!.currentTime + i * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx!.currentTime + i * 0.08 + 0.3);
        osc.start(this.ctx!.currentTime + i * 0.08);
        osc.stop(this.ctx!.currentTime + i * 0.08 + 0.3);
      });
    } catch (e) {}
  }
}

const sfx = new FPSSoundEngine();

export const FPSGame: React.FC<FPSGameProps> = ({
  onScoreChange,
  onHighScoreChange,
  triggerToast,
}) => {
  // Game state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playerHealth, setPlayerHealth] = useState(100);
  const [playerArmor, setPlayerArmor] = useState(50);
  const [playerAmmo, setPlayerAmmo] = useState(30);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [activeWeaponIdx, setActiveWeaponIdx] = useState(0);
  const [combatLog, setCombatLog] = useState<string[]>(["Систем: Гэр доторх лабиринтнаас гарах гарцыг олж амьд үлдэнэ үү!"]);

  // Internal physical/canvas state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameId = useRef<number | null>(null);

  // Position and direction vectors of player
  const playerRef = useRef({
    x: 2.5,
    y: 2.5,
    angle: Math.PI / 4, // 45 degrees
    speed: 0.06,
    turnSpeed: 0.045
  });

  // Track keyboard state
  const keysPressedRef = useRef<Record<string, boolean>>({});

  // Weapons active animations
  const [isShootingAnim, setIsShootingAnim] = useState(false);
  const [flashTick, setFlashTick] = useState(0); // For dynamic muzzle flash rendering
  const lastShotTimeRef = useRef<number>(0);

  // Z-buffer for wall distances (to draw sprites correctly)
  const zBufferRef = useRef<number[]>([]);

  // Interactive Level / Wave state
  const [activeWave, setActiveWave] = useState(1);
  const [killsCount, setKillsCount] = useState(0);

  // List of active sprites (Enemies / Healthpacks / Ammo Boxes)
  const spritesRef = useRef<SpriteEntity[]>([]);

  const activeWeapon = WEAPONS[activeWeaponIdx];

  // Initialize and spawn elements
  const initLevel = (wave: number) => {
    setPlayerHealth(100);
    setPlayerArmor(50);
    setPlayerAmmo(30 + wave * 5);
    setKillsCount(0);

    // Initial positioning
    playerRef.current.x = 2.5;
    playerRef.current.y = 2.5;
    playerRef.current.angle = Math.PI / 4;

    // Spawn Sprites
    const list: SpriteEntity[] = [
      // Medkits
      { id: 1, x: 5.5, y: 1.5, type: "medkit", health: 1, maxHealth: 1, emoji: "❤️", color: "#ef4444", size: 0.4, isDead: false, alert: false, animFrame: 0, deathTick: 0 },
      { id: 2, x: 1.5, y: 13.5, type: "medkit", health: 1, maxHealth: 1, emoji: "❤️", color: "#ef4444", size: 0.4, isDead: false, alert: false, animFrame: 0, deathTick: 0 },
      
      // Ammunition cases
      { id: 3, x: 13.5, y: 1.5, type: "ammo", health: 1, maxHealth: 1, emoji: "📦", color: "#eab308", size: 0.4, isDead: false, alert: false, animFrame: 0, deathTick: 0 },
      { id: 4, x: 14.5, y: 13.5, type: "ammo", health: 1, maxHealth: 1, emoji: "📦", color: "#eab308", size: 0.4, isDead: false, alert: false, animFrame: 0, deathTick: 0 },
      
      // Armor shields
      { id: 5, x: 8.5, y: 7.5, type: "armor", health: 1, maxHealth: 1, emoji: "🛡️", color: "#3b82f6", size: 0.4, isDead: false, alert: false, animFrame: 0, deathTick: 0 },
    ];

    // Spawning patrolling Drone enemies depending on wave
    const dronePositions = [
      { x: 4.5, y: 10.5 },
      { x: 11.5, y: 11.5 },
      { x: 12.5, y: 4.5 },
      { x: 9.5, y: 1.5 },
      { x: 1.5, y: 9.5 }
    ];

    const guardPositions = [
      { x: 7.5, y: 13.5 },
      { x: 14.5, y: 8.5 },
      { x: 11.5, y: 8.5 }
    ];

    // Spawn Drones
    const countDrones = Math.min(2 + wave, dronePositions.length);
    for (let i = 0; i < countDrones; i++) {
      const pos = dronePositions[i];
      list.push({
        id: 10 + i,
        x: pos.x,
        y: pos.y,
        type: "drone",
        health: 40 + wave * 10,
        maxHealth: 40 + wave * 10,
        emoji: "👾",
        color: "#a855f7",
        size: 0.6,
        isDead: false,
        alert: false,
        animFrame: 0,
        deathTick: 0
      });
    }

    // Spawn Guards for higher waves
    if (wave >= 2) {
      const countGuards = Math.min(wave - 1, guardPositions.length);
      for (let i = 0; i < countGuards; i++) {
        const pos = guardPositions[i];
        list.push({
          id: 30 + i,
          x: pos.x,
          y: pos.y,
          type: "guard",
          health: 80 + wave * 10,
          maxHealth: 80 + wave * 10,
          emoji: "🤖",
          color: "#dc2626",
          size: 0.7,
          isDead: false,
          alert: false,
          animFrame: 0,
          deathTick: 0
        });
      }
    }

    // Cyber Boss for Wave 3+
    if (wave >= 3) {
      list.push({
        id: 100,
        x: 14.5,
        y: 14.5,
        type: "boss",
        health: 300,
        maxHealth: 300,
        emoji: "👹",
        color: "#f43f5e",
        size: 0.9,
        isDead: false,
        alert: true,
        animFrame: 0,
        deathTick: 0
      });
    }

    spritesRef.current = list;
    addLog(`ВЕКТОР ${wave}: Дайснууд идэвхжлээ! Бүх заналхийллийг устга.`);
  };

  const addLog = (msg: string) => {
    setCombatLog((prev) => [msg, ...prev].slice(0, 5));
  };

  const toggleMute = () => {
    sfx.muted = !isMuted;
    setIsMuted(!isMuted);
    triggerToast(sfx.muted ? "Дуу хаагдлаа 🔇" : "Дуу нээгдлээ 🔊");
  };

  // Launch the game!
  const startGame = () => {
    setIsPlaying(true);
    setScore(0);
    setActiveWave(1);
    initLevel(1);
    sfx.playVictory();
    triggerToast("🎮 Лабиринт Shooter Эхэллээ!");
  };

  const restartCurrentLevel = () => {
    setPlayerHealth(100);
    setPlayerArmor(50);
    setPlayerAmmo(30);
    initLevel(activeWave);
    triggerToast("🔄 Түвшинг дахин эхлүүллээ.");
  };

  // Keyboard handlers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      keysPressedRef.current[key] = true;

      // Quick weapon swaps with numbers 1, 2, 3
      if (e.key === "1") handleSelectWeapon(0);
      if (e.key === "2") handleSelectWeapon(1);
      if (e.key === "3") handleSelectWeapon(2);

      // Prevent window scrolling with arrows/space/WSAD
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "w", "s", "a", "d"].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      keysPressedRef.current[key] = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  const handleSelectWeapon = (idx: number) => {
    if (idx >= WEAPONS.length) return;
    setActiveWeaponIdx(idx);
    sfx.playLaser(440, 660, 0.08, "sine");
  };

  // Main Fire function
  const fireActiveWeapon = () => {
    if (!isPlaying || playerHealth <= 0) return;

    const now = Date.now();
    if (now - lastShotTimeRef.current < activeWeapon.rateOfFire) return; // rate of fire restriction

    if (playerAmmo < activeWeapon.ammoCost) {
      triggerToast("⚠️ СУМ ДУУСЛАА! Хайрцаг олж сум цэнэглэ.");
      sfx.playLaser(100, 100, 0.15, "triangle");
      return;
    }

    // Trigger Shoot
    lastShotTimeRef.current = now;
    setIsShootingAnim(true);
    setFlashTick(1);
    setPlayerAmmo((a) => Math.max(0, a - activeWeapon.ammoCost));

    // Synthesize Weapon Sounds
    if (activeWeaponIdx === 0) {
      sfx.playLaser(880, 220, 0.15, "sawtooth");
    } else if (activeWeaponIdx === 1) {
      sfx.playLaser(400, 80, 0.25, "sawtooth");
    } else {
      // Supernova Cannon
      sfx.playLaser(1200, 50, 0.45, "sawtooth");
    }

    // End shot muzzle flash after 120ms
    setTimeout(() => {
      setIsShootingAnim(false);
      setFlashTick(0);
    }, 120);

    // Calculate Hit Check in ray direction
    // Center of the screen check: ray is casted straight forward (player's angle)
    const player = playerRef.current;
    let closestEnemy: SpriteEntity | null = null;
    let closestEnemyDist = 999;

    spritesRef.current.forEach((sp) => {
      if (sp.isDead || sp.type === "medkit" || sp.type === "ammo" || sp.type === "armor" || sp.type === "explosion") return;

      // Distance and angle
      const dx = sp.x - player.x;
      const dy = sp.y - player.y;
      const dist = Math.hypot(dx, dy);

      // Angle of enemy relative to player direction
      let enemyAngle = Math.atan2(dy, dx);
      let angleDiff = enemyAngle - player.angle;

      // Normalize angle difference to -PI to PI
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;

      // If enemy is within the crosshair beam width (approx 0.15 radians)
      const allowedSpan = 0.15 + (activeWeaponIdx === 1 ? 0.08 : 0); // shotgun has wider spread
      if (Math.abs(angleDiff) < allowedSpan && dist < closestEnemyDist) {
        // Is it behind a wall? We can check the z-buffer depth at the center column
        const centerCol = Math.floor(320 / 2); // assuming width 320 for Raycaster
        const wallDepth = zBufferRef.current[centerCol] || 999;
        
        if (dist < wallDepth) {
          closestEnemy = sp;
          closestEnemyDist = dist;
        }
      }
    });

    if (closestEnemy) {
      const sp = closestEnemy as SpriteEntity;
      const dmg = activeWeapon.damage;
      sp.health = Math.max(0, sp.health - dmg);
      sp.alert = true; // Alerts enemy of player presence

      // Calculate score increase on impact
      const pts = dmg * 2;
      setScore((s) => {
        const next = s + pts;
        onScoreChange(next);
        if (next > highScore) {
          setHighScore(next);
          onHighScoreChange(next);
        }
        return next;
      });

      addLog(`🎯 Онов! ${sp.type === "drone" ? "Дрон" : sp.type === "guard" ? "🤖 Хамгаалагч" : "👹 Супер Босс"} - ${dmg} хохирол`);
      sfx.playLaser(200, 400, 0.1, "sine");

      if (sp.health <= 0) {
        sp.isDead = true;
        sp.emoji = "💥"; // Explosion state
        sp.type = "explosion";
        sp.deathTick = 12; // animation timer

        setScore((s) => s + 500);
        setKillsCount((k) => {
          const nextKills = k + 1;
          // Check if all enemies killed to advance wave
          const aliveEnemies = spritesRef.current.filter(
            (item) => !item.isDead && (item.type === "drone" || item.type === "guard" || item.type === "boss")
          ).length;

          if (aliveEnemies === 0) {
            handleWaveClear();
          }
          return nextKills;
        });

        addLog(`💀 Дайсан устгагдлаа! +500 оноо`);
        sfx.playExplosion();
      }
    } else {
      addLog("💨 Буудалт хоосон агаарт туслаа...");
    }
  };

  const handleWaveClear = () => {
    sfx.playVictory();
    triggerToast(`🎉 Түвшин ${activeWave} АМЖИЛТТАЙ ДАВЛАА!`);
    
    if (activeWave < 5) {
      const nextW = activeWave + 1;
      setActiveWave(nextW);
      setTimeout(() => {
        initLevel(nextW);
      }, 1500);
    } else {
      setIsPlaying(false);
      triggerToast("🏆 БАЯР ХҮРГЭЕ! ТА БҮХ КИБЕР ЛАБИРИНТЫГ ДАВЖ АМЬД ГАРЛАА!");
      addLog("🏆 ТА ГЭР ЛАБИРИНТЫН ЯЛАГЧ БОЛЛОО!");
    }
  };

  // Core physical update and raycasting render loop
  useEffect(() => {
    if (!isPlaying) {
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
      return;
    }

    const runRaycastFrame = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        animFrameId.current = requestAnimationFrame(runRaycastFrame);
        return;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        animFrameId.current = requestAnimationFrame(runRaycastFrame);
        return;
      }

      const width = canvas.width;
      const height = canvas.height;

      // --- 1. PLAYER INPUT HANDLING & COLLISION DETECTION ---
      const p = playerRef.current;
      const keys = keysPressedRef.current;

      // Turning rotation
      if (keys["a"] || keys["arrowleft"]) {
        p.angle -= p.turnSpeed;
      }
      if (keys["d"] || keys["arrowright"]) {
        p.angle += p.turnSpeed;
      }

      // Keep angle within [0, 2*PI]
      if (p.angle < 0) p.angle += Math.PI * 2;
      if (p.angle > Math.PI * 2) p.angle -= Math.PI * 2;

      // Forward / Backward translation with collision check
      let moveStepX = 0;
      let moveStepY = 0;

      if (keys["w"] || keys["arrowup"]) {
        moveStepX += Math.cos(p.angle) * p.speed;
        moveStepY += Math.sin(p.angle) * p.speed;
      }
      if (keys["s"] || keys["arrowdown"]) {
        moveStepX -= Math.cos(p.angle) * p.speed;
        moveStepY -= Math.sin(p.angle) * p.speed;
      }

      // Simple slide along walls collision detection
      const nextX = p.x + moveStepX;
      const nextY = p.y + moveStepY;

      // Check boundaries
      if (MAP[Math.floor(p.y)][Math.floor(nextX)] === 0) {
        p.x = nextX;
      }
      if (MAP[Math.floor(nextY)][Math.floor(p.x)] === 0) {
        p.y = nextY;
      }

      // --- 2. ENEMY AI PATHFINDING & COMBAT ACTION ---
      spritesRef.current.forEach((sp) => {
        if (sp.isDead) return;

        // Pickups collision checking
        if (sp.type === "medkit" || sp.type === "ammo" || sp.type === "armor") {
          const distToPlayer = Math.hypot(sp.x - p.x, sp.y - p.y);
          if (distToPlayer < 0.4) {
            sp.isDead = true;
            sfx.playPowerup();
            
            if (sp.type === "medkit") {
              setPlayerHealth((h) => Math.min(100, h + 30));
              addLog("❤️ Эрүүл мэнд +30 сэргэлээ!");
            } else if (sp.type === "ammo") {
              setPlayerAmmo((a) => a + 15);
              addLog("📦 Сум +15 сум нэмэгдлээ!");
            } else if (sp.type === "armor") {
              setPlayerArmor((ar) => Math.min(100, ar + 40));
              addLog("🛡️ Хамгаалалт +40 нэмэгдлээ!");
            }
          }
          return;
        }

        // Explosion particle decrease
        if (sp.type === "explosion") {
          sp.deathTick--;
          if (sp.deathTick <= 0) {
            sp.isDead = true;
          }
          return;
        }

        // Enemy behaviour: Drone/Guard patrol & shoot back
        const dx = p.x - sp.x;
        const dy = p.y - sp.y;
        const dist = Math.hypot(dx, dy);

        // Alert check if within eyesight
        if (dist < 6.5) {
          sp.alert = true;
        }

        if (sp.alert) {
          // Slowly face and wander toward the player
          const moveAngle = Math.atan2(dy, dx);
          const aiSpeed = sp.type === "boss" ? 0.015 : 0.025;
          const nextAIX = sp.x + Math.cos(moveAngle) * aiSpeed;
          const nextAIY = sp.y + Math.sin(moveAngle) * aiSpeed;

          // Wall safety check
          if (MAP[Math.floor(sp.y)][Math.floor(nextAIX)] === 0) {
            sp.x = nextAIX;
          }
          if (MAP[Math.floor(nextAIY)][Math.floor(sp.x)] === 0) {
            sp.y = nextAIY;
          }

          // Enemy fires at player periodically depending on distance
          if (dist < 4.5 && Math.random() < 0.012) {
            // Shoots!
            sfx.playHurt();
            const dmgToPlayer = sp.type === "boss" ? 20 : sp.type === "guard" ? 12 : 6;
            
            setPlayerArmor((ar) => {
              let nextArmor = ar;
              let nextHealthDmg = dmgToPlayer;

              if (ar > 0) {
                const absorbed = Math.min(ar, Math.floor(dmgToPlayer * 0.7));
                nextArmor = Math.max(0, ar - absorbed);
                nextHealthDmg = dmgToPlayer - absorbed;
              }

              setPlayerHealth((h) => {
                const nextH = Math.max(0, h - nextHealthDmg);
                if (nextH <= 0) {
                  // Player died
                  setIsPlaying(false);
                  sfx.playHurt();
                  sfx.playLaser(150, 40, 0.5, "sawtooth");
                  triggerToast("💀 ТА ЛАБИРИНТЫН ТУЛААНД ҮРЭГДЛЭЭ. Дахин оролдоно уу!");
                  addLog("💀 Кибер цэргүүдэд ялагдлаа!");
                }
                return nextH;
              });

              return nextArmor;
            });

            addLog(`⚠️ Дайсан таныг онож гэмтээлээ! -${dmgToPlayer} HP`);
          }
        }
      });

      // --- 3. RENDERING ROUTINES: 3D RAYCASTING ENGINE ---
      // Clear screen
      ctx.fillStyle = "#090d16"; // Space deep blue background
      ctx.fillRect(0, 0, width, height);

      // Render Ceiling (Gradient)
      const gradCeil = ctx.createLinearGradient(0, 0, 0, height / 2);
      gradCeil.addColorStop(0, "#020617");
      gradCeil.addColorStop(1, "#1e1b4b");
      ctx.fillStyle = gradCeil;
      ctx.fillRect(0, 0, width, height / 2);

      // Render Floor
      const gradFloor = ctx.createLinearGradient(0, height / 2, 0, height);
      gradFloor.addColorStop(0, "#0f172a");
      gradFloor.addColorStop(1, "#020617");
      ctx.fillStyle = gradFloor;
      ctx.fillRect(0, height / 2, width, height / 2);

      // Raycast across the horizontal columns of screen (320 columns width)
      const FOV = Math.PI / 3; // 60 degrees field of view
      const numRays = width;
      const halfFOV = FOV / 2;
      
      const zBuffer: number[] = [];

      for (let col = 0; col < numRays; col++) {
        // Cast ray relative to player heading direction
        const rayAngle = p.angle - halfFOV + (col / numRays) * FOV;
        const cosAngle = Math.cos(rayAngle);
        const sinAngle = Math.sin(rayAngle);

        // Distance stepping (DDA algorithm simplified for performance)
        let distance = 0;
        let hitWall = false;
        let wallType = 1;
        let wallSide = 0; // 0 = vertical collision, 1 = horizontal

        let rayX = p.x;
        let rayY = p.y;

        const maxRayDist = 16.0;
        const step = 0.05;

        while (!hitWall && distance < maxRayDist) {
          distance += step;
          rayX = p.x + cosAngle * distance;
          rayY = p.y + sinAngle * distance;

          const mapX = Math.floor(rayX);
          const mapY = Math.floor(rayY);

          // Boundaries checking
          if (mapX < 0 || mapX >= MAP_SIZE || mapY < 0 || mapY >= MAP_SIZE) {
            hitWall = true;
            distance = maxRayDist;
            break;
          }

          const cell = MAP[mapY][mapX];
          if (cell > 0) {
            hitWall = true;
            wallType = cell;

            // Determine if horizontal or vertical face hit for shading
            const relativeX = rayX - mapX;
            const relativeY = rayY - mapY;
            if (Math.abs(relativeX - 0.5) > Math.abs(relativeY - 0.5)) {
              wallSide = 0;
            } else {
              wallSide = 1;
            }
          }
        }

        // Correct for fish-eye lens distortion
        const correctedDist = distance * Math.cos(rayAngle - p.angle);
        zBuffer.push(correctedDist);

        // Draw the vertical sliver of wall on the canvas
        const wallHeight = Math.min(height, Math.floor(height / (correctedDist + 0.001)));

        // Style/Color based on wall types
        let wallColor = "#475569"; // grey standard
        if (wallType === 1) wallColor = "#312e81"; // dark indigo
        else if (wallType === 2) wallColor = "#0284c7"; // deep sky blue
        else if (wallType === 3) wallColor = "#4f46e5"; // neon violet

        // Apply distance shading
        const shadeFactor = Math.max(0.15, 1 - correctedDist / 12);
        
        ctx.strokeStyle = wallColor;
        ctx.lineWidth = 1;

        // Draw column slice
        const sliceTop = Math.floor((height - wallHeight) / 2);
        
        // Solid wall color stroke
        ctx.strokeStyle = wallColor;
        ctx.beginPath();
        ctx.moveTo(col, sliceTop);
        ctx.lineTo(col, sliceTop + wallHeight);
        ctx.stroke();

        // Shading shadows (dark overlays)
        ctx.strokeStyle = `rgba(0, 0, 0, ${1 - shadeFactor + (wallSide === 1 ? 0.15 : 0)})`;
        ctx.beginPath();
        ctx.moveTo(col, sliceTop);
        ctx.lineTo(col, sliceTop + wallHeight);
        ctx.stroke();
      }

      zBufferRef.current = zBuffer;

      // --- 4. SPRITES PROJECTING & RENDERING (Medkits / Enemies) ---
      // Sort sprites by distance so closer sprites render over further ones
      const sortedSprites = [...spritesRef.current]
        .map((sp) => {
          const dx = sp.x - p.x;
          const dy = sp.y - p.y;
          return {
            ...sp,
            dist: Math.hypot(dx, dy),
            dx,
            dy
          };
        })
        .sort((a, b) => b.dist - a.dist);

      sortedSprites.forEach((sp) => {
        if (sp.isDead && sp.type !== "explosion") return;
        if (sp.dist < 0.1) return;

        // Transform relative sprite position to camera coordinate space
        // Using player angle to orient space
        const cos = Math.cos(-p.angle);
        const sin = Math.sin(-p.angle);
        
        // Forward depth transform
        const spriteDepthX = sp.dx * cos - sp.dy * sin;
        // Horizontal camera transform
        const spriteLateralY = sp.dx * sin + sp.dy * cos;

        // Only draw if in front of player camera plane
        if (spriteDepthX > 0.15) {
          // Project screen columns
          const projX = Math.floor((width / 2) * (1 + spriteLateralY / spriteDepthX));
          const spriteSizeOnScreen = Math.floor(Math.abs((height / spriteDepthX) * sp.size));
          
          const sX = projX - spriteSizeOnScreen / 2;
          const sY = Math.floor((height - spriteSizeOnScreen) / 2);

          // Simple slice by slice depth occluding check
          for (let stripe = sX; stripe < sX + spriteSizeOnScreen; stripe++) {
            if (stripe >= 0 && stripe < width) {
              // Depth buffer check (is wall closer than sprite?)
              if (zBuffer[stripe] > spriteDepthX) {
                // Draw a vertical strip of sprite color / text
                ctx.fillStyle = sp.color;
                
                // Draw sprite body
                if (stripe === Math.floor(projX)) {
                  // Draw the emoji avatar in center
                  ctx.fillStyle = "#ffffff";
                  ctx.font = `${Math.max(10, spriteSizeOnScreen)}px sans-serif`;
                  ctx.textAlign = "center";
                  ctx.textBaseline = "middle";
                  ctx.fillText(sp.emoji, projX, sY + spriteSizeOnScreen / 2);

                  // Draw a mini Health bar above active alert enemies
                  if (sp.type !== "medkit" && sp.type !== "ammo" && sp.type !== "armor" && sp.type !== "explosion" && sp.alert) {
                    const barW = Math.max(14, spriteSizeOnScreen * 0.7);
                    const barH = 4;
                    const barX = projX - barW / 2;
                    const barY = sY - 8;

                    // Red back
                    ctx.fillStyle = "#dc2626";
                    ctx.fillRect(barX, barY, barW, barH);
                    
                    // Green active
                    ctx.fillStyle = "#22c55e";
                    const activeW = barW * (sp.health / sp.maxHealth);
                    ctx.fillRect(barX, barY, activeW, barH);
                  }
                }
              }
            }
          }
        }
      });

      // --- 5. RENDER GUN HUD OVERLAY ---
      const gunSwayX = keys["w"] || keys["s"] || keys["a"] || keys["d"] 
        ? Math.sin(Date.now() * 0.012) * 12 
        : 0;
      const gunSwayY = keys["w"] || keys["s"] || keys["a"] || keys["d"] 
        ? Math.abs(Math.cos(Date.now() * 0.012)) * 6 
        : 0;

      const centerColX = width / 2;
      const bottomY = height;

      // Draw crosshair at exact screen center
      ctx.strokeStyle = "rgba(34, 197, 94, 0.6)"; // glowing emerald green
      ctx.lineWidth = 1.5;
      
      ctx.beginPath();
      ctx.arc(centerColX, height / 2, 5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(centerColX - 10, height / 2);
      ctx.lineTo(centerColX - 3, height / 2);
      ctx.moveTo(centerColX + 3, height / 2);
      ctx.lineTo(centerColX + 10, height / 2);
      ctx.moveTo(centerColX, height / 2 - 10);
      ctx.lineTo(centerColX, height / 2 - 3);
      ctx.moveTo(centerColX, height / 2 + 3);
      ctx.lineTo(centerColX, height / 2 + 10);
      ctx.stroke();

      // Laser beam flash when shooting
      if (isShootingAnim) {
        ctx.strokeStyle = activeWeapon.color;
        ctx.lineWidth = activeWeapon.beamWidth;
        ctx.beginPath();
        ctx.moveTo(centerColX, height / 2 + 15);
        ctx.lineTo(centerColX + gunSwayX, bottomY - 30 + gunSwayY);
        ctx.stroke();

        // Muzzle Flash
        const flashGrad = ctx.createRadialGradient(
          centerColX, height / 2 + 15, 2,
          centerColX, height / 2 + 15, 30
        );
        flashGrad.addColorStop(0, "#ffffff");
        flashGrad.addColorStop(0.3, activeWeapon.color);
        flashGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = flashGrad;
        ctx.beginPath();
        ctx.arc(centerColX, height / 2 + 15, 30, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Weapon Sprite/Emoji Frame
      ctx.save();
      ctx.translate(centerColX + gunSwayX, bottomY + gunSwayY);
      
      // Retro Weapon Frame
      ctx.fillStyle = "#ffffff";
      ctx.font = `${isShootingAnim ? "84px" : "72px"} sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(activeWeapon.emoji, 0, 10);

      ctx.restore();

      // Damage screen-shake/red flash indicators
      if (playerHealth < 40) {
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.15 + Math.sin(Date.now() * 0.01) * 0.1})`;
        ctx.lineWidth = 12;
        ctx.strokeRect(0, 0, width, height);
      }

      animFrameId.current = requestAnimationFrame(runRaycastFrame);
    };

    animFrameId.current = requestAnimationFrame(runRaycastFrame);
    return () => {
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
    };
  }, [isPlaying, activeWeaponIdx, isShootingAnim, activeWave]);

  // Mini-map drawing calculations
  const renderMinimap = () => {
    const scale = 4;
    const miniMapWidth = MAP_SIZE * scale;
    const miniMapHeight = MAP_SIZE * scale;

    return (
      <div className="absolute top-3 left-3 bg-slate-900/80 border border-slate-700/60 p-1.5 rounded-xl flex flex-col gap-1 select-none pointer-events-none">
        <div className="text-[8px] font-mono font-bold text-slate-300 tracking-wider">ГАЗАР (MINIMAP)</div>
        <div 
          className="relative overflow-hidden rounded bg-slate-950/90" 
          style={{ width: miniMapWidth, height: miniMapHeight }}
        >
          {MAP.map((rowArr, y) => 
            rowArr.map((cell, x) => {
              if (cell === 0) return null;
              return (
                <div 
                  key={`${x}-${y}`} 
                  className="absolute bg-indigo-500/80" 
                  style={{
                    left: x * scale,
                    top: y * scale,
                    width: scale,
                    height: scale
                  }}
                />
              );
            })
          )}
          
          {/* Active sprites on mini-map */}
          {spritesRef.current.map((sp) => {
            if (sp.isDead) return null;
            let spCol = "bg-purple-500";
            if (sp.type === "medkit") spCol = "bg-red-500";
            if (sp.type === "ammo") spCol = "bg-yellow-500";
            if (sp.type === "armor") spCol = "bg-blue-500";
            if (sp.type === "guard") spCol = "bg-red-600";
            if (sp.type === "boss") spCol = "bg-pink-600 animate-pulse";

            return (
              <div 
                key={sp.id} 
                className={`absolute w-1 h-1 rounded-full ${spCol}`}
                style={{
                  left: sp.x * scale - 0.5,
                  top: sp.y * scale - 0.5
                }}
              />
            );
          })}

          {/* Player pointer dot */}
          <div 
            className="absolute w-1.5 h-1.5 bg-green-400 rounded-full"
            style={{
              left: playerRef.current.x * scale - 1,
              top: playerRef.current.y * scale - 1
            }}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3" id="cyber-raycaster-arena">
      {/* HUD Header */}
      <div className="bg-[#0f172a] text-white p-3 rounded-2xl shadow-md border border-slate-800 flex justify-between items-center select-none">
        <div className="flex items-center gap-2">
          <span className="text-2xl animate-pulse">🌌</span>
          <div>
            <h2 className="font-mono text-sm font-black tracking-wide text-cyan-400">CYBER LABYRINTH 3D</h2>
            <p className="text-[9px] text-slate-400 uppercase tracking-wider font-mono">Шууд Хөтөч дээрээ Тоглох Анхны 3D FPS Тоглоом!</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-slate-800/80 px-2.5 py-1 rounded-full text-xs font-mono flex items-center gap-1 border border-slate-700">
            <Trophy className="w-3.5 h-3.5 text-yellow-400 animate-bounce" />
            <span>ОНОО: <strong className="text-yellow-400 font-bold">{score}</strong></span>
          </div>

          <button 
            onClick={toggleMute}
            className="p-1.5 hover:bg-slate-800 rounded-full transition-colors text-slate-300"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Game Segment */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        
        {/* LHS: Weapon Loadouts Control Card */}
        <div className="lg:col-span-3 bg-white border border-gray-100 rounded-2xl p-3 flex flex-col justify-between shadow-xs select-none">
          <div>
            <div className="flex items-center gap-1.5 mb-3 border-b border-gray-100 pb-2">
              <Flame className="w-4 h-4 text-orange-500" />
              <h3 className="text-xs font-bold font-mono text-slate-700 uppercase">Зэвсэг Сонгох (Weapons)</h3>
            </div>

            <div className="space-y-2.5">
              {WEAPONS.map((weap, idx) => (
                <button
                  key={weap.name}
                  onClick={() => handleSelectWeapon(idx)}
                  className={`w-full flex items-center justify-between p-2 rounded-xl border text-left transition-all ${
                    idx === activeWeaponIdx 
                      ? "bg-slate-900 text-white border-slate-800 shadow-sm font-bold" 
                      : "bg-slate-50 border-gray-100 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl bg-white/10 w-9 h-9 rounded-lg flex items-center justify-center">
                      {weap.emoji}
                    </span>
                    <div>
                      <h4 className="text-xs font-bold">{weap.name}</h4>
                      <p className={`text-[8px] font-mono uppercase ${idx === activeWeaponIdx ? "text-cyan-400" : "text-gray-400"}`}>
                        Сумны зардал: {weap.ammoCost} | Хохирол: {weap.damage}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-gray-400">0{idx + 1}</span>
                </button>
              ))}
            </div>

            {/* Combat Logs display */}
            <div className="mt-4 border-t border-gray-100 pt-3">
              <span className="text-[9px] font-mono font-bold text-gray-400 uppercase tracking-wider block mb-1.5">Тулааны Лог (Log)</span>
              <div className="bg-slate-950 p-2 rounded-xl text-[9px] font-mono leading-relaxed text-cyan-500/90 min-h-[70px] space-y-1">
                {combatLog.map((log, idx) => (
                  <div key={idx} className="truncate">
                    {log}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-3 text-[10px] text-gray-400 font-mono leading-relaxed mt-3 border-t border-gray-100">
            ⌨️ Товчлуурууд: <br />
            <span className="text-black font-bold">W, S, A, D / Arrow Keys</span> - Хөдлөх, Эргэх <br />
            <span className="text-black font-bold">1, 2, 3</span> - Зэвсэг солих <br />
            <span className="text-rose-500 font-bold">Space bar / Click</span> - Галлах
          </div>
        </div>

        {/* MID & CONTROLLER: Canvas Visual Board */}
        <div className="lg:col-span-9 flex flex-col gap-3">
          
          {/* Main Raycaster Stage view box */}
          <div className="relative bg-black rounded-3xl overflow-hidden border-4 border-slate-900 shadow-xl flex items-center justify-center min-h-[320px]">
            {isPlaying ? (
              <>
                <canvas
                  ref={canvasRef}
                  width={320}
                  height={180}
                  className="w-full h-auto max-w-full aspect-video block bg-[#030712] rounded-2xl select-none"
                  onClick={fireActiveWeapon}
                />
                
                {/* 2D Mini-map Overlay */}
                {renderMinimap()}

                {/* Cyber HUD overlay at the top-right */}
                <div className="absolute top-3 right-3 bg-slate-950/80 border border-slate-800 p-2 rounded-xl select-none text-[9px] font-mono text-cyan-400 text-right pointer-events-none">
                  ТҮВШИН: <span className="font-bold text-white text-xs">{activeWave}</span> / 5 <br />
                  ҮЛДЭСЭН ДАЙСАН: <span className="font-bold text-rose-400 text-xs">
                    {spritesRef.current.filter((item) => !item.isDead && (item.type === "drone" || item.type === "guard" || item.type === "boss")).length}
                  </span>
                </div>
              </>
            ) : (
              <div className="p-8 text-center max-w-md flex flex-col items-center gap-4 text-white py-12 select-none">
                <span className="text-5xl animate-bounce">👾</span>
                <h3 className="text-lg font-mono font-black text-cyan-400 tracking-wide uppercase">CYBER LABYRINTH 3D</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Булан бүрээс довтлох кибер дайснуудыг хурдтайгаар устгаж, Лабиринтны харанхуй замуудаас эрүүл мэнд, сум олж амьд гараарай!
                </p>
                <button
                  onClick={startGame}
                  className="flex items-center gap-2 bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-600 hover:from-cyan-600 hover:to-purple-700 active:scale-95 text-white font-bold px-8 py-3 rounded-2xl shadow-lg font-mono tracking-wider transition-all cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" /> ТОГЛООМЫГ ЭХЛҮҮЛЭХ
                </button>
              </div>
            )}
          </div>

          {/* Active Player Status Bar & Controller (DOOM retro UI styling) */}
          {isPlaying && (
            <div className="bg-slate-950 border-4 border-slate-800 p-3 rounded-2xl select-none grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
              
              {/* Player Face / Status indicator */}
              <div className="bg-slate-900 border border-slate-800 px-3 py-2 rounded-xl flex items-center justify-between text-center">
                <span className="text-3xl">
                  {playerHealth <= 0 ? "💀" : playerHealth < 30 ? "😰" : playerHealth < 60 ? "😐" : "😎"}
                </span>
                <div className="text-left flex-1 pl-3">
                  <span className="text-[8px] font-mono text-slate-400 block uppercase">ХОЛБООЧ</span>
                  <span className="text-xs font-mono font-bold text-white">ТӨГӨЛДӨР (Та)</span>
                </div>
              </div>

              {/* Stat 1: Health */}
              <div className="bg-slate-900 border border-slate-800 px-3 py-2 rounded-xl flex items-center justify-between">
                <Activity className="w-5 h-5 text-red-500 animate-pulse" />
                <div className="text-right">
                  <span className="text-[8px] font-mono text-slate-400 block uppercase">ЭРҮҮЛ МЭНД (HP)</span>
                  <span className={`text-xl font-mono font-black ${playerHealth < 35 ? "text-red-500 animate-pulse" : "text-emerald-400"}`}>
                    {playerHealth}%
                  </span>
                </div>
              </div>

              {/* Stat 2: Armor */}
              <div className="bg-slate-900 border border-slate-800 px-3 py-2 rounded-xl flex items-center justify-between">
                <Shield className="w-5 h-5 text-sky-500" />
                <div className="text-right">
                  <span className="text-[8px] font-mono text-slate-400 block uppercase">ХАМГААЛАЛТ (AP)</span>
                  <span className="text-xl font-mono font-black text-sky-400">
                    {playerArmor}%
                  </span>
                </div>
              </div>

              {/* Stat 3: Ammo */}
              <div className="bg-slate-900 border border-slate-800 px-3 py-2 rounded-xl flex items-center justify-between">
                <Zap className="w-5 h-5 text-yellow-400" />
                <div className="text-right">
                  <span className="text-[8px] font-mono text-slate-400 block uppercase">ИДЭВХТЭЙ СУМ</span>
                  <span className={`text-xl font-mono font-black ${playerAmmo < 10 ? "text-red-500" : "text-yellow-400"}`}>
                    {playerAmmo} <span className="text-[10px] text-slate-500">цэнэг</span>
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Touchscreen & Quick Controllers Overlay */}
          {isPlaying && (
            <div className="bg-slate-100 p-3 rounded-2xl border border-gray-200 select-none flex flex-wrap gap-4 items-center justify-between">
              
              {/* Virtual D-pad Movement */}
              <div className="flex gap-1.5 mx-auto md:mx-0">
                <button 
                  onMouseDown={() => { keysPressedRef.current["w"] = true; }}
                  onMouseUp={() => { keysPressedRef.current["w"] = false; }}
                  onTouchStart={(e) => { e.preventDefault(); keysPressedRef.current["w"] = true; }}
                  onTouchEnd={(e) => { e.preventDefault(); keysPressedRef.current["w"] = false; }}
                  className="w-11 h-11 bg-slate-800 text-white hover:bg-slate-700 active:scale-95 rounded-xl text-center flex items-center justify-center font-bold font-mono text-sm shadow-md cursor-pointer"
                >
                  ▲ W
                </button>
                <button 
                  onMouseDown={() => { keysPressedRef.current["s"] = true; }}
                  onMouseUp={() => { keysPressedRef.current["s"] = false; }}
                  onTouchStart={(e) => { e.preventDefault(); keysPressedRef.current["s"] = true; }}
                  onTouchEnd={(e) => { e.preventDefault(); keysPressedRef.current["s"] = false; }}
                  className="w-11 h-11 bg-slate-800 text-white hover:bg-slate-700 active:scale-95 rounded-xl text-center flex items-center justify-center font-bold font-mono text-sm shadow-md cursor-pointer"
                >
                  ▼ S
                </button>
                <button 
                  onMouseDown={() => { keysPressedRef.current["a"] = true; }}
                  onMouseUp={() => { keysPressedRef.current["a"] = false; }}
                  onTouchStart={(e) => { e.preventDefault(); keysPressedRef.current["a"] = true; }}
                  onTouchEnd={(e) => { e.preventDefault(); keysPressedRef.current["a"] = false; }}
                  className="w-11 h-11 bg-slate-800 text-white hover:bg-slate-700 active:scale-95 rounded-xl text-center flex items-center justify-center font-bold font-mono text-sm shadow-md cursor-pointer"
                >
                  ◀ A
                </button>
                <button 
                  onMouseDown={() => { keysPressedRef.current["d"] = true; }}
                  onMouseUp={() => { keysPressedRef.current["d"] = false; }}
                  onTouchStart={(e) => { e.preventDefault(); keysPressedRef.current["d"] = true; }}
                  onTouchEnd={(e) => { e.preventDefault(); keysPressedRef.current["d"] = false; }}
                  className="w-11 h-11 bg-slate-800 text-white hover:bg-slate-700 active:scale-95 rounded-xl text-center flex items-center justify-center font-bold font-mono text-sm shadow-md cursor-pointer"
                >
                  ▶ D
                </button>
              </div>

              {/* Shoot Button Trigger */}
              <div className="flex gap-2 w-full md:w-auto items-center justify-end flex-1">
                <button
                  onClick={restartCurrentLevel}
                  className="px-4 py-3 bg-slate-200 hover:bg-slate-300 active:scale-95 font-bold font-mono text-xs text-slate-700 uppercase rounded-xl flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Дахин ачааллах
                </button>

                <button
                  onClick={fireActiveWeapon}
                  className="flex-1 md:flex-initial px-8 py-3.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-extrabold font-mono text-sm uppercase rounded-xl flex items-center justify-center gap-2 shadow-lg hover:shadow-rose-600/20 transition-all cursor-pointer"
                >
                  <Crosshair className="w-4 h-4 fill-white animate-spin-slow" /> ГАЛЛАХ (FIRE)
                </button>
              </div>

            </div>
          )}

        </div>
      </div>
    </div>
  );
};

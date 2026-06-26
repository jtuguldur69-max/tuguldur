import React, { useState, useEffect, useRef } from "react";
import { 
  Send, 
  MessageSquare, 
  Gamepad2, 
  Trophy, 
  Users, 
  Volume2, 
  VolumeX, 
  RefreshCw, 
  Compass, 
  Sparkles, 
  ChevronRight,
  Anchor,
  Skull,
  User,
  Zap,
  Sword
} from "lucide-react";

interface PlatoGameProps {
  onScoreChange: (score: number) => void;
  onHighScoreChange: (highScore: number) => void;
  triggerToast: (msg: string) => void;
}

// Sound synthesizer using Web Audio API
class PlatoSounds {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;

  private init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  playPop() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(400, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(800, this.ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.1);
  }

  playHit() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.type = "triangle";
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(60, this.ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  playExplosion() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(100, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(20, this.ctx.currentTime + 0.4);
    gain.gain.setValueAtTime(0.4, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.4);
  }

  playWin() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const notes = [261.63, 329.63, 392.00, 523.25];
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, this.ctx!.currentTime + idx * 0.1);
      gain.gain.setValueAtTime(0.2, this.ctx!.currentTime + idx * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx!.currentTime + idx * 0.1 + 0.25);
      osc.start(this.ctx!.currentTime + idx * 0.1);
      osc.stop(this.ctx!.currentTime + idx * 0.1 + 0.25);
    });
  }

  playLose() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const notes = [311.13, 277.18, 220.00];
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, this.ctx!.currentTime + idx * 0.15);
      gain.gain.setValueAtTime(0.25, this.ctx!.currentTime + idx * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx!.currentTime + idx * 0.15 + 0.3);
      osc.start(this.ctx!.currentTime + idx * 0.15);
      osc.stop(this.ctx!.currentTime + idx * 0.15 + 0.3);
    });
  }
}

const sfx = new PlatoSounds();

// Participant User Profile types
interface Friend {
  id: string;
  name: string;
  avatar: string;
  level: number;
  status: "online" | "playing" | "idle";
  gameScore: number;
}

interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  isSystem?: boolean;
  avatar?: string;
  timestamp: string;
}

// 8-Ball Ball State
interface BilliardBall {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  number?: number;
  pocketed: boolean;
}

export const PlatoGame: React.FC<PlatoGameProps> = ({
  onScoreChange,
  onHighScoreChange,
  triggerToast,
}) => {
  // Navigation tabs inside Plato Game
  const [activeGame, setActiveGame] = useState<"pool" | "seabattle" | "werewolf">("pool");
  const [isMuted, setIsMuted] = useState(false);
  const [roomScore, setRoomScore] = useState(0);
  const [roomHighScore, setRoomHighScore] = useState(0);

  // Social Panel States
  const [friendsList, setFriendsList] = useState<Friend[]>([
    { id: "tuguldur", name: "Төгөлдөр (Та)", avatar: "🤖", level: 14, status: "online", gameScore: 920 },
    { id: "bold", name: "Болд Багш", avatar: "👨‍🏫", level: 11, status: "online", gameScore: 680 },
    { id: "amaraa", name: "Амараа Найз", avatar: "🥤", level: 9, status: "playing", gameScore: 540 },
    { id: "sarnai", name: "Сарнай", avatar: "🌸", level: 10, status: "online", gameScore: 710 },
    { id: "bat", name: "Баттулга", avatar: "🦁", level: 12, status: "idle", gameScore: 820 },
  ]);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { id: "1", sender: "Систем", text: "Плато Монгол өрөөнд тавтай морил! Та өрөөний чат ашиглаж бусадтай холбогдоорой.", isSystem: true, timestamp: "19:42" },
    { id: "2", sender: "Амараа Найз", text: "Найзуудаа, 8-Ball Pool тоглох уу? Би үнэхээр сайн ухаж сурсан шүү!", avatar: "🥤", timestamp: "19:42" },
    { id: "3", sender: "Болд Багш", text: "Баяр хүргэе! Маш сонирхолтой тоглоомууд байна.", avatar: "👨‍🏫", timestamp: "19:43" },
  ]);
  const [typedMessage, setTypedMessage] = useState("");

  // Game 1: 8-Ball Pool state variables
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cueBallAngle, setCueBallAngle] = useState(0); // in radians
  const [cuePower, setCuePower] = useState(40); // 0 to 100
  const [poolGameState, setPoolGameState] = useState<"ready" | "moving" | "victory">("ready");
  const ballsRef = useRef<BilliardBall[]>([]);
  const poolAnimId = useRef<number | null>(null);

  // Game 2: Sea Battle (Battleship) state variables
  // 5x5 grid
  const [playerShips, setPlayerShips] = useState<boolean[][]>([
    [true, false, false, false, true],
    [false, false, false, false, false],
    [true, true, false, false, false],
    [false, false, false, true, false],
    [false, false, false, false, false],
  ]);
  const [opponentShips, setOpponentShips] = useState<boolean[][]>([
    [false, true, true, false, false],
    [false, false, false, false, true],
    [true, false, false, false, false],
    [false, false, false, false, false],
    [true, false, false, true, false],
  ]);
  const [playerShots, setPlayerShots] = useState<string[][]>([
    ["", "", "", "", ""],
    ["", "", "", "", ""],
    ["", "", "", "", ""],
    ["", "", "", "", ""],
    ["", "", "", "", ""],
  ]);
  const [opponentShots, setOpponentShots] = useState<string[][]>([
    ["", "", "", "", ""],
    ["", "", "", "", ""],
    ["", "", "", "", ""],
    ["", "", "", "", ""],
    ["", "", "", "", ""],
  ]);
  const [battleTurn, setBattleTurn] = useState<"player" | "opponent">("player");
  const [battleStatusText, setBattleStatusText] = useState("Таны ээлж! Сонгосон цэг рүү галлаарай.");

  // Game 3: Werewolf / Mafia State Variables
  const [werewolfPhase, setWerewolfPhase] = useState<"lobby" | "night" | "day" | "vote" | "end">("lobby");
  const [playersAlive, setPlayersAlive] = useState<Record<string, { alive: boolean; role: string; name: string; avatar: string }>>({
    "steve": { alive: true, role: "Тоглогч (Villager)", name: "Төгөлдөр (Та)", avatar: "🤖" },
    "amaraa": { alive: true, role: "Villager", name: "Амараа", avatar: "🥤" },
    "sarnai": { alive: true, role: "Doctor", name: "Сарнай", avatar: "🌸" },
    "bold": { alive: true, role: "Werewolf", name: "Болд Багш", avatar: "👨‍🏫" },
    "bat": { alive: true, role: "Seer", name: "Баттулга", avatar: "🦁" },
  });
  const [werewolfNarrator, setWerewolfNarrator] = useState("Тоглоом эхлэхэд бэлэн байна. 'Эхлүүлэх' товчийг дарна уу.");
  const [mafiaAccusations, setMafiaAccusations] = useState<string[]>([]);

  // Update scores to App
  const updateScore = (pts: number) => {
    setRoomScore((prev) => {
      const next = prev + pts;
      onScoreChange(next);
      if (next > roomHighScore) {
        setRoomHighScore(next);
        onHighScoreChange(next);
      }
      return next;
    });
  };

  const handleMuteToggle = () => {
    sfx.muted = !isMuted;
    setIsMuted(!isMuted);
    triggerToast(sfx.muted ? "Дуу хаагдлаа 🔇" : "Дуу нээгдлээ 🔊");
  };

  // Chat message sending
  const postChatMessage = (sender: string, text: string, avatar: string = "🤖") => {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setChatMessages((prev) => [
      ...prev,
      { id: String(Date.now() + Math.random()), sender, text, avatar, timestamp: time }
    ].slice(-16)); // keep last 16 messages
  };

  const handleSendTypedMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!typedMessage.trim()) return;

    postChatMessage("Төгөлдөр (Та)", typedMessage, "🤖");
    sfx.playPop();
    const userMsg = typedMessage.toLowerCase();
    setTypedMessage("");

    // Simulate reactive responses from friends
    setTimeout(() => {
      let replyText = "Пүү тасархай шүү! Дараагийн тоглоом хэзээ бэ?";
      let replier = friendsList[Math.floor(Math.random() * friendsList.length)];
      while (replier.id === "tuguldur") {
        replier = friendsList[Math.floor(Math.random() * friendsList.length)];
      }

      if (userMsg.includes("pool") || userMsg.includes("8") || userMsg.includes("бөмбөг")) {
        replyText = "8-Ball бол миний дуртай тоглоом. Би цохиход бэлэн байна!";
      } else if (userMsg.includes("battle") || userMsg.includes("усан") || userMsg.includes("онгоц")) {
        replyText = "Баруун дээд буланг хамгаалаарай! Би буудаад дууслаа.";
      } else if (userMsg.includes("werewolf") || userMsg.includes("мафи")) {
        replyText = "Би чоно биш шүү! Надад битгий итгэхгүй бай л даа 😂";
      } else if (userMsg.includes("сайн") || userMsg.includes("hello") || userMsg.includes("hi")) {
        replyText = "Сайн уу найзаа! Ямар тоглоомоор өрсөлдөх үү?";
      }

      postChatMessage(replier.name, replyText, replier.avatar);
    }, 1200);
  };

  // ==================== GAME 1: 8-BALL POOL SIMULATION ====================
  const initPoolGame = () => {
    const radius = 8;
    const list: BilliardBall[] = [];

    // Cue ball
    list.push({ id: 0, x: 140, y: 130, vx: 0, vy: 0, radius, color: "#ffffff", pocketed: false });

    // Target Balls in pyramid triangle form
    const startX = 360;
    const startY = 130;
    const colors = ["#facc15", "#1d4ed8", "#dc2626", "#8b5cf6", "#f97316", "#16a34a", "#b91c1c", "#1e1b4b", "#65a30d", "#475569"];
    let ballId = 1;

    for (let col = 0; col < 4; col++) {
      for (let row = 0; row <= col; row++) {
        const offsetColX = col * (radius * 1.73);
        const offsetRowY = row * (radius * 2) - col * radius;
        list.push({
          id: ballId,
          x: startX + offsetColX,
          y: startY + offsetRowY,
          vx: 0,
          vy: 0,
          radius,
          color: colors[(ballId - 1) % colors.length],
          number: ballId,
          pocketed: false,
        });
        ballId++;
      }
    }

    ballsRef.current = list;
    setPoolGameState("ready");
  };

  // Launch Cue ball
  const strikeCueBall = () => {
    if (poolGameState !== "ready") return;

    const cueBall = ballsRef.current[0];
    if (!cueBall) return;

    // Angle and speed
    const force = (cuePower / 100) * 16;
    cueBall.vx = Math.cos(cueBallAngle) * force;
    cueBall.vy = Math.sin(cueBallAngle) * force;

    sfx.playHit();
    setPoolGameState("moving");
    postChatMessage("Систем", "Төгөлдөр цагаан бөмбөгийг хүчтэй цохилоо!", "🎱");
  };

  // Loop of billiards physics
  useEffect(() => {
    if (activeGame !== "pool") {
      if (poolAnimId.current) cancelAnimationFrame(poolAnimId.current);
      return;
    }

    if (ballsRef.current.length === 0) {
      initPoolGame();
    }

    const runPhysicsTick = () => {
      const ctx = canvasRef.current?.getContext("2d");
      if (!ctx) {
        poolAnimId.current = requestAnimationFrame(runPhysicsTick);
        return;
      }

      const balls = ballsRef.current;
      const width = 480;
      const height = 260;

      // Pool pockets dimensions & positions
      const pockets = [
        { x: 10, y: 10, r: 16 }, // Top left
        { x: width / 2, y: 8, r: 16 }, // Top middle
        { x: width - 10, y: 10, r: 16 }, // Top right
        { x: 10, y: height - 10, r: 16 }, // Bottom left
        { x: width / 2, y: height - 8, r: 16 }, // Bottom middle
        { x: width - 10, y: height - 10, r: 16 }, // Bottom right
      ];

      // Move balls
      let stillMoving = false;

      balls.forEach((ball) => {
        if (ball.pocketed) return;

        ball.x += ball.vx;
        ball.y += ball.vy;

        // Apply friction
        ball.vx *= 0.985;
        ball.vy *= 0.985;

        if (Math.hypot(ball.vx, ball.vy) < 0.1) {
          ball.vx = 0;
          ball.vy = 0;
        } else {
          stillMoving = true;
        }

        // Pocket checking
        pockets.forEach((pock) => {
          if (Math.hypot(ball.x - pock.x, ball.y - pock.y) < pock.r) {
            ball.pocketed = true;
            ball.vx = 0;
            ball.vy = 0;

            if (ball.id === 0) {
              // Scratch cue ball respawn
              setTimeout(() => {
                ball.x = 140;
                ball.y = 130;
                ball.pocketed = false;
                triggerToast("🤕 Scratch! Цагаан бөмбөг нүх рүү орчихлоо.");
                postChatMessage("Систем", "Цагаан бөмбөг нүхэнд орж торгогдлоо.", "🎱");
                sfx.playLose();
              }, 1000);
            } else {
              // Target ball pocketed
              updateScore(100);
              sfx.playWin();
              const chatter = friendsList[Math.floor(Math.random() * friendsList.length)];
              postChatMessage(chatter.name, `😱 Хөөх! №${ball.number} бөмбөгийг маш цэвэрхэн нүхэнд оруулчихлаа шүү!`, chatter.avatar);
            }
          }
        });

        // Boundary rebound (cushion bounces)
        const leftBound = 22;
        const rightBound = width - 22;
        const topBound = 22;
        const bottomBound = height - 22;

        if (ball.x - ball.radius < leftBound) {
          ball.x = leftBound + ball.radius;
          ball.vx = -ball.vx * 0.85;
        }
        if (ball.x + ball.radius > rightBound) {
          ball.x = rightBound - ball.radius;
          ball.vx = -ball.vx * 0.85;
        }
        if (ball.y - ball.radius < topBound) {
          ball.y = topBound + ball.radius;
          ball.vy = -ball.vy * 0.85;
        }
        if (ball.y + ball.radius > bottomBound) {
          ball.y = bottomBound - ball.radius;
          ball.vy = -ball.vy * 0.85;
        }
      });

      // Handle ball-to-ball elastic collisions
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const b1 = balls[i];
          const b2 = balls[j];

          if (b1.pocketed || b2.pocketed) continue;

          const dx = b2.x - b1.x;
          const dy = b2.y - b1.y;
          const dist = Math.hypot(dx, dy);

          if (dist < b1.radius + b2.radius) {
            // Push apart slightly to resolve overlaps
            const overlap = b1.radius + b2.radius - dist;
            const pushX = (dx / dist) * overlap * 0.5;
            const pushY = (dy / dist) * overlap * 0.5;

            b1.x -= pushX;
            b1.y -= pushY;
            b2.x += pushX;
            b2.y += pushY;

            // Simple elastic crash calculations
            const normalX = dx / dist;
            const normalY = dy / dist;

            const tangentX = -normalY;
            const tangentY = normalX;

            const dp1Normal = b1.vx * normalX + b1.vy * normalY;
            const dp1Tangent = b1.vx * tangentX + b1.vy * tangentY;
            const dp2Normal = b2.vx * normalX + b2.vy * normalY;
            const dp2Tangent = b2.vx * tangentX + b2.vy * tangentY;

            // Swap normal velocities
            const nextNormal1 = dp2Normal;
            const nextNormal2 = dp1Normal;

            b1.vx = tangentX * dp1Tangent + normalX * nextNormal1;
            b1.vy = tangentY * dp1Tangent + normalY * nextNormal1;
            b2.vx = tangentX * dp2Tangent + normalX * nextNormal2;
            b2.vy = tangentY * dp2Tangent + normalY * nextNormal2;

            if (Math.hypot(b1.vx, b1.vy) > 0.5) {
              sfx.playHit();
            }
          }
        }
      }

      if (poolGameState === "moving" && !stillMoving) {
        setPoolGameState("ready");
      }

      // --- RENDERING ROUTINES ---
      // 1. Dark green wood pool table felt
      ctx.fillStyle = "#15803d";
      ctx.fillRect(0, 0, width, height);

      // Wood cushions frame
      ctx.strokeStyle = "#7c2d12";
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, width - 14, height - 14);

      // Gold stars on rails
      ctx.fillStyle = "#facc15";
      for (let sideX = 40; sideX < width; sideX += 80) {
        ctx.fillRect(sideX, 4, 3, 3);
        ctx.fillRect(sideX, height - 7, 3, 3);
      }

      // 2. Pocket pockets
      ctx.fillStyle = "#020617";
      pockets.forEach((pock) => {
        ctx.beginPath();
        ctx.arc(pock.x, pock.y, pock.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. Draw balls
      balls.forEach((ball) => {
        if (ball.pocketed) return;

        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fillStyle = ball.color;
        ctx.fill();
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1;
        ctx.stroke();

        // Ball number highlight
        if (ball.id !== 0) {
          ctx.beginPath();
          ctx.arc(ball.x, ball.y, ball.radius * 0.5, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();

          ctx.fillStyle = "#000000";
          ctx.font = "bold 6px monospace";
          ctx.fillText(String(ball.number), ball.x - 2, ball.y + 2);
        } else {
          // Gloss spot for cue ball
          ctx.beginPath();
          ctx.arc(ball.x - 2, ball.y - 2, 2, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255,255,255,0.7)";
          ctx.fill();
        }
      });

      // 4. Cue stick aiming vector
      const cueBall = balls[0];
      if (poolGameState === "ready" && cueBall && !cueBall.pocketed) {
        ctx.save();
        ctx.translate(cueBall.x, cueBall.y);
        ctx.rotate(cueBallAngle);

        // Aiming guideline dashed vector line
        ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cueBall.radius + 10, 0);
        ctx.lineTo(140, 0);
        ctx.stroke();

        // Wooden Cue Stick
        ctx.setLineDash([]);
        ctx.strokeStyle = "#d97706"; // amber brown
        ctx.lineWidth = 4;
        ctx.beginPath();
        const cueBackOffset = -15 - (cuePower * 0.4);
        ctx.moveTo(cueBackOffset, 0);
        ctx.lineTo(cueBackOffset - 120, 0);
        ctx.stroke();

        // Ivory tip
        ctx.strokeStyle = "#f8fafc";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cueBackOffset, 0);
        ctx.lineTo(cueBackOffset - 8, 0);
        ctx.stroke();

        ctx.restore();
      }

      poolAnimId.current = requestAnimationFrame(runPhysicsTick);
    };

    poolAnimId.current = requestAnimationFrame(runPhysicsTick);
    return () => {
      if (poolAnimId.current) cancelAnimationFrame(poolAnimId.current);
    };
  }, [activeGame, poolGameState, cueBallAngle, cuePower]);

  const rotateCueLeft = () => setCueBallAngle((a) => a - 0.08);
  const rotateCueRight = () => setCueBallAngle((a) => a + 0.08);

  // ==================== GAME 2: SEA BATTLE (BATTLESHIP) ====================
  const handleFireSeaBattle = (r: number, c: number) => {
    if (battleTurn !== "player") return;
    if (playerShots[r][c] !== "") return; // already fired here

    const isHit = opponentShips[r][c];
    const newShots = playerShots.map((rowArr, rowIdx) => 
      rowArr.map((val, colIdx) => {
        if (rowIdx === r && colIdx === c) {
          return isHit ? "hit" : "miss";
        }
        return val;
      })
    );

    setPlayerShots(newShots);

    if (isHit) {
      sfx.playExplosion();
      setBattleStatusText("🔥 УРА! Усан онгоцыг амжилттай ОНОВ! Дахин буудах боломжтой.");
      updateScore(200);
      postChatMessage("Төгөлдөр (Та)", `🎯 Координат [${r + 1}, ${c + 1}] руу амжилттай галлаж онов!`, "🚢");

      // Check win condition
      let totalOpponentHits = 0;
      newShots.forEach((rowArr) => rowArr.forEach((val) => {
        if (val === "hit") totalOpponentHits++;
      }));

      // Opponent has 5 ship pieces
      if (totalOpponentHits >= 5) {
        setBattleStatusText("🏆 БАЯР ХҮРГЭЕ! Та дайсны усан флотыг бүрэн живүүлж яллаа!");
        updateScore(1000);
        sfx.playWin();
        postChatMessage("Систем", "Төгөлдөр усан цэргийн тулаанд Амарааг бут ниргэлээ!", "🏆");
        return;
      }
    } else {
      sfx.playHit();
      setBattleStatusText("💦 Оносонгүй! Ээлж Амараа руу шилжлээ.");
      postChatMessage("Төгөлдөр (Та)", `💦 Координат [${r + 1}, ${c + 1}] усанд уналаа...`, "🚢");
      setBattleTurn("opponent");

      // Bot fires back in 1.5 seconds
      setTimeout(() => {
        opponentAutoFire();
      }, 1500);
    }
  };

  const opponentAutoFire = () => {
    // Find un-fired coordinates
    const availableCells: { r: number; c: number }[] = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (opponentShots[r][c] === "") {
          availableCells.push({ r, c });
        }
      }
    }

    if (availableCells.length === 0) return;

    // Pick random target cell
    const target = availableCells[Math.floor(Math.random() * availableCells.length)];
    const isHit = playerShips[target.r][target.c];

    const newShots = opponentShots.map((rowArr, rowIdx) => 
      rowArr.map((val, colIdx) => {
        if (rowIdx === target.r && colIdx === target.c) {
          return isHit ? "hit" : "miss";
        }
        return val;
      })
    );

    setOpponentShots(newShots);

    if (isHit) {
      sfx.playExplosion();
      setBattleStatusText(`💥 СҮРТЭЙ! Амараа таны онгоцыг [${target.r + 1}, ${target.c + 1}] дээр онов!`);
      postChatMessage("Амараа Найз", `🎯 Бум! Таны онгоцыг [${target.r + 1}, ${target.c + 1}] дээр оллоо шүү!`, "🥤");

      // Check lose condition
      let totalPlayerHits = 0;
      newShots.forEach((rowArr) => rowArr.forEach((val) => {
        if (val === "hit") totalPlayerHits++;
      }));

      if (totalPlayerHits >= 5) {
        setBattleStatusText("💀 АЯЙЯА! Дайсан таны усан флотыг бүрэн устгалаа.");
        sfx.playLose();
        postChatMessage("Систем", "Амараа усан цэргийн тулаанд ялалт байгууллаа.", "💀");
        setBattleTurn("player");
      } else {
        // AI strikes again
        setTimeout(() => {
          opponentAutoFire();
        }, 1500);
      }
    } else {
      sfx.playHit();
      setBattleStatusText("💨 Амжилттай бултлаа! Амараа оносонгүй. Одоо таны ээлж!");
      postChatMessage("Амараа Найз", `💨 Өө, [${target.r + 1}, ${target.c + 1}] дээр хоосон ус байжээ...`, "🥤");
      setBattleTurn("player");
    }
  };

  const restartSeaBattle = () => {
    // Regenerate random grids
    const randGrid = () => {
      const arr = Array(5).fill(null).map(() => Array(5).fill(false));
      let count = 0;
      while (count < 5) {
        const r = Math.floor(Math.random() * 5);
        const c = Math.floor(Math.random() * 5);
        if (!arr[r][c]) {
          arr[r][c] = true;
          count++;
        }
      }
      return arr;
    };

    setPlayerShips(randGrid());
    setOpponentShips(randGrid());
    setPlayerShots([
      ["", "", "", "", ""],
      ["", "", "", "", ""],
      ["", "", "", "", ""],
      ["", "", "", "", ""],
      ["", "", "", "", ""],
    ]);
    setOpponentShots([
      ["", "", "", "", ""],
      ["", "", "", "", ""],
      ["", "", "", "", ""],
      ["", "", "", "", ""],
      ["", "", "", "", ""],
    ]);
    setBattleTurn("player");
    setBattleStatusText("Шинэ далайн тулаан эхэллээ! Дайсны усан флот руу галлаарай.");
    postChatMessage("Систем", "Шинэ усан тулаан бэлэн боллоо. Онгоцнуудыг байршууллаа.", "⚓");
  };

  // ==================== GAME 3: WEREWOLF (MAFIA SOCIAL DEDUCTION) ====================
  const startWerewolfGame = () => {
    setPlayersAlive({
      "steve": { alive: true, role: "Тоглогч (Villager)", name: "Төгөлдөр (Та)", avatar: "🤖" },
      "amaraa": { alive: true, role: "Villager", name: "Амараа", avatar: "🥤" },
      "sarnai": { alive: true, role: "Doctor", name: "Сарнай", avatar: "🌸" },
      "bold": { alive: true, role: "Werewolf", name: "Болд Багш", avatar: "👨‍🏫" },
      "bat": { alive: true, role: "Seer", name: "Баттулга", avatar: "🦁" },
    });
    setWerewolfPhase("night");
    setWerewolfNarrator("🌃 Шөнө боллоо. Хотхоны оршин суугчид унтаж байна. Чононууд идэвхжлээ!");
    setMafiaAccusations([]);
    postChatMessage("Хөтлөгч", "🌃 Шөнө боллоо! Хүн бүр нүдээ аниарай...", "🐺");

    // After 2.5 seconds, werewolf strikes
    setTimeout(() => {
      runWerewolfNightStrike();
    }, 2500);
  };

  const runWerewolfNightStrike = () => {
    // Werewolf (Bold) chooses to strike someone except himself
    const victims = ["amaraa", "sarnai", "bat", "steve"];
    const struckId = victims[Math.floor(Math.random() * victims.length)];
    
    // Doctor (Sarnai) heals someone (50% chance they heal the same person)
    const healId = Math.random() > 0.4 ? "steve" : victims[Math.floor(Math.random() * victims.length)];

    let deadName = "";
    const updated = { ...playersAlive };

    if (struckId !== healId) {
      updated[struckId].alive = false;
      deadName = updated[struckId].name;
    }

    setPlayersAlive(updated);
    setWerewolfPhase("day");

    if (deadName) {
      setWerewolfNarrator(`🌅 Өглөө боллоо! Оршин суугчид сэрлээ. Харамсалтай нь өнгөрсөн шөнө чоно дайрч ${deadName} амь үрэгдлээ.`);
      postChatMessage("Хөтлөгч", `🌅 Өглөө боллоо! Өчигдөр шөнө чоно ${deadName}-г цааш нь харуулжээ.`, "🐺");
      sfx.playExplosion();
    } else {
      setWerewolfNarrator("🌅 Өглөө боллоо! Суурийн Доктор маш сонор соргог байж чонын дайралтыг зогсоож чадлаа! Хэн ч үхсэнгүй.");
      postChatMessage("Хөтлөгч", "🌅 Өглөө боллоо! Суурийн Доктор маш гайхалтай байж хүний амь аварчээ!", "🐺");
      sfx.playWin();
    }

    // Generate dynamic chat arguments
    setTimeout(() => {
      runMafiaDiscussions(struckId, healId);
    }, 1500);
  };

  const runMafiaDiscussions = (struckId: string, healId: string) => {
    const list: string[] = [];

    if (playersAlive["amaraa"].alive) {
      list.push("Амараа Найз: Болд Багш өчигдөр шөнө маш их дуугарч байх шиг санагдсан. Тэр чоно байх өндөр магадлалтай!");
    }
    if (playersAlive["sarnai"].alive) {
      list.push("Сарнай: Баттулга сүүлийн үед маш чимээгүй байна, чонын харцтай байна!");
    }
    if (playersAlive["bold"].alive) {
      list.push("Болд Багш: Намайг бүү сэжиглэ, би бол жирийн ажилчин хүн. Амараа өөрөө хүмүүсийг төөрөгдүүлж байна шүү.");
    }
    if (playersAlive["bat"].alive) {
      list.push("Баттулга: Би өчигдөр зүүдэндээ Болд Багшийн улаан нүдийг харсан, тэр чоно мөн!");
    }

    setMafiaAccusations(list);

    // Render chat banters
    list.forEach((msg, idx) => {
      setTimeout(() => {
        const parts = msg.split(": ");
        postChatMessage(parts[0], parts[1], "👤");
        sfx.playPop();
      }, idx * 1200);
    });

    setWerewolfPhase("vote");
  };

  // Vote target out of the game
  const handleVotePlayer = (targetId: string) => {
    if (werewolfPhase !== "vote") return;

    const chosenName = playersAlive[targetId].name;
    const isWolf = targetId === "bold"; // Bold is the werewolf

    const updated = { ...playersAlive };
    updated[targetId].alive = false;
    setPlayersAlive(updated);

    postChatMessage("Хөтлөгч", `🗳️ Суурингийн хэлэлцүүлгээр ${chosenName}-г санал нэгтэйгээр цөлөхөөр шийдлээ.`, "🐺");

    if (isWolf) {
      setWerewolfPhase("end");
      setWerewolfNarrator(`🏆 БАЯР ХҮРГЭЕ! Цөлөгдсөн ${chosenName} нь жинхэнэ ЧОНО (Werewolf) байлаа! Хотхон амар тайван байдалдаа эргэн орлоо.`);
      postChatMessage("Хөтлөгч", "🎉 Төгөлдөр суурингийн иргэдийг аварлаа! Чоно устгагдлаа.", "🏆");
      updateScore(800);
      sfx.playWin();
    } else {
      // Check if werewolf remains and still villagers exist
      const boldAlive = updated["bold"].alive;
      let villagerCount = 0;
      Object.keys(updated).forEach((key) => {
        if (key !== "bold" && updated[key].alive) villagerCount++;
      });

      if (!boldAlive) {
        setWerewolfPhase("end");
        setWerewolfNarrator("🏆 ЯЛАЛТ! Хорон санаат чононууд бүрэн устаж суурин тайван боллоо.");
        updateScore(500);
        sfx.playWin();
      } else if (villagerCount <= 1) {
        setWerewolfPhase("end");
        setWerewolfNarrator("💀 ТА ЯЛАГДЛАА! Чоно (Болд Багш) суурийн бүх иргэдийг идэж дуусгалаа.");
        postChatMessage("Болд Багш", "嗷呜! 🐺 Би хожлоо. Төгөлдөрөө дараа бэлтгэл дээр уулзъя даа!", "👨‍🏫");
        sfx.playLose();
      } else {
        // Next Night
        setWerewolfPhase("night");
        setWerewolfNarrator("🌃 Дахин харанхуй шөнө нөмөрлөө. Чоно дараагийн хохирогчоо хайж байна...");
        postChatMessage("Хөтлөгч", "🌃 Шөнө болж нүдээ дахин анина уу...", "🐺");
        setTimeout(() => {
          runWerewolfNightStrike();
        }, 2200);
      }
    }
  };

  return (
    <div className="flex flex-col gap-3" id="plato-social-gaming-arena">
      {/* Immersive Plato Header Ribbon */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white p-3 rounded-2xl shadow-md flex justify-between items-center select-none">
        <div className="flex items-center gap-2">
          <span className="text-2xl animate-spin-slow">🌟</span>
          <div>
            <h2 className="font-serif text-lg font-extrabold tracking-wide">PLATO SOCIAL ARENA</h2>
            <p className="text-[10px] text-indigo-100 uppercase tracking-wider font-mono">Чатлангаа Найзуудтайгаа Хамт Тоглоцгооё!</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-white/15 px-3 py-1 rounded-full text-xs font-mono flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-yellow-300" />
            <span>ОНОО: <strong className="text-yellow-300">{roomScore}</strong></span>
          </div>

          <button 
            onClick={handleMuteToggle}
            className="p-1.5 hover:bg-white/25 rounded-full transition-colors"
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-200" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Core Frame Split: Side panel + Active Stage + Live Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        
        {/* LHS: Online Friends Rail (3 Cols) */}
        <div className="lg:col-span-3 bg-white border border-gray-100 rounded-2xl p-3 flex flex-col justify-between shadow-xs select-none">
          <div>
            <div className="flex items-center gap-1.5 mb-3 border-b border-gray-50 pb-2">
              <Users className="w-4 h-4 text-purple-600" />
              <h3 className="text-xs font-bold font-mono text-gray-700 uppercase">Найзууд (Online)</h3>
            </div>

            <div className="space-y-2.5">
              {friendsList.map((fr) => (
                <div key={fr.id} className="flex items-center justify-between p-1.5 rounded-lg hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-2">
                    <span className="text-lg bg-gray-100 w-8 h-8 rounded-full flex items-center justify-center border border-gray-200">
                      {fr.avatar}
                    </span>
                    <div>
                      <h4 className="text-xs font-semibold text-gray-800">{fr.name}</h4>
                      <div className="flex items-center gap-1">
                        <span className={`w-1.5 h-1.5 rounded-full ${fr.status === "online" ? "bg-green-500" : fr.status === "playing" ? "bg-purple-500 animate-pulse" : "bg-amber-400"}`} />
                        <span className="text-[9px] text-gray-400 uppercase font-mono">
                          {fr.status === "online" ? "Нээлттэй" : fr.status === "playing" ? "Тоглож буй" : "Түр эзгүй"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] font-mono font-bold bg-purple-50 text-purple-600 px-2 py-0.5 rounded-full">
                    Lv.{fr.level}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-gray-100 mt-4 text-[10px] text-gray-400 font-mono leading-relaxed">
            💡 Зөвлөмж: Тоглоом бүрийн явцад найзууд чинь таны оноонд зориулж чатад бодитой сэтгэгдэл бичих болно!
          </div>
        </div>

        {/* MID: ACTIVE GAME DESK & CONTROLLER (6 Cols) */}
        <div className="lg:col-span-6 flex flex-col gap-3">
          
          {/* Game Selection Mini tab header */}
          <div className="bg-slate-100 p-1.5 rounded-xl flex gap-1 select-none border border-slate-200/50">
            <button
              onClick={() => { setActiveGame("pool"); initPoolGame(); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg uppercase transition-all flex items-center justify-center gap-1.5 ${activeGame === "pool" ? "bg-white text-emerald-700 shadow-xs border border-gray-200" : "text-gray-500 hover:text-slate-800"}`}
            >
              🎱 8-Ball Pool
            </button>
            <button
              onClick={() => { setActiveGame("seabattle"); restartSeaBattle(); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg uppercase transition-all flex items-center justify-center gap-1.5 ${activeGame === "seabattle" ? "bg-white text-sky-700 shadow-xs border border-gray-200" : "text-gray-500 hover:text-slate-800"}`}
            >
              🚢 Sea Battle
            </button>
            <button
              onClick={() => { setActiveGame("werewolf"); startWerewolfGame(); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg uppercase transition-all flex items-center justify-center gap-1.5 ${activeGame === "werewolf" ? "bg-white text-red-700 shadow-xs border border-gray-200" : "text-gray-500 hover:text-slate-800"}`}
            >
              🐺 Werewolf
            </button>
          </div>

          {/* Dynamic Game Board Desk */}
          <div className="bg-slate-950 border-4 border-slate-800 rounded-3xl overflow-hidden shadow-lg flex flex-col justify-between min-h-[300px]">
            
            {/* 1. 8-BALL POOL GAME VIEW */}
            {activeGame === "pool" && (
              <div className="flex flex-col justify-between h-full p-2">
                <div className="text-[10px] font-mono text-center text-emerald-400 bg-emerald-950/60 py-1 rounded-md uppercase mb-2 select-none">
                  🎱 8-BALL BILLIARDS: Бөмбөгнүүдийг чиглүүлэн цохиж унагаарай!
                </div>
                
                {/* Canvas graphics container */}
                <div className="flex justify-center items-center">
                  <canvas
                    ref={canvasRef}
                    width={480}
                    height={260}
                    className="w-full h-auto bg-emerald-900 rounded-xl max-w-full block shadow-inner border border-emerald-950"
                  />
                </div>

                {/* Aim & Power Controllers */}
                <div className="mt-3 bg-slate-900 border border-slate-800 p-2.5 rounded-2xl flex flex-wrap gap-3 items-center justify-between select-none">
                  <div className="flex gap-2">
                    <button
                      onClick={rotateCueLeft}
                      className="w-10 h-10 bg-slate-800 hover:bg-slate-700 active:scale-95 text-white font-bold rounded-lg shadow-sm text-sm cursor-pointer"
                    >
                      ◀
                    </button>
                    <button
                      onClick={rotateCueRight}
                      className="w-10 h-10 bg-slate-800 hover:bg-slate-700 active:scale-95 text-white font-bold rounded-lg shadow-sm text-sm cursor-pointer"
                    >
                      ▶
                    </button>
                  </div>

                  <div className="flex-1 min-w-[120px] flex items-center gap-2">
                    <span className="text-[10px] text-slate-400 font-mono">ХҮЧ:</span>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={cuePower}
                      onChange={(e) => setCuePower(Number(e.target.value))}
                      className="flex-1 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
                    />
                    <span className="text-[10px] text-amber-400 font-mono font-bold w-6">{cuePower}%</span>
                  </div>

                  <button
                    onClick={strikeCueBall}
                    disabled={poolGameState !== "ready"}
                    className={`px-5 py-2.5 rounded-lg font-bold text-xs font-mono uppercase tracking-wide cursor-pointer transition-transform ${
                      poolGameState === "ready" 
                        ? "bg-amber-500 hover:bg-amber-600 active:scale-95 text-slate-900 font-extrabold shadow-md" 
                        : "bg-slate-800 text-slate-500 cursor-not-allowed"
                    }`}
                  >
                    🚀 Цохих
                  </button>
                </div>
              </div>
            )}

            {/* 2. SEA BATTLE GAME VIEW */}
            {activeGame === "seabattle" && (
              <div className="p-3 text-white">
                <div className="flex justify-between items-center text-xs font-mono border-b border-slate-800 pb-2 mb-3 select-none">
                  <span className="text-sky-400 flex items-center gap-1">
                    <Anchor className="w-3.5 h-3.5 animate-pulse" />
                    ДАЛАЙН СУУРЬ ТУЛААН
                  </span>
                  <button 
                    onClick={restartSeaBattle}
                    className="flex items-center gap-1 text-[10px] bg-slate-800 hover:bg-slate-700 px-2 py-1 rounded text-slate-300"
                  >
                    <RefreshCw className="w-3 h-3" /> Шинээр Эхлэх
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Left: Your grid */}
                  <div className="bg-slate-900 border border-slate-800 p-2 rounded-xl text-center">
                    <h4 className="text-[10px] uppercase font-mono text-slate-400 mb-2">Таны Флот (Grid)</h4>
                    <div className="grid grid-cols-5 gap-1 w-fit mx-auto">
                      {playerShips.map((rowArr, r) => 
                        rowArr.map((hasShip, c) => {
                          const hitByOpp = opponentShots[r][c];
                          let bgClass = "bg-slate-800";
                          if (hasShip) bgClass = "bg-sky-900 border border-sky-600";
                          if (hitByOpp === "hit") bgClass = "bg-red-600 animate-pulse";
                          if (hitByOpp === "miss") bgClass = "bg-slate-950 text-slate-700";

                          return (
                            <div 
                              key={`${r}-${c}`} 
                              className={`w-8 h-8 rounded-md flex items-center justify-center font-bold text-xs select-none ${bgClass}`}
                            >
                              {hitByOpp === "hit" && "💥"}
                              {hitByOpp === "miss" && "💦"}
                              {!hitByOpp && hasShip && "🚢"}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Right: Enemy grid */}
                  <div className="bg-slate-900 border border-slate-800 p-2 rounded-xl text-center">
                    <h4 className="text-[10px] uppercase font-mono text-red-400 mb-2">Амараагийн Флот</h4>
                    <div className="grid grid-cols-5 gap-1 w-fit mx-auto">
                      {playerShots.map((rowArr, r) => 
                        rowArr.map((val, c) => {
                          let bgClass = "bg-slate-800 hover:bg-slate-700 cursor-pointer";
                          if (val === "hit") bgClass = "bg-red-600";
                          if (val === "miss") bgClass = "bg-slate-950";

                          return (
                            <button
                              key={`${r}-${c}`}
                              onClick={() => handleFireSeaBattle(r, c)}
                              disabled={battleTurn !== "player" || val !== ""}
                              className={`w-8 h-8 rounded-md flex items-center justify-center font-bold text-xs select-none transition-colors ${bgClass}`}
                            >
                              {val === "hit" && "💥"}
                              {val === "miss" && "💦"}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-3.5 bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 text-center font-mono text-xs select-none">
                  {battleTurn === "player" ? (
                    <span className="text-green-400 font-bold">👉 {battleStatusText}</span>
                  ) : (
                    <span className="text-amber-400 font-bold animate-pulse">⏳ {battleStatusText}</span>
                  )}
                </div>
              </div>
            )}

            {/* 3. WEREWOLF GAME VIEW */}
            {activeGame === "werewolf" && (
              <div className="p-3 text-white flex flex-col justify-between h-full min-h-[300px]">
                <div className="flex justify-between items-center text-xs font-mono border-b border-slate-800 pb-2 select-none">
                  <span className="text-red-400 flex items-center gap-1">
                    <Skull className="w-3.5 h-3.5 text-red-500" />
                    WEREWOLF: МАФИ СУУРИН
                  </span>
                  
                  {werewolfPhase === "end" && (
                    <button
                      onClick={startWerewolfGame}
                      className="bg-red-600 hover:bg-red-700 text-white font-mono text-[10px] px-2 py-1 rounded"
                    >
                      Дахин эхлэх
                    </button>
                  )}
                </div>

                {/* Narrator Display Box */}
                <div className="my-3 bg-red-950/30 border border-red-900/50 rounded-xl p-3 text-xs leading-relaxed select-none">
                  <p className="text-red-200">{werewolfNarrator}</p>
                </div>

                {/* Alive Player list with vote actions */}
                <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-3 select-none">
                  <h4 className="text-[10px] uppercase font-mono text-slate-400 mb-2">Суурингийн иргэд:</h4>
                  
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                    {Object.keys(playersAlive).map((id) => {
                      const user = playersAlive[id];
                      return (
                        <div 
                          key={id} 
                          className={`p-2 rounded-xl border text-center relative ${
                            user.alive 
                              ? "bg-slate-800/80 border-slate-700" 
                              : "bg-slate-950/80 border-red-950 line-through opacity-45"
                          }`}
                        >
                          <span className="text-2xl block mb-1">{user.avatar}</span>
                          <h5 className="text-[10px] font-bold truncate text-slate-100">{user.name}</h5>
                          <p className="text-[8px] text-slate-400 uppercase font-mono">{user.role}</p>

                          {/* Vote action button */}
                          {werewolfPhase === "vote" && user.alive && id !== "steve" && (
                            <button
                              onClick={() => handleVotePlayer(id)}
                              className="mt-1.5 w-full bg-red-600 hover:bg-red-700 active:scale-95 text-white font-mono text-[9px] py-1 rounded uppercase tracking-wider cursor-pointer"
                            >
                              🗳️ Санал
                            </button>
                          )}

                          {!user.alive && (
                            <div className="absolute inset-0 bg-red-950/45 rounded-xl flex items-center justify-center">
                              <span className="text-red-500 font-mono text-[10px] uppercase tracking-widest font-extrabold rotate-12">ҮХСЭН</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {werewolfPhase === "lobby" && (
                  <div className="text-center py-4 select-none">
                    <button
                      onClick={startWerewolfGame}
                      className="bg-red-600 hover:bg-red-700 hover:scale-105 active:scale-95 text-white font-mono text-xs font-bold px-8 py-3 rounded-full uppercase tracking-wider shadow-lg transition-transform cursor-pointer"
                    >
                      🐺 СУУРИНГИЙН ТУЛААНЫГ ЭХЛҮҮЛЭХ
                    </button>
                  </div>
                )}
              </div>
            )}

          </div>
        </div>

        {/* RHS: LIVE PLATO SOCIAL CHAT PANEL (3 Cols) */}
        <div className="lg:col-span-3 bg-white border border-gray-100 rounded-2xl p-3 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center gap-1.5 mb-2.5 border-b border-gray-50 pb-2 select-none">
              <MessageSquare className="w-4 h-4 text-purple-600" />
              <h3 className="text-xs font-bold font-mono text-gray-700 uppercase">Шууд Чат / Өрөө</h3>
            </div>

            {/* Scrolling messages feed container */}
            <div className="space-y-3 h-[240px] overflow-y-auto pr-1">
              {chatMessages.map((msg) => {
                if (msg.isSystem) {
                  return (
                    <div key={msg.id} className="text-center my-2 text-[10px] text-gray-400 bg-gray-50 rounded py-1 px-1.5 font-mono select-none">
                      📢 {msg.text}
                    </div>
                  );
                }

                const isMe = msg.sender.includes("Төгөлдөр");
                return (
                  <div key={msg.id} className={`flex gap-2 text-xs ${isMe ? "justify-end" : "justify-start"}`}>
                    {!isMe && (
                      <span className="text-base bg-gray-100 w-6 h-6 rounded-full flex items-center justify-center shrink-0 border select-none">
                        {msg.avatar}
                      </span>
                    )}

                    <div className="max-w-[85%]">
                      {!isMe && (
                        <span className="text-[9px] font-bold text-gray-500 block mb-0.5 select-none">{msg.sender}</span>
                      )}
                      <div className={`p-2 rounded-2xl ${isMe ? "bg-purple-600 text-white rounded-tr-xs" : "bg-gray-100 text-gray-800 rounded-tl-xs"}`}>
                        <p className="leading-tight font-sans text-[11px] whitespace-pre-wrap">{msg.text}</p>
                      </div>
                      <span className="text-[8px] text-gray-300 font-mono block mt-0.5 text-right select-none">{msg.timestamp}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Message Typist bar */}
          <form onSubmit={handleSendTypedMessage} className="mt-3.5 border-t border-gray-100 pt-2.5 flex gap-1">
            <input
              type="text"
              value={typedMessage}
              onChange={(e) => setTypedMessage(e.target.value)}
              placeholder="Энд зурвас бичээрэй..."
              className="flex-1 bg-gray-50 text-xs text-gray-800 border border-gray-200 px-3 py-2 rounded-xl focus:outline-none focus:border-purple-400"
            />
            <button
              type="submit"
              className="bg-purple-600 text-white p-2 rounded-xl hover:bg-purple-700 active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

      </div>
    </div>
  );
};

import React, { useRef, useEffect, useState } from "react";

interface RacingGameProps {
  onScoreChange: (score: number) => void;
  onHighScoreChange: (highScore: number) => void;
  triggerToast: (msg: string) => void;
}

interface ObstacleCar {
  id: number;
  x: number; // horizontal offset inside road (usually 0 to 100)
  y: number; // vertical position from top (-50 to 350)
  speed: number;
  width: number;
  height: number;
  color: string;
  type: "sedan" | "truck" | "taxi";
}

interface CollectableItem {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  type: "coin" | "nitro";
  collected: boolean;
}

export const RacingGame: React.FC<RacingGameProps> = ({
  onScoreChange,
  onHighScoreChange,
  triggerToast,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gameState, setGameState] = useState<"idle" | "playing" | "crashed">("idle");
  const [distance, setDistance] = useState(0);
  const [highDistance, setHighDistance] = useState(0);
  const [speed, setSpeed] = useState(60); // km/h indicator
  const [nitroFuel, setNitroFuel] = useState(100);

  const keysPressed = useRef<{ [key: string]: boolean }>({});
  
  // Player Car positioning
  // x is progress across the three main lanes (e.g., 18% left, 50% middle, 82% right), can slide smoothly
  const playerXRef = useRef(50); // percentage 10 to 90
  const speedScaleRef = useRef(1.0); // modifier from Nitro/Boost
  
  const obstaclesRef = useRef<ObstacleCar[]>([]);
  const itemsRef = useRef<CollectableItem[]>([]);
  const roadOffsetRef = useRef(0);

  const canvasWidth = 640;
  const canvasHeight = 320;

  const carColors = ["#3b82f6", "#eab308", "#10b981", "#a855f7", "#ec4899"];

  // Keyboard handlers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = true;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowRight", "ArrowLeft"].includes(e.code)) {
        e.preventDefault();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  const startRace = () => {
    setDistance(0);
    setSpeed(60);
    setNitroFuel(100);
    playerXRef.current = 50;
    speedScaleRef.current = 1.0;
    obstaclesRef.current = [];
    itemsRef.current = [];
    
    // Spawn initial items
    spawnObstacle();
    spawnItem();

    setGameState("playing");
    triggerToast("🏎️ УРАЛДААН ЭХЭЛЛЭЭ! A, D-ээр замаа сольж хуучин бөмбөгнүүд болон бусад машинуудаас бултаарай. W дээр дарж Нитро хурдаа нэмнэ.");
  };

  const spawnObstacle = () => {
    const laneX = [20, 50, 80][Math.floor(Math.random() * 3)];
    const id = Date.now() + Math.random();
    const type = Math.random() > 0.75 ? "truck" : Math.random() > 0.4 ? "taxi" : "sedan";
    const color = carColors[Math.floor(Math.random() * carColors.length)];
    
    // Height & Width constraints
    const h = type === "truck" ? 54 : 44;
    const w = type === "truck" ? 28 : 24;

    obstaclesRef.current.push({
      id,
      x: laneX + (Math.random() * 8 - 4), // slightly offset lane to look natural
      y: -60,
      speed: 1.5 + Math.random() * 2.2,
      width: w,
      height: h,
      color,
      type,
    });
  };

  const spawnItem = () => {
    const laneX = [20, 50, 80][Math.floor(Math.random() * 3)];
    const id = Date.now() + Math.random();
    const isNitro = Math.random() > 0.7;

    itemsRef.current.push({
      id,
      x: laneX,
      y: -40,
      width: 14,
      height: 14,
      type: isNitro ? "nitro" : "coin",
      collected: false,
    });
  };

  // Main high-performance game logic updates & Canvas drawing
  useEffect(() => {
    if (gameState !== "playing") return;

    let animId: number;
    const ctx = canvasRef.current?.getContext("2d");

    let lastTime = Date.now();
    let spawnTimer = 0;
    let itemSpawnTimer = 0;

    const gameLoop = () => {
      const now = Date.now();
      const deltaTime = (now - lastTime) / 1000;
      lastTime = now;

      // Accelerate/Use nitro fuel
      let baseSpeed = 65; // km/h
      let currentVelocity = 3.5; // pixel scroll velocity

      if (keysPressed.current["KeyW"] || keysPressed.current["ArrowUp"]) {
        if (nitroFuel > 1) {
          speedScaleRef.current = Math.min(2.1, speedScaleRef.current + 0.05);
          setNitroFuel((prev) => Math.max(0, prev - 12 * deltaTime));
        } else {
          speedScaleRef.current = Math.max(1.0, speedScaleRef.current - 0.04);
        }
      } else {
        speedScaleRef.current = Math.max(1.0, speedScaleRef.current - 0.04);
        setNitroFuel((prev) => Math.min(100, prev + 4 * deltaTime)); // slow recharge
      }

      const activeSpeedScale = speedScaleRef.current;
      baseSpeed = Math.floor(65 * activeSpeedScale + (Math.random() * 4 - 2));
      currentVelocity = 3.5 * activeSpeedScale;

      setSpeed(baseSpeed);

      // Handle horizontal Steering steering
      if (keysPressed.current["KeyA"] || keysPressed.current["ArrowLeft"]) {
        playerXRef.current = Math.max(12, playerXRef.current - 100 * deltaTime * 1.5);
      }
      if (keysPressed.current["KeyD"] || keysPressed.current["ArrowRight"]) {
        playerXRef.current = Math.min(88, playerXRef.current + 100 * deltaTime * 1.5);
      }

      // Progress distance meter
      setDistance((prev) => {
        const next = prev + deltaTime * baseSpeed * 0.15;
        onScoreChange(Math.floor(next));
        if (next > highDistance) {
          setHighDistance(next);
          onHighScoreChange(Math.floor(next));
        }
        return next;
      });

      // Update scrolling background road line
      roadOffsetRef.current = (roadOffsetRef.current + baseSpeed * 0.12) % 40;

      // Spawning loops
      spawnTimer += deltaTime;
      if (spawnTimer > 1.4 / activeSpeedScale) {
        spawnObstacle();
        spawnTimer = 0;
      }

      itemSpawnTimer += deltaTime;
      if (itemSpawnTimer > 2.0) {
        spawnItem();
        itemSpawnTimer = 0;
      }

      // Update Obstacle traffic positions
      obstaclesRef.current = obstaclesRef.current.map((obs) => {
        // Traffic moves slower down than background roadway scroll speed
        const travelSpeed = currentVelocity - obs.speed;
        return {
          ...obs,
          y: obs.y + travelSpeed,
        };
      }).filter((obs) => obs.y < canvasHeight + 50);

      // Update Collectable Items
      itemsRef.current = itemsRef.current.map((it) => {
        return {
          ...it,
          y: it.y + currentVelocity,
        };
      }).filter((it) => it.y < canvasHeight + 50 && !it.collected);

      // Collision Check
      const playerWidth = 26;
      const playerHeight = 44;
      // Convert Player X percent to coordinates inside the canvas road boundaries
      // Road starts at 20% and ends at 80% of canvasWidth
      const roadLeftBound = canvasWidth * 0.22;
      const roadRightBound = canvasWidth * 0.78;
      const roadSpan = roadRightBound - roadLeftBound;
      const pX = roadLeftBound + (playerXRef.current / 100) * roadSpan;
      const pY = canvasHeight - 75; // static vertical baseline

      // Check collision with obstacles
      obstaclesRef.current.forEach((obs) => {
        const obsX = roadLeftBound + (obs.x / 100) * roadSpan;
        const obsY = obs.y;

        // AABB check
        const isCollapsed = 
          pX - playerWidth / 2 < obsX + obs.width / 2 &&
          pX + playerWidth / 2 > obsX - obs.width / 2 &&
          pY - playerHeight / 2 < obsY + obs.height / 2 &&
          pY + playerHeight / 2 > obsY - obs.height / 2;

        if (isCollapsed) {
          setGameState("crashed");
          triggerToast("💥 ТА МӨРГӨЛДЛӨӨ! Хурдан явахад замын хөдөлгөөн дагах нь маш чухал.");
        }
      });

      // Check collision with collectables
      itemsRef.current.forEach((it) => {
        if (it.collected) return;
        const itX = roadLeftBound + (it.x / 100) * roadSpan;
        const itY = it.y;

        const isSnapped =
          pX - playerWidth / 2 < itX + it.width / 2 &&
          pX + playerWidth / 2 > itX - it.width / 2 &&
          pY - playerHeight / 2 < itY + it.height / 2 &&
          pY + playerHeight / 2 > itY - it.height / 2;

        if (isSnapped) {
          it.collected = true;
          if (it.type === "coin") {
            setDistance((d) => d + 15);
            triggerToast("🪙 Алтан зоос авлаа! +15 оноо холдов.");
          } else {
            setNitroFuel((n) => Math.min(100, n + 45));
            triggerToast("⚡ Nitro багтаамж дүүрлээ! Хурд аваарай.");
          }
        }
      });

      // ----------------- Drawing Routine -----------------
      if (ctx) {
        ctx.clearRect(0, 0, canvasWidth, canvasHeight);

        // Green Grass background outer regions
        ctx.fillStyle = "#16a34a";
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);

        // Sidebar landscape decors like small shrubs or trees on canvas
        ctx.fillStyle = "#15803d";
        // Let trees drift down
        const landscapeScroll = (roadOffsetRef.current * 0.8) % 80;
        for (let treeY = -40; treeY < canvasHeight + 80; treeY += 80) {
          // LHS forest
          ctx.beginPath();
          ctx.arc(45, treeY + landscapeScroll, 12, 0, Math.PI * 2);
          ctx.arc(60, treeY + landscapeScroll + 5, 14, 0, Math.PI * 2);
          ctx.fill();

          // RHS forest
          ctx.beginPath();
          ctx.arc(canvasWidth - 50, treeY + landscapeScroll - 10, 13, 0, Math.PI * 2);
          ctx.arc(canvasWidth - 35, treeY + landscapeScroll, 15, 0, Math.PI * 2);
          ctx.fill();
        }

        // Road Concrete Shoulder borders
        ctx.fillStyle = "#94a3b8"; // grey shoulders
        ctx.fillRect(roadLeftBound - 15, 0, roadSpan + 30, canvasHeight);

        // High contrast asphalt roadway
        ctx.fillStyle = "#334155"; // deep dark asphalt
        ctx.fillRect(roadLeftBound, 0, roadSpan, canvasHeight);

        // Classic red-white sidewalk stripes
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(roadLeftBound - 10, 0, 10, canvasHeight);
        ctx.fillRect(roadRightBound, 0, 10, canvasHeight);
        
        ctx.fillStyle = "#ffffff";
        for (let y = roadOffsetRef.current - 40; y < canvasHeight; y += 40) {
          ctx.fillRect(roadLeftBound - 10, y, 10, 20);
          ctx.fillRect(roadRightBound, y, 10, 20);
        }

        // Scrolling Dashed White Lane dividers
        ctx.fillStyle = "#ffffff";
        // Left Divider lane (33% of road)
        const leftLaneX = roadLeftBound + roadSpan * 0.33;
        const rightLaneX = roadLeftBound + roadSpan * 0.66;

        for (let y = roadOffsetRef.current - 40; y < canvasHeight; y += 40) {
          ctx.fillRect(leftLaneX - 2, y, 4, 18);
          ctx.fillRect(rightLaneX - 2, y, 4, 18);
        }

        // --- Draw Items ---
        itemsRef.current.forEach((it) => {
          if (it.collected) return;
          const itemX = roadLeftBound + (it.x / 100) * roadSpan;

          if (it.type === "coin") {
            ctx.beginPath();
            ctx.arc(itemX, it.y, 7, 0, Math.PI * 2);
            ctx.fillStyle = "#facc15";
            ctx.fill();
            ctx.strokeStyle = "#ca8a04";
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 9px monospace";
            ctx.fillText("$", itemX - 3, it.y + 3);
          } else {
            // Nitro lightning bolts
            ctx.fillStyle = "#06b6d4";
            ctx.beginPath();
            ctx.moveTo(itemX, it.y - 8);
            ctx.lineTo(itemX + 5, it.y);
            ctx.lineTo(itemX + 1, it.y);
            ctx.lineTo(itemX + 4, it.y + 8);
            ctx.lineTo(itemX - 5, it.y);
            ctx.lineTo(itemX - 1, it.y);
            ctx.closePath();
            ctx.fill();
          }
        });

        // --- Draw Obstacles traffic cars ---
        obstaclesRef.current.forEach((obs) => {
          const trafficX = roadLeftBound + (obs.x / 100) * roadSpan;
          const trafficY = obs.y;

          ctx.fillStyle = obs.color;
          // Main chassis
          ctx.fillRect(trafficX - obs.width / 2, trafficY - obs.height / 2, obs.width, obs.height);

          // Wheels
          ctx.fillStyle = "#0f172a";
          ctx.fillRect(trafficX - obs.width / 2 - 3, trafficY - obs.height / 2 + 5, 3, 10);
          ctx.fillRect(trafficX + obs.width / 2, trafficY - obs.height / 2 + 5, 3, 10);
          ctx.fillRect(trafficX - obs.width / 2 - 3, trafficY + obs.height / 2 - 15, 3, 10);
          ctx.fillRect(trafficX + obs.width / 2, trafficY + obs.height / 2 - 15, 3, 10);

          // Windshield windows
          ctx.fillStyle = "#cbd5e1";
          ctx.fillRect(trafficX - obs.width / 2 + 3, trafficY - obs.height / 2 + 10, obs.width - 6, 6);
          ctx.fillRect(trafficX - obs.width / 2 + 3, trafficY + obs.height / 2 - 14, obs.width - 6, 4);

          // Yellow tail-lights / Headlights
          ctx.fillStyle = "#facc15";
          ctx.fillRect(trafficX - obs.width / 2 + 2, trafficY + obs.height / 2 - 2, 4, 2);
          ctx.fillRect(trafficX + obs.width / 2 - 6, trafficY + obs.height / 2 - 2, 4, 2);
        });

        // --- Draw Player Car (Formula Retro Red Racer) ---
        ctx.save();
        // Translate to player center coords
        ctx.translate(pX, pY);

        // Visual tire tracks spark/fire particles behind if boosting
        if (activeSpeedScale > 1.3) {
          ctx.fillStyle = "rgba(239, 68, 68, 0.4)";
          ctx.fillRect(-10, 24, 6, 12);
          ctx.fillRect(4, 24, 6, 12);

          ctx.fillStyle = "rgba(245, 158, 11, 0.6)";
          ctx.fillRect(-8, 26, 3, 8);
          ctx.fillRect(5, 26, 3, 8);
        }

        // Draw Player Car Wheels (Black)
        ctx.fillStyle = "#000000";
        ctx.fillRect(-playerWidth / 2 - 3, -15, 3, 10); // front left
        ctx.fillRect(playerWidth / 2, -15, 3, 10);  // front right
        ctx.fillRect(-playerWidth / 2 - 3, 10, 3, 11);  // rear left
        ctx.fillRect(playerWidth / 2, 10, 3, 11);   // rear right

        // Sleek Racing Chassis (Bold Red)
        ctx.fillStyle = "#dc2626";
        // Main body
        ctx.fillRect(-playerWidth / 2, -playerHeight / 2, playerWidth, playerHeight);

        // White racing stripe running down center
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-3, -playerHeight / 2, 6, playerHeight);

        // Sleek blue glass canopy cockpit
        ctx.fillStyle = "#0ea5e9";
        ctx.fillRect(-7, -5, 14, 14);

        // Rear Wing/Spoiler
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-playerWidth / 2 - 4, playerHeight / 2 - 4, playerWidth + 8, 4);

        // Bright Yellow Headlights glow vectors
        ctx.fillStyle = "rgba(253, 224, 71, 0.7)";
        ctx.fillRect(-playerWidth / 2 + 2, -playerHeight / 2, 4, 3);
        ctx.fillRect(playerWidth / 2 - 6, -playerHeight / 2, 4, 3);

        // Draw headlights ray projections
        ctx.fillStyle = "rgba(253, 224, 71, 0.15)";
        ctx.beginPath();
        ctx.moveTo(-playerWidth / 2 + 4, -playerHeight / 2);
        ctx.lineTo(-playerWidth / 2 - 15, -playerHeight / 2 - 50);
        ctx.lineTo(-playerWidth / 2 + 15, -playerHeight / 2 - 50);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(playerWidth / 2 - 4, -playerHeight / 2);
        ctx.lineTo(playerWidth / 2 - 15, -playerHeight / 2 - 50);
        ctx.lineTo(playerWidth / 2 + 15, -playerHeight / 2 - 50);
        ctx.fill();

        ctx.restore();
      }

      animId = requestAnimationFrame(gameLoop);
    };

    animId = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(animId);
  }, [gameState, nitroFuel]);

  const steerLeft = () => {
    if (gameState !== "playing") return;
    playerXRef.current = Math.max(12, playerXRef.current - 14);
  };

  const steerRight = () => {
    if (gameState !== "playing") return;
    playerXRef.current = Math.min(88, playerXRef.current + 14);
  };

  const handleBoostButton = (isPush: boolean) => {
    keysPressed.current["KeyW"] = isPush;
  };

  return (
    <div className="flex flex-col gap-3">
      {/* HUD Info strip */}
      <div className="flex justify-between items-center text-xs font-mono py-1 px-2.5 uppercase bg-slate-900 text-white rounded-lg select-none">
        <div className="flex items-center gap-3">
          <span>ОНОО (ЗАЙ): <strong className="text-yellow-400 text-sm font-sans">{Math.floor(distance)}м</strong></span>
          <span className="text-slate-500">|</span>
          <span className="flex items-center gap-1">ХУРД: 
            <strong className="text-sky-300 font-sans tracking-tight">{speed} км/ц</strong>
          </span>
        </div>
        
        {/* Nitro Capacity meter */}
        <div className="flex items-center gap-1 text-[10px]">
          <span>НИТРО:</span>
          <div className="w-16 h-2.5 bg-slate-700 rounded-full overflow-hidden border border-slate-600 flex">
            <div 
              style={{ width: `${nitroFuel}%` }} 
              className={`h-full transition-all ${nitroFuel > 30 ? 'bg-cyan-500 shadow-[0_0_8px_#06b6d4]' : 'bg-red-500'}`}
            />
          </div>
        </div>
      </div>

      {/* Screen Canvas stage container */}
      <div className="relative border border-slate-700 bg-slate-800 rounded-2xl overflow-hidden shadow-inner flex flex-col justify-between">
        
        {/* Actual Graphics Canvas */}
        <canvas 
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          className="w-full h-auto block touch-none"
        />

        {/* Start Overlay screen */}
        {gameState === "idle" && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center select-none z-45">
            <span className="text-3xl">🏎️💨⚡</span>
            <h3 className="font-serif text-2xl text-cyan-400 font-extrabold tracking-wide mt-2">
              ULAANBAATAR NITRO DRIFT
            </h3>
            <p className="text-xs text-slate-300 max-w-sm mt-3 leading-relaxed font-sans">
              Ачаалал ихтэй замаар бусад автомашины урсгалыг сөрж, хамгийн урт зайг туулах чадвараа шалгана уу. Алтан зоосоор замаа хурдасгаж, Нитро шингэн цуглуулж хязгааргүй хурдлаарай!
            </p>
            <div className="text-[10px] text-slate-400 font-mono mt-2 uppercase">
              Заавар: Arrow keys эсвэл A, D-ээр чиглэл өөрчилж, W эсвэл Boost товчоор хурд хурдасгана.
            </div>
            <button
              onClick={startRace}
              className="bg-cyan-500 hover:bg-cyan-600 hover:scale-105 active:scale-95 text-slate-900 text-xs font-bold font-mono px-8 py-3 rounded-full uppercase tracking-wider shadow-lg transition-transform cursor-pointer mt-5"
            >
              🚀 Дугуйгаа Халцал, Гараа СУР!
            </button>
          </div>
        )}

        {/* Crash / Game Over Overlay screen */}
        {gameState === "crashed" && (
          <div className="absolute inset-0 bg-red-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center select-none z-45">
            <span className="text-4xl animate-bounce">💥🚗</span>
            <h3 className="font-serif text-2xl text-red-500 font-bold tracking-widest mt-1">
              ACCIDENT / ОСОЛДЛОО
            </h3>
            <p className="text-xs text-white/85 mt-2 font-mono">
              Нурж эвдэрсэн хаалт мөргөж осолдлоо!
            </p>
            <div className="font-mono text-yellow-300 text-sm mt-4">
              Туулсан зай: {Math.floor(distance)} метр
            </div>
            <button
              onClick={startRace}
              className="mt-5 bg-white text-black font-bold font-mono text-xs px-6 py-2.5 rounded-full uppercase tracking-wide hover:bg-slate-100 transition-colors cursor-pointer shadow"
            >
              🔄 ДАХИН УРАЛДАХ
            </button>
          </div>
        )}
      </div>

      {/* Fully Functional Touch Controllers for Mobile Screen Layout */}
      <div className="flex justify-between items-center bg-gray-50/85 backdrop-blur border border-gray-100 p-3 rounded-xl gap-2 select-none">
        <div className="flex gap-2">
          <button 
            onMouseDown={steerLeft}
            onTouchStart={(e) => { e.preventDefault(); steerLeft(); }}
            className="w-14 h-11 bg-white border border-gray-200 active:bg-gray-100 shadow-sm rounded-lg flex items-center justify-center font-bold text-lg select-none cursor-pointer"
          >
            ◀ ЗҮҮН
          </button>
          <button 
            onMouseDown={steerRight}
            onTouchStart={(e) => { e.preventDefault(); steerRight(); }}
            className="w-14 h-11 bg-white border border-gray-200 active:bg-gray-100 shadow-sm rounded-lg flex items-center justify-center font-bold text-lg select-none cursor-pointer"
          >
            БАРУУН ▶
          </button>
        </div>

        <button 
          onMouseDown={() => handleBoostButton(true)}
          onMouseUp={() => handleBoostButton(false)}
          onTouchStart={(e) => { e.preventDefault(); handleBoostButton(true); }}
          onTouchEnd={(e) => { e.preventDefault(); handleBoostButton(false); }}
          className="bg-cyan-500 text-slate-900 active:bg-cyan-600 px-6 h-11 shadow rounded-lg flex items-center justify-center font-bold text-xs uppercase tracking-wider select-none cursor-pointer gap-1 shrink-0 animate-pulse"
        >
          ⚡ НИТРО BOOST
        </button>
      </div>
    </div>
  );
};

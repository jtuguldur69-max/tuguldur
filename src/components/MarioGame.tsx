import React, { useRef, useEffect, useState } from "react";

interface MarioGameProps {
  onScoreChange: (score: number) => void;
  onHighScoreChange: (highScore: number) => void;
  triggerToast: (msg: string) => void;
}

interface Player {
  x: number;
  y: number;
  vy: number;
  vx: number;
  width: number;
  height: number;
  isGrounded: boolean;
  lives: number;
  isSuper: boolean; // mushroom powerup state
  invulnerableFrames: number;
}

interface Platform {
  x: number;
  y: number;
  width: number;
  height: number;
  type: "ground" | "pipe" | "brick" | "mystery" | "used";
  hasCoin?: boolean;
}

interface Enemy {
  id: number;
  x: number;
  y: number;
  vx: number;
  width: number;
  height: number;
  isDead: boolean;
  deadTimer: number;
}

interface Coin {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  collected: boolean;
}

export const MarioGame: React.FC<MarioGameProps> = ({
  onScoreChange,
  onHighScoreChange,
  triggerToast,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // Game Play States
  const [gameState, setGameState] = useState<"idle" | "playing" | "gameover" | "victory">("idle");
  const [currentScore, setCurrentScore] = useState(0);
  const [internalHighScore, setInternalHighScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [isSuperMario, setIsSuperMario] = useState(false);

  // Keyboard active controls helper
  const keysPressed = useRef<{ [key: string]: boolean }>({});

  // Game physical components
  const playerRef = useRef<Player>({
    x: 100,
    y: 200,
    vy: 0,
    vx: 0,
    width: 24,
    height: 32,
    isGrounded: false,
    lives: 3,
    isSuper: false,
    invulnerableFrames: 0,
  });

  const levelWidth = 2500;
  const canvasWidth = 640;
  const canvasHeight = 320;
  
  const platformsRef = useRef<Platform[]>([]);
  const enemiesRef = useRef<Enemy[]>([]);
  const coinsRef = useRef<Coin[]>([]);
  const mushroomRef = useRef<{ x: number; y: number; vx: number; vy: number; active: boolean; width: number; height: number } | null>(null);
  const flagPoleX = 2250;

  // Track scroll camera
  const cameraXRef = useRef(0);

  // Level Generator
  const generateLevel = (stage: number) => {
    // Reset camera & player size
    cameraXRef.current = 0;
    
    playerRef.current = {
      x: 100,
      y: 100,
      vy: 0,
      vx: 0,
      width: isSuperMario ? 28 : 24,
      height: isSuperMario ? 44 : 32,
      isGrounded: false,
      lives: playerRef.current.lives,
      isSuper: isSuperMario,
      invulnerableFrames: 0,
    };

    // Make platforms
    const list: Platform[] = [];

    // Continuous Ground with a few pits to clear
    let currentX = 0;
    while (currentX < levelWidth) {
      const pitWidth = 100 + Math.random() * 60;
      const groundSegmentWidth = 350 + Math.random() * 300;

      // Add ground segment
      list.push({
        x: currentX,
        y: canvasHeight - 40,
        width: groundSegmentWidth,
        height: 40,
        type: "ground",
      });

      currentX += groundSegmentWidth;
      
      // Don't spawn pit right near flag or near spawn
      if (currentX < levelWidth - 400 && currentX > 250) {
        currentX += pitWidth; // Create virtual pit
      } else {
        list.push({
          x: currentX,
          y: canvasHeight - 40,
          width: 200,
          height: 40,
          type: "ground",
        });
        currentX += 200;
      }
    }

    // Add classic pipes of different heights
    const pipePositions = [380, 750, 1100, 1450, 1850];
    pipePositions.forEach((px) => {
      const h = 45 + Math.random() * 30;
      list.push({
        x: px,
        y: canvasHeight - 40 - h,
        width: 40,
        height: h,
        type: "pipe",
      });
    });

    // Add bricks & question blocks suspended in air
    const clusters = [
      { startX: 250, count: 4, heightY: 180 },
      { startX: 520, count: 3, heightY: 150 },
      { startX: 850, count: 5, heightY: 170 },
      { startX: 1250, count: 4, heightY: 140 },
      { startX: 1600, count: 6, heightY: 180 },
      { startX: 1950, count: 3, heightY: 160 },
    ];

    clusters.forEach((blockCluster) => {
      for (let i = 0; i < blockCluster.count; i++) {
        // Interlace bricks and item blocks
        const isMystery = i === 1 || i === 3;
        list.push({
          x: blockCluster.startX + i * 28,
          y: blockCluster.heightY,
          width: 28,
          height: 24,
          type: isMystery ? "mystery" : "brick",
        });
      }
    });

    platformsRef.current = list;

    // Generate gold coins
    const cList: Coin[] = [];
    const coinCoordinates = [
      { x: 300, y: 140 }, { x: 330, y: 140 }, { x: 360, y: 140 },
      { x: 540, y: 110 }, { x: 570, y: 110 },
      { x: 880, y: 130 }, { x: 910, y: 130 }, { x: 940, y: 130 },
      { x: 1150, y: 180 }, { x: 1200, y: 180 },
      { x: 1620, y: 140 }, { x: 1650, y: 140 }, { x: 1680, y: 140 },
      { x: 1980, y: 120 }, { x: 2010, y: 120 },
    ];

    coinCoordinates.forEach((c, idx) => {
      cList.push({
        id: idx,
        x: c.x,
        y: c.y,
        width: 14,
        height: 14,
        collected: false,
      });
    });
    coinsRef.current = cList;

    // Generate Goombas
    const eList: Enemy[] = [];
    const enemySpawns = [480, 650, 920, 1050, 1380, 1550, 1750, 1920, 2100];
    enemySpawns.forEach((ex, idx) => {
      eList.push({
        id: idx,
        x: ex,
        y: canvasHeight - 70,
        vx: -(1.0 + stage * 0.2 + Math.random() * 0.4),
        width: 24,
        height: 24,
        isDead: false,
        deadTimer: 0,
      });
    });
    enemiesRef.current = eList;

    // Reset mushroom path
    mushroomRef.current = null;
  };

  // Start/Restart Core Game
  const startGame = () => {
    setCurrentScore(0);
    setLives(3);
    setLevel(1);
    setIsSuperMario(false);
    playerRef.current.lives = 3;
    
    generateLevel(1);
    setGameState("playing");
    triggerToast("🍄 СУПЕР ТӨГӨЛДӨР АВАРГА эхэллээ! А, D-ээр гүйж, Space/W-ээр үсэрнэ үү.");
  };

  const handleNextLevel = () => {
    setLevel((prev) => {
      const nextStage = prev + 1;
      generateLevel(nextStage);
      setGameState("playing");
      triggerToast(`🎉 Шат дууслаа! Илүү зальтай дайснуудтай ${nextStage}-р шат эхэллээ.`);
      return nextStage;
    });
  };

  const handleMobileNav = (direction: "left" | "right" | "jump") => {
    if (gameState !== "playing") return;
    const player = playerRef.current;
    
    if (direction === "left") {
      player.vx = -4.5;
    } else if (direction === "right") {
      player.vx = 4.5;
    } else if (direction === "jump" && player.isGrounded) {
      player.vy = -8.5;
      player.isGrounded = false;
    }
  };

  useEffect(() => {
    // Window global key handlers
    const onKeyDown = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = true;
      // Prevent browser default scrolling during gaming
      if (["Space", "ArrowUp", "ArrowDown", "ArrowRight", "ArrowLeft"].includes(e.code)) {
        e.preventDefault();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // Main high-frequency continuous physics & render drawing loop
  useEffect(() => {
    if (gameState !== "playing") return;

    let animId: number;
    const ctx = canvasRef.current?.getContext("2d");

    const gameTick = () => {
      const player = playerRef.current;
      const platforms = platformsRef.current;
      const enemies = enemiesRef.current;
      const coins = coinsRef.current;
      const mushroom = mushroomRef.current;

      // Handle Keyboard Movements
      const runAcc = 0.55;
      const friction = 0.85;
      const maxSpeed = 4.5;

      if (keysPressed.current["KeyA"] || keysPressed.current["ArrowLeft"]) {
        player.vx -= runAcc;
        if (player.vx < -maxSpeed) player.vx = -maxSpeed;
      } else if (keysPressed.current["KeyD"] || keysPressed.current["ArrowRight"]) {
        player.vx += runAcc;
        if (player.vx > maxSpeed) player.vx = maxSpeed;
      } else {
        player.vx *= friction;
        if (Math.abs(player.vx) < 0.1) player.vx = 0;
      }

      if ((keysPressed.current["Space"] || keysPressed.current["KeyW"] || keysPressed.current["ArrowUp"]) && player.isGrounded) {
        player.vy = -8.6; // initial high jump
        player.isGrounded = false;
      }

      // Physics - Apply Gravity
      player.vy += 0.36; // Gravity factor
      
      // Update coordinates
      player.x += player.vx;
      player.y += player.vy;

      // Invulnerbility frames count decay
      if (player.invulnerableFrames > 0) {
        player.invulnerableFrames--;
      }

      // Constrain player to LHS boundaries
      if (player.x < 10) {
        player.x = 10;
        player.vx = 0;
      }

      // Fall below map death trigger
      if (player.y > canvasHeight + 50) {
        handleDamaged();
      }

      // Check collision with the Floor and Air Platforms
      player.isGrounded = false;

      platforms.forEach((plat) => {
        // Basic rectangular bounding box collision check
        const isOverlapX = player.x + player.width > plat.x && player.x < plat.x + plat.width;
        const isOverlapY = player.y + player.height > plat.y && player.y < plat.y + plat.height;

        if (isOverlapX && isOverlapY) {
          // Detect which side is collided
          const prevY = player.y - player.vy;
          const prevX = player.x - player.vx;

          if (prevY + player.height <= plat.y) {
            // Landing from top
            player.y = plat.y - player.height;
            player.vy = 0;
            player.isGrounded = true;
          } else if (prevY >= plat.y + plat.height) {
            // Hitting from bottom (such as blocks)
            player.y = plat.y + plat.height;
            player.vy = 0.5; // bounce down slightly

            // If mystery block is hit
            if (plat.type === "mystery") {
              plat.type = "used";
              triggerToast("🍄 Мөөг гарлаа! Дээш үсэрч мөөгөө аваарай.");
              // Spawn a super mushroom bouncing above
              mushroomRef.current = {
                x: plat.x + 4,
                y: plat.y - 24,
                vx: 1.5,
                vy: -3,
                active: true,
                width: 20,
                height: 20,
              };
            } else if (plat.type === "brick") {
              // Brick smash!
              plat.y += 1000; // throw away brick
              setMarioScore((s) => s + 5);
            }
          } else if (prevX + player.width <= plat.x) {
            // Collision left
            player.x = plat.x - player.width;
            player.vx = 0;
          } else if (prevX >= plat.x + plat.width) {
            // Collision right
            player.x = plat.x + plat.width;
            player.vx = 0;
          }
        }
      });

      // Handle Mushroom Logic
      if (mushroom && mushroom.active) {
        mushroom.vy += 0.25; // gravity
        mushroom.x += mushroom.vx;
        mushroom.y += mushroom.vy;

        // Ground check for mushroom
        platforms.forEach((plat) => {
          if (
            mushroom.x + mushroom.width > plat.x &&
            mushroom.x < plat.x + plat.width &&
            mushroom.y + mushroom.height >= plat.y &&
            mushroom.y - mushroom.vy + mushroom.height <= plat.y
          ) {
            mushroom.y = plat.y - mushroom.height;
            mushroom.vy = 0;
          }
        });

        // Player eats Mushroom custom powerup
        if (
          player.x + player.width > mushroom.x &&
          player.x < mushroom.x + mushroom.width &&
          player.y + player.height > mushroom.y &&
          player.y < mushroom.y + mushroom.height
        ) {
          mushroom.active = false;
          setIsSuperMario(true);
          player.isSuper = true;
          player.width = 28;
          player.height = 44;
          player.y -= 12; // shift upwards so doesn't clip ground
          setMarioScore((s) => s + 100);
          triggerToast("🦸‍♂️ ДЭЛХИЙН ХҮЧТЭЙ СУПЕР ТӨГӨЛДӨР БОЛЛОО! (Томорлоо)");
        }
      }

      // Check Coin Collections
      coins.forEach((c) => {
        if (!c.collected) {
          if (
            player.x + player.width > c.x &&
            player.x < c.x + c.width &&
            player.y + player.height > c.y &&
            player.y < c.y + c.height
          ) {
            c.collected = true;
            setMarioScore((s) => s + 15);
          }
        }
      });

      // Handle Enemies Patrol & Killing Goombas
      enemies.forEach((enemy) => {
        if (enemy.isDead) return;

        // Patrol logic
        enemy.x += enemy.vx;

        // Bouncing logic near holes or reverse directions
        let reversed = false;
        platforms.forEach((plat) => {
          // If hits pipe or walls directly
          if (
            enemy.x + enemy.width > plat.x &&
            enemy.x < plat.x + plat.width &&
            enemy.y + enemy.height > plat.y &&
            enemy.y < plat.y + plat.height
          ) {
            reversed = true;
          }
        });

        if (reversed || enemy.x < 10) {
          enemy.vx = -enemy.vx;
        }

        // Keep on ground
        let onFloor = false;
        platforms.forEach((plat) => {
          if (
            enemy.x + enemy.width > plat.x &&
            enemy.x < plat.x + plat.width &&
            enemy.y + enemy.height >= plat.y &&
            enemy.y < plat.y + 10
          ) {
            enemy.y = plat.y - enemy.height;
            onFloor = true;
          }
        });

        if (!onFloor) {
          enemy.y += 2.5; // low speed drop
        }

        // Collision Enemy with Player
        if (
          player.x + player.width > enemy.x &&
          player.x < enemy.x + enemy.width &&
          player.y + player.height > enemy.y &&
          player.y < enemy.y + enemy.height
        ) {
          const prevY = player.y - player.vy;
          // Jumped on Goomba top
          if (prevY + player.height <= enemy.y + 10 && player.vy > 0) {
            enemy.isDead = true;
            player.vy = -6.5; // bounce visual high
            setMarioScore((s) => s + 50);
            triggerToast("👾 Муу Goomba-г дээрээс нь гишгэж устгалаа! +50 оноо");
          } else {
            // Damaged
            if (player.invulnerableFrames === 0) {
              handleDamaged();
            }
          }
        }
      });

      // Victory pole checker
      if (player.x >= flagPoleX) {
        setGameState("victory");
        setMarioScore((s) => s + 250);
        triggerToast("🚩 ГАЙХАЛТАЙ! Сургуулийн тугийг буулгаж дараагийн шатанд гарлаа.");
      }

      // Smooth side scroll camera tracking player (offset 240px from left)
      if (player.x > 240) {
        cameraXRef.current = player.x - 240;
      }
      if (cameraXRef.current > levelWidth - canvasWidth) {
        cameraXRef.current = levelWidth - canvasWidth;
      }

      // Drawing routine on canvas
      if (ctx) {
        ctx.clearRect(0, 0, canvasWidth, canvasHeight);

        // Render Sky background (Retro blue)
        const skyGrad = ctx.createLinearGradient(0, 0, 0, canvasHeight);
        skyGrad.addColorStop(0, "#5c94fc");
        skyGrad.addColorStop(1, "#94bbfc");
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);

        // Ambient background clouds and hills
        ctx.fillStyle = "rgba(255,255,255,0.38)";
        ctx.beginPath();
        ctx.arc(100 - cameraXRef.current * 0.1, 80, 20, 0, Math.PI * 2);
        ctx.arc(120 - cameraXRef.current * 0.1, 70, 25, 0, Math.PI * 2);
        ctx.arc(150 - cameraXRef.current * 0.1, 80, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(380 - cameraXRef.current * 0.1, 100, 15, 0, Math.PI * 2);
        ctx.arc(400 - cameraXRef.current * 0.1, 90, 22, 0, Math.PI * 2);
        ctx.arc(425 - cameraXRef.current * 0.1, 100, 16, 0, Math.PI * 2);
        ctx.fill();

        // Staggered parallax small vector hills
        ctx.fillStyle = "#4ca85c";
        ctx.beginPath();
        ctx.moveTo(80 - cameraXRef.current * 0.2, canvasHeight - 40);
        ctx.quadraticCurveTo(150 - cameraXRef.current * 0.2, canvasHeight - 110, 220 - cameraXRef.current * 0.2, canvasHeight - 40);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(400 - cameraXRef.current * 0.2, canvasHeight - 40);
        ctx.quadraticCurveTo(490 - cameraXRef.current * 0.2, canvasHeight - 120, 580 - cameraXRef.current * 0.2, canvasHeight - 40);
        ctx.fill();

        // ----------------- BEGIN SCROLL TRANSLATE DRAW -----------------
        ctx.save();
        ctx.translate(-cameraXRef.current, 0);

        // Draw solid brick elements and platform rectangles
        platforms.forEach((plat) => {
          if (plat.x + plat.width < cameraXRef.current || plat.x > cameraXRef.current + canvasWidth) return;

          if (plat.type === "ground") {
            // Ground layer rendering
            ctx.fillStyle = "#8c4424"; // Brown clay
            ctx.fillRect(plat.x, plat.y, plat.width, plat.height);
            ctx.fillStyle = "#4c8c24"; // Lush grass border
            ctx.fillRect(plat.x, plat.y, plat.width, 10);
          } else if (plat.type === "pipe") {
            // Green classic Mario Tube pipe
            ctx.fillStyle = "#00a800";
            ctx.fillRect(plat.x, plat.y, plat.width, plat.height);
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = "#000000";
            ctx.strokeRect(plat.x, plat.y, plat.width, plat.height);

            // Shading shine line
            ctx.fillStyle = "#84f884";
            ctx.fillRect(plat.x + 4, plat.y, 4, plat.height);

            // Lip of pipe
            ctx.fillStyle = "#00a800";
            ctx.fillRect(plat.x - 3, plat.y, plat.width + 6, 12);
            ctx.strokeRect(plat.x - 3, plat.y, plat.width + 6, 12);
          } else if (plat.type === "mystery") {
            // Yellow items mystery box
            ctx.fillStyle = "#fc9838";
            ctx.fillRect(plat.x, plat.y, plat.width, plat.height);
            ctx.strokeRect(plat.x, plat.y, plat.width, plat.height);
            // Draw a tiny text marker '?'
            ctx.fillStyle = "#fffc00";
            ctx.font = "bold 13px sans-serif";
            ctx.fillText("?", plat.x + 10, plat.y + 17);
          } else if (plat.type === "used") {
            // Used depleted blocks (retro brown empty blocks)
            ctx.fillStyle = "#747474";
            ctx.fillRect(plat.x, plat.y, plat.width, plat.height);
            ctx.strokeRect(plat.x, plat.y, plat.width, plat.height);
          } else if (plat.type === "brick") {
            // Brown destructible brick
            ctx.fillStyle = "#c84c0c";
            ctx.fillRect(plat.x, plat.y, plat.width, plat.height);
            ctx.strokeStyle = "#000000";
            ctx.lineWidth = 1.2;
            ctx.strokeRect(plat.x, plat.y, plat.width, plat.height);
            // inner seams
            ctx.beginPath();
            ctx.moveTo(plat.x + 14, plat.y);
            ctx.lineTo(plat.x + 14, plat.y + 24);
            ctx.moveTo(plat.x, plat.y + 12);
            ctx.lineTo(plat.x + 28, plat.y + 12);
            ctx.stroke();
          }
        });

        // Draw rotating bouncing coins
        coins.forEach((c) => {
          if (c.collected) return;
          ctx.beginPath();
          ctx.arc(c.x + 7, c.y + 7, 6, 0, Math.PI * 2);
          ctx.fillStyle = "#fcbc3c";
          ctx.fill();
          ctx.strokeStyle = "#a06000";
          ctx.lineWidth = 1;
          ctx.stroke();
          // coin white shine
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(c.x + 5, c.y + 4, 2, 6);
        });

        // Draw Super Mushroom
        if (mushroom && mushroom.active) {
          ctx.beginPath();
          ctx.arc(mushroom.x + 10, mushroom.y + 10, 10, 0, Math.PI, true);
          ctx.fillStyle = "#d82400"; // Red mushroom cap
          ctx.fill();
          
          ctx.beginPath();
          ctx.rect(mushroom.x + 4, mushroom.y + 10, 12, 10);
          ctx.fillStyle = "#fce4a0"; // Cream base body
          ctx.fill();

          // Spots
          ctx.beginPath();
          ctx.arc(mushroom.x + 10, mushroom.y + 4, 3, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
        }

        // Draw Flag Pole 🏁 (Victory)
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(flagPoleX, 60, 4, canvasHeight - 100);
        ctx.beginPath();
        ctx.arc(flagPoleX + 2, 60, 6, 0, Math.PI * 2);
        ctx.fillStyle = "#ffb000";
        ctx.fill();

        // Green base block
        ctx.fillStyle = "#005800";
        ctx.fillRect(flagPoleX - 16, canvasHeight - 64, 36, 24);

        // Classic red waving flag
        ctx.fillStyle = "#d40000";
        ctx.beginPath();
        ctx.moveTo(flagPoleX - 25, 75);
        ctx.lineTo(flagPoleX, 65);
        ctx.lineTo(flagPoleX, 85);
        ctx.closePath();
        ctx.fill();

        // Draw Goombas enemies
        enemies.forEach((enemy) => {
          if (enemy.isDead) {
            // Draw squashed flat goomba
            ctx.fillStyle = "#a85400";
            ctx.fillRect(enemy.x, enemy.y + 16, enemy.width, 8);
            return;
          }

          // Goomba head dome
          ctx.fillStyle = "#a85400"; // Brown cap
          ctx.beginPath();
          ctx.arc(enemy.x + 12, enemy.y + 12, 12, 0, Math.PI, true);
          ctx.fill();
          ctx.fillRect(enemy.x, enemy.y + 12, 24, 8);

          // Cream eyes area
          ctx.fillStyle = "#f8b878";
          ctx.fillRect(enemy.x + 4, enemy.y+11, 16, 7);

          // Little black mean eyes
          ctx.fillStyle = "#000000";
          ctx.fillRect(enemy.x + 7, enemy.y + 12, 2, 4);
          ctx.fillRect(enemy.x + 15, enemy.y + 12, 2, 4);

          // black legs
          ctx.fillStyle = "#000000";
          ctx.fillRect(enemy.x + 3, enemy.y + 19, 6, 5);
          ctx.fillRect(enemy.x + 15, enemy.y + 19, 6, 5);
        });

        // Draw Mario / Super Tuguldur Player Character
        if (player.invulnerableFrames === 0 || Math.floor(player.invulnerableFrames / 4) % 2 === 0) {
          ctx.fillStyle = "#dc0000"; // Red overall / shirt

          if (player.isSuper) {
            // Draw Larger Super Adventurer
            ctx.fillStyle = "#dc0000"; // Red suit
            ctx.fillRect(player.x, player.y + 8, player.width, player.height - 8);

            // Blue trousers
            ctx.fillStyle = "#0000cc";
            ctx.fillRect(player.x, player.y + 26, player.width, 14);

            // Yellow power boots
            ctx.fillStyle = "#cc9c00";
            ctx.fillRect(player.x, player.y + player.height - 4, player.width / 2 - 1, 4);
            ctx.fillRect(player.x + player.width / 2 + 1, player.y + player.height - 4, player.width / 2 - 1, 4);

            // Cap and Face
            ctx.fillStyle = "#f8d0a0"; // Face color
            ctx.fillRect(player.x + 2, player.y + 2, player.width - 4, 8);
            ctx.fillStyle = "#a00000"; // Cap visor
            ctx.fillRect(player.x, player.y, player.width, 4);

            // Cute crown stars or shield glow indicating powerup is active
            ctx.fillStyle = "rgba(255, 235, 59, 0.4)";
            ctx.beginPath();
            ctx.arc(player.x + player.width / 2, player.y + player.height / 2, 24, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Draw Regular Small Adventurer
            ctx.fillRect(player.x, player.y + 10, player.width, player.height - 10);

            // Blue suspension belts
            ctx.fillStyle = "#0020d0";
            ctx.fillRect(player.x + 3, player.y + 10, 4, player.height - 18);
            ctx.fillRect(player.x + player.width - 7, player.y + 10, 4, player.height - 18);

            // Brown boots
            ctx.fillStyle = "#5c2a18";
            ctx.fillRect(player.x + 1, player.y + player.height - 5, player.width / 2 - 2, 5);
            ctx.fillRect(player.x + player.width / 2 + 1, player.y + player.height - 5, player.width / 2 - 2, 5);

            // Rounded human head with visor cap
            ctx.fillStyle = "#f8d2b0"; // healthy skin tone
            ctx.fillRect(player.x + 3, player.y + 3, player.width - 6, 8);
            ctx.fillStyle = "#b0120a"; // red cap visor
            ctx.fillRect(player.x + 1, player.y, player.width - 2, 4);

            // cute black mustache
            ctx.fillStyle = "#200a00";
            ctx.fillRect(player.x + 6, player.y + 8, 12, 2);
          }
        }

        ctx.restore();
        // ----------------- END SCROLL TRANSLATE DRAW -----------------
      }

      animId = requestAnimationFrame(gameTick);
    };

    animId = requestAnimationFrame(gameTick);

    return () => cancelAnimationFrame(animId);
  }, [gameState, isSuperMario]);

  const handleDamaged = () => {
    const player = playerRef.current;
    if (player.isSuper) {
      // Shrink back to small Mario without dying
      player.isSuper = false;
      setIsSuperMario(false);
      player.width = 24;
      player.height = 32;
      player.invulnerableFrames = 45; // 45 frames of safety protection
      triggerToast("💥 Халтирч зөрлөө! Түр хамгаалалт идэвхжиж, жижиг хэвэндээ шилжлээ.");
    } else {
      // Die and lose a life
      player.lives--;
      setLives(player.lives);
      
      if (player.lives <= 0) {
        setGameState("gameover");
        triggerToast("💀 ТОГЛООМ ДУУСЛАА! Дахин оролдож дээд оноогоо шинэчилнэ үү.");
      } else {
        // Respawn
        player.x = 100;
        player.y = 100;
        player.vx = 0;
        player.vy = 0;
        player.invulnerableFrames = 60;
        triggerToast(`💥 Үлдсэн амь: ❤️ ${player.lives}`);
      }
    }
  };

  const setMarioScore = (scoreUpdater: number | ((s: number) => number)) => {
    setCurrentScore((prev) => {
      const next = typeof scoreUpdater === "function" ? scoreUpdater(prev) : scoreUpdater;
      onScoreChange(next);
      if (next > internalHighScore) {
        setInternalHighScore(next);
        onHighScoreChange(next);
      }
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Upper Status strip */}
      <div className="flex justify-between items-center text-xs font-mono py-1 px-2 uppercase bg-slate-900 text-white rounded-lg select-none">
        <div className="flex items-center gap-2">
          <span>ШАТ: <strong className="text-yellow-300 text-sm font-sans">{level}</strong></span>
          <span className="text-slate-400">|</span>
          <span className="flex items-center gap-1">АМЬ: 
            <span className="text-red-500 font-sans tracking-tight">
              {Array.from({ length: Math.max(0, lives) }).map((_, i) => "❤️").join(" ")}
              {lives <= 0 && "💀"}
            </span>
          </span>
        </div>
        <div className="text-[10px] text-slate-300 hidden sm:block">
          Удирдах: A, D - Гүйх | W, Space - Үсрэх
        </div>
      </div>

      {/* Screen Canvas Container */}
      <div className="relative border border-slate-700 bg-[#5c94fc] rounded-2xl overflow-hidden shadow-inner flex flex-col justify-between">
        
        {/* Actual Graphics Canvas */}
        <canvas 
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          className="w-full h-auto bg-[#5c94fc] block touch-none"
        />

        {/* Start Game Screens Overlay */}
        {gameState === "idle" && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center select-none z-45">
            <span className="text-3xl">🍄🦸‍♂️</span>
            <h3 className="font-serif text-2xl text-yellow-300 font-extrabold tracking-wide mt-2">
              SUPER TUGULDUR WORLD
            </h3>
            <p className="text-xs text-slate-300 max-w-sm mt-3 leading-relaxed">
              Ретро кодын ертөнцийг волейболын аварга Төгөлдөртэй хамт байлдан дагуулаарай! Алтан зоос цуглуулж, мөөг идэж томорч, Goomba-д хүрэлгүйгээр тугийг шүүрээрэй.
            </p>
            <button
              onClick={startGame}
              className="bg-red-600 hover:bg-red-700 hover:scale-105 active:scale-95 text-white text-xs font-bold font-mono px-6 py-3 rounded-full uppercase tracking-wider shadow-lg transition-transform cursor-pointer mt-5"
            >
              🚀 Тоглоомыг Эхлүүлэх
            </button>
          </div>
        )}

        {/* Game Over Screen Overlay */}
        {gameState === "gameover" && (
          <div className="absolute inset-0 bg-red-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center select-none z-45">
            <span className="text-4xl animate-bounce">💀</span>
            <h3 className="font-serif text-2xl text-red-400 font-bold tracking-widest mt-1">
              GAME OVER
            </h3>
            <p className="text-xs text-white/80 mt-2 font-mono">
              Дайснуудад бөмбөгдүүлж эсвэл нүхэнд унаж амьгүй боллоо...
            </p>
            <div className="font-mono text-amber-300 text-sm mt-4">
              Авсан оноо: {currentScore} оноо
            </div>
            <button
              onClick={startGame}
              className="mt-5 bg-white text-black font-bold font-mono text-xs px-6 py-2.5 rounded-full uppercase tracking-wide hover:bg-slate-100 transition-colors cursor-pointer shadow"
            >
              🔄 ДАХИН ОРОЛДОХ
            </button>
          </div>
        )}

        {/* Level Complete victory Screen Overlay */}
        {gameState === "victory" && (
          <div className="absolute inset-0 bg-emerald-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center select-none z-45">
            <span className="text-4xl animate-bounce">🥳🚩</span>
            <h3 className="font-serif text-2xl text-green-300 font-bold tracking-widest mt-1">
              LEVEL COMPLETED!
            </h3>
            <p className="text-xs text-white/90 max-w-sm mt-2 font-mono">
              Төгөлдөр маш гайхалтай аялж сургуулийн тугийг бахархалтайгаар мандууллаа!
            </p>
            <div className="font-mono text-yellow-300 text-sm mt-4">
              Одоогийн дээд оноо: {currentScore} байна.
            </div>
            <button
              onClick={handleNextLevel}
              className="mt-5 bg-yellow-400 hover:bg-yellow-500 text-slate-900 font-extrabold font-mono text-xs px-8 py-3 rounded-full uppercase tracking-wider transition-colors cursor-pointer shadow"
            >
              ➡️ ДАРААГИЙН ШАТАНД ГАРАХ
            </button>
          </div>
        )}
      </div>

      {/* Touch Controllers for Mobile Screen Layout */}
      <div className="flex justify-between items-center bg-gray-50/80 backdrop-blur border border-gray-100 p-3 rounded-xl gap-2 select-none">
        <div className="flex gap-1.5">
          <button 
            onMouseDown={() => handleMobileNav("left")}
            onTouchStart={(e) => { e.preventDefault(); handleMobileNav("left"); }}
            className="w-12 h-11 bg-white border border-gray-200 active:bg-gray-100 shadow-sm rounded-lg flex items-center justify-center font-bold text-lg select-none cursor-pointer"
          >
            ◀
          </button>
          <button 
            onMouseDown={() => handleMobileNav("right")}
            onTouchStart={(e) => { e.preventDefault(); handleMobileNav("right"); }}
            className="w-12 h-11 bg-white border border-gray-200 active:bg-gray-100 shadow-sm rounded-lg flex items-center justify-center font-bold text-lg select-none cursor-pointer"
          >
            ▶
          </button>
        </div>

        <button 
          onMouseDown={() => handleMobileNav("jump")}
          onTouchStart={(e) => { e.preventDefault(); handleMobileNav("jump"); }}
          className="bg-red-500 text-white active:bg-red-600 px-6 h-11 shadow rounded-lg flex items-center justify-center font-bold text-xs uppercase tracking-wider select-none cursor-pointer gap-1 shrink-0"
        >
          ▲ СҮҮЛЖИХ ҮСЭРТ !
        </button>
      </div>
    </div>
  );
};

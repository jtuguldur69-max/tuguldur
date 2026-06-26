import React, { useRef, useEffect, useState } from "react";

interface MinecraftGameProps {
  onScoreChange: (score: number) => void;
  onHighScoreChange: (highScore: number) => void;
  triggerToast: (msg: string) => void;
}

// Block Types
enum BlockType {
  AIR = 0,
  GRASS = 1,
  DIRT = 2,
  STONE = 3,
  COAL = 4,
  IRON = 5,
  DIAMOND = 6,
  WOOD_LOG = 7,
  LEAVES = 8,
  PLANK = 9,
  GLASS = 10,
  COBBLESTONE = 11,
  CRAFTING_TABLE = 12,
  BRICK = 13,
  WATER = 14,
  LAVA = 15,
  BEDROCK = 16,
}

interface BlockDefinition {
  type: BlockType;
  name: string;
  color: string;
  isSolid: boolean;
  hardness: number; // ticks/frames to break
  isLiquid?: boolean;
}

const BLOCK_DEFS: Record<BlockType, BlockDefinition> = {
  [BlockType.AIR]: { type: BlockType.AIR, name: "Агаар", color: "transparent", isSolid: false, hardness: 0 },
  [BlockType.GRASS]: { type: BlockType.GRASS, name: "Өвс", color: "#4ade80", isSolid: true, hardness: 10 },
  [BlockType.DIRT]: { type: BlockType.DIRT, name: "Шороо", color: "#854d0e", isSolid: true, hardness: 10 },
  [BlockType.STONE]: { type: BlockType.STONE, name: "Чулуу", color: "#78716c", isSolid: true, hardness: 30 },
  [BlockType.COAL]: { type: BlockType.COAL, name: "Нүүрс", color: "#1c1917", isSolid: true, hardness: 30 },
  [BlockType.IRON]: { type: BlockType.IRON, name: "Төмөр", color: "#fed7aa", isSolid: true, hardness: 40 },
  [BlockType.DIAMOND]: { type: BlockType.DIAMOND, name: "Алмаз", color: "#22d3ee", isSolid: true, hardness: 70 },
  [BlockType.WOOD_LOG]: { type: BlockType.WOOD_LOG, name: "Модны гол", color: "#7c2d12", isSolid: true, hardness: 15 },
  [BlockType.LEAVES]: { type: BlockType.LEAVES, name: "Навч", color: "#166534", isSolid: true, hardness: 5 },
  [BlockType.PLANK]: { type: BlockType.PLANK, name: "Банз", color: "#b45309", isSolid: true, hardness: 12 },
  [BlockType.GLASS]: { type: BlockType.GLASS, name: "Шил", color: "rgba(224, 242, 254, 0.6)", isSolid: true, hardness: 4 },
  [BlockType.COBBLESTONE]: { type: BlockType.COBBLESTONE, name: "Хавтан чулуу", color: "#57534e", isSolid: true, hardness: 30 },
  [BlockType.CRAFTING_TABLE]: { type: BlockType.CRAFTING_TABLE, name: "Ажлын ширээ", color: "#f59e0b", isSolid: true, hardness: 15 },
  [BlockType.BRICK]: { type: BlockType.BRICK, name: "Тоосго", color: "#b91c1c", isSolid: true, hardness: 35 },
  [BlockType.WATER]: { type: BlockType.WATER, name: "Ус", color: "rgba(29, 78, 216, 0.75)", isSolid: false, hardness: 0, isLiquid: true },
  [BlockType.LAVA]: { type: BlockType.LAVA, name: "Лаав", color: "rgba(234, 88, 12, 0.9)", isSolid: false, hardness: 0, isLiquid: true },
  [BlockType.BEDROCK]: { type: BlockType.BEDROCK, name: "Суурь хад", color: "#2d2d2d", isSolid: true, hardness: 99999 },
};

interface InventoryItem {
  type: BlockType;
  count: number;
}

interface Mob {
  id: number;
  type: "zombie" | "creeper";
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  health: number;
  maxHealth: number;
  fuseTimer?: number; // for creepers
  isFlashing?: boolean;
}

export const MinecraftGame: React.FC<MinecraftGameProps> = ({
  onScoreChange,
  onHighScoreChange,
  triggerToast,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // Game Play States
  const [gameState, setGameState] = useState<"idle" | "playing" | "gameover">("idle");
  const [selectedSkin, setSelectedSkin] = useState<"steve" | "tuguldur">("tuguldur");
  const [hearts, setHearts] = useState(10); // 10 full hearts (20 HP)
  const [xp, setXp] = useState(0);
  const [highXp, setHighXp] = useState(0);
  const [timeOfDay, setTimeOfDay] = useState(300); // 0 to 1200 (600 is night start)
  const [isCraftingOpen, setIsCraftingOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<"hand" | "wood_pickaxe" | "iron_pickaxe" | "diamond_sword">("hand");
  const [activeSlot, setActiveSlot] = useState(0);
  const [currentToolMode, setCurrentToolMode] = useState<"mine" | "place">("mine");

  // Inventory - Hotbar has 9 slots
  const [inventory, setInventory] = useState<InventoryItem[]>([
    { type: BlockType.GRASS, count: 16 },
    { type: BlockType.DIRT, count: 32 },
    { type: BlockType.PLANK, count: 12 },
    { type: BlockType.GLASS, count: 8 },
    { type: BlockType.STONE, count: 0 },
    { type: BlockType.WOOD_LOG, count: 0 },
    { type: BlockType.COBBLESTONE, count: 0 },
    { type: BlockType.BRICK, count: 0 },
    { type: BlockType.CRAFTING_TABLE, count: 1 },
  ]);

  // Keyboard state
  const keysPressed = useRef<{ [key: string]: boolean }>({});

  // Map & Physics coordinates
  const worldCols = 120;
  const worldRows = 30;
  const blockSize = 24; // pixels
  const worldWidth = worldCols * blockSize;
  const worldHeight = worldRows * blockSize;
  const canvasWidth = 640;
  const canvasHeight = 320;

  const playerRef = useRef({
    x: 200,
    y: 100,
    vx: 0,
    vy: 0,
    width: 18,
    height: 38,
    isGrounded: false,
    facingRight: true,
  });

  const cameraRef = useRef({ x: 0, y: 0 });
  const mapGrid = useRef<BlockType[][]>([]);
  const mobsRef = useRef<Mob[]>([]);
  const breakProgressRef = useRef<{ col: number; row: number; ticks: number } | null>(null);

  // Keyboard triggers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = true;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowRight", "ArrowLeft"].includes(e.code)) {
        e.preventDefault();
      }
      
      // Numbers 1-9 to select slots
      if (e.key >= "1" && e.key <= "9") {
        setActiveSlot(parseInt(e.key) - 1);
      }

      // 'E' to toggle crafting
      if (e.code === "KeyE") {
        setIsCraftingOpen((prev) => !prev);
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

  // Smelt or Craft helper recipes
  const craftItem = (recipe: string) => {
    // Deep copy inventory
    const nextInv = [...inventory];
    const deduct = (type: BlockType, amount: number): boolean => {
      const item = nextInv.find((i) => i.type === type);
      if (item && item.count >= amount) {
        item.count -= amount;
        return true;
      }
      return false;
    };

    const add = (type: BlockType, amount: number) => {
      const item = nextInv.find((i) => i.type === type);
      if (item) {
        item.count += amount;
      } else {
        // Find empty slot or push
        const empty = nextInv.find((i) => i.count === 0);
        if (empty) {
          empty.type = type;
          empty.count = amount;
        } else {
          nextInv.push({ type, count: amount });
        }
      }
    };

    switch (recipe) {
      case "planks": // 1 wood log -> 4 planks
        if (deduct(BlockType.WOOD_LOG, 1)) {
          add(BlockType.PLANK, 4);
          triggerToast("🪵 1 Гуалингоор 4 Банз үйлдвэрлэлээ.");
        } else {
          triggerToast("❌ Модны гол хангалтгүй байна!");
        }
        break;

      case "crafting_table": // 4 planks -> 1 crafting table
        if (deduct(BlockType.PLANK, 4)) {
          add(BlockType.CRAFTING_TABLE, 1);
          triggerToast("🛠️ Ажлын ширээ урлалаа!");
        } else {
          triggerToast("❌ 4 Банз хэрэгтэй!");
        }
        break;

      case "bricks": // 4 stone -> 4 bricks
        if (deduct(BlockType.STONE, 4)) {
          add(BlockType.BRICK, 4);
          triggerToast("🧱 4 Тоосго урлалаа.");
        } else {
          triggerToast("❌ 4 Чулуу хэрэгтэй!");
        }
        break;

      case "wood_pickaxe": // 8 planks -> wood pickaxe
        if (deduct(BlockType.PLANK, 6)) {
          setActiveTool("wood_pickaxe");
          triggerToast("⛏️ Модон зүтгүүр (Wood Pickaxe) авлаа. Чулуу ухах хурд нэмэгдэнэ.");
        } else {
          triggerToast("❌ 6 Банз хэрэгтэй!");
        }
        break;

      case "iron_pickaxe": // 4 iron + 4 planks -> iron pickaxe
        if (deduct(BlockType.IRON, 3) && deduct(BlockType.PLANK, 4)) {
          setActiveTool("iron_pickaxe");
          triggerToast("⛏️ Төмөр зүтгүүр (Iron Pickaxe) урлалаа. Алмаз ухах боломжтой боллоо!");
        } else {
          triggerToast("❌ 3 Төмөр, 4 Банз хэрэгтэй!");
        }
        break;

      case "diamond_sword": // 3 diamonds + 2 planks -> diamond sword
        if (deduct(BlockType.DIAMOND, 2) && deduct(BlockType.PLANK, 2)) {
          setActiveTool("diamond_sword");
          triggerToast("⚔️ АЛМАЗАН СЭЛЭМ (Diamond Sword) урлалаа! Дайснуудыг хялбархан дарна.");
        } else {
          triggerToast("❌ 2 Алмаз, 2 Банз хэрэгтэй!");
        }
        break;

      default:
        break;
    }

    setInventory(nextInv);
  };

  const generateWorld = () => {
    const grid: BlockType[][] = [];

    for (let r = 0; r < worldRows; r++) {
      grid[r] = [];
      for (let c = 0; c < worldCols; c++) {
        let type = BlockType.AIR;

        if (r === worldRows - 1) {
          type = BlockType.BEDROCK; // Solid unbreakable floor
        } else if (r > 16) {
          // Underground Stone & Ores
          const rand = Math.random();
          if (rand > 0.98 && r > 24) {
            type = BlockType.DIAMOND; // rare deep diamonds
          } else if (rand > 0.94 && r > 20) {
            type = BlockType.IRON;
          } else if (rand > 0.90 && r > 17) {
            type = BlockType.COAL;
          } else {
            type = BlockType.STONE;
          }
        } else if (r > 11 && r <= 16) {
          type = BlockType.DIRT;
        } else if (r === 11) {
          // Ground level grass surface with pools of water
          if (c > 35 && c < 40) {
            type = BlockType.WATER;
          } else if (c > 75 && c < 79) {
            type = BlockType.WATER;
          } else {
            type = BlockType.GRASS;
          }
        } else if (r === 10) {
          // Air layout, but let's place water underneath pools
          if (c > 35 && c < 40) {
            type = BlockType.AIR;
          }
        }

        grid[r][c] = type;
      }
    }

    // Spawn Trees on Grass (Columns 12, 28, 52, 68, 92, 108)
    const treeColumns = [12, 28, 52, 68, 92, 108];
    treeColumns.forEach((col) => {
      // wood trunk (3 blocks high)
      grid[10][col] = BlockType.WOOD_LOG;
      grid[9][col] = BlockType.WOOD_LOG;
      grid[8][col] = BlockType.WOOD_LOG;

      // leaves cap
      grid[7][col - 1] = BlockType.LEAVES;
      grid[7][col] = BlockType.LEAVES;
      grid[7][col + 1] = BlockType.LEAVES;
      grid[6][col - 1] = BlockType.LEAVES;
      grid[6][col] = BlockType.LEAVES;
      grid[6][col + 1] = BlockType.LEAVES;
      grid[5][col] = BlockType.LEAVES;
    });

    // Make some lava pools deep down in stones
    grid[26][20] = BlockType.LAVA;
    grid[26][21] = BlockType.LAVA;
    grid[27][20] = BlockType.LAVA;
    grid[27][21] = BlockType.LAVA;

    grid[26][80] = BlockType.LAVA;
    grid[26][81] = BlockType.LAVA;
    grid[27][80] = BlockType.LAVA;
    grid[27][81] = BlockType.LAVA;

    mapGrid.current = grid;

    // Reset player position safety
    playerRef.current = {
      x: 10 * blockSize,
      y: 5 * blockSize,
      vx: 0,
      vy: 0,
      width: 18,
      height: 38,
      isGrounded: false,
      facingRight: true,
    };

    setHearts(10);
    setXp(0);
    setTimeOfDay(200); // morning light
    mobsRef.current = [];
  };

  const startSurvival = () => {
    generateWorld();
    setGameState("playing");
    triggerToast("⛏️ КРАФТ ЕРТӨНЦӨД тавтай морилно уу! Зүүн, баруун явахдаа A, D дарж, үсрэхдээ W/Space дарна уу. Блок ухахдаа Сул уул уурхайн горимыг сонгож дарна уу.");
  };

  // Click on canvas handles Mining & Placement inside World
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (gameState !== "playing") return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Convert screen coordinates to virtual world coordinates
    const clickWorldX = mouseX + cameraRef.current.x;
    const clickWorldY = mouseY + cameraRef.current.y;

    const col = Math.floor(clickWorldX / blockSize);
    const row = Math.floor(clickWorldY / blockSize);

    if (col < 0 || col >= worldCols || row < 0 || row >= worldRows) return;

    const player = playerRef.current;
    const pCenterX = player.x + player.width / 2;
    const pCenterY = player.y + player.height / 2;

    // Check reach limit (Steve can reach up to 5 blocks away)
    const dist = Math.hypot(clickWorldX - pCenterX, clickWorldY - pCenterY);
    if (dist > 6 * blockSize) {
      triggerToast("🎯 Хэтэрхий хол байна! Ойртож ухна уу.");
      return;
    }

    if (currentToolMode === "mine") {
      // Break block
      const block = mapGrid.current[row][col];
      if (block === BlockType.AIR || block === BlockType.BEDROCK) return;

      // Tool strength checkers
      if (block === BlockType.DIAMOND && activeTool !== "iron_pickaxe" && activeTool !== "diamond_sword") {
        triggerToast("⛏️ Алмазыг ухахад дор хаяж ТӨМӨР зүтгүүр хэрэгтэй!");
        return;
      }

      // Mine success animation
      breakProgressRef.current = { col, row, ticks: 0 };
      
      setTimeout(() => {
        const targetBlock = mapGrid.current[row][col];
        if (targetBlock !== BlockType.AIR && targetBlock !== BlockType.BEDROCK) {
          mapGrid.current[row][col] = BlockType.AIR;
          
          // Harvest block to inventory
          const harvestedType = targetBlock;
          
          setInventory((prev) => {
            const next = [...prev];
            const item = next.find((i) => i.type === harvestedType);
            if (item) {
              item.count++;
            } else {
              const empty = next.find((i) => i.count === 0);
              if (empty) {
                empty.type = harvestedType;
                empty.count = 1;
              }
            }
            return next;
          });

          // Gain XP points for diamonds/iron ores
          let rewardXp = 5;
          if (harvestedType === BlockType.DIAMOND) rewardXp = 100;
          if (harvestedType === BlockType.IRON) rewardXp = 25;
          if (harvestedType === BlockType.COAL) rewardXp = 10;

          setXp((prev) => {
            const next = prev + rewardXp;
            onScoreChange(next);
            if (next > highXp) {
              setHighXp(next);
              onHighScoreChange(next);
            }
            return next;
          });

          triggerToast(`⛏️ ${BLOCK_DEFS[harvestedType].name} ухаж авлаа!`);
        }
        breakProgressRef.current = null;
      }, 150);

    } else {
      // Place block
      const currentBlock = mapGrid.current[row][col];
      if (currentBlock !== BlockType.AIR && currentBlock !== BlockType.WATER && currentBlock !== BlockType.LAVA) {
        return;
      }

      // Check if player intersects placing space
      const blockRectX = col * blockSize;
      const blockRectY = row * blockSize;
      const intersectsPlayer =
        player.x < blockRectX + blockSize &&
        player.x + player.width > blockRectX &&
        player.y < blockRectY + blockSize &&
        player.y + player.height > blockRectY;

      if (intersectsPlayer) {
        triggerToast("❌ Өөрийнхөө дээр блок тавьж болохгүй!");
        return;
      }

      // Check selected hotbar inventory item
      const slotItem = inventory[activeSlot];
      if (slotItem && slotItem.count > 0) {
        mapGrid.current[row][col] = slotItem.type;
        setInventory((prev) => {
          const next = [...prev];
          next[activeSlot].count--;
          return next;
        });
      } else {
        triggerToast("❌ Сонгосон үүрэнд тавих блок алга байна!");
      }
    }
  };

  // Game Engine & Rendering ticks
  useEffect(() => {
    if (gameState !== "playing") return;

    let animId: number;
    const ctx = canvasRef.current?.getContext("2d");

    let mobSpawnTimer = 0;
    let clockTimer = 0;
    let damageCooldown = 0;

    const gameTick = () => {
      const player = playerRef.current;
      const grid = mapGrid.current;
      const mobs = mobsRef.current;

      // --- DAY/NIGHT CYCLE CLOCK ---
      clockTimer++;
      if (clockTimer >= 3) {
        setTimeOfDay((prev) => (prev + 1) % 1200);
        clockTimer = 0;
      }

      // --- STEVE PHYSICS ---
      const runAcc = 0.5;
      const friction = 0.8;
      const maxSpeed = 3.5;

      // Keyboard steer left/right
      if (keysPressed.current["KeyA"] || keysPressed.current["ArrowLeft"]) {
        player.vx -= runAcc;
        if (player.vx < -maxSpeed) player.vx = -maxSpeed;
        player.facingRight = false;
      } else if (keysPressed.current["KeyD"] || keysPressed.current["ArrowRight"]) {
        player.vx += runAcc;
        if (player.vx > maxSpeed) player.vx = maxSpeed;
        player.facingRight = true;
      } else {
        player.vx *= friction;
        if (Math.abs(player.vx) < 0.1) player.vx = 0;
      }

      // Liquid immersion detection
      let inWater = false;
      let inLava = false;
      
      const checkBlockType = (x: number, y: number): BlockType => {
        const c = Math.floor(x / blockSize);
        const r = Math.floor(y / blockSize);
        if (c < 0 || c >= worldCols || r < 0 || r >= worldRows) return BlockType.BEDROCK;
        return grid[r][c];
      };

      // Check liquid status around Steve center
      const centerType = checkBlockType(player.x + player.width / 2, player.y + player.height / 2);
      if (centerType === BlockType.WATER) inWater = true;
      if (centerType === BlockType.LAVA) inLava = true;

      // Jump controls
      if ((keysPressed.current["Space"] || keysPressed.current["KeyW"] || keysPressed.current["ArrowUp"])) {
        if (inWater) {
          player.vy = -2.2; // slow swim climb up
        } else if (inLava) {
          player.vy = -1.2;
        } else if (player.isGrounded) {
          player.vy = -7.5; // normal skyward jump
          player.isGrounded = false;
        }
      }

      // Apply Gravity
      if (inWater) {
        player.vy += 0.12; // slow fall in water
        if (player.vy > 1.5) player.vy = 1.5;
      } else if (inLava) {
        player.vy += 0.08;
        if (player.vy > 1.0) player.vy = 1.0;
      } else {
        player.vy += 0.38; // strong gravity
        if (player.vy > 9.0) player.vy = 9.0;
      }

      // Update vertical first
      player.y += player.vy;
      verticalCollision(player, grid);

      // Update horizontal
      player.x += player.vx;
      horizontalCollision(player, grid);

      // --- LAVA HARM LOOP ---
      if (inLava) {
        damageCooldown++;
        if (damageCooldown >= 24) {
          setHearts((prev) => {
            const next = prev - 1;
            if (next <= 0) {
              setGameState("gameover");
              triggerToast("💀 Та лааванд шатаж амь үрэгдлээ!");
            }
            return next;
          });
          triggerToast("🔥 Та маш халуун лааванд түлэгдэж байна!");
          damageCooldown = 0;
        }
      }

      // Fall off bedrock death trigger
      if (player.y > worldHeight + 40) {
        setGameState("gameover");
        triggerToast("💀 Та гүн ангал руу унаж амь үрэгдлээ!");
      }

      // --- MOB SPAWNING AT NIGHT ---
      // Night starts around 600, ends around 1100
      mobSpawnTimer++;
      const isNightTime = timeOfDay >= 600 && timeOfDay <= 1100;
      if (mobSpawnTimer > (isNightTime ? 180 : 400)) {
        if (mobs.length < 5) {
          // Spawn near player but outside of camera view
          const spawnDir = Math.random() > 0.5 ? 1 : -1;
          const spawnX = player.x + spawnDir * (320 + Math.random() * 100);
          
          if (spawnX > 40 && spawnX < worldWidth - 40) {
            const type = Math.random() > 0.6 ? "creeper" : "zombie";
            mobs.push({
              id: Date.now() + Math.random(),
              type,
              x: spawnX,
              y: 8 * blockSize, // spawn in mid-air and drop down
              vx: type === "creeper" ? 1.0 : 0.8,
              vy: 0,
              width: 18,
              height: 38,
              health: type === "creeper" ? 15 : 20,
              maxHealth: type === "creeper" ? 15 : 20,
              fuseTimer: type === "creeper" ? 0 : undefined,
              isFlashing: false,
            });
          }
        }
        mobSpawnTimer = 0;
      }

      // --- MOB INTELLIGENCE & PHYSICS ---
      mobsRef.current = mobs.map((mob) => {
        // Gravity
        mob.vy += 0.35;
        mob.y += mob.vy;
        verticalCollision(mob, grid);

        // Pathfind towards Steve
        const distToPlayer = Math.hypot(player.x - mob.x, player.y - mob.y);
        
        if (distToPlayer < 240) {
          // Track and move towards player
          if (player.x < mob.x) {
            mob.vx = mob.type === "creeper" ? -1.2 : -0.9;
          } else {
            mob.vx = mob.type === "creeper" ? 1.2 : 0.9;
          }

          // Jump if hits a block wall
          const frontCol = Math.floor((mob.x + (mob.vx > 0 ? mob.width + 4 : -4)) / blockSize);
          const frontRow = Math.floor((mob.y + mob.height - 8) / blockSize);
          if (frontCol >= 0 && frontCol < worldCols && frontRow >= 0 && frontRow < worldRows) {
            const frontBlock = grid[frontRow][frontCol];
            if (frontBlock !== BlockType.AIR && BLOCK_DEFS[frontBlock].isSolid && mob.vy === 0) {
              mob.vy = -6.0; // small leap
            }
          }
        } else {
          // Patrol gently
          if (Math.random() > 0.98) mob.vx = -mob.vx;
        }

        mob.x += mob.vx;
        horizontalCollision(mob, grid);

        // Creeper Explosion Sequence
        if (mob.type === "creeper" && distToPlayer < 35) {
          mob.fuseTimer = (mob.fuseTimer || 0) + 1;
          mob.isFlashing = Math.floor(mob.fuseTimer / 4) % 2 === 0;

          if (mob.fuseTimer >= 45) {
            // EXPLODE!
            explodeAt(mob.x + 9, mob.y + 19, grid);
            // Deduct Steve health
            const explDist = Math.hypot(player.x + 9 - (mob.x + 9), player.y + 19 - (mob.y + 19));
            if (explDist < 60) {
              const damage = Math.floor(6 - (explDist / 12));
              if (damage > 0) {
                setHearts((h) => {
                  const next = h - damage;
                  if (next <= 0) setGameState("gameover");
                  return next;
                });
                triggerToast("💥 Creeper чад хийтэл ДЭЛБЭРЧ таныг гэмтээлээ!");
              }
            }
            // Kill this mob
            mob.health = 0;
          }
        } else if (mob.type === "creeper" && mob.fuseTimer && mob.fuseTimer > 0) {
          // Defuse slowly if player backs off
          mob.fuseTimer = Math.max(0, mob.fuseTimer - 1);
          mob.isFlashing = false;
        }

        // Zombie damage Steve on touch
        if (mob.type === "zombie" && distToPlayer < 24) {
          damageCooldown++;
          if (damageCooldown >= 30) {
            setHearts((h) => {
              const next = h - 1;
              if (next <= 0) setGameState("gameover");
              return next;
            });
            triggerToast("🧟 Зомби таныг хазаж гэмтээлээ!");
            damageCooldown = 0;
          }
        }

        return mob;
      }).filter((mob) => mob.health > 0);

      // --- CAMERA TRACKING ---
      // Follow player smoothly, clamping camera coordinates
      cameraRef.current.x = Math.max(0, Math.min(worldWidth - canvasWidth, player.x - canvasWidth / 2 + player.width / 2));
      cameraRef.current.y = Math.max(0, Math.min(worldHeight - canvasHeight, player.y - canvasHeight / 2 + player.height / 2));

      // --- CANVAS DRAWING ROUTINE ---
      if (ctx) {
        ctx.clearRect(0, 0, canvasWidth, canvasHeight);

        // 1. SKY BOX BACKGROUND (Adapts to Day-Night clock)
        let skyColor = "#7dd3fc"; // noon bright blue
        if (timeOfDay > 500 && timeOfDay <= 600) {
          // Sunset dusk
          const factor = (timeOfDay - 500) / 100;
          ctx.fillStyle = getBlendColor("#7dd3fc", "#1e1b4b", factor);
        } else if (timeOfDay > 600 && timeOfDay <= 1100) {
          skyColor = "#0f172a"; // deep dark space
          ctx.fillStyle = skyColor;
        } else if (timeOfDay > 1100 && timeOfDay <= 1200) {
          // Sunrise dawn
          const factor = (timeOfDay - 1100) / 100;
          ctx.fillStyle = getBlendColor("#0f172a", "#7dd3fc", factor);
        } else {
          ctx.fillStyle = skyColor;
        }
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);

        // Draw pixel sun or moon
        ctx.save();
        ctx.translate(-cameraRef.current.x * 0.1, 0); // slow parallax
        if (timeOfDay < 600) {
          // Golden Sun
          const sunX = (timeOfDay / 600) * 580 + 30;
          ctx.fillStyle = "#fbbf24";
          ctx.fillRect(sunX, 40, 24, 24);
        } else {
          // Silver Moon
          const moonX = ((timeOfDay - 600) / 600) * 580 + 30;
          ctx.fillStyle = "#f1f5f9";
          ctx.fillRect(moonX, 40, 20, 20);
        }
        ctx.restore();

        // 2. TRANSLATED CAMERA MATRIX
        ctx.save();
        ctx.translate(-cameraRef.current.x, -cameraRef.current.y);

        // Viewport culling coordinates
        const startC = Math.max(0, Math.floor(cameraRef.current.x / blockSize));
        const endC = Math.min(worldCols - 1, Math.ceil((cameraRef.current.x + canvasWidth) / blockSize));
        const startR = Math.max(0, Math.floor(cameraRef.current.y / blockSize));
        const endR = Math.min(worldRows - 1, Math.ceil((cameraRef.current.y + canvasHeight) / blockSize));

        // Draw blocks inside camera view
        for (let r = startR; r <= endR; r++) {
          for (let c = startC; c <= endC; c++) {
            const block = grid[r][c];
            if (block === BlockType.AIR) continue;

            const bx = c * blockSize;
            const by = r * blockSize;

            ctx.fillStyle = BLOCK_DEFS[block].color;
            ctx.fillRect(bx, by, blockSize, blockSize);

            // Add pixel borders to blocks for that retro Minecraft voxel vibe
            if (block !== BlockType.WATER && block !== BlockType.LAVA) {
              ctx.strokeStyle = "rgba(0,0,0,0.15)";
              ctx.lineWidth = 1;
              ctx.strokeRect(bx, by, blockSize, blockSize);
            }

            // Custom block highlights
            if (block === BlockType.GRASS) {
              ctx.fillStyle = "#22c55e"; // bright grass cap
              ctx.fillRect(bx, by, blockSize, 6);
            } else if (block === BlockType.CRAFTING_TABLE) {
              ctx.fillStyle = "#9a3412";
              ctx.fillRect(bx + 4, by + 4, blockSize - 8, blockSize - 8);
              ctx.fillStyle = "#fff";
              ctx.font = "bold 8px monospace";
              ctx.fillText("CRFT", bx + 2, by + 14);
            } else if (block === BlockType.COAL) {
              // black ore spots
              ctx.fillStyle = "#000";
              ctx.fillRect(bx + 4, by + 4, 4, 4);
              ctx.fillRect(bx + 12, by + 10, 5, 4);
            } else if (block === BlockType.IRON) {
              ctx.fillStyle = "#ea580c";
              ctx.fillRect(bx + 6, by + 4, 4, 4);
              ctx.fillRect(bx + 10, by + 12, 5, 4);
            } else if (block === BlockType.DIAMOND) {
              ctx.fillStyle = "#06b6d4";
              ctx.fillRect(bx + 4, by + 6, 4, 4);
              ctx.fillRect(bx + 14, by + 12, 5, 5);
            }
          }
        }

        // Draw block crack indicator if mining is in progress
        if (breakProgressRef.current) {
          const { col, row } = breakProgressRef.current;
          const bx = col * blockSize;
          const by = row * blockSize;
          ctx.strokeStyle = "rgba(0, 0, 0, 0.65)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(bx + 4, by + 4);
          ctx.lineTo(bx + blockSize - 4, by + blockSize - 4);
          ctx.moveTo(bx + blockSize - 4, by + 4);
          ctx.lineTo(bx + 4, by + blockSize - 4);
          ctx.stroke();
        }

        // 3. DRAW HOSTILE MOBS
        mobs.forEach((mob) => {
          ctx.save();
          
          if (mob.isFlashing) {
            ctx.fillStyle = "#ffffff"; // flashing white before blow
          } else if (mob.type === "creeper") {
            ctx.fillStyle = "#22c55e"; // bright green creeper
          } else {
            ctx.fillStyle = "#0284c7"; // blue shirt zombie
          }

          // draw body
          ctx.fillRect(mob.x, mob.y, mob.width, mob.height);

          // face/head details
          if (mob.type === "creeper") {
            ctx.fillStyle = "#000000"; // dark face
            ctx.fillRect(mob.x + 3, mob.y + 4, 4, 4); // eye
            ctx.fillRect(mob.x + 11, mob.y + 4, 4, 4); // eye
            ctx.fillRect(mob.x + 6, mob.y + 10, 6, 6); // frown mouth
          } else {
            // zombie green head
            ctx.fillStyle = "#16a34a";
            ctx.fillRect(mob.x, mob.y, mob.width, 12);
            ctx.fillStyle = "#ef4444"; // red eyes
            ctx.fillRect(mob.x + 3, mob.y + 4, 2, 2);
            ctx.fillRect(mob.x + 11, mob.y + 4, 2, 2);
          }

          // health bar if wounded
          if (mob.health < mob.maxHealth) {
            ctx.fillStyle = "rgba(0,0,0,0.5)";
            ctx.fillRect(mob.x - 4, mob.y - 8, mob.width + 8, 4);
            ctx.fillStyle = "#ef4444";
            const ratio = mob.health / mob.maxHealth;
            ctx.fillRect(mob.x - 4, mob.y - 8, (mob.width + 8) * ratio, 4);
          }

          ctx.restore();
        });

        // 4. DRAW HERO CHARACTER (Skin selection)
        ctx.save();
        ctx.translate(player.x, player.y);

        if (selectedSkin === "tuguldur") {
          // Tuguldur's Custom Voxel winter skin
          // Dark coat body
          ctx.fillStyle = "#1e293b";
          ctx.fillRect(0, 10, player.width, 16);

          // Dark grey scarf
          ctx.fillStyle = "#4b5563";
          ctx.fillRect(-1, 10, player.width + 2, 4);

          // Grey pants
          ctx.fillStyle = "#6b7280";
          ctx.fillRect(0, 26, player.width, 10);

          // Black boots
          ctx.fillStyle = "#111827";
          ctx.fillRect(0, 36, player.width, 2);

          // Skin face
          ctx.fillStyle = "#fed7aa";
          ctx.fillRect(2, 4, player.width - 4, 6);

          // Dark brown hair on sides
          ctx.fillStyle = "#3d2314";
          ctx.fillRect(1, 4, 1.5, 6);
          ctx.fillRect(player.width - 2.5, 4, 1.5, 6);

          // Black beanie hat
          ctx.fillStyle = "#111827";
          ctx.fillRect(1, 0, player.width - 2, 4.5);

          // Dark brown eyes
          ctx.fillStyle = "#3d2314";
          const eyeOffsetX = player.facingRight ? 11 : 3;
          ctx.fillRect(eyeOffsetX, 6, 4, 2);
        } else {
          // Classic Steve Skin
          // Cyan shirt body
          ctx.fillStyle = "#06b6d4";
          ctx.fillRect(0, 10, player.width, 16);

          // Blue jeans
          ctx.fillStyle = "#1d4ed8";
          ctx.fillRect(0, 26, player.width, 10);

          // Grey boots
          ctx.fillStyle = "#4b5563";
          ctx.fillRect(0, 36, player.width, 2);

          // Skin face
          ctx.fillStyle = "#fed7aa";
          ctx.fillRect(2, 0, player.width - 4, 10);

          // Brown square hair
          ctx.fillStyle = "#7c2d12";
          ctx.fillRect(2, 0, player.width - 4, 3);

          // Purple eyes
          ctx.fillStyle = "#8b5cf6";
          const eyeOffsetX = player.facingRight ? 11 : 3;
          ctx.fillRect(eyeOffsetX, 4, 4, 2);
        }

        // Draw currently equipped tool
        ctx.fillStyle = "#fff";
        let toolEmoji = "";
        if (activeTool === "wood_pickaxe") toolEmoji = "⛏️";
        else if (activeTool === "iron_pickaxe") toolEmoji = "⛏️";
        else if (activeTool === "diamond_sword") toolEmoji = "⚔️";
        else toolEmoji = "✋";

        ctx.font = "14px sans-serif";
        const toolX = player.facingRight ? player.width + 2 : -12;
        ctx.fillText(toolEmoji, toolX, 18);

        ctx.restore();

        // 5. DRAW NIGHT ATMOSPHERE OVERLAY VIGNETTE
        if (timeOfDay > 550 && timeOfDay < 1150) {
          let op = 0.5; // ambient night gloom opacity
          if (timeOfDay > 650 && timeOfDay < 1050) op = 0.62;
          ctx.fillStyle = `rgba(15, 23, 42, ${op})`;
          ctx.fillRect(cameraRef.current.x, cameraRef.current.y, canvasWidth, canvasHeight);
        }

        ctx.restore(); // end camera matrix translate
      }

      animId = requestAnimationFrame(gameTick);
    };

    animId = requestAnimationFrame(gameTick);
    return () => cancelAnimationFrame(animId);
  }, [gameState, activeTool, activeSlot, currentToolMode, timeOfDay]);

  // Handle Mob Explosion Block Smashing
  const explodeAt = (centerX: number, centerY: number, grid: BlockType[][]) => {
    const centerCol = Math.floor(centerX / blockSize);
    const centerRow = Math.floor(centerY / blockSize);

    const radius = 3; // 3 blocks crater
    for (let r = -radius; r <= radius; r++) {
      for (let c = -radius; c <= radius; c++) {
        const targetR = centerRow + r;
        const targetC = centerCol + c;

        if (targetR >= 0 && targetR < worldRows && targetC >= 0 && targetC < worldCols) {
          const dist = Math.hypot(r, c);
          if (dist <= radius) {
            const b = grid[targetR][targetC];
            if (b !== BlockType.BEDROCK) {
              grid[targetR][targetC] = BlockType.AIR;
            }
          }
        }
      }
    }
  };

  // Steer Physics Collisions helper
  const verticalCollision = (entity: any, grid: BlockType[][]) => {
    const startCol = Math.floor(entity.x / blockSize);
    const endCol = Math.floor((entity.x + entity.width) / blockSize);
    const startRow = Math.floor(entity.y / blockSize);
    const endRow = Math.floor((entity.y + entity.height) / blockSize);

    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        if (r >= 0 && r < worldRows && c >= 0 && c < worldCols) {
          const block = grid[r][c];
          if (block !== BlockType.AIR && BLOCK_DEFS[block].isSolid) {
            // Collision occurs
            if (entity.vy > 0) {
              // Landing down
              entity.y = r * blockSize - entity.height;
              entity.vy = 0;
              entity.isGrounded = true;
            } else if (entity.vy < 0) {
              // Hitting roof
              entity.y = (r + 1) * blockSize;
              entity.vy = 0;
            }
          }
        }
      }
    }
  };

  const horizontalCollision = (entity: any, grid: BlockType[][]) => {
    const startCol = Math.floor(entity.x / blockSize);
    const endCol = Math.floor((entity.x + entity.width) / blockSize);
    const startRow = Math.floor(entity.y / blockSize);
    const endRow = Math.floor((entity.y + entity.height) / blockSize);

    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        if (r >= 0 && r < worldRows && c >= 0 && c < worldCols) {
          const block = grid[r][c];
          if (block !== BlockType.AIR && BLOCK_DEFS[block].isSolid) {
            if (entity.vx > 0) {
              entity.x = c * blockSize - entity.width;
              entity.vx = 0;
            } else if (entity.vx < 0) {
              entity.x = (c + 1) * blockSize;
              entity.vx = 0;
            }
          }
        }
      }
    }
  };

  // Helper color interpolator for Day/Night cycle
  const getBlendColor = (color1: string, color2: string, ratio: number) => {
    // Basic hex/rgba blend approximation for sunset/sunrise graphics
    if (ratio <= 0) return color1;
    if (ratio >= 1) return color2;
    return `rgba(50, 80, 150, ${1 - ratio})`;
  };

  const triggerAttack = () => {
    if (gameState !== "playing") return;
    // Attack any mob within 40px of Steve
    const player = playerRef.current;
    let hitCount = 0;
    
    // Attack damage factor
    let dmg = 4;
    if (activeTool === "diamond_sword") dmg = 12;
    if (activeTool === "iron_pickaxe") dmg = 7;
    if (activeTool === "wood_pickaxe") dmg = 5;

    mobsRef.current = mobsRef.current.map((mob) => {
      const dist = Math.hypot(player.x + 9 - (mob.x + 9), player.y + 19 - (mob.y + 19));
      if (dist < 42) {
        mob.health -= dmg;
        hitCount++;
        // pushback mob slightly
        mob.x += player.facingRight ? 18 : -18;
      }
      return mob;
    });

    if (hitCount > 0) {
      setXp((x) => x + 15 * hitCount);
      triggerToast(`⚔️ Дайсныг амжилттай цавчиж гэмтээлээ! +15 XP`);
    } else {
      triggerToast("💨 Сэлэм далайсан боловч хоосон агаар зүслээ!");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Minecraft HUD status belt */}
      <div className="flex flex-wrap gap-2 justify-between items-center text-xs font-mono py-1.5 px-3 bg-[#1e293b] text-white rounded-lg select-none">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            ЭРҮҮЛ МЭНД: 
            <span className="text-red-500 font-sans font-bold">
              {Array.from({ length: Math.ceil(hearts) }).map((_, i) => "❤️").join("")}
              {hearts <= 0 && "💀"}
            </span>
          </span>
          <span className="text-slate-500">|</span>
          <span>ОНОО (XP): <strong className="text-green-400 text-sm font-sans">{xp}</strong></span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-400">ЦАГ:</span>
          <span className="bg-slate-800 px-2 py-0.5 rounded text-[10px] text-amber-300">
            {timeOfDay < 300 ? "🌅 Өглөө" : timeOfDay < 600 ? "☀️ Өдөр" : timeOfDay < 900 ? "🌇 Үдэш" : "🌙 Шөнө"}
          </span>
          <span className="text-slate-500">|</span>
          <span className="text-[10px]">Зэвсэг: <strong>{activeTool.toUpperCase()}</strong></span>
        </div>
      </div>

      {/* Screen Canvas Container */}
      <div className="relative border-4 border-[#334155] bg-[#7dd3fc] rounded-2xl overflow-hidden shadow-2xl flex flex-col justify-between">
        
        {/* Actual Graphics Canvas */}
        <canvas 
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          onClick={handleCanvasClick}
          className="w-full h-auto bg-[#7dd3fc] block cursor-crosshair"
        />

        {/* Start Game Screens Overlay */}
        {gameState === "idle" && (
          <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center select-none z-45">
            <span className="text-4xl animate-bounce">⛏️🧱🌳</span>
            <h3 className="font-serif text-2xl text-green-400 font-extrabold tracking-wide mt-2">
              STEVE'S BLOCK CRAFT 2D
            </h3>
            <p className="text-xs text-slate-300 max-w-sm mt-3 leading-relaxed">
              Жинхэнэ Майнкрафт шиг блок ухаж, өөрийн хүссэн барилга байгууламжаа босгоорой! Мод унаган банз хийж Ажлын ширээ урласнаар Төмөр болон Алмазан багажууд хийнэ. Харин шөнө болоход Zombie, Creeper-ээс сэргийлээрэй!
            </p>

            {/* Skin Selector */}
            <div className="flex flex-wrap gap-3 items-center mt-4 bg-slate-900/60 p-2.5 rounded-xl border border-white/5">
              <span className="text-[10px] font-mono text-slate-400 uppercase">Тоглогчийн дүр:</span>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setSelectedSkin("tuguldur");
                    triggerToast("Дүр солигдлоо: Төгөлдөрийн Аватар ❄️");
                  }}
                  className={`px-3 py-1 rounded-md text-[11px] font-mono font-bold transition-all ${
                    selectedSkin === "tuguldur" 
                      ? "bg-rose-600 text-white shadow-md ring-2 ring-rose-400/30" 
                      : "bg-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  ❄️ Төгөлдөр (Voxel Skin)
                </button>
                <button
                  onClick={() => {
                    setSelectedSkin("steve");
                    triggerToast("Дүр солигдлоо: Steve ⛏️");
                  }}
                  className={`px-3 py-1 rounded-md text-[11px] font-mono font-bold transition-all ${
                    selectedSkin === "steve" 
                      ? "bg-green-600 text-white shadow-md ring-2 ring-green-400/30" 
                      : "bg-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  ⛏️ Steve (Classic)
                </button>
              </div>
            </div>

            <button
              onClick={startSurvival}
              className="bg-green-600 hover:bg-green-700 hover:scale-105 active:scale-95 text-white text-xs font-bold font-mono px-6 py-3 rounded-full uppercase tracking-wider shadow-lg transition-transform cursor-pointer mt-5"
            >
              🚀 ДЭЛХИЙГ ҮҮСГЭХ (SURVIVAL)
            </button>
          </div>
        )}

        {/* Game Over Screen Overlay */}
        {gameState === "gameover" && (
          <div className="absolute inset-0 bg-red-950/90 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center select-none z-45">
            <span className="text-4xl animate-bounce">🧟💀</span>
            <h3 className="font-serif text-2xl text-red-500 font-bold tracking-widest mt-1">
              YOU DIED!
            </h3>
            <p className="text-xs text-white/80 mt-2 font-mono">
              Төгөлдөр талбайд дайснуудад ялагдлаа.
            </p>
            <div className="font-mono text-yellow-300 text-sm mt-4">
              Авсан XP оноо: {xp}
            </div>
            <button
              onClick={startSurvival}
              className="mt-5 bg-white text-black font-bold font-mono text-xs px-6 py-2.5 rounded-full uppercase tracking-wide hover:bg-slate-100 transition-colors cursor-pointer shadow"
            >
              🔄 ДАХИН ТӨРӨХ (RESPAWN)
            </button>
          </div>
        )}
      </div>

      {/* MINECRAFT INVENTORY HOTBAR SYSTEM (9 slots) */}
      <div className="bg-slate-100 p-2.5 rounded-xl border border-gray-200">
        <div className="text-[11px] font-mono text-slate-500 uppercase mb-1.5 flex justify-between select-none">
          <span>🎒 Барилгын хайрцаг (Hotbar):</span>
          <span className="text-slate-400">Гарнаас 1-9 товч дарж сонгоно</span>
        </div>

        <div className="grid grid-cols-9 gap-1">
          {inventory.slice(0, 9).map((item, idx) => {
            const hasItem = item.count > 0;
            const blockDef = BLOCK_DEFS[item.type];
            return (
              <button
                key={idx}
                onClick={() => setActiveSlot(idx)}
                className={`aspect-square rounded-lg flex flex-col items-center justify-center relative transition-all border ${
                  activeSlot === idx 
                    ? "bg-amber-100 border-amber-500 shadow-inner scale-105 ring-2 ring-amber-300" 
                    : "bg-white border-gray-200 hover:bg-slate-50"
                }`}
              >
                {hasItem ? (
                  <>
                    <div 
                      style={{ backgroundColor: blockDef.color }} 
                      className="w-5 h-5 rounded border border-gray-300 shadow-sm"
                    />
                    <span className="text-[9px] font-mono font-bold mt-0.5 text-slate-800">
                      {item.count}
                    </span>
                  </>
                ) : (
                  <span className="text-[10px] text-slate-300 font-mono">{idx + 1}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* QUICK ACTIONS & INTERACTIVE CRAFTING PANEL */}
      <div className="flex flex-col md:flex-row gap-3">
        {/* Toggle Tools & Combat Mode */}
        <div className="w-full md:w-1/2 bg-white/90 backdrop-blur p-4 rounded-xl border border-gray-200 flex flex-col justify-between gap-3 select-none">
          <div>
            <h4 className="text-xs font-mono text-slate-500 uppercase mb-2">🎮 Удирдлага & Сэлэмдэх:</h4>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setCurrentToolMode("mine")}
                className={`px-4 py-2 rounded-lg text-xs font-bold uppercase transition-colors flex items-center gap-1 ${
                  currentToolMode === "mine" ? "bg-red-500 text-white shadow" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                ⛏️ Ухах Горим
              </button>
              <button
                onClick={() => setCurrentToolMode("place")}
                className={`px-4 py-2 rounded-lg text-xs font-bold uppercase transition-colors flex items-center gap-1 ${
                  currentToolMode === "place" ? "bg-green-500 text-white shadow" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                🧱 Тавих Горим
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <button
              onClick={triggerAttack}
              className="w-full bg-[#ef4444] hover:bg-red-600 active:scale-98 text-white font-bold text-xs uppercase px-4 py-3 rounded-lg flex items-center justify-center gap-2 transition-transform"
            >
              ⚔️ ОЙР ОРЧМЫГ ЦАВЧИХ (ATTACK MOBS)
            </button>
          </div>
        </div>

        {/* Recipe / Crafting Book */}
        <div className="w-full md:w-1/2 bg-slate-50/90 backdrop-blur p-4 rounded-xl border border-gray-200 select-none">
          <div className="flex justify-between items-center mb-2.5">
            <h4 className="text-xs font-mono text-slate-600 uppercase">🛠️ Ажлын Ширээ / Урлал:</h4>
            <span className="text-[10px] text-green-600 font-mono">Доороос сонгож урлана уу</span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <button 
              onClick={() => craftItem("planks")}
              className="bg-white border border-gray-200 p-2 rounded-lg text-left hover:border-amber-400 hover:bg-amber-50/20"
            >
              🪵 <strong>Банз хийх</strong> <br />
              <span className="text-[9px] text-slate-400">хэрэгцээ: 1 Гуалин мод</span>
            </button>

            <button 
              onClick={() => craftItem("crafting_table")}
              className="bg-white border border-gray-200 p-2 rounded-lg text-left hover:border-amber-400 hover:bg-amber-50/20"
            >
              🛠️ <strong>Ажлын ширээ</strong> <br />
              <span className="text-[9px] text-slate-400">хэрэгцээ: 4 Банз</span>
            </button>

            <button 
              onClick={() => craftItem("bricks")}
              className="bg-white border border-gray-200 p-2 rounded-lg text-left hover:border-amber-400 hover:bg-amber-50/20"
            >
              🧱 <strong>Тоосго цутгах</strong> <br />
              <span className="text-[9px] text-slate-400">хэрэгцээ: 4 Чулуу</span>
            </button>

            <button 
              onClick={() => craftItem("wood_pickaxe")}
              className="bg-white border border-gray-200 p-2 rounded-lg text-left hover:border-amber-400 hover:bg-amber-50/20"
            >
              ⛏️ <strong>Модон зүтгүүр</strong> <br />
              <span className="text-[9px] text-slate-400">хэрэгцээ: 6 Банз</span>
            </button>

            <button 
              onClick={() => craftItem("iron_pickaxe")}
              className="bg-white border border-gray-200 p-2 rounded-lg text-left hover:border-amber-400 hover:bg-amber-50/20"
            >
              ⚙️ <strong>Төмөр зүтгүүр</strong> <br />
              <span className="text-[9px] text-slate-400">хэрэгцээ: 3 Төмөр + 4 Банз</span>
            </button>

            <button 
              onClick={() => craftItem("diamond_sword")}
              className="bg-white border border-gray-200 p-2 rounded-lg text-left hover:border-amber-400 hover:bg-amber-50/20"
            >
              💎 <strong>Алмазан сэлэм</strong> <br />
              <span className="text-[9px] text-slate-400">хэрэгцээ: 2 Алмаз + 2 Банз</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

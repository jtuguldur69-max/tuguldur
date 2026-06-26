import { useEffect, useRef, useState, FormEvent } from "react";
import { 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Send, 
  Trophy, 
  Gamepad2, 
  Sparkles, 
  Layers, 
  GraduationCap, 
  Tv, 
  Heart, 
  Check, 
  MessageSquareCode,
  User,
  Flame,
  Image as ImageIcon,
  ImageOff
} from "lucide-react";
import { Message, Game } from "./types";
import { MarioGame } from "./components/MarioGame";
import { RacingGame } from "./components/RacingGame";
import { MinecraftGame } from "./components/MinecraftGame";
import { PlatoGame } from "./components/PlatoGame";
import { FPSGame } from "./components/FPSGame";
import { ChillMusic } from "./components/ChillMusic";
// @ts-ignore
import naturalBg from "./assets/images/natural_pictures_1782096368383.jpg";
// @ts-ignore
import minecraftAvatar from "./assets/images/minecraft_avatar_1782439549811.jpg";

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [opacity, setOpacity] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [bgImageOpacity, setBgImageOpacity] = useState(0.25);
  
  // Kinetic animated floating entities (хөдөлгөөнт дүрслэлүүд)
  const [particles, setParticles] = useState(() => 
    Array.from({ length: 14 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 35 + 15, // size in px
      speedX: (Math.random() - 0.5) * 0.05, // slow speed percentage per frame
      speedY: (Math.random() - 0.5) * 0.05,
      rotationSpeed: (Math.random() - 0.5) * 1.0,
      angle: Math.random() * 360,
      color: [
        "rgba(245, 158, 11, 0.12)", // Amber 
        "rgba(14, 165, 233, 0.12)",  // Sky
        "rgba(236, 72, 153, 0.10)", // Pink
        "rgba(16, 185, 129, 0.10)", // Emerald
        "rgba(139, 92, 246, 0.12)", // Purple
      ][i % 5],
      symbol: ["🏐", "✨", "🎬", "🍿", "👟", "🎵", "⭐"][i % 7],
      isGlyph: i % 2 === 0
    }))
  );

  const [physicsMultiplier, setPhysicsMultiplier] = useState(1.0); // Allow acceleration

  // Floating Background Kinetic Particles loop
  useEffect(() => {
    let animId: number;
    const updatePositions = () => {
      setParticles(prev => 
        prev.map(p => {
          let nextX = p.x + p.speedX * physicsMultiplier;
          let nextY = p.y + p.speedY * physicsMultiplier;
          let nextAngle = (p.angle + p.rotationSpeed * physicsMultiplier) % 360;

          // Wrap boundaries
          if (nextX < -15) nextX = 115;
          if (nextX > 115) nextX = -15;
          if (nextY < -15) nextY = 115;
          if (nextY > 115) nextY = -15;

          return { ...p, x: nextX, y: nextY, angle: nextAngle };
        })
      );
      animId = requestAnimationFrame(updatePositions);
    };

    animId = requestAnimationFrame(updatePositions);
    return () => cancelAnimationFrame(animId);
  }, [physicsMultiplier]);
  
  // Tab Management
  const [activeTab, setActiveTab] = useState<"home" | "games" | "about" | "contact" | "radio">("home");

  // custom toast state
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  // Video background fade effect requestAnimationFrame tracking
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let rafId: number;

    const checkVideoTime = () => {
      if (video) {
        const cur = video.currentTime;
        const dur = video.duration;

        if (!isNaN(dur) && dur > 0) {
          if (cur < 0.5) {
            setOpacity(cur / 0.5);
          } else if (cur > dur - 0.5) {
            const remaining = dur - cur;
            setOpacity(Math.max(0, remaining / 0.5));
          } else {
            setOpacity(1);
          }
        } else {
          setOpacity(0);
        }
        rafId = requestAnimationFrame(checkVideoTime);
      }
    };

    rafId = requestAnimationFrame(checkVideoTime);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, []);

  const handleEnded = () => {
    setOpacity(0);
    setTimeout(() => {
      const video = videoRef.current;
      if (video) {
        video.currentTime = 0;
        video.play()
          .then(() => setIsPlaying(true))
          .catch((err) => console.log("Playback interrupted:", err));
      }
    }, 100);
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
    } else {
      video.play()
        .then(() => setIsPlaying(true))
        .catch(err => console.log(err));
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const cycleBgOpacity = () => {
    if (bgImageOpacity === 0) {
      setBgImageOpacity(0.15);
      triggerToast("Фон зураг дунд зэрэг идэвхжлээ (15%)");
    } else if (bgImageOpacity === 0.15) {
      setBgImageOpacity(0.35);
      triggerToast("Фон зураг тодров (35%)");
    } else if (bgImageOpacity === 0.35) {
      setBgImageOpacity(0.65);
      triggerToast("Фон зураг хамгийн тодоор тохируулагдлаа (65%)");
    } else {
      setBgImageOpacity(0);
      triggerToast("Фон зургийг хаалаа (Цэвэр үе)");
    }
  };

  const cyclePhysicsSpeed = () => {
    if (physicsMultiplier === 1.0) {
      setPhysicsMultiplier(2.5);
      triggerToast("Хөдөлгөөн хурдаслаа! (Super Speed ⚡)");
    } else if (physicsMultiplier === 2.5) {
      setPhysicsMultiplier(0.3);
      triggerToast("Хөдөлгөөн удааширлаа... (Zen Flow 🍃)");
    } else if (physicsMultiplier === 0.3) {
      setPhysicsMultiplier(0);
      triggerToast("Хөдөлгөөн зогслоо. (Идэвхгүй ⏸️)");
    } else {
      setPhysicsMultiplier(1.0);
      triggerToast("Хөдөлгөөн хэвийн хэмнэлд орлоо. (Normal)");
    }
  };

  // Contact Form & Live Messages State
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      name: "Багш Болд",
      email: "bold@school33.edu.mn",
      content: "Миний сайн шавь Төгөлдөрт амжилт хүсье! Вэбсайт чинь үнэхээр гоё болжээ. Волейболын бэлтгэлээ сайн хийгээрэй.",
      timestamp: "Саяхан"
    },
    {
      id: "2",
      name: "Амараа (Найз)",
      email: "amaraa@despicable.com",
      content: "Despicable Me-гийн шинэ ангийг хамтдаа сонирхож үзэх үү? Волейболын тоглолт чинь маш ширүүн харагдаж байсан шүү!",
      timestamp: "5 минутын өмнө"
    }
  ]);
  const [formData, setFormData] = useState({ name: "", email: "", content: "" });

  const handleSendMessage = (e: FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.content) {
      triggerToast("Нэр болон зурвасын хэсгийг заавал бөглөнө үү.");
      return;
    }
    const newMessage: Message = {
      id: String(Date.now()),
      name: formData.name,
      email: formData.email || "anonymous@mail.com",
      content: formData.content,
      timestamp: "Яг одоо"
    };
    setMessages([newMessage, ...messages]);
    setFormData({ name: "", email: "", content: "" });
    triggerToast("Зурвас амжилттай илгээгдэж, самбарт нэмэгдлээ! Баярлалаа.");
  };

  // Clicker Game State ("Volleyball Spike Master" - Game 1)
  const [activeGameId, setActiveGameId] = useState<"game1" | "game2" | "game3" | "game4" | "game5" | "game6" | "game7" | "game8">("game1");
  const [gameScore, setGameScore] = useState(0);

  // Super Mario Platformer State ("Super Tuguldur World" - Game 4)
  const [marioScore, setMarioScore] = useState(0);
  const [marioHighScore, setMarioHighScore] = useState(0);

  // Racing Game State ("Ulaanbaatar Nitro Drift" - Game 5)
  const [carScore, setCarScore] = useState(0);
  const [carHighScore, setCarHighScore] = useState(0);

  // Minecraft Game State ("Steve's Block Craft" - Game 6)
  const [minecraftScore, setMinecraftScore] = useState(0);
  const [minecraftHighScore, setMinecraftHighScore] = useState(0);

  // Plato Game State ("Plato Social Gaming Arena" - Game 7)
  const [platoScore, setPlatoScore] = useState(0);
  const [platoHighScore, setPlatoHighScore] = useState(0);

  // Cyber Labyrinth 3D FPS Game State (Game 8)
  const [fpsScore, setFpsScore] = useState(0);
  const [fpsHighScore, setFpsHighScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [isSpiking, setIsSpiking] = useState(false);
  const [ballPosition, setBallPosition] = useState({ x: 50, y: 30 }); // percent inside container
  const [ballSpeed, setBallSpeed] = useState({ x: 2, y: 3 });
  const [volleyballStatus, setVolleyballStatus] = useState<"float" | "perfect_spike" | "missed">("float");

  // Endless Runner State ("Minion Rush Infinite" - Game 2)
  const [minionLane, setMinionLane] = useState(1); // 0 = vүүн, 1 = дунд, 2 = баруун
  const [minionScore, setMinionScore] = useState(0);
  const [minionHighScore, setMinionHighScore] = useState(0);
  const [minionItems, setMinionItems] = useState<{ id: number; lane: number; y: number; type: "banana" | "bomb" }[]>([]);

  // Hoop shooting State ("School #33 Basketball Blitz" - Game 3)
  const [hoopX, setHoopX] = useState(50); // percentage 15 to 85
  const [hoopDirection, setHoopDirection] = useState(1); // 1 = right, -1 = left
  const [ballY, setBallY] = useState(85); // start from bottom
  const [ballX, setBallX] = useState(50); // static launch coordinate
  const [isShooting, setIsShooting] = useState(false);
  const [basketScore, setBasketScore] = useState(0);
  const [basketHighScore, setBasketHighScore] = useState(0);
  const [shootResult, setShootResult] = useState<"aim" | "swish" | "miss" | null>("aim");

  // Simple game loop in background for volleyball physics (Game 1)
  useEffect(() => {
    if (activeTab !== "games" || activeGameId !== "game1") return;

    const interval = setInterval(() => {
      setBallPosition((prev) => {
        let nextX = prev.x + ballSpeed.x;
        let nextY = prev.y + ballSpeed.y;

        // Bounce horizontally
        let speedX = ballSpeed.x;
        if (nextX <= 10 || nextX >= 90) {
          speedX = -speedX;
        }

        // Bounce vertically/reset state
        let speedY = ballSpeed.y;
        if (nextY <= 10 || nextY >= 75) {
          speedY = -speedY;
          if (nextY >= 75) {
            setVolleyballStatus("float");
          }
        }

        setBallSpeed({ x: speedX, y: speedY });
        return { x: Math.max(10, Math.min(nextX, 90)), y: Math.max(10, Math.min(nextY, 80)) };
      });
    }, 45);

    return () => clearInterval(interval);
  }, [activeTab, activeGameId, ballSpeed]);

  // Minion Rush loop (Game 2)
  useEffect(() => {
    if (activeTab !== "games" || activeGameId !== "game2") return;

    // Spawn new falling items (bananas or bombs)
    const spawnTimer = setInterval(() => {
      setMinionItems((prev) => {
        if (prev.length >= 8) return prev;
        const newLane = Math.floor(Math.random() * 3);
        const type = Math.random() > 0.4 ? "banana" : "bomb";
        return [...prev, { id: Date.now() + Math.random(), lane: newLane, y: 0, type }];
      });
    }, 1200);

    // Gravity pull items down
    const gameTick = setInterval(() => {
      setMinionItems((prev) => {
        return prev
          .map((item) => ({ ...item, y: item.y + 4 }))
          .filter((item) => {
            // Check collision near the minion at y range (75% to 88%)
            if (item.y >= 75 && item.y <= 88 && item.lane === minionLane) {
              if (item.type === "banana") {
                setMinionScore((prevS) => {
                  const nextS = prevS + 10;
                  if (nextS > minionHighScore) setMinionHighScore(nextS);
                  return nextS;
                });
                triggerToast("🍌 Банана цуглууллаа! +10");
              } else {
                setMinionScore((prevS) => Math.max(0, prevS - 15));
                triggerToast("💥 Тэсрэх бөмбөг! -15 оноо");
              }
              return false; // consumed
            }
            return item.y < 100; // retain if not reached bottom
          });
      });
    }, 50);

    return () => {
      clearInterval(spawnTimer);
      clearInterval(gameTick);
    };
  }, [activeTab, activeGameId, minionLane, minionHighScore]);

  // Basketball Hoop movement (Game 3)
  useEffect(() => {
    if (activeTab !== "games" || activeGameId !== "game3") return;

    const hoopInterval = setInterval(() => {
      setHoopX((prev) => {
        let next = prev + hoopDirection * 2.2;
        if (next >= 85) {
          setHoopDirection(-1);
          return 85;
        }
        if (next <= 15) {
          setHoopDirection(1);
          return 15;
        }
        return next;
      });
    }, 35);

    return () => clearInterval(hoopInterval);
  }, [activeTab, activeGameId, hoopDirection]);

  // Handle basketball shot action
  const handleShootBasketball = () => {
    if (isShooting) return;
    setIsShooting(true);
    setShootResult("aim");
    setBallX(50); // reset shoot position to center

    let curY = 85;
    const shootTick = setInterval(() => {
      curY -= 6;
      setBallY(curY);

      if (curY <= 25) {
        clearInterval(shootTick);
        
        // Hoop is at hoopX (e.g. 40%). We shot from center (50%)
        // Difference is how far the hoop is from the center shooting line.
        const difference = Math.abs(hoopX - 50);
        if (difference <= 8) {
          setBasketScore((s) => {
            const nextS = s + 3;
            if (nextS > basketHighScore) setBasketHighScore(nextS);
            return nextS;
          });
          setShootResult("swish");
          triggerToast("🏀 СҮҮЛЖИХ ОНОВЧТОЙ 3 ОНООНЫ ШИДЭЛТ! +3");
        } else {
          setShootResult("miss");
          triggerToast("💨 Бөмбөг цагирагт хүрсэнгүй, алдлаа!");
        }

        // Reset ball position for subsequent shots
        setTimeout(() => {
          setBallY(85);
          setIsShooting(false);
          setShootResult("aim");
        }, 1200);
      }
    }, 45);
  };

  const handleSpikeAttempt = () => {
    setIsSpiking(true);
    setTimeout(() => setIsSpiking(false), 200);

    // If ball is within the "Smash Zone" (y coordinate between 35% and 65% is optimal)
    const isPerfect = ballPosition.y >= 35 && ballPosition.y <= 65;
    
    if (isPerfect) {
      setVolleyballStatus("perfect_spike");
      const bonus = 10;
      setGameScore((prev) => {
        const next = prev + bonus;
        if (next > highScore) setHighScore(next);
        return next;
      });
      triggerToast("🔥 Хүчтэй Довтолгоо! +10 ХОЖОР");
      
      // Smash the ball fast down
      setBallSpeed({ x: (Math.random() - 0.5) * 8, y: 12 });
    } else {
      setVolleyballStatus("missed");
      setGameScore((prev) => Math.max(0, prev - 2));
      triggerToast("💨 Дутуу цохилт! -2 СЭРГЭЭЛТ");
    }
  };

  const resetGame = () => {
    setGameScore(0);
    setBallPosition({ x: 50, y: 20 });
    setBallSpeed({ x: 2, y: 4 });
    setVolleyballStatus("float");
    triggerToast("Волейболын тоглоом шинээр эхэллээ!");
  };

  const resetMinionGame = () => {
    setMinionScore(0);
    setMinionItems([]);
    setMinionLane(1);
    triggerToast("Миньон гүйлт шинээр эхэллээ. Бананаа цуглуулаарай!");
  };

  const resetBasketballGame = () => {
    setBasketScore(0);
    setBallY(85);
    setIsShooting(false);
    setShootResult("aim");
    triggerToast("Сагсан бөмбөгийн шидэлт шинээр эхэллээ!");
  };

  // Custom static games list
  const gamesList: Game[] = [
    {
      id: "game1",
      title: "Spike Strike Online - Volleyball Duel",
      genre: "Sports Retro Arcade",
      description: "Төгөлдөрийн үүсгэсэн волейболын сэдэвт хурд сорих, довтолгооны симулятор тоглоом.",
      rating: 4.9,
      players: "12,900+ Идэвхтэй",
      status: "playable"
    },
    {
      id: "game2",
      title: "Despicable Me: Minion Rush Infinite",
      genre: "3D Endless Runner Retro",
      description: "Хамгийн дуртай киноны баатруудтайгаа дараалсан даалгавар гүйцэтгэж, банана цуглуулах тоглоом.",
      rating: 4.8,
      players: "8,400+ Тоглогч",
      status: "playable"
    },
    {
      id: "game3",
      title: "School #33 Basketball Blitz",
      genre: "Sports Simulator",
      description: "сургуулийн спорт зааланд аварга болохын тулд 3 онооны шидэлт хийж өрсөлдөх сонирхолтой симулятор.",
      rating: 4.7,
      players: "9,100+ Идэвхтэй",
      status: "playable"
    },
    {
      id: "game4",
      title: "Super Tuguldur World - Retro Adventure",
      genre: "Super Mario Retro Platformer",
      description: "Гүйнэ, үсэрнэ, зоос цуглуулж хорон Sanaatнуудыг даран, Сургууль 33-ын тугийг мандуулах Марио загварын тоглоом!",
      rating: 5.0,
      players: "15,400+ Тоглогч",
      status: "playable"
    },
    {
      id: "game5",
      title: "Ulaanbaatar Nitro Racer",
      genre: "Retro 2D Highway Racing",
      description: "Нитро хурд ашиглан бусад машинаас бултаж, хамгийн урт замыг туулах уралдааны супер тоглоом!",
      rating: 4.9,
      players: "12,200+ Идэвхтэй",
      status: "playable"
    },
    {
      id: "game6",
      title: "Steve's Block Craft 2D",
      genre: "Minecraft Voxel Sandbox Survival",
      description: "Блок ухаж, багаж урлан, байшингаа барьж өөрийн ертөнцийг босгоорой. Шөнө болоход Zombie, Creeper-ээс сэргийлнэ!",
      rating: 4.9,
      players: "19,800+ Идэвхтэй",
      status: "playable"
    },
    {
      id: "game7",
      title: "Plato Social Gaming Arena",
      genre: "Interactive Social Multiplayer Hub",
      description: "Плато маягийн хамтын тоглоом! 8-Ball Billiards, Sea Battle (Усан тулаан), Werewolf (Мафи) тоглоомыг найзуудтайгаа чатлангаа өрсөлдөж тоглоорой.",
      rating: 5.0,
      players: "24,500+ Идэвхтэй",
      status: "playable"
    },
    {
      id: "game8",
      title: "Cyber Labyrinth 3D FPS",
      genre: "3D Raycasting Retro First-Person Shooter",
      description: "Хөтөч дээр шууд ажиллах 3D Raycasting хөдөлгүүртэй FPS тоглоом! Булан бүрээс довтлох кибер дайснуудыг устгаж, сум сэргээн амьд гараарай.",
      rating: 4.9,
      players: "31,200+ Идэвхтэй",
      status: "playable"
    }
  ];

  return (
    <div 
      className="relative min-h-screen w-full overflow-hidden bg-[#FFFFFF] font-sans text-black flex flex-col justify-between"
    >
      {/* Immersive Scenic Golden Hour Background Image Layer (z-0) */}
      <div 
        className="absolute inset-0 pointer-events-none select-none z-0 transition-opacity duration-700 bg-cover bg-center"
        style={{
          backgroundImage: `url(${naturalBg})`,
          opacity: bgImageOpacity,
        }}
      />

      {/* Background video layer (z-0) with Immersive UI details */}
      <div
        style={{
          position: "absolute",
          top: "300px",
          inset: "auto 0px 0px 0px",
        }}
        className="pointer-events-none select-none z-0 overflow-hidden"
      >
        <div className="w-full h-full bg-[#EFEFEF] overflow-hidden relative">
          {/* Light gradient backdrop layer underneath */}
          <div className="absolute inset-0 bg-gradient-to-br from-[#D1D5DB] via-[#F3F4F6] to-[#E5E7EB] opacity-60"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-[120%] h-[120%] bg-[radial-gradient(circle_at_center,_rgba(255,255,255,0.8)_0%,_transparent_70%)] animate-pulse pointer-events-none"></div>
          </div>
          
          {/* Background video */}
          <video
            ref={videoRef}
            src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260328_083109_283f3553-e28f-428b-a723-d639c617eb2b.mp4"
            className="absolute inset-0 w-full h-full object-cover z-5"
            muted={isMuted}
            autoPlay
            playsInline
            onEnded={handleEnded}
            style={{
              opacity: opacity,
              transition: "opacity 0.05s linear",
            }}
          />

          {/* Absolute double-sided gradient overlay over the video */}
          <div className="absolute inset-0 bg-gradient-to-b from-white via-transparent to-white z-10 pointer-events-none" />
        </div>
      </div>

      {/* Floating Kinetic Particles Layer (z-1) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-1">
        {particles.map((p) => {
          if (p.isGlyph) {
            return (
              <div
                key={p.id}
                className="absolute transition-transform duration-100 ease-out select-none"
                style={{
                  left: `${p.x}%`,
                  top: `${p.y}%`,
                  fontSize: `${p.size}px`,
                  transform: `translate(-50%, -50%) rotate(${p.angle}deg)`,
                  opacity: 0.38,
                  filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.06))"
                }}
              >
                {p.symbol}
              </div>
            );
          } else {
            return (
              <div
                key={p.id}
                className="absolute transition-all duration-100 ease-out rounded-full select-none animate-glow-pulse"
                style={{
                  left: `${p.x}%`,
                  top: `${p.y}%`,
                  width: `${p.size * 2}px`,
                  height: `${p.size * 2}px`,
                  backgroundColor: p.color,
                  transform: 'translate(-50%, -50%)',
                  filter: 'blur(20px)',
                  opacity: 0.6,
                }}
              />
            );
          }
        })}
      </div>

      {/* Navigation Bar (z-10) with exact custom requested structure */}
      <header className="relative z-10 w-full bg-white/40 backdrop-blur-md border-b border-gray-100">
        <div className="flex justify-between items-center px-8 py-5 max-w-7xl mx-auto">
          {/* Logo with registered trademark */}
          <button 
            onClick={() => setActiveTab("home")}
            className="font-serif text-3xl tracking-tighter text-[#000000] select-none hover:opacity-85 transition-opacity cursor-pointer text-left focus:outline-none"
          >
            Aethera<sup className="text-[14px] font-normal leading-none">&reg;</sup>
          </button>

          {/* Custom menu structure: Home, My Games, Contact Me, About Me, Chill Beats */}
          <nav className="hidden md:flex items-center gap-8">
            <button
              onClick={() => setActiveTab("home")}
              className={`text-sm font-sans font-medium transition-colors focus:outline-none cursor-pointer ${
                activeTab === "home" ? "text-[#000000]" : "text-[#6F6F6F] hover:text-[#000000]"
              }`}
            >
              Home
            </button>
            <button
              onClick={() => setActiveTab("about")}
              className={`text-sm font-sans font-medium transition-colors focus:outline-none cursor-pointer ${
                activeTab === "about" ? "text-[#000000]" : "text-[#6F6F6F] hover:text-[#000000]"
              }`}
            >
              About Me
            </button>
            <button
              onClick={() => setActiveTab("games")}
              className={`text-sm font-sans font-medium transition-colors focus:outline-none cursor-pointer ${
                activeTab === "games" ? "text-[#000000]" : "text-[#6F6F6F] hover:text-[#000000]"
              }`}
            >
              My Games
            </button>
            <button
              onClick={() => setActiveTab("radio")}
              className={`text-sm font-sans font-medium transition-colors focus:outline-none cursor-pointer flex items-center gap-1 ${
                activeTab === "radio" ? "text-rose-600" : "text-[#6F6F6F] hover:text-rose-600"
              }`}
            >
              Chill Beats 🎵
            </button>
            <button
              onClick={() => setActiveTab("contact")}
              className={`text-sm font-sans font-medium transition-colors focus:outline-none cursor-pointer ${
                activeTab === "contact" ? "text-[#000000]" : "text-[#6F6F6F] hover:text-[#000000]"
              }`}
            >
              Contact Me
            </button>
          </nav>

          {/* Quick interactive profile status */}
          <div className="flex items-center gap-3">
            <button 
              onClick={() => {
                setActiveTab("contact");
                triggerToast("Төгөлдөртэй холбогдох хуудас нээгдлээ.");
              }}
              className="bg-black text-white px-6 py-2.5 rounded-full text-sm font-medium hover:scale-103 active:scale-98 transition-transform duration-250 cursor-pointer shadow-sm"
            >
              Begin Journey
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Areas based on selected tab */}
      {activeTab === "home" && (
        <main 
          style={{ paddingTop: "calc(8rem - 75px)" }}
          className="relative z-10 flex flex-col items-center justify-center text-center px-6 pb-28 max-w-7xl mx-auto flex-grow w-full"
        >
          {/* Custom Voxel Avatar Greeting Card */}
          <div className="relative group mb-8 animate-fade-rise select-none">
            <div className="absolute -inset-2 bg-gradient-to-r from-rose-500 via-amber-500 to-indigo-600 rounded-2xl opacity-30 blur-lg group-hover:opacity-55 transition duration-1000 group-hover:duration-200 animate-pulse"></div>
            <div className="relative w-36 h-36 rounded-2xl overflow-hidden border-4 border-white shadow-xl bg-slate-50">
              <img 
                src={minecraftAvatar} 
                alt="Tuguldur Voxel Skin" 
                className="w-full h-full object-cover hover:scale-110 transition-transform duration-500"
                referrerPolicy="no-referrer"
              />
              <div className="absolute bottom-1 right-1 bg-black/75 text-white text-[9px] font-mono px-1.5 py-0.5 rounded-md border border-white/20">
                ACTIVE
              </div>
            </div>
          </div>

          {/* Custom Greeting Header referencing Tuguldur's input */}
          <h1
            style={{
              lineHeight: 0.95,
              letterSpacing: "-2.46px",
            }}
            className="font-serif text-5xl sm:text-7xl md:text-[84px] max-w-5xl font-normal text-black animate-fade-rise"
          >
            Сайн уу? <span className="text-[#6F6F6F] italic">Намайг</span> Төгөлдөр <span className="text-[#6F6F6F] italic">гэдэг.</span>
          </h1>

          {/* Fluid responsive description in Mongolian and English */}
          <p className="font-sans text-base sm:text-lg text-[#6F6F6F] max-w-3xl mt-8 leading-relaxed animate-fade-rise-delay">
            Би өдгөө 16 настай, спорт болон технологид сонирхолтой залуу бүтээгч. Сургууль 33-ын сурагч бөгөөд волейбол тоглох, Despicable Me үзэх, код бичих дуртай. Миний бүтээлч цуглуулгаар зочлоорой!
          </p>

          {/* Action trigger links and beautiful buttons */}
          <div className="flex flex-wrap items-center justify-center gap-4 mt-12 animate-fade-rise-delay-2">
            <button 
              onClick={() => setActiveTab("about")}
              className="bg-black text-white px-12 py-5 rounded-full text-base font-medium hover:scale-103 active:scale-98 transition-transform duration-250 cursor-pointer shadow-md hover:shadow-lg"
            >
              Танилцуулга унших
            </button>
            <button 
              onClick={() => setActiveTab("games")}
              className="bg-white/80 text-black border border-gray-200 px-10 py-5 rounded-full text-base font-medium hover:bg-white hover:scale-103 active:scale-98 transition-all duration-250 cursor-pointer shadow-sm flex items-center gap-2"
            >
              <Gamepad2 className="w-5 h-5 text-gray-500" />
              Тоглоом Тоглох
            </button>
          </div>

          {/* Visual highlight badges container */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 w-full max-w-3xl mt-20 text-left animate-fade-rise-delay-2">
            <div className="bg-white/65 backdrop-blur-md p-5 rounded-2xl border border-gray-100/70 shadow-sm">
              <span className="text-xs text-slate-400 font-mono block uppercase mb-1">Нас</span>
              <span className="text-2xl font-serif font-medium text-black">16 Настай</span>
            </div>
            <div className="bg-white/65 backdrop-blur-md p-5 rounded-2xl border border-gray-100/70 shadow-sm">
              <span className="text-xs text-slate-400 font-mono block uppercase mb-1">Сургууль</span>
              <span className="text-2xl font-serif font-medium text-black">33-р Сургууль</span>
            </div>
            <div className="bg-white/65 backdrop-blur-md p-5 rounded-2xl border border-gray-100/70 shadow-sm">
              <span className="text-xs text-slate-400 font-mono block uppercase mb-1">Хобби</span>
              <span className="text-2xl font-serif font-medium text-black">Волейбол 🏐</span>
            </div>
            <div className="bg-white/65 backdrop-blur-md p-5 rounded-2xl border border-gray-100/70 shadow-sm">
              <span className="text-xs text-slate-400 font-mono block uppercase mb-1">Миний дуртай</span>
              <span className="text-2xl font-serif font-medium text-black">Despicable Me</span>
            </div>
          </div>
        </main>
      )}

      {activeTab === "about" && (
        <main 
          className="relative z-10 max-w-6xl mx-auto px-6 py-12 flex-grow w-full flex flex-col justify-center animate-fade-rise"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Left Column - Biography Details */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <div className="bg-white/80 backdrop-blur-md rounded-3xl p-8 border border-gray-100 shadow-sm">
                <span className="text-xs font-mono text-[#6F6F6F] tracking-widest uppercase block mb-4">Намтар & Профайл</span>
                
                {/* 3D Voxel Avatar Header */}
                <div className="flex items-center gap-4 mb-6 border-b border-gray-100 pb-5">
                  <div className="relative w-20 h-20 rounded-2xl overflow-hidden border-2 border-gray-100 shadow-md bg-slate-50">
                    <img 
                      src={minecraftAvatar} 
                      alt="Tuguldur 3D Minecraft Avatar" 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <span className="absolute bottom-1 right-1 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full"></span>
                  </div>
                  <div>
                    <h3 className="font-serif text-2xl text-black font-semibold">Төгөлдөр</h3>
                    <p className="text-xs font-mono text-rose-500 font-bold uppercase tracking-wider flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span> бүтээгч (Creator)
                    </p>
                  </div>
                </div>

                <h2 className="font-serif text-3xl text-black font-normal mb-4">Төгөлдөрийн тухай</h2>
                
                <p className="text-[#6F6F6F] font-sans leading-relaxed mb-6">
                  Намайг Төгөлдөр гэдэг. Идэвхтэй сонирхолтой, өөрийгөө хөгжүүлэх дуртай 16 настай хүү. Нийслэлийн 33-р сургуулийн ахлах ангид суралцдаг ба код бичих шинэ туршилтууд хийх дуртай. 
                </p>

                {/* Profile attributes with vector cues */}
                <div className="flex flex-col gap-4 mt-6">
                  <div className="flex items-center gap-4 p-3 bg-gray-50/75 rounded-xl border border-gray-100">
                    <div className="p-2 bg-black text-white rounded-lg">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-xs text-gray-400 block font-mono">Боловсрол</span>
                      <strong className="text-sm text-black">Улаанбаатар, 33-р Сургууль</strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 p-3 bg-gray-50/75 rounded-xl border border-gray-100">
                    <div className="p-2 bg-black text-white rounded-lg">
                      <Flame className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-xs text-gray-400 block font-mono">Спортын Дуртай Тоглолт</span>
                      <strong className="text-sm text-black">Волейбол (Volleyball Master)</strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 p-3 bg-gray-50/75 rounded-xl border border-gray-100">
                    <div className="p-2 bg-black text-white rounded-lg">
                      <Tv className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-xs text-gray-400 block font-mono">Дуртай Кино Төрөл</span>
                      <strong className="text-sm text-black">Despicable Me (Гру ба Миньонууд)</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Serene Generated Landscape Asset (natural_pictures_1782096368383.jpg) representing natural picture requested in custom html */}
              <div className="bg-white/80 backdrop-blur-md rounded-3xl p-4 border border-gray-100 shadow-sm">
                <span className="text-xs font-mono text-[#6F6F6F] block mb-3 px-1 uppercase tracking-wide">Байгалийн үзэсгэлэнт зураг (Үзүүлэн)</span>
                <img 
                  src="/src/assets/images/natural_pictures_1782096368383.jpg" 
                  alt="Tuguldur Natural Collection Landscape" 
                  referrerPolicy="no-referrer"
                  className="w-full h-48 object-cover rounded-2xl shadow-inner border border-gray-100"
                />
                <div className="mt-3 px-1 flex justify-between items-center text-xs text-slate-400">
                  <span>Golden Hour Shine</span>
                  <span className="font-mono">8K Resolution Digital Art</span>
                </div>
              </div>
            </div>

            {/* Right Column - Despicable Me Video Embed Screen & High Fidelity details */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              
              {/* YouTube video container formatted for Despicable Me fan tribute */}
              <div className="bg-white/80 backdrop-blur-md rounded-3xl p-8 border border-gray-100 shadow-sm flex flex-col">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <span className="text-xs font-mono text-[#6F6F6F] uppercase tracking-wide">Дуртай Киноны хэсэг</span>
                    <h3 className="font-serif text-2xl text-black mt-1">Despicable Me Trailer / Video</h3>
                  </div>
                  <span className="bg-amber-100 text-amber-800 text-[10px] uppercase font-mono px-2 py-1 rounded-md font-bold">
                    YouTube Stream
                  </span>
                </div>

                {/* Elegant video frame wrapper */}
                <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black shadow-lg border border-gray-200">
                  <iframe 
                    width="100%" 
                    height="100%" 
                    src="https://www.youtube.com/embed/yDsMZn3olFw?si=Yk_UG0Tj9sDp95UB" 
                    title="Despicable Me Player" 
                    frameBorder="0" 
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
                    referrerPolicy="strict-origin-when-cross-origin" 
                    allowFullScreen
                    className="absolute inset-0 w-full h-full"
                  />
                </div>

                <p className="text-xs text-[#6F6F6F] leading-relaxed mt-4">
                  Үр хүүхдийн инээд, Миньонуудын хөгжилтэй хэл яриа, хөгжилтэй адал явдалт түүх бол миний хамгийн хайртай сэдэв бөгөөд амарч тухтай суухдаа үзэх дуртай кино юм!
                </p>
              </div>

              {/* Core Interests Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white/80 backdrop-blur-md p-6 rounded-2xl border border-gray-100">
                  <span className="font-mono text-xs text-red-500 uppercase block mb-1">Хобби тодруулга</span>
                  <h4 className="font-serif text-xl mb-2 text-black">Волейболын Тэмцээн</h4>
                  <p className="text-xs text-[#6F6F6F] leading-relaxed">
                    Довтолгоо хийж багаар бөмбөгөө авах мөч бол зүйрлэшгүй мэдрэмж. Сургуулийн волейболын баг дунд байнга идэвхтэй оролцдог.
                  </p>
                </div>

                <div className="bg-white/80 backdrop-blur-md p-6 rounded-2xl border border-gray-100">
                  <span className="font-mono text-xs text-indigo-500 uppercase block mb-1">Зорилго</span>
                  <h4 className="font-serif text-xl mb-2 text-black">Бүтээгч кодлогч</h4>
                  <p className="text-xs text-[#6F6F6F] leading-relaxed">
                    Интерактив вэб аппликейшн, хөгжилтэй тоглоомууд бүтээн ашиглаж, өөрийн гэсэн стартап төсөл хэрэгжүүлэх зорилготой.
                  </p>
                </div>
              </div>

            </div>

          </div>
        </main>
      )}

      {activeTab === "games" && (
        <main 
          className="relative z-10 max-w-6xl mx-auto px-6 py-12 flex-grow w-full flex flex-col justify-center animate-fade-rise"
        >
          <div className="text-center mb-10">
            <span className="text-xs font-mono text-[#6F6F6F] uppercase tracking-widest block mb-2">Дууриалмал болон Интерактив тоглоомууд</span>
            <h2 className="font-serif text-4xl text-black">Миний Бүтээсэн Тоглоомууд (My Games)</h2>
            <p className="text-sm text-[#6F6F6F] mt-2 max-w-xl mx-auto">
              Төгөлдөрийн зохион бүтээсэн интерактив волейболын тоглоом уруу даруй нэвтэрч, хувийн дээд оноогоо шинэчилж өөрийгөө сориорой!
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Multi-Game Interactive Console */}
            <div className="lg:col-span-7 bg-white/95 backdrop-blur-md p-6 rounded-3xl border border-gray-200 shadow-md">
              <div className="flex justify-between items-center pb-4 mb-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-sm font-sans font-semibold text-black">
                    {activeGameId === "game1" && "Spike Strike: Volleyball Duel 🏐"}
                    {activeGameId === "game2" && "Minion Rush: Banana Dash 🍌"}
                    {activeGameId === "game3" && "Basketball Blitz: 3-Point Shot 🏀"}
                    {activeGameId === "game4" && "Super Tuguldur World: Retro Platformer 🍄"}
                    {activeGameId === "game5" && "Ulaanbaatar Nitro Racer: Highway Speedster 🏎️"}
                    {activeGameId === "game6" && "Steve's Block Craft 2D: Voxel Sandbox ⛏️"}
                    {activeGameId === "game7" && "Plato Social Gaming Arena: Game Lobby 🎮"}
                    {activeGameId === "game8" && "Cyber Labyrinth 3D FPS: Retro Arena 👾"}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-xs font-mono bg-amber-50 text-amber-700 px-2 py-1 rounded border border-amber-200">
                    Дээд: <strong className="text-sm">
                      {activeGameId === "game1" && highScore}
                      {activeGameId === "game2" && minionHighScore}
                      {activeGameId === "game3" && basketHighScore}
                      {activeGameId === "game4" && marioHighScore}
                      {activeGameId === "game5" && carHighScore}
                      {activeGameId === "game6" && minecraftHighScore}
                      {activeGameId === "game7" && platoHighScore}
                      {activeGameId === "game8" && fpsHighScore}
                    </strong>
                  </div>
                  <div className="text-xs font-mono bg-blue-50 text-blue-700 px-2 py-1 rounded border border-blue-200">
                    Оноо: <strong className="text-sm">
                      {activeGameId === "game1" && gameScore}
                      {activeGameId === "game2" && minionScore}
                      {activeGameId === "game3" && basketScore}
                      {activeGameId === "game4" && marioScore}
                      {activeGameId === "game5" && carScore}
                      {activeGameId === "game6" && minecraftScore}
                      {activeGameId === "game7" && platoScore}
                      {activeGameId === "game8" && fpsScore}
                    </strong>
                  </div>
                </div>
              </div>

              {/* GAME 1: Volleyball court play */}
              {activeGameId === "game1" && (
                <div className="relative h-64 bg-gradient-to-b from-[#87CEEB] to-[#4682B4] rounded-2xl overflow-hidden border border-gray-200 shadow-inner flex flex-col justify-between">
                  {/* Score and hint indicator top center */}
                  <div className="w-full text-center py-2 relative z-10 pointer-events-none">
                    <div className="inline-block bg-black/40 backdrop-blur-sm text-white text-[10px] px-3 py-1 rounded-full uppercase tracking-widest font-bold">
                      {ballPosition.y >= 35 && ballPosition.y <= 65 ? (
                        <span className="text-green-300 animate-pulse">🔥 ДОВТЛОХ ТОХИРОМЖТОЙ ҮЕ! ЖҮЖИГЛЭ</span>
                      ) : (
                        <span className="text-white/80 font-normal">Оновчтой өндрийг хүлээ...</span>
                      )}
                    </div>
                  </div>

                  {/* Volleyball Ball */}
                  <div 
                    style={{
                      left: `${ballPosition.x}%`,
                      top: `${ballPosition.y}%`,
                      transform: "translate(-50%, -50%)",
                      transition: "transform 0.05s ease-out"
                    }}
                    className={`absolute w-11 h-11 rounded-full bg-[#FFE135] border-2 border-[#1E3F66] shadow-lg flex items-center justify-center font-bold text-base z-20 cursor-pointer select-none transition-transform duration-100 ${
                      isSpiking ? "scale-125" : ""
                    }`}
                    onClick={handleSpikeAttempt}
                  >
                    🏐
                  </div>

                  {/* Net in the middle represent court */}
                  <div className="absolute bottom-0 left-0 right-0 h-12 bg-white/45 backdrop-blur-xs flex items-center justify-center border-t-2 border-white select-none pointer-events-none z-15">
                    <div className="w-full h-[1px] bg-sky-200" style={{ backgroundImage: "repeating-linear-gradient(90deg, #fff 0, #fff 4px, transparent 4px, transparent 8px)" }}></div>
                    <span className="absolute bottom-2 text-[9px] uppercase tracking-widest font-mono text-black font-semibold bg-white/70 px-2 py-0.5 rounded-full">
                      NET / СҮЛЖЭЭ
                    </span>
                  </div>

                  {/* Smash zone highlight indicators */}
                  <div className="absolute top-[35%] bottom-[35%] left-0 right-0 border-y border-white/20 bg-green-500/10 pointer-events-none flex items-center justify-center text-white/20 font-bold uppercase tracking-widest text-[10px] font-mono">
                    SMASH ZONE / ДОВТОЛГООНЫ ТАЛБАР
                  </div>
                </div>
              )}

              {/* GAME 2: Minion Rush Road Play */}
              {activeGameId === "game2" && (
                <div className="relative h-64 bg-gradient-to-b from-sky-400 to-amber-100 rounded-2xl overflow-hidden border border-gray-200 shadow-inner flex flex-col justify-between">
                  
                  {/* Sky header and hint */}
                  <div className="w-full text-center py-1.5 relative z-10 pointer-events-none">
                    <span className="inline-block bg-black/45 text-white text-[9px] px-2.5 py-0.5 rounded-full uppercase tracking-wider font-bold">
                      Банана 🍌 авч, Бөмбөгнөөс 💣 бултаарай!
                    </span>
                  </div>

                  {/* Road lane line guides */}
                  <div className="absolute inset-0 flex justify-between pointer-events-none z-10">
                    <div className="w-[1px] h-full bg-white/20 border-dashed border-r border-white/20 ml-[33.3%]"></div>
                    <div className="w-[1px] h-full bg-white/20 border-dashed border-r border-white/20 mr-[33.3%]"></div>
                  </div>

                  {/* Falling items (Bananas or Bombs) */}
                  {minionItems.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        left: `${item.lane * 33.3 + 16.6}%`,
                        top: `${item.y}%`,
                        transform: "translate(-50%, -50%)",
                        transition: "top 0.05s linear"
                      }}
                      className="absolute text-2xl z-20 select-none animate-bounce"
                    >
                      {item.type === "banana" ? "🍌" : "💣"}
                    </div>
                  ))}

                  {/* Player character Minion at bottom of selected lane */}
                  <div
                    style={{
                      left: `${minionLane * 33.3 + 16.6}%`,
                      bottom: "10%",
                      transform: "translateX(-50%)",
                    }}
                    className="absolute text-4xl z-30 select-none transition-all duration-150 ease-out"
                  >
                    💛
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] bg-sky-600 text-white rounded px-1 scale-90 font-mono">
                      MINION
                    </span>
                  </div>

                  {/* Lane hot areas user can click directly to move */}
                  <div className="absolute inset-0 flex z-15">
                    <div className="w-1/3 h-full cursor-pointer hover:bg-white/5 active:bg-white/10" onClick={() => setMinionLane(0)} />
                    <div className="w-1/3 h-full cursor-pointer hover:bg-white/5 active:bg-white/10" onClick={() => setMinionLane(1)} />
                    <div className="w-1/3 h-full cursor-pointer hover:bg-white/5 active:bg-white/10" onClick={() => setMinionLane(2)} />
                  </div>

                  {/* Ground road color block */}
                  <div className="w-full h-1/4 bg-amber-200 border-t border-amber-300 z-5" />
                </div>
              )}

              {/* GAME 3: Basketball Blitz Shoot play */}
              {activeGameId === "game3" && (
                <div className="relative h-64 bg-gradient-to-b from-purple-900 to-orange-950 rounded-2xl overflow-hidden border border-gray-200 shadow-inner flex flex-col justify-between">
                  {/* Gym lights and directions */}
                  <div className="w-full text-center py-1.5 relative z-10 pointer-events-none">
                    <span className="inline-block bg-black/45 text-white text-[9px] px-2.5 py-0.5 rounded-full uppercase tracking-wider font-bold">
                      Цагираг дунд ирэх үед <span className="text-yellow-300">БӨМБӨГ ШИДЭХ</span> дараарай!
                    </span>
                  </div>

                  {/* Moving Hoop (Цагираг) */}
                  <div
                    style={{
                      left: `${hoopX}%`,
                      top: "22%",
                      transform: "translate(-50%, -50%)",
                    }}
                    className="absolute z-20 flex flex-col items-center transition-all duration-300 ease-out"
                  >
                    <div className="w-12 h-3 bg-red-600 rounded-lg flex items-center justify-center relative">
                      {/* Backboard */}
                      <div className="absolute -top-4 w-14 h-4 bg-white border border-red-600 rounded-sm flex items-center justify-center">
                        <div className="w-4 h-2 border border-red-400" />
                      </div>
                      {/* Net */}
                      <div className="w-9 h-6 border-x-2 border-b-2 border-white/60 rounded-b-md opacity-80 bg-red-500/10" />
                    </div>
                    <span className="text-xs -mt-1">🗑️</span>
                  </div>

                  {/* Basketball projectile */}
                  <div
                    style={{
                      left: `${ballX}%`,
                      top: `${ballY}%`,
                      transform: "translate(-50%, -50%) scale(1.1)",
                    }}
                    className={`absolute text-3xl z-30 select-none transition-all duration-75 ${
                      isShooting ? "animate-spin" : ""
                    }`}
                  >
                    🏀
                  </div>

                  {/* Scoring success / Fail splash overlay */}
                  {shootResult === "swish" && (
                    <div className="absolute inset-0 bg-emerald-950/40 backdrop-blur-xs flex items-center justify-center z-40">
                      <span className="text-green-300 text-3xl font-serif font-black animate-bounce tracking-widest text-[#FFFFFF]">
                        +3 SWISH! 🔥🎉
                      </span>
                    </div>
                  )}
                  {shootResult === "miss" && (
                    <div className="absolute inset-0 bg-red-950/30 backdrop-blur-xs flex items-center justify-center z-40">
                      <span className="text-red-300 text-lg font-mono uppercase tracking-widest font-extrabold">
                        АЛДЛАА...
                      </span>
                    </div>
                  )}

                  {/* Court ground boards */}
                  <div className="w-full h-8 bg-amber-800/80 border-t border-amber-700 select-none pointer-events-none z-5" />
                </div>
              )}

              {activeGameId === "game4" && (
                <MarioGame 
                  onScoreChange={(score) => setMarioScore(score)}
                  onHighScoreChange={(highsc) => setMarioHighScore(highsc)}
                  triggerToast={(msg) => triggerToast(msg)}
                />
              )}

              {activeGameId === "game5" && (
                <RacingGame 
                  onScoreChange={(score) => setCarScore(score)}
                  onHighScoreChange={(highsc) => setCarHighScore(highsc)}
                  triggerToast={(msg) => triggerToast(msg)}
                />
              )}

              {activeGameId === "game6" && (
                <MinecraftGame 
                  onScoreChange={(score) => setMinecraftScore(score)}
                  onHighScoreChange={(highsc) => setMinecraftHighScore(highsc)}
                  triggerToast={(msg) => triggerToast(msg)}
                />
              )}

              {activeGameId === "game7" && (
                <PlatoGame 
                  onScoreChange={(score) => setPlatoScore(score)}
                  onHighScoreChange={(highsc) => setPlatoHighScore(highsc)}
                  triggerToast={(msg) => triggerToast(msg)}
                />
              )}

              {activeGameId === "game8" && (
                <FPSGame 
                  onScoreChange={(score) => setFpsScore(score)}
                  onHighScoreChange={(highsc) => setFpsHighScore(highsc)}
                  triggerToast={(msg) => triggerToast(msg)}
                />
              )}

              {/* Game Controllers (Dynamic per active game) */}
              <div className="flex flex-col sm:flex-row justify-between items-center mt-5 gap-4">
                <div className="text-left">
                  {activeGameId === "game1" && (
                    <p className="text-xs text-[#6F6F6F]">
                      Бөмбөг шар бүсэнд орх үед <strong className="text-black">бөмбөгөн дээр дарж</strong> довтолгоог гүйцэтгэнэ.
                    </p>
                  )}
                  {activeGameId === "game2" && (
                    <div className="flex flex-wrap gap-1 items-center">
                      <span className="text-xs text-[#6F6F6F] mr-2">Замын эгнээ солих:</span>
                      <button 
                        onClick={() => setMinionLane(0)} 
                        className={`px-3 py-1 text-xs rounded-lg font-bold transition-all ${minionLane === 0 ? "bg-black text-white" : "bg-gray-100 text-black hover:bg-gray-200"}`}
                      >
                        Зүүн ◀
                      </button>
                      <button 
                        onClick={() => setMinionLane(1)} 
                        className={`px-3 py-1 text-xs rounded-lg font-bold transition-all ${minionLane === 1 ? "bg-black text-white" : "bg-gray-100 text-black hover:bg-gray-200"}`}
                      >
                        Дунд
                      </button>
                      <button 
                        onClick={() => setMinionLane(2)} 
                        className={`px-3 py-1 text-xs rounded-lg font-bold transition-all ${minionLane === 2 ? "bg-black text-white" : "bg-gray-100 text-black hover:bg-gray-200"}`}
                      >
                        Баруун ▶
                      </button>
                    </div>
                  )}
                  {activeGameId === "game3" && (
                    <p className="text-xs text-[#6F6F6F]">
                      Цагираг хөдөлж байгаа бөгөөд яг дунд хэсэгт зэрэгцэх мөчид <strong className="text-black">Шидвэл</strong> 3 оноо авна!
                    </p>
                  )}
                  {activeGameId === "game4" && (
                    <p className="text-xs text-[#6F6F6F]">
                      Тоглох заавар: Гарын <strong className="text-black">A, D / Arrow keys</strong>-ээр гүйж, <strong className="text-[#dc0000]">W, Space / Up Arrow</strong>-оор дээш үсэрч саадыг давна уу.
                    </p>
                  )}
                  {activeGameId === "game5" && (
                    <p className="text-xs text-[#6F6F6F]">
                      Тоглох заавар: Гарын <strong className="text-black">A, D / Arrow keys</strong>-ээр чиглэлээ оновчтой өөрчилж, <strong className="text-cyan-500">W / Up Arrow</strong>-оор Нитроо идэвхжүүлээрэй.
                    </p>
                  )}
                  {activeGameId === "game6" && (
                    <p className="text-xs text-[#6F6F6F]">
                      Тоглох заавар: <strong className="text-black">A, D / W / Space</strong>-ээр удирдаж, хулганаар хүрэх зайд байгаа блогийг сонгон ухах/тавих үйлдлийг хийнэ үү.
                    </p>
                  )}
                  {activeGameId === "game7" && (
                    <p className="text-xs text-[#6F6F6F]">
                      Тоглох заавар: <strong className="text-purple-600">8-Ball Pool</strong> тоглохдоо чиглэлийг өөрчилж Хүчийг сонгон Цохино. <strong className="text-sky-600">Sea Battle (Усан тулаан)</strong> дээр дайсны талбарт даран буудна. <strong className="text-red-500">Werewolf (Мафи)</strong> дээр санал өгөх замаар Чоныг олно. Найзуудтайгаа чатлахаа мартуузай!
                    </p>
                  )}
                  {activeGameId === "game8" && (
                    <p className="text-xs text-[#6F6F6F]">
                      Тоглох заавар: Гарын <strong className="text-black">W, A, S, D / Сумнууд</strong>-аар урагш, хойш хөдөлж, зүүн, баруун тийш эргэнэ. Хулганы <strong className="text-cyan-600">Зүүн товчлуур / Сул зай (Space)</strong> эсвэл доорх <strong className="text-red-500">ГАЛЛАХ (FIRE)</strong> товчоор буудна. <strong className="text-amber-500">1, 2, 3</strong> товчоор зэвсгээ сонгоно.
                    </p>
                  )}
                </div>

                {/* Resets and Action Buttons */}
                <div className="flex gap-2 shrink-0">
                  {activeGameId === "game1" && (
                    <>
                      <button 
                        onClick={resetGame}
                        className="px-4 py-2 border border-red-200 text-red-600 rounded-full text-xs font-semibold hover:bg-red-50 hover:cursor-pointer transition-colors"
                      >
                        Дахин эхлүүлэх
                      </button>
                      <button 
                        onClick={handleSpikeAttempt}
                        className="bg-black text-white px-5 py-2.5 rounded-full text-xs font-semibold hover:scale-103 active:scale-98 hover:cursor-pointer transition-transform"
                      >
                        🏐 ДОГТОЛГОО!
                      </button>
                    </>
                  )}

                  {activeGameId === "game2" && (
                    <>
                      <button 
                        onClick={resetMinionGame}
                        className="px-4 py-2 border border-red-200 text-red-600 rounded-full text-xs font-semibold hover:bg-red-50 hover:cursor-pointer transition-colors"
                      >
                        Дахин эхлүүлэх
                      </button>
                      <div className="text-xs font-sans text-slate-500 flex items-center px-2">
                        * Эгнээ дарж удирдах боломжтой
                      </div>
                    </>
                  )}

                  {activeGameId === "game3" && (
                    <>
                      <button 
                        onClick={resetBasketballGame}
                        className="px-4 py-2 border border-red-200 text-red-600 rounded-full text-xs font-semibold hover:bg-red-50 hover:cursor-pointer transition-colors"
                      >
                        Дахин эхлүүлэх
                      </button>
                      <button 
                        onClick={handleShootBasketball}
                        disabled={isShooting}
                        className="bg-black text-white px-6 py-2.5 rounded-full text-xs font-semibold disabled:bg-slate-300 hover:scale-103 active:scale-98 hover:cursor-pointer transition-transform flex items-center gap-1.5"
                      >
                        🏀 ШИДЭХ!
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Games Showcase cards */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              {gamesList.map((game) => (
                <button 
                  key={game.id} 
                  onClick={() => {
                    setActiveGameId(game.id as any);
                    triggerToast(`"${game.title}" тоглоомыг идэвхжүүллээ!`);
                  }}
                  className={`p-5 rounded-3xl border text-left shadow-sm transition-all cursor-pointer block w-full focus:outline-none ${
                    activeGameId === game.id 
                      ? "bg-black text-white border-black scale-102 ring-2 ring-black/5" 
                      : "bg-white/80 backdrop-blur-md border-gray-100 hover:border-black/20 text-[#6F6F6F]"
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <span className={`text-[10px] font-mono uppercase tracking-widest block font-bold ${activeGameId === game.id ? "text-amber-400" : "text-slate-400"}`}>
                        {game.genre}
                      </span>
                      <h3 className={`text-lg font-serif font-semibold mt-0.5 ${activeGameId === game.id ? "text-white" : "text-black"}`}>
                        {game.title}
                      </h3>
                    </div>
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-wider font-mono ${
                      activeGameId === game.id ? "bg-amber-400 text-black animate-pulse" : "bg-green-100 text-green-800"
                    }`}>
                      {activeGameId === game.id ? "ИДЭВХТЭЙ" : "ТОГЛОХ"}
                    </span>
                  </div>

                  <p className={`text-xs leading-relaxed mb-4 ${activeGameId === game.id ? "text-slate-300" : "text-[#6F6F6F]"}`}>
                    {game.description}
                  </p>

                  <div className="flex justify-between items-center text-[11px] font-mono">
                    <span className={activeGameId === game.id ? "text-slate-300" : "text-slate-400"}>🔥 {game.players}</span>
                    <span className={activeGameId === game.id ? "text-amber-300 font-bold" : "text-black font-semibold"}>★ {game.rating} оноо</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </main>
      )}

      {activeTab === "contact" && (
        <main 
          className="relative z-10 max-w-4xl mx-auto px-6 py-12 flex-grow w-full flex flex-col justify-center animate-fade-rise"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch">
            
            {/* Left Box - Information & Call details */}
            <div className="md:col-span-5 bg-white/85 backdrop-blur-md p-8 rounded-3xl border border-gray-100 shadow-sm flex flex-col justify-between">
              <div>
                <span className="text-xs font-mono text-[#6F6F6F] uppercase tracking-widest block mb-2">Холбогдох</span>
                <h2 className="font-serif text-3xl text-black mb-6">Хамтран ажиллах / Зурвас</h2>
                
                <p className="text-xs text-[#6F6F6F] leading-relaxed mb-6 font-sans">
                  Надтай холбогдох асуулт байна уу? Сургууль, спорт болон бусад сонирхолтой сэдвээр хамтран ажиллахыг хүсвэл зурвасаа цахим самбарт маань илгээгээрэй. Би даруй хариу өгөх болно!
                </p>

                <div className="flex flex-col gap-4 text-xs font-mono text-black">
                  <div className="p-3 bg-gray-50/70 rounded-xl border border-gray-100">
                    <span className="text-slate-400 block pb-1">Имэйл хаяг:</span>
                    <span>tuguldur@school33.edu.mn</span>
                  </div>
                  <div className="p-3 bg-gray-50/70 rounded-xl border border-gray-100">
                    <span className="text-slate-400 block pb-1">Утасны дугаар:</span>
                    <span>+976 99XX-XXXX</span>
                  </div>
                  <div className="p-3 bg-gray-50/70 rounded-xl border border-gray-100">
                    <span className="text-slate-400 block pb-1">Байршил:</span>
                    <span>Улаанбаатар хот, Монгол Улс</span>
                  </div>
                </div>
              </div>

              <div className="text-[10px] text-slate-400 font-mono mt-8">
                * Сургууль 33, Сүхбаатар дүүрэг.
              </div>
            </div>

            {/* Right Box - Live Action form & submitted Messages ledger */}
            <div className="md:col-span-7 flex flex-col gap-6">
              
              {/* Contact Message Form */}
              <div className="bg-white/95 backdrop-blur-md p-8 rounded-3xl border border-gray-200 shadow-sm">
                <form onSubmit={handleSendMessage} className="flex flex-col gap-4">
                  <div>
                    <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">Таны Нэр *</label>
                    <input 
                      type="text" 
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Жишээ: Амараа, Болд"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-black transition-colors text-black"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">Имэйл Хаяг (Сонголтоор)</label>
                    <input 
                      type="email" 
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="таны@имэйл.com"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-black transition-colors text-black"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase text-[#6F6F6F] mb-1">Зурвасын агуулга *</label>
                    <textarea 
                      rows={3}
                      value={formData.content}
                      onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                      placeholder="Сайн уу Төгөлдөр өө, уулзаж ярилцаж сургуулийн талаар..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-black transition-colors text-black"
                      required
                    />
                  </div>

                  <button 
                    type="submit"
                    className="bg-black text-white px-8 py-3.5 rounded-full text-sm font-semibold hover:scale-103 active:scale-98 transition-transform cursor-pointer shadow-md flex items-center justify-center gap-2 mt-2"
                  >
                    <Send className="w-4 h-4" />
                    Зурвас илгээх
                  </button>
                </form>
              </div>

              {/* Dynamic live message wall showcase */}
              <div className="bg-white/80 backdrop-blur-md p-6 rounded-3xl border border-gray-100 shadow-sm">
                <span className="text-xs font-mono text-[#6F6F6F] uppercase block mb-3">Хүлээн авсан сүүлийн зурвасууд ({messages.length})</span>
                <div className="flex flex-col gap-3 max-h-48 overflow-y-auto pr-1">
                  {messages.map((msg) => (
                    <div key={msg.id} className="p-3 bg-white/70 border border-gray-100 rounded-xl text-xs shadow-inner">
                      <div className="flex justify-between items-center mb-1">
                        <strong className="text-black text-xs">{msg.name}</strong>
                        <span className="text-[10px] text-slate-400 font-mono">{msg.timestamp}</span>
                      </div>
                      <p className="text-gray-600 font-sans leading-relaxed">{msg.content}</p>
                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>
        </main>
      )}

      {activeTab === "radio" && (
        <main className="relative z-10 max-w-6xl mx-auto px-6 py-12 flex-grow w-full flex flex-col justify-center animate-fade-rise">
          <ChillMusic triggerToast={(msg) => triggerToast(msg)} />
        </main>
      )}

      {/* Glassmorphic Media Controls and Stamp (z-10) */}
      <footer className="relative z-10 w-full px-8 py-6 bg-transparent">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4 text-[#6F6F6F] text-xs">
          {/* Trademark and details */}
          <div className="font-sans tracking-wide">
            © 2026 Төгөлдөрийн Хувийн Ертөнц. Бүх эрх хамгаалагдсан.
          </div>

          {/* Interactive video helper with Glassmorphic styles */}
          <div className="flex items-center gap-2 bg-white/70 backdrop-blur-md border border-white/40 px-3 py-1.5 rounded-full shadow-sm hover:border-black/5 transition-all">
            <button
              onClick={togglePlay}
              className="p-1.5 rounded-full hover:bg-black/5 transition-colors cursor-pointer"
              title={isPlaying ? "Видео Сүргийг Түр Зогсоох" : "Видео Сүргийг Тоглуулах"}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5 text-black" /> : <Play className="w-3.5 h-3.5 text-black" />}
            </button>
            <div className="w-[1px] h-3 bg-black/10" />
            <button
              onClick={cycleBgOpacity}
              className="p-1.5 rounded-full hover:bg-black/5 transition-colors cursor-pointer flex items-center justify-center"
              title="Арын байгалийн зураг солих"
            >
              {bgImageOpacity > 0 ? (
                <ImageIcon className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
              ) : (
                <ImageOff className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>
            <div className="w-[1px] h-3 bg-black/10" />
            <button
              onClick={cyclePhysicsSpeed}
              className="p-1.5 rounded-full hover:bg-black/5 transition-colors cursor-pointer flex items-center justify-center"
              title="Арын хөдөлгөөнт дүрсний хурд солих"
            >
              <Sparkles 
                className={`w-3.5 h-3.5 transition-all ${
                  physicsMultiplier === 2.5 
                    ? "text-sky-500 animate-spin" 
                    : physicsMultiplier === 0.3 
                      ? "text-purple-400 opacity-60" 
                      : physicsMultiplier === 0 
                        ? "text-gray-400" 
                        : "text-amber-500 animate-bounce"
                }`} 
              />
            </button>
            <div className="w-[1px] h-3 bg-black/10" />
            <button
              onClick={toggleMute}
              className="p-1.5 rounded-full hover:bg-black/5 transition-colors cursor-pointer"
              title={isMuted ? "Дуу Түр Хаагдсан" : "Дуу Тоглуулж Байна"}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5 text-[#6F6F6F]" /> : <Volume2 className="w-3.5 h-3.5 text-black" />}
            </button>
            <span className="text-[9px] font-mono tracking-wider text-black pl-1 select-none pr-1 uppercase">AETHERA MOOD</span>
          </div>
        </div>
      </footer>

      {/* Elegant, fully custom in-app toast notification */}
      {toastMsg && (
        <div 
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-[#000000]/95 backdrop-blur-md text-white text-xs sm:text-sm px-6 py-3 rounded-full shadow-lg border border-white/10 animate-fade-rise flex items-center gap-2.5 font-sans tracking-wide"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
          {toastMsg}
        </div>
      )}
    </div>
  );
}

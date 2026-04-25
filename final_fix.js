import fs from 'fs';

const appPath = 'src/App.tsx';
let appContent = fs.readFileSync(appPath, 'utf8');

// 1. Fix AnimatedSpriteCharacter definition and props
const startDef = 'function AnimatedSpriteCharacter({ \n  width, \n  height, \n  icon,';
const endDef = '  const draw = (now: number) => {';

const newDef = `function AnimatedSpriteCharacter({ 
  width, 
  height, 
  icon,
  idleSequence,
  greetSequence,
  heartSequence,
  frames,
  noBreathing,
  actionSequences
}: { 
  width: number; 
  height: number; 
  icon?: string;
  idleSequence?: number[];
  greetSequence?: number[];
  heartSequence?: number[];
  frames?: Frame[];
  noBreathing?: boolean;
  actionSequences?: number[][];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);

  const activeIdleSeq = idleSequence || IDLE_SEQUENCE;
  const activeGreetSeq = greetSequence || GREET_SEQUENCE;
  const activeHeartSeq = heartSequence || HEART_SEQUENCE;
  const activeFrames = frames || FRAMES;

  const currentFrameRef = useRef(activeIdleSeq[0]);
  const idleIndexRef = useRef(0);
  const idleElapsedRef = useRef(0);

  const modeRef = useRef<"idle" | "action">("idle");
  const actionTypeRef = useRef<"greet" | "heart" | "custom">("heart");
  const actionIndexRef = useRef(0);
  const actionElapsedRef = useRef(0);

  const nextClickActionRef = useRef<"greet" | "heart">("heart");
  const customActionIndexRef = useRef(0); 

  const draw = (now: number) => {`;

// Use regex for loose matching of the broken section
appContent = appContent.replace(/function AnimatedSpriteCharacter[\s\S]+?const draw = \(now: number\) => \{/, newDef);

// 2. Fix playClickAction broken tail
appContent = appContent.replace(/nextClickActionRef\.current = "heart";\s*\}\s*\};\s*GreetSeq\[0\];[\s\S]+?nextClickActionRef\.current = "heart";\s*\}\s*\};/, `nextClickActionRef.current = "heart";\n      }\n    }\n  };`);

// 3. Add actionSequences prop passing in loops
appContent = appContent.replace(/noBreathing=\{el\.item\.noBreathing\}\s*\/>/g, `noBreathing={el.item.noBreathing}\n                           actionSequences={el.item.actionSequences}\n                        />`);

fs.writeFileSync(appPath, appContent);

const dataPath = 'src/constants/miniroomData.ts';
let dataContent = fs.readFileSync(dataPath, 'utf8');

// 4. Add Shin2 character
const shin2Data = `      { sx: 915, sy: 5, sw: 145, sh: 232 },
    ]
  },
  { id: 'character_shin2', name: 'shin2', type: 'character', isSprite: true, price: 0, width: 150, height: 150, icon: '/Shin2.png', emoji: false, 
    idleSequence: [5], // Frame 6 is index 5
    noBreathing: true,
    actionSequences: [
      [5, 0, 5], // 6 -> 1 -> 6
      [5, 1, 5], // 6 -> 2 -> 6
      [5, 2, 5], // 6 -> 3 -> 6
      [5, 3, 5], // 6 -> 4 -> 6
      [5, 4, 5], // 6 -> 5 -> 6
      [5, 6, 5], // 6 -> 7 -> 6
    ],
    frames: [
      { sx: 0, sy: 5, sw: 155, sh: 232 },
      { sx: 160, sy: 5, sw: 145, sh: 232 },
      { sx: 310, sy: 5, sw: 145, sh: 232 },
      { sx: 460, sy: 5, sw: 150, sh: 232 },
      { sx: 615, sy: 5, sw: 145, sh: 232 },
      { sx: 765, sy: 5, sw: 145, sh: 233 },
      { sx: 915, sy: 5, sw: 145, sh: 232 },
    ]
  },`;

dataContent = dataContent.replace(/\{ sx: 915, sy: 5, sw: 145, sh: 232 \},\s*\]\s*\},/g, shin2Data);

fs.writeFileSync(dataPath, dataContent);

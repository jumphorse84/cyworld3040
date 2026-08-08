import React, { useEffect, useRef } from 'react';
import { 
  FRAMES, 
  IDLE_SEQUENCE, 
  GREET_SEQUENCE, 
  HEART_SEQUENCE, 
  ACTION_FRAME_DURATION, 
  IDLE_FRAME_DURATION,
  Frame
} from '../constants/miniroomData';

export default function AnimatedSpriteCharacter({ 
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

  const draw = (now: number) => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const frame = activeFrames[currentFrameRef.current];
    const maxDrawW = canvas.width;
    const maxDrawH = canvas.height;
    const scale = Math.min(maxDrawW / frame.sw, maxDrawH / frame.sh) * 0.95;

    const drawW = frame.sw * scale;
    const drawH = frame.sh * scale;
    const x = (canvas.width - drawW) / 2;

    const breathingY =
      modeRef.current === "idle" && !noBreathing
        ? Math.sin(now / 320) * 1.5
        : 0;

    const y = canvas.height - drawH - (height * 0.1) + breathingY;

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    const sway = modeRef.current === "idle" ? Math.sin(now / 700) * 0.015 : 0;
    ctx.rotate(sway);
    ctx.translate(-canvas.width / 2, -canvas.height / 2);

    ctx.drawImage(
      img,
      frame.sx,
      frame.sy,
      frame.sw,
      frame.sh,
      x,
      y,
      drawW,
      drawH
    );

    ctx.restore();
  };

  const update = (dt: number) => {
    if (modeRef.current === "action") {
      let sequence: number[] = [];
      if (actionTypeRef.current === "custom" && actionSequences) {
        sequence = actionSequences[customActionIndexRef.current];
      } else {
        sequence = actionTypeRef.current === "greet" ? activeGreetSeq : activeHeartSeq;
      }

      actionElapsedRef.current += dt;

      if (actionElapsedRef.current >= ACTION_FRAME_DURATION) {
        actionElapsedRef.current = 0;
        actionIndexRef.current += 1;

        if (actionIndexRef.current >= sequence.length) {
          if (actionTypeRef.current === "custom" && actionSequences) {
            customActionIndexRef.current = (customActionIndexRef.current + 1) % actionSequences.length;
          }
          modeRef.current = "idle";
          idleIndexRef.current = 0;
          idleElapsedRef.current = 0;
          currentFrameRef.current = activeIdleSeq[0];
        } else {
          currentFrameRef.current = sequence[actionIndexRef.current];
        }
      }
      return;
    }

    idleElapsedRef.current += dt;
    if (idleElapsedRef.current >= IDLE_FRAME_DURATION) {
      idleElapsedRef.current = 0;
      idleIndexRef.current = (idleIndexRef.current + 1) % activeIdleSeq.length;
      currentFrameRef.current = activeIdleSeq[idleIndexRef.current];
    }
  };

  const loop = (now: number) => {
    if (!lastTimeRef.current) lastTimeRef.current = now;
    const dt = Math.min(now - lastTimeRef.current, 50);
    lastTimeRef.current = now;

    update(dt);
    draw(now);
    rafRef.current = requestAnimationFrame(loop);
  };

  const playClickAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (modeRef.current === "action") return;

    modeRef.current = "action";
    actionIndexRef.current = 0;
    actionElapsedRef.current = 0;

    if (actionSequences && actionSequences.length > 0) {
      actionTypeRef.current = "custom";
      const sequence = actionSequences[customActionIndexRef.current];
      currentFrameRef.current = sequence[0];
    } else {
      actionTypeRef.current = nextClickActionRef.current;
      if (actionTypeRef.current === "heart") {
        currentFrameRef.current = activeHeartSeq[0];
        nextClickActionRef.current = "greet";
      } else {
        currentFrameRef.current = activeGreetSeq[0];
        nextClickActionRef.current = "heart";
      }
    }
  };

  useEffect(() => {
    const img = new Image();
    fetch(icon || "/character-sprite.png")
      .then(res => res.blob())
      .then(blob => {
        const reader = new FileReader();
        reader.onloadend = () => {
          img.src = reader.result as string;
          img.onload = () => {
            imageRef.current = img;
            rafRef.current = requestAnimationFrame(loop);
          };
        };
        reader.readAsDataURL(blob);
      })
      .catch(err => {
        console.error("Failed to load sprite image:", err);
        // Fallback
        img.src = icon || "/character-sprite.png";
        img.onload = () => {
          imageRef.current = img;
          rafRef.current = requestAnimationFrame(loop);
        };
      });

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [icon]);

  return (
    <canvas
      ref={canvasRef}
      onClick={playClickAction}
      width={width * 2}
      height={height * 2}
      className="pointer-events-auto cursor-pointer absolute bottom-0 left-0"
      style={{ width: '100%', height: '100%', display: "block" }}
    />
  );
}

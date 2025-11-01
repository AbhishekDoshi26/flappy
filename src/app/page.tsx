"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";

// --- GAME CONSTANTS ---
const BIRD_SIZE = 32;
const GAME_WIDTH = 500;
const GAME_HEIGHT = 600;
const GRAVITY = 0.5;
const JUMP_STRENGTH = -9;
const PIPE_WIDTH = 70;
const PIPE_GAP = 180;
const PIPE_SPEED = 2.5;
const PIPE_SPAWN_INTERVAL = 1800; // in ms

// --- GAME TYPES ---
type GameState = "start" | "playing" | "gameOver";
type Pipe = {
  x: number;
  topHeight: number;
  passed: boolean;
};

// --- GAME COMPONENTS ---
const Bird = ({ y, velocity }: { y: number; velocity: number }) => {
  const rotation = Math.min(Math.max(-25, velocity * 4), 60);
  return (
    <div
      aria-label="bird"
      className="bg-primary border-2 border-foreground absolute z-10"
      style={{
        width: BIRD_SIZE,
        height: BIRD_SIZE,
        left: GAME_WIDTH / 4,
        top: y,
        transform: `rotate(${rotation}deg)`,
        transition: "transform 150ms linear",
      }}
    />
  );
};

const PipePair = ({ x, topHeight }: { x: number; topHeight: number }) => (
  <>
    {/* Top Pipe */}
    <div
      aria-label="pipe"
      className="bg-accent border-2 border-foreground absolute"
      style={{
        left: x,
        top: 0,
        width: PIPE_WIDTH,
        height: topHeight,
      }}
    >
      <div className="border-t-4 border-foreground absolute bottom-0 w-full" style={{ left: '-2px', width: `calc(100% + 4px)`, height: '24px', backgroundColor: 'hsl(120, 61%, 28%)'}}/>
    </div>
    {/* Bottom Pipe */}
    <div
      aria-label="pipe"
      className="bg-accent border-2 border-foreground absolute"
      style={{
        left: x,
        top: topHeight + PIPE_GAP,
        width: PIPE_WIDTH,
        height: GAME_HEIGHT - topHeight - PIPE_GAP,
      }}
    >
      <div className="border-b-4 border-foreground absolute top-0 w-full" style={{ left: '-2px', width: `calc(100% + 4px)`, height: '24px', backgroundColor: 'hsl(120, 61%, 28%)'}}/>
    </div>
  </>
);

const GameOverDialog = ({
  isOpen,
  score,
  onRestart,
}: {
  isOpen: boolean;
  score: number;
  onRestart: () => void;
}) => (
  <AlertDialog open={isOpen}>
    <AlertDialogContent className="font-headline">
      <AlertDialogHeader>
        <AlertDialogTitle className="text-3xl text-center">Game Over</AlertDialogTitle>
        <AlertDialogDescription className="text-center text-xl text-foreground/80 pt-4">
          Your final score is:
          <div className="text-5xl font-bold text-primary-foreground pt-2">{score}</div>
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogAction onClick={onRestart} className="w-full text-lg">
          Restart
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

// --- MAIN GAME ---
export default function HomePage() {
  const [gameState, setGameState] = useState<GameState>("start");
  const [score, setScore] = useState(0);
  
  // State for rendering
  const [birdPos, setBirdPos] = useState(GAME_HEIGHT / 2 - BIRD_SIZE / 2);
  const [pipeStates, setPipeStates] = useState<Pipe[]>([]);
  
  // Refs for high-frequency updates in game loop
  const birdY = useRef(GAME_HEIGHT / 2 - BIRD_SIZE / 2);
  const birdVelocity = useRef(0);
  const pipes = useRef<Pipe[]>([]);
  const gameLoopId = useRef<number>();
  const lastPipeSpawnTime = useRef(0);

  const resetGame = useCallback(() => {
    setGameState("playing");
    setScore(0);
    birdY.current = GAME_HEIGHT / 2 - BIRD_SIZE / 2;
    birdVelocity.current = 0;
    pipes.current = [];
    lastPipeSpawnTime.current = 0;
    setPipeStates([]);
    gameLoop(0);
  }, []);

  const handleUserAction = useCallback(() => {
    if (gameState === "start") {
      resetGame();
    } else if (gameState === "playing") {
      birdVelocity.current = JUMP_STRENGTH;
    }
  }, [gameState, resetGame]);

  const gameLoop = useCallback((time: number) => {
    // Bird physics
    birdVelocity.current += GRAVITY;
    birdY.current += birdVelocity.current;

    // Boundary checks
    if (birdY.current > GAME_HEIGHT - BIRD_SIZE || birdY.current < 0) {
      setGameState("gameOver");
      return;
    }
    
    // Pipe spawning
    if (lastPipeSpawnTime.current === 0) lastPipeSpawnTime.current = time;
    if (time - lastPipeSpawnTime.current > PIPE_SPAWN_INTERVAL) {
      const topHeight = Math.random() * (GAME_HEIGHT - PIPE_GAP - 100) + 50;
      pipes.current.push({ x: GAME_WIDTH, topHeight, passed: false });
      lastPipeSpawnTime.current = time;
    }

    // Pipe movement, collision, and scoring
    let scored = false;
    pipes.current = pipes.current
      .map(pipe => {
        const newX = pipe.x - PIPE_SPEED;
        
        // Scoring
        if (!pipe.passed && newX + PIPE_WIDTH < GAME_WIDTH / 4) {
          scored = true;
          return { ...pipe, x: newX, passed: true };
        }
        return { ...pipe, x: newX };
      })
      .filter(pipe => pipe.x > -PIPE_WIDTH);

    if (scored) {
      setScore(s => s + 1);
    }
    
    // Collision check
    const birdX = GAME_WIDTH / 4;
    for (const pipe of pipes.current) {
        if (birdX < pipe.x + PIPE_WIDTH && birdX + BIRD_SIZE > pipe.x &&
            (birdY.current < pipe.topHeight || birdY.current + BIRD_SIZE > pipe.topHeight + PIPE_GAP))
        {
            setGameState("gameOver");
            return;
        }
    }

    // Sync state for rendering
    setBirdPos(birdY.current);
    setPipeStates([...pipes.current]);
    
    gameLoopId.current = requestAnimationFrame(gameLoop);
  }, []);

  useEffect(() => {
    if (gameState === "playing") {
      gameLoopId.current = requestAnimationFrame(gameLoop);
    }
    return () => {
      if (gameLoopId.current) cancelAnimationFrame(gameLoopId.current);
    };
  }, [gameState, gameLoop]);
  
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        handleUserAction();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleUserAction]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gray-800">
      <div
        role="button"
        tabIndex={0}
        onClick={handleUserAction}
        onKeyPress={(e) => e.key === 'Enter' && handleUserAction()}
        className="relative overflow-hidden border-4 border-foreground bg-background cursor-pointer focus:outline-none focus:ring-4 focus:ring-ring"
        style={{ width: GAME_WIDTH, height: GAME_HEIGHT }}
      >
        {gameState === "start" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center font-headline">
            <h1 className="text-6xl font-bold text-white" style={{ textShadow: '3px 3px 0px #000' }}>Sky Hopper</h1>
            <p className="mt-4 text-xl text-white" style={{ textShadow: '2px 2px 0px #000' }}>Click or Press Space to Start</p>
          </div>
        )}

        <p className="absolute top-4 left-1/2 z-20 -translate-x-1/2 text-6xl font-bold text-white" style={{ textShadow: '3px 3px 0 #000' }}>
          {score}
        </p>
        
        {gameState !== "start" && <Bird y={birdPos} velocity={birdVelocity.current} />}
        
        {pipeStates.map((pipe, index) => (
          <PipePair key={index} x={pipe.x} topHeight={pipe.topHeight} />
        ))}
        
        <GameOverDialog isOpen={gameState === 'gameOver'} score={score} onRestart={resetGame} />
      </div>
       <p className="mt-4 text-sm text-white/70">A game by Firebase Studio</p>
    </main>
  );
}

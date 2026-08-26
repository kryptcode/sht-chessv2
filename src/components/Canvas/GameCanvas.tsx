'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { BoardState, Unit, Position } from '@/types/game';
import { useGameStore } from '@/state/useGameStore';
import type * as PIXI from 'pixi.js';

let pixiComponents: any = null;

const WIDTH = 600;
const HEIGHT = 600;
const GRID_SIZE = 8;
const TILE_SIZE = WIDTH / GRID_SIZE;

const TYPE_COLORS: Record<string, number> = {
  Peasant: 0x8b4513,
  Brute: 0xff0000,
  Archer: 0x008000,
  Wizard: 0x0000ff,
  Coward: 0xffff00,
  Duck: 0xffffff,
};

interface GameCanvasProps {
  boardState: BoardState;
}

function UnitSprite({ unit, size, onClick, isSelected, gsap, Graphics }: { 
  unit: Unit; 
  size: number; 
  onClick: () => void; 
  isSelected: boolean;
  gsap: any;
  Graphics: any;
}) {
  const ref = useRef<any>(null);
  
  useEffect(() => {
    if (ref.current) {
      gsap.to(ref.current, {
        x: unit.x * size + size / 2,
        y: unit.y * size + size / 2,
        duration: 0.5,
        ease: 'power2.out',
      });
    }
  }, [unit.x, unit.y, size]);

  const draw = (g: any) => {
    g.clear();
    const color = TYPE_COLORS[unit.type] || 0xcccccc;
    
    if (isSelected) {
      g.lineStyle(4, 0xffff00, 0.8);
      g.drawCircle(0, 0, size / 2);
    }

    g.beginFill(color);
    g.lineStyle(2, unit.owner === 'p1' ? 0x00ffff : 0xff00ff);
    
    const radius = (size / 2) * 0.7;
    
    if (unit.type === 'Brute') {
      g.drawRect(-radius, -radius, radius * 2, radius * 2);
    } else if (unit.type === 'Archer') {
      const r = radius * 1.1;
      g.moveTo(0, -r);
      g.lineTo(r, r);
      g.lineTo(-r, r);
      g.closePath();
    } else {
      g.drawCircle(0, 0, radius);
    }
    g.endFill();
    
    const barWidth = size * 0.8;
    const barHeight = 4;
    g.beginFill(0x000000);
    g.drawRect(-barWidth / 2, radius + 4, barWidth, barHeight);
    g.endFill();
    
    const maxHpMap: Record<string, number> = { 
      Peasant: 3, Brute: 6, Archer: 2, Wizard: 2, Coward: 2, Duck: 1 
    };
    const maxHp = maxHpMap[unit.type] || 1;
    const hpPct = Math.max(0, unit.hp / maxHp);
    g.beginFill(0x00ff00);
    g.drawRect(-barWidth / 2, radius + 4, barWidth * hpPct, barHeight);
    g.endFill();
  };

  return (
    <Graphics 
      ref={ref} 
      draw={draw} 
      eventMode="static" 
      onclick={(e: any) => { 
        e.stopPropagation(); 
        onClick(); 
      }} 
      cursor="pointer"
    />
  );
}

function InteractionLayer({ onTileClick, Graphics }: { onTileClick: (x: number, y: number) => void; Graphics: any }) {
  const draw = (g: any) => {
    g.clear();
    g.beginFill(0x000000, 0.001);
    g.drawRect(0, 0, WIDTH, HEIGHT);
    g.endFill();
  };
  
  return (
    <Graphics 
      draw={draw} 
      eventMode="static" 
      onclick={(e: any) => {
        const local = e.data.getLocalPosition(e.currentTarget);
        const tx = Math.floor(local.x / TILE_SIZE);
        const ty = Math.floor(local.y / TILE_SIZE);
        if (tx >= 0 && tx < GRID_SIZE && ty >= 0 && ty < GRID_SIZE) {
          onTileClick(tx, ty);
        }
      }}
    />
  );
}

function OverlayLayer({ moves, units, Graphics }: { moves: Record<string, Position>; units: Unit[]; Graphics: any }) {
  const draw = (g: any) => {
    g.clear();
    Object.entries(moves).forEach(([uid, target]) => {
      const u = units.find(unit => unit.id === uid);
      if (u) {
        const startX = u.x * TILE_SIZE + TILE_SIZE / 2;
        const startY = u.y * TILE_SIZE + TILE_SIZE / 2;
        const endX = target.x * TILE_SIZE + TILE_SIZE / 2;
        const endY = target.y * TILE_SIZE + TILE_SIZE / 2;
        
        g.lineStyle(4, 0x00ff00, 0.6);
        g.moveTo(startX, startY);
        g.lineTo(endX, endY);
        
        g.beginFill(0x00ff00, 0.4);
        g.drawCircle(endX, endY, TILE_SIZE / 4);
        g.endFill();
      }
    });
  };
  
  return <Graphics draw={draw} />;
}

export default function GameCanvas({ boardState }: GameCanvasProps) {
  const { currentUser, selectedUnitId, pendingMoves, selectUnit, planMove } = useGameStore();
  const [componentsLoaded, setComponentsLoaded] = useState(false);
  const [gsapLoaded, setGsapLoaded] = useState<any>(null);

  useEffect(() => {
    if (pixiComponents) {
      setComponentsLoaded(true);
      return;
    }

    Promise.all([
      import('@pixi/react'),
      import('gsap')
    ]).then(([pixiMod, gsapMod]) => {
      const pixi = (pixiMod as any).default || pixiMod;
      pixiComponents = {
        Stage: pixi.Stage || (pixiMod as any).Stage,
        Container: pixi.Container || (pixiMod as any).Container,
        Graphics: pixi.Graphics || (pixiMod as any).Graphics,
      };
      
      const gsapLib = (gsapMod as any).default || gsapMod;
      setGsapLoaded(gsapLib);
      setComponentsLoaded(true);
    }).catch(err => {
      console.error('Failed to load PixiJS:', err);
    });
  }, []);


  const handleUnitClick = (unit: Unit) => {
    const storeState = useGameStore.getState();
    const game = storeState.game;
    if (!game || !currentUser) return;
    
    const isP1 = game.players.p1.uid === currentUser.uid;
    const isP2 = game.players.p2?.uid === currentUser.uid;
    const myRole = isP1 ? 'p1' : isP2 ? 'p2' : null;
    
    if (!myRole) return;
    
    if (unit.owner === myRole) {
      selectUnit(unit.id);
    } else {
      if (selectedUnitId) {
        planMove(selectedUnitId, { x: unit.x, y: unit.y });
      }
    }
  };

  const handleTileClick = (x: number, y: number) => {
    if (selectedUnitId) {
      planMove(selectedUnitId, { x, y });
    }
  };

  const drawGrid = useMemo(() => {
    return (g: PIXI.Graphics) => {
      g.clear();
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const isDark = (x + y) % 2 === 1;
          g.beginFill(isDark ? 0x2a2a2a : 0x3a3a3a);
          g.drawRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          g.endFill();
        }
      }
    };
  }, []);

  if (!componentsLoaded || !pixiComponents || !gsapLoaded) {
    return (
      <div className="flex justify-center items-center w-[600px] h-[600px] bg-stone-800 text-stone-500 border-4 border-stone-600 rounded-lg">
        Loading Graphics...
      </div>
    );
  }

  const { Stage, Container, Graphics } = pixiComponents;

  return (
    <div className="flex justify-center border-4 border-stone-600 rounded-lg overflow-hidden relative">
      <Stage width={WIDTH} height={HEIGHT} options={{ backgroundColor: 0x222222 }}>
        <Container>
          <Graphics draw={drawGrid} />
          <InteractionLayer onTileClick={handleTileClick} Graphics={Graphics} />
          <OverlayLayer moves={pendingMoves} units={boardState} Graphics={Graphics} />
          {boardState.map((unit) => (
            <UnitSprite 
              key={unit.id} 
              unit={unit} 
              size={TILE_SIZE} 
              onClick={() => handleUnitClick(unit)}
              isSelected={selectedUnitId === unit.id}
              gsap={gsapLoaded}
              Graphics={Graphics}
            />
          ))}
        </Container>
      </Stage>
    </div>
  );
}

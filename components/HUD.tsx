
import React from 'react';
import { InventoryItem, BlockType } from '../types';
import { BLOCK_COLORS } from '../constants';

interface HUDProps {
  inventory: InventoryItem[];
  activeSlot: number;
  health: number;
  hunger: number;
  position?: { x: number, y: number, z: number };
}

const HUD: React.FC<HUDProps> = ({ inventory, activeSlot, health, hunger, position }) => {
  return (
    <div className="absolute inset-0 pointer-events-none">
      
      {position && (
        <div className="absolute top-4 left-4 flex flex-col gap-2">
            <div className="bg-black/40 p-2 rounded border border-white/10 text-[10px] minecraft-font text-white/80">
            <div>X: {position.x.toFixed(1)}</div>
            <div>Y: {position.y.toFixed(1)}</div>
            <div>Z: {position.z.toFixed(1)}</div>
            </div>
        </div>
      )}

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        <div className="w-full flex justify-between px-1 mb-1">
          <div className="flex gap-1">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="text-red-500 text-xs drop-shadow-md">
                <i className={`fa-solid fa-heart ${health <= i * 10 ? 'opacity-20' : ''}`}></i>
              </div>
            ))}
          </div>
          <div className="flex gap-1">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="text-orange-700 text-xs drop-shadow-md">
                <i className={`fa-solid fa-drumstick-bite ${hunger <= i * 10 ? 'opacity-20' : ''}`}></i>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-1 p-1 bg-[#1a1a1a]/95 border-4 border-[#333] rounded shadow-2xl">
          {inventory.map((item, i) => (
            <div
              key={i}
              className={`w-12 h-12 flex items-center justify-center relative transition-all ${
                activeSlot === i ? 'scale-110 border-4 border-white z-10' : 'border-2 border-white/5 opacity-80'
              }`}
              style={{ backgroundColor: item.id !== BlockType.AIR ? BLOCK_COLORS[item.id] : '#222' }}
            >
              {item.count > 0 && (
                <span className="absolute bottom-0.5 right-1 text-[10px] text-white minecraft-font drop-shadow-[1px_1px_0px_rgba(0,0,0,1)]">
                  {item.count}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default HUD;

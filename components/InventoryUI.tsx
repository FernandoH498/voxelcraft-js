
import React, { useState, useEffect } from 'react';
import { InventoryItem, BlockType, ArmorSlots } from '../types';
import { BLOCK_COLORS, RECIPES } from '../constants';

interface InventoryUIProps {
  inventory: InventoryItem[];
  setInventory: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  armor: ArmorSlots;
  setArmor: React.Dispatch<React.SetStateAction<ArmorSlots>>;
  isWorkbench?: boolean;
  onClose: () => void;
}

const InventoryUI: React.FC<InventoryUIProps> = ({ inventory, setInventory, armor, isWorkbench, onClose }) => {
  const [heldItem, setHeldItem] = useState<InventoryItem | null>(null);
  const craftingSize = isWorkbench ? 9 : 4;
  const [craftingGrid, setCraftingGrid] = useState<(InventoryItem | null)[]>(Array(craftingSize).fill(null));
  const [craftingResult, setCraftingResult] = useState<InventoryItem | null>(null);

  useEffect(() => {
    const inputTypes = craftingGrid.map(item => item ? item.id : null);
    const recipe = RECIPES.find(r => {
        if (r.is3x3 !== isWorkbench) return false;
        return JSON.stringify(r.input) === JSON.stringify(inputTypes);
    });
    setCraftingResult(recipe ? recipe.output : null);
  }, [craftingGrid, isWorkbench]);

  const handleSlotClick = (e: React.MouseEvent, index: number, isHotbar: boolean) => {
    e.preventDefault();
    const actualIndex = isHotbar ? index : index + 9;
    const itemAtSlot = inventory[actualIndex];
    const isRightClick = e.button === 2;

    if (isRightClick) {
        if (!heldItem) {
            if (itemAtSlot.id !== BlockType.AIR) {
                const countToTake = Math.ceil(itemAtSlot.count / 2);
                setHeldItem({ id: itemAtSlot.id, count: countToTake });
                const newInv = [...inventory];
                newInv[actualIndex] = itemAtSlot.count - countToTake <= 0 ? { id: BlockType.AIR, count: 0 } : { ...itemAtSlot, count: itemAtSlot.count - countToTake };
                setInventory(newInv);
            }
        } else {
            if (itemAtSlot.id === BlockType.AIR || itemAtSlot.id === heldItem.id) {
                const newInv = [...inventory];
                newInv[actualIndex] = { id: heldItem.id, count: itemAtSlot.count + 1 };
                setInventory(newInv);
                if (heldItem.count > 1) setHeldItem({ ...heldItem, count: heldItem.count - 1 });
                else setHeldItem(null);
            }
        }
    } else {
        if (!heldItem) {
            if (itemAtSlot.id !== BlockType.AIR) {
              setHeldItem(itemAtSlot);
              const newInv = [...inventory];
              newInv[actualIndex] = { id: BlockType.AIR, count: 0 };
              setInventory(newInv);
            }
          } else {
            const newInv = [...inventory];
            if (itemAtSlot.id === heldItem.id && itemAtSlot.count + heldItem.count <= 64) {
              newInv[actualIndex] = { id: heldItem.id, count: itemAtSlot.count + heldItem.count };
              setInventory(newInv); setHeldItem(null);
            } else {
              newInv[actualIndex] = heldItem;
              setInventory(newInv); setHeldItem(itemAtSlot.id !== BlockType.AIR ? itemAtSlot : null);
            }
          }
    }
  };

  const handleCraftingClick = (e: React.MouseEvent, index: number) => {
    e.preventDefault();
    const itemAtSlot = craftingGrid[index];
    const isRightClick = e.button === 2;

    if (isRightClick) {
        if (heldItem) {
            const newGrid = [...craftingGrid];
            if (!itemAtSlot || itemAtSlot.id === heldItem.id) {
                newGrid[index] = { id: heldItem.id, count: (itemAtSlot?.count || 0) + 1 };
                setCraftingGrid(newGrid);
                if (heldItem.count > 1) setHeldItem({...heldItem, count: heldItem.count - 1});
                else setHeldItem(null);
            }
        }
    } else {
        const newGrid = [...craftingGrid];
        newGrid[index] = heldItem;
        setCraftingGrid(newGrid);
        setHeldItem(itemAtSlot);
    }
  };

  const handleResultClick = () => {
    if (craftingResult && !heldItem) {
      setHeldItem(craftingResult);
      setCraftingGrid(prev => prev.map(item => {
        if (!item) return null;
        return item.count > 1 ? { ...item, count: item.count - 1 } : null;
      }));
    }
  };

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-50 p-4 backdrop-blur-sm" onContextMenu={e => e.preventDefault()}>
      {heldItem && (
        <div className="fixed pointer-events-none z-[100] w-12 h-12 flex items-center justify-center border-2 border-white shadow-lg"
          style={{ left: window.innerWidth / 2, top: window.innerHeight / 2, backgroundColor: BLOCK_COLORS[heldItem.id], transform: 'translate(-50%, -50%)' }}>
          <span className="absolute bottom-1 right-1 text-xs text-white minecraft-font">{heldItem.count}</span>
        </div>
      )}

      <div className="bg-[#C6C6C6] p-6 rounded-sm border-4 border-white/40 shadow-2xl relative max-w-4xl w-full text-gray-800">
          <button onClick={onClose} className="absolute -top-4 -right-4 bg-gray-700 text-white w-10 h-10 flex items-center justify-center rounded-full border-2 border-gray-400 hover:bg-red-600 transition-all z-50">
            <i className="fa-solid fa-xmark"></i>
          </button>

          <div className="flex flex-col gap-6">
            <div className="flex gap-10 justify-center items-start">
                <div className="w-56 h-64 bg-[#8B8B8B] border-t-4 border-l-4 border-black/40 border-r-4 border-b-4 border-white/60 flex items-center justify-center relative shadow-inner">
                    <div className="flex flex-col items-center scale-110 opacity-60">
                        <div className="w-10 h-10 bg-[#E8B991] border-2 border-black/20" />
                        <div className="flex"><div className="w-4 h-16 bg-[#00A2C1] border-2 border-black/20"/><div className="w-10 h-16 bg-[#00A2C1] border-2 border-black/20"/><div className="w-4 h-16 bg-[#00A2C1] border-2 border-black/20"/></div>
                    </div>
                    <p className="absolute bottom-2 text-[10px] minecraft-font uppercase opacity-40">Personagem</p>
                </div>

                <div className="flex flex-col gap-4 items-center">
                    <h3 className="minecraft-font text-sm font-bold opacity-60 uppercase">{isWorkbench ? 'Bancada 3x3' : 'Criação 2x2'}</h3>
                    <div className="flex items-center gap-6">
                        <div className={`grid ${isWorkbench ? 'grid-cols-3' : 'grid-cols-2'} gap-1 bg-[#8B8B8B] p-2 border-t-4 border-l-4 border-black/40 border-r-4 border-b-4 border-white/60`}>
                        {craftingGrid.map((item, i) => (
                            <div key={i} onMouseDown={(e) => handleCraftingClick(e, i)}
                                className="w-14 h-14 bg-[#8B8B8B] border-2 border-white/10 hover:border-white transition-all cursor-pointer flex items-center justify-center relative"
                                style={{ backgroundColor: item ? BLOCK_COLORS[item.id] : undefined }}>
                                {item && <span className="absolute bottom-1 right-1 text-[10px] text-white minecraft-font">{item.count}</span>}
                            </div>
                        ))}
                        </div>
                        <i className="fa-solid fa-arrow-right text-2xl opacity-40"></i>
                        <div onClick={handleResultClick} className="w-20 h-20 bg-[#8B8B8B] border-t-4 border-l-4 border-black/40 border-r-4 border-b-4 border-white/60 flex items-center justify-center cursor-pointer relative"
                            style={{ backgroundColor: craftingResult ? BLOCK_COLORS[craftingResult.id] : undefined }}>
                            {craftingResult && <span className="absolute bottom-2 right-2 text-xs text-white minecraft-font">{craftingResult.count}</span>}
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex flex-col gap-2">
                <h3 className="minecraft-font text-xs font-bold opacity-60 ml-1">INVENTÁRIO</h3>
                <div className="grid grid-cols-9 gap-1 bg-[#8B8B8B] p-2 border-t-4 border-l-4 border-black/40 border-r-4 border-b-4 border-white/60">
                    {inventory.slice(9, 36).map((item, i) => (
                    <div key={i} onMouseDown={(e) => handleSlotClick(e, i, false)}
                        className="w-12 h-12 flex items-center justify-center relative bg-[#8B8B8B] border-2 border-white/10 hover:border-white transition-all cursor-pointer"
                        style={{ backgroundColor: item.id !== BlockType.AIR ? BLOCK_COLORS[item.id] : undefined }}>
                        {item.count > 0 && <span className="absolute bottom-1 right-1 text-[10px] text-white minecraft-font">{item.count}</span>}
                    </div>
                    ))}
                </div>
                <div className="grid grid-cols-9 gap-1 bg-[#8B8B8B] p-2 border-t-4 border-l-4 border-black/40 border-r-4 border-b-4 border-white/60 mt-2">
                    {inventory.slice(0, 9).map((item, i) => (
                    <div key={i} onMouseDown={(e) => handleSlotClick(e, i, true)}
                        className="w-12 h-12 flex items-center justify-center relative bg-[#8B8B8B] border-2 border-white/10 hover:border-white transition-all cursor-pointer"
                        style={{ backgroundColor: item.id !== BlockType.AIR ? BLOCK_COLORS[item.id] : undefined }}>
                        {item.count > 0 && <span className="absolute bottom-1 right-1 text-[10px] text-white minecraft-font">{item.count}</span>}
                    </div>
                    ))}
                </div>
            </div>
          </div>
      </div>
    </div>
  );
};

export default InventoryUI;

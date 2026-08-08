import React, { useState, useRef, useEffect } from 'react';
import { 
  PaintBucket, 
  Grid3X3, 
  User, 
  Armchair, 
  Box, 
  MessageSquare,
  Music,
  RotateCw,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import AnimatedSpriteCharacter from './AnimatedSpriteCharacter';
import { getFloorStyle } from './MiniroomReadonly';
import { 
  WALLPAPERS, 
  FLOORS, 
  FURNITURE_ITEMS,
  FRAMES
} from '../constants/miniroomData';
import { collection, onSnapshot } from 'firebase/firestore';
import { db, storage } from '../lib/firebase';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import html2canvas from 'html2canvas-pro';

declare global {
  interface Window {
    Kakao: any;
  }
}

function StaticSpriteThumbnail({ icon, frames, idleSequence }: { icon: string, frames?: any[], idleSequence?: number[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;

      const activeFrames = frames || FRAMES;
      const firstFrameIndex = idleSequence ? idleSequence[0] : 0;
      const frame = activeFrames[firstFrameIndex] || activeFrames[0];

      if (!frame) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Crop the upper body (square crop from the top portion of the frame)
      const cropSize = Math.min(frame.sw, frame.sh * 0.7); // mostly square, slightly emphasizing upper body
      const syOffset = frame.sy + 5; // offset a bit from the very top

      ctx.drawImage(
        img,
        frame.sx + (frame.sw - cropSize) / 2, // center horizontally if cropped
        syOffset,
        cropSize,
        cropSize,
        0,
        0,
        canvas.width,
        canvas.height
      );
    };
    img.src = icon;
  }, [icon, frames, idleSequence]);

  return <canvas ref={canvasRef} width={56} height={56} className="w-full h-full object-cover rounded-sm" />;
}

export default function MiniroomView({ ownerId, wallpaper, setWallpaper, floor, setFloor, roomData, onSave, isAdmin, canEdit }: any) {
  const [placedItems, setPlacedItems] = useState<{instanceId: string, item: any, x: number, y: number, rotation?: number, direction?: number}[]>(roomData.placedItems || []);
  const [customInventoryItems, setCustomInventoryItems] = useState<any[]>([]);

  useEffect(() => {
    if (!ownerId) return;
    const unsub = onSnapshot(collection(db, 'users', ownerId, 'inventory'), (snap) => {
      const items = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setCustomInventoryItems(items);
    }, (error) => {
      console.error("Error fetching inventory: ", error);
    });
    return () => unsub();
  }, [ownerId]);

  useEffect(() => {
    if (roomData && roomData.placedItems) {
      setPlacedItems(roomData.placedItems);
    }
  }, [roomData]);
  const [deletedInventoryIds, setDeletedInventoryIds] = useState<string[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [resizingId, setResizingId] = useState<string | null>(null);
  const [resizeHandle, setResizeHandle] = useState<string | null>(null);
  const [rotatingId, setRotatingId] = useState<string | null>(null);
  const [editingBubbleId, setEditingBubbleId] = useState<string | null>(null);

  const captureRef = useRef<HTMLDivElement>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [canvasSnapshots, setCanvasSnapshots] = useState<Record<string, string>>({});

  useEffect(() => {
    if (window.Kakao && !window.Kakao.isInitialized()) {
      window.Kakao.init('5470bb583a19e4747018f5a47d1334f3');
    }
  }, []);

  const handleKakaoShare = async () => {
    if (!captureRef.current) return;
    
    // Step 1: Snapshot all canvases BEFORE React re-render removes them
    const snapshots: Record<string, string> = {};
    captureRef.current.querySelectorAll('canvas').forEach((c) => {
      const id = c.closest('[data-instance-id]')?.getAttribute('data-instance-id');
      if (id) {
        try { snapshots[id] = c.toDataURL('image/png'); } catch(e) { /* ignore */ }
      }
    });
    setCanvasSnapshots(snapshots);
    setIsCapturing(true);
    
    try {
      // Wait for React to re-render DOM with static <img> placeholders
      await new Promise(resolve => setTimeout(resolve, 200));

      const canvas = await html2canvas(captureRef.current, {
        useCORS: true,
        scale: 2,
        backgroundColor: null,
        logging: false
      });
      
      const dataUrl = canvas.toDataURL('image/png');
      
      const fileName = `miniroom_shares/${ownerId}_${Date.now()}.png`;
      const storageRef = ref(storage, fileName);
      await uploadString(storageRef, dataUrl, 'data_url');
      const downloadURL = await getDownloadURL(storageRef);
      
      if (window.Kakao) {
        window.Kakao.Share.sendDefault({
          objectType: 'feed',
          content: {
            title: 'FOREST3040 미니룸에 놀러오세요!',
            description: '아기자기하게 꾸며진 나만의 공간, 미니룸을 구경해보세요.',
            imageUrl: downloadURL,
            link: {
              mobileWebUrl: window.location.href,
              webUrl: window.location.href,
            },
          },
          buttons: [
            {
              title: '미니홈피 방문하기',
              link: {
                mobileWebUrl: window.location.href,
                webUrl: window.location.href,
              },
            },
          ],
        });
      }
    } catch (err: any) {
      console.error(err);
      alert(`카카오톡 전송 중 오류가 발생했습니다.\n원인: ${err?.message || JSON.stringify(err)}`);
    } finally {
      setIsCapturing(false);
      setCanvasSnapshots({});
    }
  };
  const dragRef = useRef<{ 
    id: string, 
    startX: number, 
    startY: number, 
    initialX: number, 
    initialY: number,
    initialWidth: number,
    initialHeight: number,
    initialRatio: number,
    initialRotation?: number,
    centerX?: number,
    centerY?: number
  } | null>(null);

  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null);

  const removeInventoryItem = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeletedInventoryIds(prev => [...prev, id]);
  };

  const handleMouseDown = (e: React.MouseEvent, id: string, initialX: number, initialY: number) => {
    if (!canEdit) return;
    e.stopPropagation();
    setDraggingId(id);
    setSelectedInstanceId(id);
    dragRef.current = { id, startX: e.clientX, startY: e.clientY, initialX, initialY, initialWidth: 0, initialHeight: 0, initialRatio: 0 };
  };

  const handleResizeMouseDown = (e: React.MouseEvent, id: string, initialWidth: number, initialHeight: number, handle: string) => {
    e.stopPropagation();
    setResizingId(id);
    setResizeHandle(handle);
    dragRef.current = { 
      id, 
      startX: e.clientX, 
      startY: e.clientY, 
      initialX: 0, 
      initialY: 0, 
      initialWidth, 
      initialHeight,
      initialRatio: initialWidth / initialHeight
    };
  };

  const handleRotateMouseDown = (e: React.MouseEvent, id: string, initialRotation: number) => {
    e.stopPropagation();
    setRotatingId(id);
    const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height; // center bottom since transform origin is there
    dragRef.current = { 
      id, 
      startX: e.clientX, 
      startY: e.clientY, 
      initialX: 0, 
      initialY: 0, 
      initialWidth: 0, 
      initialHeight: 0,
      initialRatio: 0,
      initialRotation,
      centerX,
      centerY
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const currentDrag = dragRef.current;
    if (!currentDrag) return;

    if (rotatingId && currentDrag.centerX && currentDrag.centerY) {
      const startAngle = Math.atan2(currentDrag.startY - currentDrag.centerY, currentDrag.startX - currentDrag.centerX);
      const currentAngle = Math.atan2(e.clientY - currentDrag.centerY, e.clientX - currentDrag.centerX);
      const angleDiff = (currentAngle - startAngle) * (180 / Math.PI);
      const newRotation = (currentDrag.initialRotation || 0) + angleDiff;
      setPlacedItems(prev => prev.map(p => p.instanceId === currentDrag.id ? { ...p, rotation: newRotation } : p));
      return;
    }

    if (draggingId) {
      const rect = e.currentTarget.getBoundingClientRect();
      const dx = e.clientX - currentDrag.startX;
      const dy = e.clientY - currentDrag.startY;
      const dxPercent = (dx / rect.width) * 100;
      const dyPercent = (dy / rect.height) * 100;
      const newX = currentDrag.initialX + dxPercent;
      const newY = currentDrag.initialY + dyPercent;
      setPlacedItems(prev => prev.map(p => p.instanceId === currentDrag.id ? { ...p, x: Math.max(0, Math.min(100, newX)), y: Math.max(0, Math.min(100, newY)) } : p));
      return;
    } 
    
    if (resizingId && resizeHandle) {
      const dx = e.clientX - currentDrag.startX;
      const dy = e.clientY - currentDrag.startY;
      
      let newWidth = currentDrag.initialWidth;
      let newHeight = currentDrag.initialHeight;

      if (resizeHandle === 'e') {
        newWidth = Math.max(30, currentDrag.initialWidth + dx * 2);
      } else if (resizeHandle === 'w') {
        newWidth = Math.max(30, currentDrag.initialWidth - dx * 2);
      } else if (resizeHandle === 'n') {
        newHeight = Math.max(30, currentDrag.initialHeight - dy);
      } else if (resizeHandle === 's') {
        newHeight = Math.max(30, currentDrag.initialHeight + dy);
      } else if (['se', 'sw', 'ne', 'nw'].includes(resizeHandle)) {
        const relX = Math.abs(dx * 2) / currentDrag.initialWidth;
        const relY = Math.abs(dy) / currentDrag.initialHeight;
        
        if (relX > relY) {
            const multiplier = (resizeHandle.includes('e') ? dx : -dx) * 2;
            newWidth = Math.max(30, currentDrag.initialWidth + multiplier);
            newHeight = newWidth / currentDrag.initialRatio;
        } else {
            const multiplier = (resizeHandle.includes('s') ? dy : -dy);
            newHeight = Math.max(30, currentDrag.initialHeight + multiplier);
            newWidth = newHeight * currentDrag.initialRatio;
        }
      }
      
      setPlacedItems(prev => prev.map(p => p.instanceId === currentDrag.id ? { 
        ...p, 
        item: { ...p.item, width: newWidth, height: newHeight } 
      } : p));
    }
  };

  const handleMouseUp = () => {
    setDraggingId(null);
    setResizingId(null);
    setResizeHandle(null);
    setRotatingId(null);
    dragRef.current = null;
  };

  const handleDirectionChange = (e: React.MouseEvent, instanceId: string, delta: number) => {
    e.stopPropagation();
    const ROTATE_ORDER = [1, 3, 2, 0]; // Front, Right, Back, Left
    setPlacedItems(prev => prev.map(p => {
      if (p.instanceId === instanceId) {
        const currentDir = p.direction !== undefined ? p.direction : 1;
        const currentIndex = ROTATE_ORDER.indexOf(currentDir);
        // If the current direction isn't in our array for some reason, fallback to Front
        const safeIndex = currentIndex === -1 ? 0 : currentIndex;
        const nextIndex = (safeIndex + delta + 4) % 4;
        return { ...p, direction: ROTATE_ORDER[nextIndex] };
      }
      return p;
    }));
  };

  const addItemToRoom = (item: any) => {
    setPlacedItems(prev => [...prev, {
      instanceId: `item-${Date.now()}-${Math.random()}`,
      item,
      x: 50,
      y: 75,
      direction: 1 // Default to front
    }]);
  };

  const addBubbleToRoom = () => {
    setPlacedItems(prev => [...prev, {
      instanceId: `bubble-${Date.now()}-${Math.random()}`,
      item: { id: 'custom_bubble', name: '말풍선', type: 'bubble', text: '여기에 입력하세요' },
      x: 50,
      y: 30
    }]);
  };

  const handleBubbleTextChange = (instanceId: string, newText: string) => {
    setPlacedItems(prev => prev.map(p => p.instanceId === instanceId ? { ...p, item: { ...p.item, text: newText } } : p));
  };

  const removeItem = (e: React.MouseEvent, instanceId: string) => {
    e.stopPropagation();
    setPlacedItems(prev => prev.filter(p => p.instanceId !== instanceId));
  };

  const [activeCategory, setActiveCategory] = useState('캐릭터');
  const [showSaveAction, setShowSaveAction] = useState(false);

  const handleSaveClick = () => {
    onSave({ placedItems });
    setShowSaveAction(true);
    setTimeout(() => setShowSaveAction(false), 1500);
  };

  return (
    <div className="flex flex-col h-full bg-white relative">
      {isCapturing && (
        <div className="absolute inset-0 bg-black/60 z-[200] flex flex-col items-center justify-center">
          <div className="text-[50px] animate-bounce mb-4">📸</div>
          <div className="text-white font-bold text-[14px] bg-[#ff6600] px-5 py-3 rounded-full shadow-lg border border-white/50">
            미니룸 사진을 인화 중입니다... 찰칵!
          </div>
        </div>
      )}
      <div className="bg-white p-4 border border-gray-200 rounded-sm shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <h3 className="text-[12px] font-bold text-[#2d8db7]">미니룸</h3>
            {isAdmin && <span className="text-[9px] text-red-500 font-bold border border-red-500 px-1 rounded-sm ml-1">관리자 특수모드</span>}
            {!canEdit && <span className="text-[10px] text-gray-400 font-normal ml-2">(미니룸은 주인만 꾸밀 수 있습니다)</span>}
          </div>
          {canEdit && (
            <div className="flex gap-2">
          <button 
            onClick={handleKakaoShare}
            className={`px-3 py-1 bg-[#f9e000] text-[#3a1d1d] text-[11px] font-bold border border-[#d4b900] hover:bg-[#ebd300] transition-colors flex items-center gap-1 ${isCapturing ? 'opacity-50 pointer-events-none' : ''}`}
          >
            카카오톡 전송
          </button>
          <button 
                onClick={handleSaveClick}
                className="bg-[#2d8db7] hover:bg-[#207297] text-white text-[10px] px-3 py-1 rounded-sm shadow-sm transition-colors"
              >
                저장하기
              </button>
            </div>
          )}
        </div>
        
        <div 
          ref={captureRef}
          className="w-full aspect-[16/9] border border-gray-300 rounded-sm relative overflow-hidden shadow-inner select-none bg-white"
          style={getFloorStyle(floor)}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onMouseDown={() => setSelectedInstanceId(null)}
        >
          {/* Floor & Walls */}
          <div className="absolute top-0 left-0 w-full h-full" style={{ backgroundColor: wallpaper.baseLeft, clipPath: 'polygon(0 0, 50% 0, 50% 50%, 0 90%)' }}></div>
          <div className="absolute top-0 left-0 w-full h-full" style={{ 
            background: wallpaper.pattern === 'stripe' ? `repeating-linear-gradient(to right, ${wallpaper.left}, ${wallpaper.left} 4px, ${wallpaper.stripeColor} 4px, ${wallpaper.stripeColor} 8px)` : wallpaper.left,
            clipPath: 'polygon(0 0, 50% 0, 50% 41%, 0 81%)' 
          }}></div>
          
          <div className="absolute top-0 left-0 w-full h-full" style={{ backgroundColor: wallpaper.baseRight, clipPath: 'polygon(50% 0, 100% 0, 100% 90%, 50% 50%)' }}></div>
          <div className="absolute top-0 left-0 w-full h-full" style={{ 
            background: wallpaper.pattern === 'stripe' ? `repeating-linear-gradient(to right, ${wallpaper.right}, ${wallpaper.right} 4px, ${wallpaper.stripeColor} 4px, ${wallpaper.stripeColor} 8px)` : wallpaper.right,
            clipPath: 'polygon(50% 0, 100% 0, 100% 81%, 50% 41%)' 
          }}></div>
          
          <div className="absolute top-0 left-1/2 w-[1px] h-[50%] opacity-20" style={{ backgroundColor: 'black' }}></div>

          {/* Save Action Overlay */}
          {showSaveAction && (
            <div className="absolute inset-0 z-[100] flex items-center justify-center pointer-events-none bg-black/10 transition-colors">
              <div className="bg-white/95 px-6 py-3 rounded-full shadow-lg border-2 border-[#2d8db7] flex items-center gap-2 animate-save-pop">
                <span className="text-[20px]">💾</span>
                <span className="text-[#2d8db7] font-bold text-[14px] drop-shadow-sm">미니룸이 저장되었습니다!</span>
              </div>
            </div>
          )}

          {/* Draggable Items */}
          {[...placedItems].sort((a, b) => a.y - b.y).map(el => {
            const isBubble = el.item.type === 'bubble';
            const isEditing = editingBubbleId === el.instanceId;
            const isSelected = selectedInstanceId === el.instanceId;

            return (
               <div
                 key={el.instanceId}
                 data-instance-id={el.instanceId}
                 className={`absolute flex flex-col items-center group ${isEditing ? 'z-50' : ''}`}
                 style={{ left: `${el.x}%`, top: `${el.y}%`, transform: 'translate(-50%, -100%)' }}
                 onMouseDown={(e) => {
                   if (!isEditing) handleMouseDown(e, el.instanceId, el.x, el.y);
                 }}
               >
                 <div style={{ transform: `rotate(${el.rotation || 0}deg)`, transformOrigin: 'center bottom', width: '100%', height: '100%' }} className="relative flex flex-col items-center justify-end">
                   {canEdit && isSelected && !isBubble && (
                      <>
                        <div className="absolute inset-0 border-2 border-[#2d8db7] pointer-events-none rounded-sm z-20" style={{ margin: '-4px' }}></div>
                        {['nw', 'ne', 'sw', 'se'].map(h => (
                          <div key={h} className={`absolute w-3 h-3 bg-white border-2 border-[#2d8db7] shadow-sm z-30 flex items-center justify-center hover:scale-125 transition-transform ${h === 'nw' ? '-top-2 -left-2 cursor-nwse-resize' : h === 'ne' ? '-top-2 -right-2 cursor-nesw-resize' : h === 'sw' ? '-bottom-2 -left-2 cursor-nesw-resize' : '-bottom-2 -right-2 cursor-nwse-resize'}`} onMouseDown={(e) => handleResizeMouseDown(e, el.instanceId, el.item.width, el.item.height, h)} />
                        ))}
                        {['n', 's', 'e', 'w'].map(h => (
                          <div key={h} className={`absolute bg-white border-2 border-[#2d8db7] shadow-sm z-30 flex items-center justify-center hover:scale-125 transition-transform ${h === 'n' ? '-top-2 left-1/2 -translate-x-1/2 w-4 h-2 cursor-ns-resize' : h === 's' ? '-bottom-2 left-1/2 -translate-x-1/2 w-4 h-2 cursor-ns-resize' : h === 'e' ? 'top-1/2 -right-2 -translate-y-1/2 w-2 h-4 cursor-ew-resize' : 'top-1/2 -left-2 -translate-y-1/2 w-2 h-4 cursor-ew-resize'}`} onMouseDown={(e) => handleResizeMouseDown(e, el.instanceId, el.item.width, el.item.height, h)} />
                        ))}
                        {/* Rotation Handle */}
                        <div 
                          className="absolute -top-10 left-1/2 -translate-x-1/2 w-6 h-6 bg-white border-2 border-[#2d8db7] rounded-full shadow-md z-30 flex items-center justify-center cursor-pointer hover:bg-gray-50 active:bg-gray-200 group"
                          onMouseDown={(e) => handleRotateMouseDown(e, el.instanceId, el.rotation || 0)}
                          title="드래그하여 회전"
                        >
                          <RotateCw size={12} className="text-[#2d8db7] group-hover:rotate-180 transition-transform duration-300" />
                        </div>

                        {/* Direction Arrows for MultiDir Characters */}
                        {el.item.isMultiDir && (
                          <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 flex gap-4 z-40" onMouseDown={e => e.stopPropagation()}>
                            <button 
                              onClick={(e) => handleDirectionChange(e, el.instanceId, -1)}
                              className="w-6 h-6 bg-white border border-gray-300 rounded-full flex items-center justify-center shadow-sm hover:bg-gray-100 cursor-pointer"
                            >
                              <ChevronLeft size={14} className="text-gray-700" />
                            </button>
                            <button 
                              onClick={(e) => handleDirectionChange(e, el.instanceId, 1)}
                              className="w-6 h-6 bg-white border border-gray-300 rounded-full flex items-center justify-center shadow-sm hover:bg-gray-100 cursor-pointer"
                            >
                              <ChevronRight size={14} className="text-gray-700" />
                            </button>
                          </div>
                        )}
                      </>
                   )}

                   {isBubble ? (
                      <div className={`relative bg-white border border-gray-300 text-[10px] px-3 py-1.5 rounded-sm shadow-sm min-w-[60px] ${canEdit ? 'cursor-pointer' : ''}`} onClick={(e) => { e.stopPropagation(); if (canEdit) setEditingBubbleId(el.instanceId); }}>
                        {isEditing ? (
                          <input autoFocus className="w-full text-center outline-none bg-blue-50" value={el.item.text} onChange={(e) => handleBubbleTextChange(el.instanceId, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && setEditingBubbleId(null)} onBlur={() => setEditingBubbleId(null)} />
                        ) : ( <div className="text-center font-bold text-gray-700">{el.item.text}</div> )}
                        <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-white border-b border-r border-gray-300 transform rotate-45"></div>
                      </div>
                    ) : el.item.isSprite ? (
                       isCapturing && canvasSnapshots[el.instanceId] ? (
                         <div style={{ width: el.item.width, height: el.item.height }} className="relative flex items-center justify-center z-10 pointer-events-none">
                           <img 
                             src={canvasSnapshots[el.instanceId]} 
                             style={{ width: '100%', height: '100%', objectFit: 'contain', imageRendering: 'pixelated' }}
                           />
                         </div>
                       ) : (
                         <div style={{ width: el.item.width, height: el.item.height }} className="relative flex items-center justify-center z-10 pointer-events-auto">
                            <AnimatedSpriteCharacter width={el.item.width} height={el.item.height} icon={el.item.icon} idleSequence={el.item.idleSequence} greetSequence={el.item.greetSequence} heartSequence={el.item.heartSequence} frames={el.item.frames} noBreathing={el.item.noBreathing} actionSequences={el.item.actionSequences} />
                         </div>
                       )
                    ) : el.item.isMultiDir ? (
                      <div 
                        style={{ 
                          width: el.item.width, 
                          height: el.item.height,
                          backgroundImage: `url(${el.item.icon.startsWith('/') ? window.location.origin + el.item.icon : el.item.icon})`,
                          backgroundSize: '400% 100%',
                          backgroundPosition: `${(el.direction || 0) * 33.3333}% 0%`,
                          imageRendering: 'pixelated',
                        }} 
                        className="relative pointer-events-auto z-10 cursor-pointer filter drop-shadow-[0_2px_2px_rgba(0,0,0,0.2)]"
                      />
                   ) : (
                      <div style={{ width: el.item.width, height: el.item.height }} className="relative flex items-center justify-center pointer-events-none z-10">
                        {el.item.emoji ? ( <span style={{ fontSize: `${el.item.height * 0.8}px` }} className="drop-shadow-md">{el.item.icon}</span> ) : ( <img src={el.item.icon.startsWith('/') ? window.location.origin + el.item.icon : el.item.icon} className={`w-full h-full object-bottom object-contain filter drop-shadow-[0_4px_3px_rgba(0,0,0,0.3)] ${el.item.icon === '/yb.gif' ? 'scale-[2.5] origin-bottom mix-blend-multiply !drop-shadow-none' : ''}`} style={{ imageRendering: 'pixelated' }} /> )}
                      </div>
                   )}
                   {canEdit && isSelected && <button className="absolute -top-3 -right-3 w-6 h-6 bg-red-500 text-white rounded-full text-[14px] font-bold flex items-center justify-center opacity-80 hover:opacity-100 z-30 shadow-md transition-opacity cursor-pointer" onClick={(e) => removeItem(e, el.instanceId)}>×</button>}
                 </div>
                 {!isBubble && (el.item.isSprite || el.item.isMultiDir) && <div className="absolute bottom-[6px] w-[50%] h-1.5 bg-black/25 rounded-[100%] blur-[1px] z-0 pointer-events-none origin-center"></div>}
               </div>
            );
          })}
        </div>
      </div>

      {canEdit && (
        <div className="bg-white border border-gray-200 rounded-sm shadow-sm overflow-hidden">
          <div className="flex border-b border-gray-200 bg-white items-center gap-1 p-2">
            {['벽지', '바닥', '캐릭터', '가구', '소품'].map(cat => (
              <button key={cat} onClick={() => setActiveCategory(cat)} className={`flex items-center justify-center gap-1.5 px-4 py-1.5 text-[11px] font-bold rounded-sm transition-colors ${activeCategory === cat ? 'bg-white border-[1.5px] border-black shadow-[1px_1px_0px_rgba(0,0,0,0.1)] text-[#1b527a]' : 'text-gray-500 hover:text-gray-700 bg-transparent border-[1.5px] border-transparent'}`}>
                {cat === '벽지' && <PaintBucket size={14} className={activeCategory === cat ? 'text-black' : 'text-gray-400'} />}
                {cat === '바닥' && <Grid3X3 size={14} className="text-gray-400" />}
                {cat === '캐릭터' && <User size={14} className="text-gray-400" />}
                {cat === '가구' && <Armchair size={14} className="text-gray-400" />}
                {cat === '소품' && <Box size={14} className="text-gray-400" />}
                <span>{cat}</span>
              </button>
            ))}
          </div>
          <div className={`p-4 grid gap-3 min-h-48 overflow-y-auto bg-[#f9f9f9] ${activeCategory === '바닥' ? 'grid-cols-7' : 'grid-cols-6'}`}>
            {activeCategory === '벽지' && WALLPAPERS.filter(wp => {
              const hasAccess = isAdmin || wp.id === 'w_default';
              return hasAccess && !deletedInventoryIds.includes(wp.id);
            }).map((wp) => (
               <div key={wp.id} onClick={() => setWallpaper(wp)} className="relative flex flex-col items-center gap-1 cursor-pointer group">
                 <button onClick={(e) => removeInventoryItem(e, wp.id)} className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full text-[12px] font-bold flex items-center justify-center opacity-70 hover:opacity-100 z-10 shadow-sm">×</button>
                 <div className={`w-14 h-14 bg-white border flex items-center justify-center rounded-sm shadow-sm overflow-hidden ${wallpaper?.id === wp.id ? 'border-[#2d8db7] ring-1 ring-[#2d8db7]' : 'border-gray-200 group-hover:border-[#2d8db7]'}`}>
                   <div className="w-10 h-10" style={{ background: wp.pattern === 'stripe' ? `repeating-linear-gradient(to right, ${wp.left}, ${wp.left} 4px, ${wp.stripeColor} 4px, ${wp.stripeColor} 8px)` : wp.left }}></div>
                 </div>
                 <span className={`text-[10px] font-bold ${wallpaper?.id === wp.id ? 'text-[#2d8db7]' : 'text-black group-hover:text-[#2d8db7]'}`}>{wp.name}</span>
               </div>
            ))}
            {activeCategory === '바닥' && FLOORS.filter(f => {
              const hasAccess = isAdmin || f.id === 'f_default';
              return hasAccess && !deletedInventoryIds.includes(f.id);
            }).map((f) => (
               <div key={f.id} onClick={() => setFloor(f)} className="relative flex flex-col items-center gap-1 cursor-pointer group">
                 <button onClick={(e) => removeInventoryItem(e, f.id)} className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full text-[12px] font-bold flex items-center justify-center opacity-70 hover:opacity-100 z-10 shadow-sm">×</button>
                 <div className={`w-14 h-14 bg-white border flex items-center justify-center rounded-sm shadow-sm overflow-hidden ${floor?.id === f.id ? 'border-[#2d8db7] ring-1 ring-[#2d8db7]' : 'border-gray-200 group-hover:border-[#2d8db7]'}`}>
                   <div className="w-10 h-10 border border-gray-200/50" style={getFloorStyle(f)}></div>
                 </div>
                 <span className={`text-[10px] font-bold ${floor?.id === f.id ? 'text-[#2d8db7]' : 'text-black group-hover:text-[#2d8db7]'}`}>{f.name}</span>
               </div>
            ))}
            {['캐릭터', '가구', '소품'].includes(activeCategory) && (() => {
              const mappedType = activeCategory === '캐릭터' ? 'character' : activeCategory === '가구' ? 'furniture' : 'prop';
              
              const staticItems = FURNITURE_ITEMS.filter(it => {
                const hasAccess = isAdmin || ['character_man', 'character_woman'].includes(it.id);
                return it.type === mappedType && hasAccess && !deletedInventoryIds.includes(it.id);
              });
              
              const customItems = customInventoryItems.filter(it => {
                const itemMappedType = it.category === 'minimi' ? 'character' : it.category === 'miniroom' ? 'furniture' : it.category === 'avatar' ? 'prop' : '';
                return itemMappedType === mappedType && !deletedInventoryIds.includes(it.id);
              }).map(it => ({
                id: it.id,
                name: it.name,
                type: mappedType,
                icon: it.imageUrl || '',
                width: 50,
                height: 70,
                isSprite: false,
                isMultiDir: false
              }));

              const displayItems = [...staticItems, ...customItems];

              return displayItems.length > 0 ? (
                displayItems.map((it) => {
                  const item = it as any;
                  return (
                   <div key={item.id} onClick={() => addItemToRoom(item)} className="relative flex flex-col items-center gap-1 cursor-pointer group">
                     <button onClick={(e) => removeInventoryItem(e, item.id)} className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full text-[12px] font-bold flex items-center justify-center opacity-70 hover:opacity-100 z-10 shadow-sm">×</button>
                     <div className="w-14 h-14 bg-white border border-gray-200 group-hover:border-[#2d8db7] rounded-sm shadow-sm flex items-center justify-center p-1 overflow-hidden transition-colors">
                       {item.thumbnail ? (
                         <img src={item.thumbnail} className="max-w-full max-h-full object-contain" />
                       ) : item.emoji ? (
                         <span style={{ fontSize: '24px' }}>{item.icon}</span>
                       ) : item.isSprite ? (
                         <StaticSpriteThumbnail 
                           icon={item.icon} 
                           frames={item.frames}
                           idleSequence={item.idleSequence}
                         />
                       ) : item.isMultiDir ? (
                         <div className="w-full h-full flex items-center justify-center p-1">
                           <div 
                             style={{ 
                               width: '28px', 
                               height: '100%',
                               backgroundImage: `url(${item.icon})`,
                               backgroundSize: '400% 100%',
                               backgroundPosition: '33.3333% 0%', 
                               backgroundRepeat: 'no-repeat',
                               imageRendering: 'pixelated',
                             }}
                           />
                         </div>
                       ) : (
                         <img src={item.icon} className="max-w-full max-h-full object-contain" /> 
                       )}
                     </div>
                     <span className="text-[10px] text-gray-700 font-bold group-hover:text-[#2d8db7]">{item.name}</span>
                   </div>
                  );
                })
              ) : (
                <div className="col-span-full flex flex-col items-center justify-center py-10 text-gray-400 gap-2">
                  <Box size={24} className="opacity-50" />
                  <div className="text-[11px] font-bold">보유 중인 아이템이 없습니다.</div>
                  <div className="text-[10px] text-gray-400">선물가게에서 도토리로 아이템을 구매해보세요!</div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

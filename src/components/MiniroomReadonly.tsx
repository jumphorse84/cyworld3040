import React from 'react';
import AnimatedSpriteCharacter from './AnimatedSpriteCharacter';

export const getFloorStyle = (fl: any) => {
  if (!fl) return {};
  if (fl.pattern === 'diamond') {
    return {
      backgroundColor: fl.color,
      backgroundImage: `linear-gradient(45deg, ${fl.diamondColor} 25%, transparent 25%, transparent 75%, ${fl.diamondColor} 75%, ${fl.diamondColor}), linear-gradient(45deg, ${fl.diamondColor} 25%, transparent 25%, transparent 75%, ${fl.diamondColor} 75%, ${fl.diamondColor})`,
      backgroundSize: '16px 16px',
      backgroundPosition: '0 0, 8px 8px'
    };
  } else if (fl.pattern === 'diamond_outline') {
     return {
      backgroundImage: `linear-gradient(135deg, ${fl.color} 25%, transparent 25%) -8px 0,
                    linear-gradient(225deg, ${fl.color} 25%, transparent 25%) -8px 0,
                    linear-gradient(315deg, ${fl.color} 25%, transparent 25%),
                    linear-gradient(45deg, ${fl.color} 25%, transparent 25%)`,
      backgroundColor: fl.diamondColor,
      backgroundSize: '16px 16px'
    };
  } else if (fl.pattern === 'wood') {
     return {
      backgroundColor: fl.color,
      backgroundImage: `repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(0,0,0,0.05) 10px, rgba(0,0,0,0.05) 20px)`
    };
  }
   else if (fl.pattern === 'dots') {
     return {
      backgroundColor: fl.color,
      backgroundImage: `radial-gradient(rgba(0,0,0,0.2) 1px, transparent 1px)`,
      backgroundSize: '4px 4px'
    };
  }
  return { backgroundColor: fl.color };
};

export default function MiniroomReadonly({ wallpaper, floor, placedItems }: any) {
  return (
    <div className="w-full aspect-[16/9] border border-gray-300 rounded-sm relative overflow-hidden shadow-inner select-none pointer-events-none" style={getFloorStyle(floor)}>
      {/* Left Baseboard */}
      <div className="absolute top-0 left-0 w-full h-full" style={{ backgroundColor: wallpaper?.baseLeft || '#e8e5d1', clipPath: 'polygon(0 0, 50% 0, 50% 50%, 0 90%)' }}></div>
      {/* Left Wall */}
      <div className="absolute top-0 left-0 w-full h-full" style={{ 
        background: wallpaper?.pattern === 'stripe' ? `repeating-linear-gradient(to right, ${wallpaper?.left}, ${wallpaper?.left} 4px, ${wallpaper?.stripeColor} 4px, ${wallpaper?.stripeColor} 8px)` : (wallpaper?.left || '#fcfaf2'),
        clipPath: 'polygon(0 0, 50% 0, 50% 41%, 0 81%)' 
      }}></div>
      
      {/* Right Baseboard */}
      <div className="absolute top-0 left-0 w-full h-full" style={{ backgroundColor: wallpaper?.baseRight || '#dfdbb9', clipPath: 'polygon(50% 0, 100% 0, 100% 90%, 50% 50%)' }}></div>
      {/* Right Wall */}
      <div className="absolute top-0 left-0 w-full h-full" style={{ 
        background: wallpaper?.pattern === 'stripe' ? `repeating-linear-gradient(to right, ${wallpaper?.right}, ${wallpaper?.right} 4px, ${wallpaper?.stripeColor} 4px, ${wallpaper?.stripeColor} 8px)` : (wallpaper?.right || '#f5f3e9'),
        clipPath: 'polygon(50% 0, 100% 0, 100% 81%, 50% 41%)' 
      }}></div>
      
      {/* Corner Vertical Line */}
      <div className="absolute top-0 left-1/2 w-[1px] h-[50%] opacity-20" style={{ backgroundColor: 'black' }}></div>

      {/* Items */}
      {[...(placedItems || [])].sort((a: any, b: any) => a.y - b.y).map((el: any) => {
        const isBubble = el.item.type === 'bubble';
        return (
           <div
             key={el.id || el.instanceId}
             className="absolute flex flex-col items-center group pointer-events-none"
             style={{ left: `${el.x}%`, top: `${el.y}%`, transform: 'translate(-50%, -100%)' }}
           >
             <div style={{ transform: `rotate(${el.rotation || 0}deg)`, transformOrigin: 'center bottom', width: '100%', height: '100%' }} className="relative flex flex-col items-center justify-end">
               {isBubble ? (
                  <div className="relative bg-white border border-gray-300 text-[10px] px-3 py-1.5 rounded-sm shadow-sm min-w-[60px]">
                    <div className="text-center font-bold text-gray-700">{el.item.text}</div>
                    <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-white border-b border-r border-gray-300 transform rotate-45"></div>
                  </div>
               ) : el.item.isSprite ? (
                  <div style={{ width: el.item.width, height: el.item.height }} className={`relative flex items-center justify-center z-10 pointer-events-none`}>
                     <AnimatedSpriteCharacter 
                       width={el.item.width} 
                       height={el.item.height} 
                       icon={el.item.icon} 
                       idleSequence={el.item.idleSequence}
                       greetSequence={el.item.greetSequence}
                       heartSequence={el.item.heartSequence}
                       frames={el.item.frames}
                       noBreathing={el.item.noBreathing}
                       actionSequences={el.item.actionSequences}
                      />
                  </div>
               ) : el.item.isMultiDir ? (
                <div 
                  style={{ 
                    width: el.item.width, 
                    height: el.item.height,
                    backgroundImage: `url(${el.item.icon})`,
                    backgroundSize: '400% 100%',
                    backgroundPosition: `${(el.direction || 0) * 33.3333}% 0%`,
                    imageRendering: 'pixelated',
                  }} 
                  className="relative pointer-events-none z-10 filter drop-shadow-[0_2px_2px_rgba(0,0,0,0.2)]"
                />
             ) : (
                  <div style={{ width: el.item.width, height: el.item.height }} className="relative flex items-center justify-center pointer-events-none z-10">
                    {el.item.emoji ? (
                      <span style={{ fontSize: `${el.item.height * 0.8}px` }} className="drop-shadow-md">{el.item.icon}</span>
                    ) : (
                      <img 
                        src={el.item.icon} 
                        className={`w-full h-full object-bottom object-contain filter drop-shadow-[0_4px_3px_rgba(0,0,0,0.3)] ${el.item.icon === '/yb.gif' ? 'scale-[2.5] origin-bottom mix-blend-multiply !drop-shadow-none' : ''}`} 
                        style={{ imageRendering: 'pixelated' }} 
                      />
                    )}
                  </div>
               )}
             </div>
             {!isBubble && (el.item.isSprite || el.item.isMultiDir) && <div className="absolute bottom-[6px] w-[50%] h-1.5 bg-black/25 rounded-[100%] blur-[1px] z-0 pointer-events-none origin-center"></div>}
           </div>
        );
      })}
    </div>
  );
}

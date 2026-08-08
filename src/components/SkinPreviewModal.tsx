import React from 'react';
import { X } from 'lucide-react';

interface SkinPreviewModalProps {
  skin: any;
  onClose: () => void;
}

export default function SkinPreviewModal({ skin, onClose }: SkinPreviewModalProps) {
  if (!skin) return null;

  const getBgStyle = () => {
    const baseStyle = { backgroundImage: `url(${skin.imageUrl})` };
    switch (skin.style) {
      case 'cy-frame':
        return { ...baseStyle, backgroundSize: 'cover', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' };
      case 'cy-bottom-art':
        return { 
          backgroundColor: skin.bgColor,
          backgroundImage: `linear-gradient(to bottom, ${skin.bgColor} 0%, ${skin.bgColor}00 70%), url(${skin.imageUrl})`,
          backgroundPosition: 'center top, center bottom', 
          backgroundRepeat: 'no-repeat, no-repeat', 
          backgroundSize: '100% 100%, cover' 
        };
      case 'cy-pattern':
        return { ...baseStyle, backgroundSize: '250px', backgroundRepeat: 'repeat' };
      default:
        return { ...baseStyle, backgroundSize: 'cover', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' };
    }
  };

  return (
    <div className="fixed inset-0 z-[300] bg-black flex flex-col animate-in fade-in duration-300">
      <div className="flex justify-between items-center px-6 py-4 bg-gray-900 text-white z-10 shadow-md">
        <div className="font-bold flex items-center gap-2">
          <span className="text-orange-400">🔍 스킨 미리보기 모드</span>
          <span className="text-sm font-normal text-gray-300">- {skin.name}</span>
        </div>
        <button 
          onClick={onClose}
          className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded font-bold text-sm transition-colors flex items-center gap-2"
        >
          <X size={16} /> 닫기
        </button>
      </div>
      
      <div className="flex-1 relative overflow-hidden bg-white">
        <div 
          className="w-full h-full flex items-center justify-center font-['Dotum', '돋움', sans-serif] p-4 select-none relative"
          style={getBgStyle()}
        >
          {/* 오버레이 */}
          {skin.style === 'cover' && (
            <div className="absolute inset-0 bg-white/20 backdrop-blur-[2px] z-0"></div>
          )}

          {/* 우측 하단 장식 */}
          {(skin.style === 'cy-frame' || skin.style === 'cy-pattern') && (
            <div className="absolute right-[5%] bottom-[5%] z-0 pointer-events-none drop-shadow-2xl">
              <div className="relative animate-bounce">
                <div className="absolute -top-14 -left-12 bg-white px-4 py-2 rounded-2xl border-2 shadow-md whitespace-nowrap text-sm font-bold text-gray-700 after:content-[''] after:absolute after:-bottom-3 after:right-8 after:border-t-[12px] after:border-t-white after:border-l-[12px] after:border-l-transparent" style={{borderColor: skin.bgColor}}>
                  놀러와주셔서 감사합니다~♡
                </div>
                <div className="text-[120px] filter drop-shadow-lg">{skin.icon}</div>
              </div>
            </div>
          )}

          {/* 미니홈피 더미 프레임 */}
          <div 
            className="relative p-[10px] rounded-[15px] shadow-2xl border flex max-w-[850px] w-full h-[680px] z-10 backdrop-blur-sm"
            style={{ 
              backgroundColor: skin.bgColor,
              borderColor: 'rgba(255,255,255,0.8)'
            }}
          >
            <div className="flex-1 bg-[#f0f0f0] rounded-[10px] border border-[#5a8ba8] flex p-4 relative shadow-inner">
              <div className="absolute left-[236px] top-1/2 -translate-y-1/2 flex flex-col gap-16 z-20">
                {[1, 2].map((i) => (
                  <div key={i} className="flex flex-col gap-2">
                    <div className="w-10 h-3 bg-gradient-to-b from-gray-300 via-gray-100 to-gray-400 rounded-full border border-gray-400 shadow-sm -ml-5"></div>
                    <div className="w-10 h-3 bg-gradient-to-b from-gray-300 via-gray-100 to-gray-400 rounded-full border border-gray-400 shadow-sm -ml-5"></div>
                  </div>
                ))}
              </div>
              <div className="w-[220px] bg-white border border-gray-300 rounded-sm shadow-sm h-full flex items-center justify-center text-gray-400 mr-4">
                좌측 프로필 영역
              </div>
              <div className="flex-1 bg-white border border-gray-300 rounded-sm shadow-sm h-full flex flex-col items-center justify-center text-gray-400">
                우측 메인 영역
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

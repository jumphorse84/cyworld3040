import React from 'react';
import { X, Trash2 } from 'lucide-react';

export default function HistoryModal({ isOpen, onClose, history, isAdmin, onDelete }: any) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] font-['Dotum'] pb-12">
      <div className="w-[320px] bg-[#f0f0f0] border border-gray-400 shadow-xl flex flex-col">
        {/* Title Bar */}
        <div className="bg-gradient-to-r from-[#3eb3c7] to-[#2d8db7] px-2 py-1.5 flex items-center gap-1.5 border-b border-gray-400">
           <div className="w-2.5 h-2.5 bg-white/40 flex items-center justify-center">
             <div className="w-1 h-1 bg-white"></div>
           </div>
           <span className="text-white text-[11px] font-bold">자기소개 히스토리</span>
        </div>

        {/* Content */}
        <div className="p-4 py-6 bg-white flex-1 min-h-[350px] max-h-[500px] overflow-y-auto custom-scrollbar">
          <div className="space-y-8">
            {history.length === 0 ? (
              <div className="text-center py-10 text-gray-400 text-[11px]">저장된 히스토리가 없습니다.</div>
            ) : (
              history.map((item: any) => (
                <div key={item.id} className="space-y-3 border-b border-dashed border-gray-100 pb-6 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-[#3eb3c7] text-[11px] font-bold">
                        {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString('ko-KR').replace(/\. /g, '.').replace(/\.$/, '') : '2024.04.20'}
                      </span>
                      {item.mood && (
                        <div className="flex items-center gap-1 text-[10px] text-gray-500">
                          <span>{item.mood.emoji}</span>
                          <span>{item.mood.text}</span>
                        </div>
                      )}
                    </div>
                    {isAdmin && (
                      <button 
                        onClick={() => onDelete(item.id)}
                        className="bg-gray-400 px-1 py-0.5 text-[9px] text-white font-bold rounded-sm hover:bg-red-400 flex items-center justify-center min-w-[32px]"
                      >
                        삭제
                      </button>
                    )}
                  </div>

                  {item.image && (
                    <div className="w-full border border-gray-200 rounded-sm overflow-hidden bg-gray-50">
                      <img src={item.image} alt="History" className="w-full h-auto object-contain max-h-[200px]" referrerPolicy="no-referrer" />
                    </div>
                  )}

                  <div className="text-[11px] text-gray-800 leading-[1.6] whitespace-pre-wrap pl-1 font-['Dotum']">
                    {item.content}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#f0f0f0] border-t border-gray-300 flex justify-center">
          <button 
            onClick={onClose}
            className="bg-white border border-gray-400 px-6 py-1.5 text-[11px] text-gray-700 hover:bg-gray-100 shadow-sm active:shadow-inner"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Home, Lock } from 'lucide-react';

export default function GuestbookView({ entries, onAdd }: any) {
  const [content, setContent] = useState('');

  return (
    <div className="space-y-4">
      {/* 작성 박스 */}
      <div className="bg-[#f9f9f9] p-4 border border-gray-300 rounded-sm shadow-sm">
        <div className="flex gap-3">
          <div className="w-16 h-16 bg-white border border-gray-200 shrink-0 flex items-center justify-center overflow-hidden">
             <img src="https://api.dicebear.com/7.x/pixel-art/svg?seed=Guest" alt="Guest" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          </div>
          <textarea 
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="일촌들과 따뜻한 한마디를 나누어 보세요!" 
            className="flex-1 h-16 text-[11px] p-2 border border-gray-200 outline-none focus:border-[#2d8db7] resize-none bg-white"
          />
        </div>
        <div className="flex justify-end mt-2">
          <button 
            onClick={() => { onAdd(content); setContent(''); }}
            className="bg-[#2d8db7] text-white text-[11px] px-6 py-1 rounded-sm hover:bg-[#25799e] shadow-sm font-bold"
          >
            확인
          </button>
        </div>
      </div>

      {/* 목록 */}
      <div className="space-y-4">
        {entries.length === 0 ? (
          <div className="text-center py-10 text-gray-400 text-[11px]">첫 방명록을 남겨주세요!</div>
        ) : (
          entries.map((entry: any, i: number) => (
            <div key={entry.id || i} className="bg-white border-t-2 border-b border-gray-200 overflow-hidden font-['Dotum']">
              {/* 방명록 헤더 */}
              <div className="bg-[#f2f2f2] px-3 py-1.5 flex justify-between items-center border-b border-gray-200">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-gray-600 font-tahoma font-bold">NO.{entries.length - i}</span>
                  <span className="text-[12px] font-bold text-gray-800 ml-1">{entry.author}</span>
                  <Home size={12} className="text-[#f4a42c] cursor-pointer" fill="#f4a42c" />
                  <span className="text-[10px] text-gray-500 font-tahoma ml-2">
                    ({entry.createdAt?.toDate ? entry.createdAt.toDate().toLocaleString('ko-KR', {year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'}).replace(/\./g, '.').replace(' ', '').replace('시 ', ':') : '2015.03.15 18:30'})
                  </span>
                </div>
                <div className="flex items-center text-[11px] text-gray-500">
                  <span className="cursor-pointer hover:underline">비밀로 하기</span>
                  <span className="px-1.5 text-gray-300">|</span>
                  <span className="cursor-pointer hover:underline">삭제</span>
                  <span className="px-1.5 text-gray-300">|</span>
                  <span className="cursor-pointer hover:underline">신고</span>
                </div>
              </div>

              {/* 방명록 내용 */}
              <div className="p-4 flex gap-6 min-h-[140px]">
                <div className="w-[120px] h-[120px] shrink-0 mx-2">
                  <img 
                    src={entry.authorImage || `https://api.dicebear.com/7.x/pixel-art/svg?seed=${entry.author}&backgroundColor=transparent`} 
                    alt="Avatar" 
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="flex-1 mt-2">
                  {entry.isSecret ? (
                    <>
                       <div className="flex items-center gap-1 text-[11px] font-bold text-[#b8860b] mb-2">
                         <Lock size={12} className="text-[#b8860b]" /> 
                         비밀이야 <span className="text-[#8eb038] font-normal">(이 글은 홈주인과 작성자만 볼 수 있어요)</span>
                       </div>
                       <div className="text-[12px] text-gray-700 leading-relaxed font-['Dotum']">
                         {entry.content}
                       </div>
                    </>
                  ) : (
                    <div className="text-[12px] text-gray-700 leading-[1.8] font-['Dotum'] whitespace-pre-wrap">
                      {entry.content}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

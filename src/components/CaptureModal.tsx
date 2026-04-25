import React, { useState, useEffect, useRef } from 'react';
import { Download } from 'lucide-react';
import * as htmlToImage from 'html-to-image';
import { addDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getColRef } from '../lib/dbUtils';
import MiniroomReadonly from './MiniroomReadonly';

export default function CaptureModal({ ownerId, isOpen, onClose, wallpaper, floor, placedItems, user, onSuccess }: any) {
  const [content, setContent] = useState('');
  const [dataUrl, setDataUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && previewRef.current) {
      setTimeout(() => {
        htmlToImage.toPng(previewRef.current!)
          .then((dataUrl) => {
            setDataUrl(dataUrl);
          })
          .catch((error) => {
            console.error('oops, something went wrong!', error);
          });
      }, 500);
    } else if (!isOpen) {
      setContent('');
      setDataUrl('');
      setErrorMsg('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleShare = async () => {
    setErrorMsg('');
    if (!user) {
      setErrorMsg("로그인이 필요합니다.");
      return;
    }
    if (!content.trim()) {
      setErrorMsg("내용을 입력해주세요.");
      return;
    }
    
    setIsUploading(true);
    try {
      let safeSnapshot = {};
      try {
        safeSnapshot = JSON.parse(JSON.stringify({ wallpaper, floor, placedItems }));
      } catch (err) {
        console.error("JSON Error:", err);
      }
      
      await addDoc(getColRef(db, ownerId, 'diary'), {
        userId: user.uid,
        userEmail: user.email || '익명사용자',
        content,
        date: new Date().toLocaleDateString('ko-KR').replace(/\. /g, '.').replace(/\.$/, ''),
        roomSnapshot: safeSnapshot,
        createdAt: Timestamp.now(),
        likes: [],
        comments: []
      });
      setIsUploading(false);
      onSuccess();
    } catch (e: any) {
      console.error(e);
      setIsUploading(false);
      setErrorMsg('오류: ' + (e.message || String(e)));
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4 font-['Dotum']">
      <div className="bg-white rounded-md shadow-xl w-full max-w-[500px] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-black text-white px-4 py-2 flex justify-between items-center text-[12px] font-bold">
          <span>미니룸 캡쳐 완료!</span>
          <button onClick={onClose} className="hover:text-gray-300"><span className="text-white">✕</span></button>
        </div>
        {/* Body */}
        <div className="p-4 space-y-4">
          <div className="relative border border-[#d1d1d1] p-2 bg-white rounded-sm shadow-sm" ref={previewRef}>
            <MiniroomReadonly wallpaper={wallpaper} floor={floor} placedItems={placedItems} />
            {dataUrl && (
              <a href={dataUrl} download="miniroom.png" className="absolute top-4 right-4 w-10 h-10 bg-black/60 text-white flex items-center justify-center rounded-full hover:bg-black transition-colors" title="다운로드">
                <Download size={20} />
              </a>
            )}
          </div>
          <div className="space-y-1">
            <label className="text-[12px] text-gray-700 font-bold block mb-2 px-1">게시글 작성</label>
            <textarea 
              className="w-full border border-[#d1d1d1] rounded-sm p-3 text-[12px] min-h-[120px] outline-none focus:border-[#2d8db7] resize-none overflow-y-auto"
              placeholder="새로운 소식이 있나요?"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={300}
            ></textarea>
            <div className="text-right text-[10px] text-gray-400 font-tahoma">{content.length}/300</div>
          </div>
          {errorMsg && <div className="text-red-500 font-bold text-center text-[11px] mt-2 mb-2 break-words whitespace-pre-wrap">{errorMsg}</div>}
          <button 
            className={`w-full bg-black text-white font-bold py-3 text-[12px] rounded-sm transition-colors ${isUploading ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-800'}`}
            onClick={handleShare}
            disabled={isUploading}
          >
            {isUploading ? '처리 중...' : '게시판에 공유하기'}
          </button>
        </div>
      </div>
    </div>
  );
}

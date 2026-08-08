import React, { useState } from 'react';
import { db } from '../lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

interface MessageSendModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  receiver: {
    userId: string;
    displayName: string;
  };
}

export default function MessageSendModal({ isOpen, onClose, currentUser, receiver }: MessageSendModalProps) {
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);

  if (!isOpen) return null;

  const handleSend = async () => {
    if (!content.trim()) return;
    if (!currentUser) { alert('로그인이 필요합니다.'); return; }
    setSending(true);
    try {
      await addDoc(collection(db, 'messages'), {
        senderId: currentUser.uid,
        senderName: currentUser.displayName || currentUser.email?.split('@')[0] || '익명',
        receiverId: receiver.userId,
        receiverName: receiver.displayName,
        content: content.trim(),
        isRead: false,
        isArchived: false,
        isDeletedBySender: false,
        isDeletedByReceiver: false,
        createdAt: serverTimestamp(),
      });
      alert(`${receiver.displayName}님께 쪽지를 보냈습니다.`);
      setContent('');
      onClose();
    } catch (e: any) {
      console.error(e);
      if (e.code === 'permission-denied') {
        alert('쪽지 보내기 권한이 없습니다. (일촌 승인 후 이용 가능)');
      } else {
        alert('쪽지 전송 중 오류가 발생했습니다.');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center" onClick={onClose}>
      <div className="fixed inset-0 bg-black/20" />
      <div
        className="relative bg-[#f0f4f8] w-[420px] shadow-[4px_4px_10px_rgba(0,0,0,0.3)] border border-gray-500 font-['Dotum']"
        onClick={(e) => e.stopPropagation()}
        style={{ backgroundImage: 'linear-gradient(180deg, #f8f4ee 0%, #ece8df 100%)' }}
      >
        {/* 제목 바 */}
        <div className="bg-gradient-to-b from-[#a8c0d6] to-[#7ca0bc] border-b border-[#6a8faa] px-3 py-1.5 flex justify-between items-center">
          <span className="font-bold text-white text-[12px] tracking-tight drop-shadow">다정한 쪽지</span>
          <button onClick={onClose} className="text-white font-bold text-lg leading-none hover:text-red-200">×</button>
        </div>

        {/* 헤더 장식 영역 */}
        <div className="flex justify-between items-start px-5 pt-4 pb-2">
          <div
            className="font-black text-[22px] leading-none"
            style={{
              fontFamily: "'궁서', 'Gungsuh', serif",
              color: '#8b4513',
              textShadow: '1px 1px 0 rgba(255,255,255,0.6)',
            }}
          >
            다정한쪽지
          </div>
          <div className="text-[28px] select-none">💌</div>
        </div>

        {/* 보내는 사람 */}
        <div className="px-5 pb-2 text-[11px] text-gray-600 border-b border-dotted border-gray-400 mx-4 mb-1">
          <span className="font-bold text-gray-700">받는이 : </span>
          <span className="text-[#1a5b7a] font-bold">{receiver.displayName}</span>님께
        </div>

        {/* 본문 입력 */}
        <div className="px-4 py-3">
          <textarea
            className="w-full h-[120px] border border-gray-400 bg-white p-2.5 text-[12px] text-[#333] resize-none outline-none focus:border-[#7ca0bc] font-['Dotum'] leading-relaxed"
            placeholder={`${receiver.displayName}님께 보낼 내용을 입력하세요...`}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={500}
          />
          <div className="text-right text-[10px] text-gray-400 mt-0.5">{content.length}/500</div>
        </div>

        {/* 버튼 영역 */}
        <div className="flex justify-center gap-2 pb-4 px-4">
          <button
            onClick={handleSend}
            disabled={sending || !content.trim()}
            className="flex items-center gap-1 px-4 py-1.5 bg-gradient-to-b from-[#f5f5f5] to-[#ddd] border border-gray-400 text-[11px] font-bold text-gray-700 hover:from-[#fff] hover:to-[#e8e8e8] active:from-[#ddd] disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            <span>📨</span> {sending ? '전송 중...' : '쪽지 보내기'}
          </button>
          <button
            onClick={onClose}
            className="flex items-center gap-1 px-4 py-1.5 bg-gradient-to-b from-[#f5f5f5] to-[#ddd] border border-gray-400 text-[11px] font-bold text-gray-700 hover:from-[#fff] hover:to-[#e8e8e8] active:from-[#ddd] shadow-sm"
          >
            <span>✕</span> 취소
          </button>
        </div>
      </div>
    </div>
  );
}

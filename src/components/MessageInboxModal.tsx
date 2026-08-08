import React, { useState } from 'react';
import { db } from '../lib/firebase';
import { updateDoc, doc } from 'firebase/firestore';

interface Message {
  id: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  receiverName: string;
  content: string;
  isRead: boolean;
  isArchived: boolean;
  isDeletedBySender?: boolean;
  isDeletedByReceiver?: boolean;
  createdAt?: any;
}

interface MessageInboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  messages: Message[];
  onReply?: (receiver: { userId: string; displayName: string }) => void;
}

export default function MessageInboxModal({ isOpen, onClose, currentUser, messages, onReply }: MessageInboxModalProps) {
  const [selectedMsg, setSelectedMsg] = useState<Message | null>(null);
  const [tab, setTab] = useState<'received' | 'sent'>('received');

  if (!isOpen) return null;

  const received = messages.filter(m => m.receiverId === currentUser?.uid && !m.isDeletedByReceiver);
  const sent = messages.filter(m => m.senderId === currentUser?.uid && !m.isDeletedBySender);
  const listToShow = tab === 'received' ? received : sent;

  const handleOpen = async (msg: Message) => {
    setSelectedMsg(msg);
    // 읽음 처리
    if (!msg.isRead && msg.receiverId === currentUser?.uid) {
      try {
        await updateDoc(doc(db, 'messages', msg.id), { isRead: true });
      } catch (e) { console.error(e); }
    }
  };

  const handleArchive = async (msg: Message) => {
    try {
      await updateDoc(doc(db, 'messages', msg.id), { isArchived: true });
      setSelectedMsg(null);
    } catch (e) { alert('보관 처리 중 오류가 발생했습니다.'); }
  };

  const handleDelete = async (msg: Message) => {
    if (!window.confirm('쪽지를 삭제하시겠습니까?')) return;
    const isReceiver = msg.receiverId === currentUser?.uid;
    try {
      await updateDoc(doc(db, 'messages', msg.id), {
        ...(isReceiver ? { isDeletedByReceiver: true } : { isDeletedBySender: true }),
      });
      setSelectedMsg(null);
    } catch (e) { alert('삭제 중 오류가 발생했습니다.'); }
  };

  const formatDate = (ts: any) => {
    if (!ts) return '';
    const d = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
    return d.toLocaleString('ko-KR', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center" onClick={onClose}>
      <div className="fixed inset-0 bg-black/25" />
      <div
        className="relative bg-white w-[480px] max-h-[85vh] shadow-[4px_4px_12px_rgba(0,0,0,0.35)] border border-gray-500 font-['Dotum'] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 제목 바 */}
        <div className="bg-gradient-to-b from-[#a8c0d6] to-[#7ca0bc] border-b border-[#6a8faa] px-3 py-1.5 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-black text-white text-[13px] drop-shadow" style={{ fontFamily: "'궁서','Gungsuh',serif" }}>다정한쪽지</span>
            <span className="text-white/70 text-[11px]">쪽지함</span>
          </div>
          <button onClick={onClose} className="text-white font-bold text-lg leading-none hover:text-red-200">×</button>
        </div>

        {/* 탭 */}
        <div className="flex border-b border-gray-300 shrink-0">
          <button
            onClick={() => { setTab('received'); setSelectedMsg(null); }}
            className={`flex-1 py-1.5 text-[11px] font-bold border-r border-gray-300 ${tab === 'received' ? 'bg-white text-[#1a5b7a]' : 'bg-[#f0f0f0] text-gray-500 hover:bg-gray-100'}`}
          >
            받은 쪽지함 {received.filter(m => !m.isRead).length > 0 && (
              <span className="ml-1 bg-[#ff6600] text-white text-[9px] px-1 rounded-full">
                {received.filter(m => !m.isRead).length}
              </span>
            )}
          </button>
          <button
            onClick={() => { setTab('sent'); setSelectedMsg(null); }}
            className={`flex-1 py-1.5 text-[11px] font-bold ${tab === 'sent' ? 'bg-white text-[#1a5b7a]' : 'bg-[#f0f0f0] text-gray-500 hover:bg-gray-100'}`}
          >
            보낸 쪽지함
          </button>
        </div>

        {/* 목록 / 상세 */}
        <div className="flex-1 overflow-y-auto">
          {!selectedMsg ? (
            /* 목록 */
            <div>
              {listToShow.length === 0 ? (
                <div className="py-12 text-center text-[12px] text-gray-400">
                  {tab === 'received' ? '받은 쪽지가 없습니다.' : '보낸 쪽지가 없습니다.'}
                </div>
              ) : listToShow.map((msg) => (
                <div
                  key={msg.id}
                  onClick={() => handleOpen(msg)}
                  className={`flex items-start gap-2 px-3 py-2.5 border-b border-gray-200 cursor-pointer hover:bg-[#f5f9ff] ${!msg.isRead && tab === 'received' ? 'bg-[#fffbf0]' : ''}`}
                >
                  <div className="mt-0.5 shrink-0">
                    {!msg.isRead && tab === 'received' ? (
                      <span className="text-[10px] bg-[#ff6600] text-white px-1 py-0.5 rounded-sm font-bold">N</span>
                    ) : (
                      <span className="text-[14px]">✉️</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline">
                      <span className={`text-[11px] font-bold truncate ${!msg.isRead && tab === 'received' ? 'text-[#1a5b7a]' : 'text-gray-700'}`}>
                        {tab === 'received' ? `${msg.senderName}님` : `→ ${msg.receiverName}님`}
                      </span>
                      <span className="text-[10px] text-gray-400 shrink-0 ml-2">{formatDate(msg.createdAt)}</span>
                    </div>
                    <div className="text-[11px] text-gray-500 truncate mt-0.5">{msg.content}</div>
                    {msg.isArchived && <span className="text-[9px] text-[#7ca0bc] font-bold">[보관됨]</span>}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* 상세 보기 */
            <div className="flex flex-col h-full">
              {/* 헤더 장식 */}
              <div className="flex justify-between items-start px-5 pt-4 pb-2">
                <div
                  className="font-black text-[20px] leading-none"
                  style={{ fontFamily: "'궁서','Gungsuh',serif", color: '#8b4513', textShadow: '1px 1px 0 rgba(255,255,255,0.6)' }}
                >
                  다정한쪽지
                </div>
                <div className="text-[24px] select-none">💌</div>
              </div>

              {/* 발신자 정보 */}
              <div className="px-5 pb-2 text-[11px] text-gray-600 border-b border-dotted border-gray-400 mx-4 mb-2">
                <span className="font-bold text-gray-700">보낸이 : </span>
                <span className="text-[#1a5b7a] font-bold">{selectedMsg.senderName}</span>
                <span className="text-gray-400 ml-2">{formatDate(selectedMsg.createdAt)}</span>
              </div>

              {/* 본문 */}
              <div className="flex-1 mx-4 mb-3">
                <div className="border border-gray-300 bg-white p-3 text-[12px] text-[#333] leading-relaxed min-h-[120px] whitespace-pre-wrap font-['Dotum']">
                  {selectedMsg.content}
                </div>
                <div className="text-right text-[10px] text-gray-400 mt-1 pr-1">
                  ▶ 수신여부 ▶ 신고하기
                </div>
              </div>

              {/* 버튼들 */}
              <div className="flex justify-center gap-2 pb-4 px-4 flex-wrap">
                <button
                  onClick={() => setSelectedMsg(null)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-gradient-to-b from-[#f5f5f5] to-[#ddd] border border-gray-400 text-[11px] font-bold text-gray-700 hover:from-white shadow-sm"
                >
                  📋 목록
                </button>
                {tab === 'received' && onReply && (
                  <button
                    onClick={() => {
                      onReply({ userId: selectedMsg.senderId, displayName: selectedMsg.senderName });
                      onClose();
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 bg-gradient-to-b from-[#f5f5f5] to-[#ddd] border border-gray-400 text-[11px] font-bold text-gray-700 hover:from-white shadow-sm"
                  >
                    📨 답장쓰기
                  </button>
                )}
                <button
                  onClick={() => handleArchive(selectedMsg)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-gradient-to-b from-[#f5f5f5] to-[#ddd] border border-gray-400 text-[11px] font-bold text-gray-700 hover:from-white shadow-sm"
                >
                  📁 보관
                </button>
                <button
                  onClick={() => handleDelete(selectedMsg)}
                  className="flex items-center gap-1 px-3 py-1.5 bg-gradient-to-b from-[#f5f5f5] to-[#ddd] border border-gray-400 text-[11px] font-bold text-red-600 hover:from-white shadow-sm"
                >
                  🗑 삭제
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

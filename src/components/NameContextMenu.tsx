import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MessageSendModal from './MessageSendModal';

interface NameContextMenuProps {
  userId?: string;
  displayName: string;
  currentUser?: any;
  pageOwnerId?: string;
  ilchonStatus?: string | null;
  onIlchonRequest?: (targetUser: any) => void;
  className?: string;
}

export default function NameContextMenu({
  userId,
  displayName,
  currentUser,
  pageOwnerId,
  ilchonStatus,
  onIlchonRequest,
  className = '',
}: NameContextMenuProps) {
  const [open, setOpen] = useState(false);
  const [isMsgOpen, setIsMsgOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const isSelf = currentUser && userId && (
    currentUser.uid === userId ||
    (currentUser.uid === pageOwnerId && userId === pageOwnerId)
  );

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const handleNameClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSelf) {
      if (userId) navigate(`/minihompi/${userId}`);
      return;
    }
    setOpen((v) => !v);
  };

  const showIlchonBtn = currentUser && !isSelf && ilchonStatus !== 'accepted';

  return (
    <span ref={menuRef} className={`relative inline-block ${className}`}>
      <span
        onClick={handleNameClick}
        className="cursor-pointer hover:underline text-inherit"
        title={isSelf ? '내 미니홈피' : `${displayName}님의 메뉴`}
      >
        {displayName}
      </span>

      {open && (
        <div
          className="absolute z-[9999] top-full left-0 mt-0.5 min-w-[130px] bg-white border border-gray-400 text-[11px] font-['Dotum']"
          style={{ boxShadow: '2px 2px 6px rgba(0,0,0,0.18)' }}
        >
          {userId && (
            <button
              onClick={() => { setOpen(false); navigate(`/minihompi/${userId}`); }}
              className="w-full text-left px-3 py-[5px] hover:bg-[#ff6600] hover:text-white flex items-center gap-1.5 border-b border-gray-100"
            >
              <span>🌊</span> 미니홈피 가기
            </button>
          )}
          {showIlchonBtn && (
            <button
              onClick={() => { setOpen(false); onIlchonRequest?.({ uid: userId, displayName }); }}
              disabled={ilchonStatus === 'pending'}
              className={`w-full text-left px-3 py-[5px] flex items-center gap-1.5 border-b border-gray-100 ${
                ilchonStatus === 'pending' ? 'text-gray-400 cursor-not-allowed' : 'hover:bg-[#ff6600] hover:text-white'
              }`}
            >
              <span>💖</span>
              {ilchonStatus === 'pending' ? '신청 대기중' : '일촌 맺기'}
            </button>
          )}
          {currentUser && !isSelf && userId && (
            <button
              onClick={() => { setOpen(false); setIsMsgOpen(true); }}
              className="w-full text-left px-3 py-[5px] hover:bg-[#ff6600] hover:text-white flex items-center gap-1.5 border-b border-gray-100"
            >
              <span>✉️</span> 쪽지 보내기
            </button>
          )}
          {currentUser && !isSelf && (
            <button
              onClick={() => { setOpen(false); alert('선물 보내기 기능은 준비 중입니다.'); }}
              className="w-full text-left px-3 py-[5px] hover:bg-[#ff6600] hover:text-white flex items-center gap-1.5"
            >
              <span>🎁</span> 선물 보내기
            </button>
          )}
        </div>
      )}

      {isMsgOpen && userId && (
        <MessageSendModal
          isOpen={isMsgOpen}
          onClose={() => setIsMsgOpen(false)}
          currentUser={currentUser}
          receiver={{ userId, displayName }}
        />
      )}
    </span>
  );
}

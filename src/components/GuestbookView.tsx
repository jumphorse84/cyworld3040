import React, { useState } from 'react';
import { db } from '../lib/firebase';
import { deleteDoc, doc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import NameContextMenu from './NameContextMenu';

interface GuestbookViewProps {
  entries: any[];
  onAdd: (content: string, isSecret: boolean) => void;
  isOwner: boolean;
  user: any;
  currentUserMemberInfo?: any;
  ownerId: string;
  ilchonStatus?: string | null;
  onIlchonRequest?: (targetUser: any) => void;
}

const PAGE_SIZE = 10;

function formatDate(ts: any): string {
  if (!ts) return '';
  const d = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}.${mm}.${dd} ${hh}:${mi}`;
}

export default function GuestbookView({
  entries,
  onAdd,
  isOwner,
  user,
  currentUserMemberInfo,
  ownerId,
  ilchonStatus,
  onIlchonRequest,
}: GuestbookViewProps) {
  const [content, setContent] = useState('');
  const [isSecret, setIsSecret] = useState(false);
  const [page, setPage] = useState(0);
  const [deleting, setDeleting] = useState<string | null>(null);
  const navigate = useNavigate();

  const totalPages = Math.ceil(entries.length / PAGE_SIZE);
  const pageEntries = entries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const handleSubmit = () => {
    if (!user) { alert('로그인 후 이용해 주세요.'); return; }
    if (!content.trim()) return;
    onAdd(content.trim(), isSecret);
    setContent('');
    setIsSecret(false);
  };

  const handleDelete = async (entry: any) => {
    if (!window.confirm('방명록을 삭제하시겠습니까?')) return;
    setDeleting(entry.id);
    try {
      // 컬렉션 경로 결정 (admin 홈피는 root, 일반 유저는 members/{uid}/guestbook)
      let ref;
      if (ownerId === 'admin') {
        ref = doc(db, 'guestbook', entry.id);
      } else {
        ref = doc(db, 'members', ownerId, 'guestbook', entry.id);
      }
      await deleteDoc(ref);
    } catch (e: any) {
      alert('삭제 중 오류가 발생했습니다.');
      console.error(e);
    } finally {
      setDeleting(null);
    }
  };

  const canDelete = (entry: any) =>
    isOwner || (user && entry.userId && user.uid === entry.userId);

  const canRead = (entry: any) =>
    !entry.isSecret || isOwner || (user && entry.userId && user.uid === entry.userId);

  // 작성자 미니미
  const myMinime = user?.photoURL || currentUserMemberInfo?.minime || '/1.png';

  return (
    <div className="font-['Dotum']">
      {/* ── 작성 박스 ── */}
      <div className="bg-[#f9f9f9] border border-gray-300 mb-4">
        <div className="flex gap-3 p-3">
          {/* 내 미니미 */}
          <div className="w-[64px] h-[64px] shrink-0 bg-white border border-gray-200 flex items-center justify-center overflow-hidden">
            <img
              src={myMinime}
              alt="나"
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          {/* textarea */}
          <div className="flex-1 flex flex-col gap-1.5">
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={500}
              placeholder={user ? '따뜻한 한마디를 남겨주세요!' : '로그인 후 방명록을 작성할 수 있습니다.'}
              disabled={!user}
              className="w-full h-[60px] text-[12px] p-2 border border-gray-300 outline-none focus:border-[#2d8db7] resize-none bg-white disabled:bg-gray-100 disabled:cursor-not-allowed"
            />
            <div className="flex justify-between items-center">
              <label className="flex items-center gap-1 text-[11px] text-gray-500 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isSecret}
                  onChange={(e) => setIsSecret(e.target.checked)}
                  className="cursor-pointer"
                  disabled={!user}
                />
                🔒 비밀로 하기
              </label>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-gray-400">{content.length}/500</span>
                <button
                  onClick={handleSubmit}
                  disabled={!user || !content.trim()}
                  className="bg-[#2d8db7] text-white text-[11px] px-5 py-1 hover:bg-[#25799e] font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  확인
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── 목록 ── */}
      {entries.length === 0 ? (
        <div className="text-center py-12 text-[12px] text-gray-400">
          첫 방명록을 남겨주세요! 🌊
        </div>
      ) : (
        <>
          {pageEntries.map((entry: any, i: number) => {
            const globalNo = entries.length - (page * PAGE_SIZE + i);
            const readable = canRead(entry);

            return (
              <div
                key={entry.id || i}
                className="border-t border-gray-200 last:border-b"
              >
                {/* 헤더 행 */}
                <div className="bg-[#f5f5f5] px-3 py-[5px] flex justify-between items-center border-b border-gray-200">
                  <div className="flex items-center gap-1.5">
                    {/* 번호 */}
                    <span
                      className="text-[10px] text-[#888] font-bold"
                      style={{ fontFamily: 'Tahoma, sans-serif', minWidth: '36px' }}
                    >
                      NO.{globalNo}
                    </span>

                    {/* 이름 — NameContextMenu */}
                    <NameContextMenu
                      userId={entry.userId || undefined}
                      displayName={entry.author || '알 수 없음'}
                      currentUser={user}
                      ilchonStatus={entry.userId === user?.uid ? 'accepted' : ilchonStatus}
                      onIlchonRequest={onIlchonRequest}
                      className="text-[12px] font-bold text-[#333]"
                    />

                    {/* 집 이모지 */}
                    {entry.userId && (
                      <button
                        onClick={() => navigate(`/minihompi/${entry.userId}`)}
                        className="text-[13px] hover:scale-125 transition-transform leading-none"
                        title={`${entry.author}의 미니홈피`}
                      >
                        🏠
                      </button>
                    )}

                    {/* 날짜 */}
                    <span
                      className="text-[10px] text-[#999] ml-1"
                      style={{ fontFamily: 'Tahoma, sans-serif' }}
                    >
                      ({formatDate(entry.createdAt)})
                    </span>

                    {/* 비밀 글 표시 */}
                    {entry.isSecret && (
                      <span className="text-[9px] text-[#b8860b] font-bold">🔒비밀</span>
                    )}
                  </div>

                  {/* 우측 버튼들 */}
                  <div className="flex items-center gap-1.5 text-[10px] text-gray-400">
                    {canDelete(entry) && (
                      <button
                        onClick={() => handleDelete(entry)}
                        disabled={deleting === entry.id}
                        className="hover:text-red-500 transition-colors disabled:opacity-50"
                      >
                        {deleting === entry.id ? '삭제중' : '삭제'}
                      </button>
                    )}
                    <span className="text-gray-300">|</span>
                    <button className="hover:text-gray-600">신고</button>
                  </div>
                </div>

                {/* 본문 행 */}
                <div className="flex gap-4 px-4 py-3 bg-white min-h-[90px]">
                  {/* 미니미 */}
                  <div className="w-[64px] h-[64px] shrink-0 bg-white border border-gray-200 flex items-center justify-center overflow-hidden">
                    <img
                      src={entry.authorImage || '/1.png'}
                      alt={entry.author}
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>

                  {/* 내용 */}
                  <div className="flex-1 pt-1">
                    {readable ? (
                      <div className="text-[12px] text-[#444] leading-[1.85] whitespace-pre-wrap">
                        {entry.content}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-[11px] text-[#999] italic mt-2">
                        🔒 <span>비밀 글입니다. (홈주인과 작성자만 볼 수 있어요)</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* 페이지네이션 */}
          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 pt-4 pb-2">
              <button
                onClick={() => setPage(p => Math.max(0, p - 1))}
                disabled={page === 0}
                className="px-3 py-1 border border-gray-300 text-[11px] text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ◀ 이전
              </button>
              {Array.from({ length: totalPages }, (_, i) => (
                <button
                  key={i}
                  onClick={() => setPage(i)}
                  className={`w-6 h-6 text-[11px] border ${
                    page === i
                      ? 'bg-[#2d8db7] text-white border-[#2d8db7] font-bold'
                      : 'border-gray-300 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
              <button
                onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                disabled={page === totalPages - 1}
                className="px-3 py-1 border border-gray-300 text-[11px] text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                다음 ▶
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

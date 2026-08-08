import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { 
  collection, query, where, onSnapshot, 
  updateDoc, deleteDoc, doc, serverTimestamp 
} from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

interface IlchonManageModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any; // { uid, displayName }
  isAdmin?: boolean;
}

type TabType = 'friends' | 'sent' | 'received';

export default function IlchonManageModal({ isOpen, onClose, currentUser, isAdmin }: IlchonManageModalProps) {
  const [tab, setTab] = useState<TabType>('friends');
  const [friends, setFriends] = useState<any[]>([]);
  const [sentRequests, setSentRequests] = useState<any[]>([]);
  const [receivedRequests, setReceivedRequests] = useState<any[]>([]);
  const [processing, setProcessing] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen || !currentUser?.uid) return;
    const uid = currentUser.uid;

    let friendsSent: any[] = [];
    let friendsReceived: any[] = [];
    let friendsAdminSent: any[] = [];
    let friendsAdminReceived: any[] = [];
    let sentArr: any[] = [];
    let sentAdminArr: any[] = [];
    let receivedArr: any[] = [];
    let receivedAdminArr: any[] = [];

    const mergeFriends = () => setFriends([
      ...friendsSent, ...friendsReceived,
      ...friendsAdminSent, ...friendsAdminReceived
    ]);
    const mergeSent = () => setSentRequests([...sentArr, ...sentAdminArr]);
    const mergeReceived = () => setReceivedRequests([...receivedArr, ...receivedAdminArr]);

    // 수락된 일촌 (실제 UID 기준)
    const u1 = onSnapshot(
      query(collection(db, 'ilchonRequests'), where('requesterId', '==', uid), where('status', '==', 'accepted')),
      (snap) => { friendsSent = snap.docs.map(d => ({ id: d.id, _side: 'sent', ...d.data() })); mergeFriends(); },
      (e) => console.log(e.message)
    );
    const u2 = onSnapshot(
      query(collection(db, 'ilchonRequests'), where('receiverId', '==', uid), where('status', '==', 'accepted')),
      (snap) => { friendsReceived = snap.docs.map(d => ({ id: d.id, _side: 'received', ...d.data() })); mergeFriends(); },
      (e) => console.log(e.message)
    );
    // 보낸/받은 신청 (실제 UID 기준)
    const u3 = onSnapshot(
      query(collection(db, 'ilchonRequests'), where('requesterId', '==', uid), where('status', '==', 'pending')),
      (snap) => { sentArr = snap.docs.map(d => ({ id: d.id, ...d.data() })); mergeSent(); },
      (e) => console.log(e.message)
    );
    const u4 = onSnapshot(
      query(collection(db, 'ilchonRequests'), where('receiverId', '==', uid), where('status', '==', 'pending')),
      (snap) => { receivedArr = snap.docs.map(d => ({ id: d.id, ...d.data() })); mergeReceived(); },
      (e) => console.log(e.message)
    );

    let u5 = () => {};
    let u6 = () => {};
    let u7 = () => {};
    let u8 = () => {};

    // 관리자 추가 쿼리: 'admin' 문자열 ID로 저장된 요청도 포함
    if (isAdmin) {
      u5 = onSnapshot(
        query(collection(db, 'ilchonRequests'), where('requesterId', '==', 'admin'), where('status', '==', 'accepted')),
        (snap) => { friendsAdminSent = snap.docs.map(d => ({ id: d.id, _side: 'sent', ...d.data() })); mergeFriends(); },
        (e) => console.log(e.message)
      );
      u6 = onSnapshot(
        query(collection(db, 'ilchonRequests'), where('receiverId', '==', 'admin'), where('status', '==', 'accepted')),
        (snap) => { friendsAdminReceived = snap.docs.map(d => ({ id: d.id, _side: 'received', ...d.data() })); mergeFriends(); },
        (e) => console.log(e.message)
      );
      u7 = onSnapshot(
        query(collection(db, 'ilchonRequests'), where('requesterId', '==', 'admin'), where('status', '==', 'pending')),
        (snap) => { sentAdminArr = snap.docs.map(d => ({ id: d.id, ...d.data() })); mergeSent(); },
        (e) => console.log(e.message)
      );
      u8 = onSnapshot(
        query(collection(db, 'ilchonRequests'), where('receiverId', '==', 'admin'), where('status', '==', 'pending')),
        (snap) => { receivedAdminArr = snap.docs.map(d => ({ id: d.id, ...d.data() })); mergeReceived(); },
        (e) => console.log(e.message)
      );
    }

    return () => { u1(); u2(); u3(); u4(); u5(); u6(); u7(); u8(); };
  }, [isOpen, currentUser?.uid, isAdmin]);

  if (!isOpen) return null;

  const handleUnfriend = async (il: any) => {
    if (!window.confirm('일촌을 끊으시겠습니까?')) return;
    setProcessing(il.id);
    try {
      await deleteDoc(doc(db, 'ilchonRequests', il.id));
    } catch (e: any) {
      alert('일촌 삭제 중 오류가 발생했습니다.');
      console.error(e);
    } finally {
      setProcessing(null);
    }
  };

  const handleCancelRequest = async (il: any) => {
    if (!window.confirm('신청을 취소하시겠습니까?')) return;
    setProcessing(il.id);
    try {
      await deleteDoc(doc(db, 'ilchonRequests', il.id));
    } catch (e: any) {
      alert('신청 취소 중 오류가 발생했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  const handleAccept = async (il: any) => {
    setProcessing(il.id);
    try {
      await updateDoc(doc(db, 'ilchonRequests', il.id), {
        status: 'accepted',
        updatedAt: serverTimestamp()
      });
    } catch (e: any) {
      alert('수락 중 오류가 발생했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async (il: any) => {
    if (!window.confirm('거절하시겠습니까?')) return;
    setProcessing(il.id);
    try {
      await updateDoc(doc(db, 'ilchonRequests', il.id), {
        status: 'rejected',
        updatedAt: serverTimestamp()
      });
    } catch (e: any) {
      alert('거절 중 오류가 발생했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  const goToMinihompi = (userId: string) => {
    onClose();
    navigate(`/minihompi/${userId}`);
  };

  const tabClass = (t: TabType) =>
    `px-4 py-1.5 text-[11px] font-bold border-b-2 cursor-pointer ${
      tab === t
        ? 'border-[#ff6600] text-[#ff6600]'
        : 'border-transparent text-gray-500 hover:text-gray-700'
    }`;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center" onClick={onClose}>
      <div className="fixed inset-0 bg-black/40" />
      <div
        className="relative bg-white w-[520px] max-h-[85vh] flex flex-col shadow-[4px_4px_12px_rgba(0,0,0,0.4)] border border-gray-400 font-['Dotum']"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="bg-gradient-to-b from-[#5a8ba8] to-[#3a6a88] px-4 py-2 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-white font-bold text-[13px]">💖 일촌 관리</span>
            <span className="text-white/60 text-[10px]">나의 일촌 목록을 관리합니다</span>
          </div>
          <button onClick={onClose} className="text-white text-lg font-bold hover:text-red-300 leading-none">×</button>
        </div>

        {/* 탭 */}
        <div className="flex border-b border-gray-200 px-2 bg-[#fafafa] shrink-0">
          <button onClick={() => setTab('friends')} className={tabClass('friends')}>
            일촌 목록 <span className="ml-1 text-[10px] bg-[#ff6600] text-white px-1 rounded-full">{friends.length}</span>
          </button>
          <button onClick={() => setTab('sent')} className={tabClass('sent')}>
            보낸 신청 {sentRequests.length > 0 && <span className="ml-1 text-[10px] bg-gray-400 text-white px-1 rounded-full">{sentRequests.length}</span>}
          </button>
          <button onClick={() => setTab('received')} className={tabClass('received')}>
            받은 신청 {receivedRequests.length > 0 && <span className="ml-1 text-[10px] bg-[#ff6600] text-white px-1 rounded-full animate-pulse">{receivedRequests.length}</span>}
          </button>
        </div>

        {/* 본문 */}
        <div className="flex-1 overflow-y-auto">
          {/* 일촌 목록 */}
          {tab === 'friends' && (
            <div>
              {friends.length === 0 ? (
                <div className="py-16 text-center text-[12px] text-gray-400">아직 일촌이 없습니다.</div>
              ) : friends.map((il) => {
                const isSent = il._side === 'sent';
                const friendName = isSent ? il.receiverName : il.requesterName;
                const myIlchonName = isSent ? il.receiverIlchonName : il.requesterIlchonName;
                const friendIlchonName = isSent ? il.requesterIlchonName : il.receiverIlchonName;
                const friendId = isSent ? il.receiverId : il.requesterId;
                const friendPhoto = isSent ? il.receiverPhoto : il.requesterPhoto;
                return (
                  <div key={il.id} className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 hover:bg-[#f5f9ff]">
                    <img
                      src={friendPhoto || '/1.png'}
                      alt=""
                      className="w-10 h-10 border border-gray-200 bg-[#e1f5fe] object-contain cursor-pointer hover:ring-2 hover:ring-[#ff6600]/40"
                      onClick={() => goToMinihompi(friendId)}
                    />
                    <div className="flex-1 min-w-0">
                      <div
                        className="text-[12px] font-bold text-[#1a5b7a] cursor-pointer hover:underline"
                        onClick={() => goToMinihompi(friendId)}
                      >
                        {friendName}
                      </div>
                      <div className="text-[10px] text-gray-500">
                        <span className="text-[#ff6600]">나의 호칭: {myIlchonName}</span>
                        <span className="mx-1.5 text-gray-300">|</span>
                        <span>상대 호칭: {friendIlchonName}</span>
                      </div>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        onClick={() => goToMinihompi(friendId)}
                        className="px-2 py-1 bg-[#e8f4fb] border border-[#b2d4e5] text-[10px] text-[#1a5b7a] font-bold hover:bg-[#d0eaf5]"
                      >
                        🌊 방문
                      </button>
                      <button
                        onClick={() => handleUnfriend(il)}
                        disabled={processing === il.id}
                        className="px-2 py-1 bg-white border border-gray-300 text-[10px] text-red-500 font-bold hover:bg-red-50 disabled:opacity-50"
                      >
                        {processing === il.id ? '처리중...' : '💔 끊기'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 보낸 신청 */}
          {tab === 'sent' && (
            <div>
              {sentRequests.length === 0 ? (
                <div className="py-16 text-center text-[12px] text-gray-400">보낸 일촌 신청이 없습니다.</div>
              ) : sentRequests.map((il) => (
                <div key={il.id} className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 hover:bg-[#fffaf5]">
                  <img src={il.receiverPhoto || '/1.png'} alt="" className="w-10 h-10 border border-gray-200 bg-[#fff4e5] object-contain" />
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] font-bold text-gray-700">{il.receiverName}</div>
                    <div className="text-[10px] text-gray-500">
                      내 호칭: <span className="text-[#ff6600]">{il.requesterIlchonName}</span>
                      <span className="mx-1 text-gray-300">|</span>
                      상대 호칭: {il.receiverIlchonName}
                    </div>
                    <div className="text-[10px] text-gray-400 mt-0.5">
                      신청일: {il.createdAt?.toDate().toLocaleString('ko-KR')}
                    </div>
                  </div>
                  <button
                    onClick={() => handleCancelRequest(il)}
                    disabled={processing === il.id}
                    className="px-2 py-1 bg-white border border-gray-300 text-[10px] text-gray-600 hover:bg-gray-100 disabled:opacity-50 shrink-0"
                  >
                    {processing === il.id ? '처리중...' : '신청 취소'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* 받은 신청 */}
          {tab === 'received' && (
            <div>
              {receivedRequests.length === 0 ? (
                <div className="py-16 text-center text-[12px] text-gray-400">받은 일촌 신청이 없습니다.</div>
              ) : receivedRequests.map((il) => (
                <div key={il.id} className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 hover:bg-[#f0f8ff]">
                  <img src={il.requesterPhoto || '/1.png'} alt="" className="w-10 h-10 border border-[#789bbb] bg-[#f0f8ff] object-contain" />
                  <div className="flex-1 min-w-0">
                    <div className="text-[12px] font-bold text-[#0966b4]">
                      {il.requesterName}님이 일촌을 신청했습니다
                    </div>
                    <div className="text-[10px] text-gray-500 mt-0.5">
                      {il.requesterIlchonName} ↔ {il.receiverIlchonName}
                    </div>
                    {il.message && (
                      <div className="text-[11px] text-gray-600 border-l-2 border-[#cedbeb] pl-2 mt-1 bg-white py-0.5">
                        {il.message}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      onClick={() => handleAccept(il)}
                      disabled={processing === il.id}
                      className="px-2 py-1 bg-[#ff6600] text-white text-[10px] font-bold hover:bg-[#e65c00] disabled:opacity-50"
                    >
                      수락
                    </button>
                    <button
                      onClick={() => handleReject(il)}
                      disabled={processing === il.id}
                      className="px-2 py-1 bg-white border border-gray-300 text-[10px] text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                    >
                      거절
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 푸터 */}
        <div className="border-t border-gray-200 p-2.5 flex justify-between items-center bg-[#f5f5f5] shrink-0">
          <span className="text-[10px] text-gray-400">일촌 {friends.length}명 · 신청 대기 {receivedRequests.length}건</span>
          <button onClick={onClose} className="px-4 py-1 bg-white border border-gray-400 text-[11px] text-gray-600 hover:bg-gray-100">닫기</button>
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, addDoc, serverTimestamp, doc, getDoc } from 'firebase/firestore';

interface IlchonRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUser: {
    uid: string;
    displayName: string;
    photoURL?: string;
  };
  currentUser: {
    uid: string;
    displayName: string;
    photoURL?: string;
  };
}

export const IlchonRequestModal: React.FC<IlchonRequestModalProps> = ({ isOpen, onClose, targetUser, currentUser }) => {
  // 나를 부를 명칭 (상대방이 나를 부르는 호칭)
  const [receiverIlchonName, setReceiverIlchonName] = useState('친한친구');
  // 상대방을 부를 명칭 (내가 상대방을 부르는 호칭)
  const [requesterIlchonName, setRequesterIlchonName] = useState('친한친구');
  const [message, setMessage] = useState('일촌 신청합니다.');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentUserMinime, setCurrentUserMinime] = useState<string>('/1.png');

  useEffect(() => {
    if (isOpen && currentUser.uid) {
      const fetchMinime = async () => {
        try {
          const docRef = doc(db, 'members', currentUser.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists() && docSnap.data().minime) {
            setCurrentUserMinime(docSnap.data().minime);
          } else if (currentUser.photoURL) {
            setCurrentUserMinime(currentUser.photoURL);
          }
        } catch (e) {
          console.error("Failed to fetch minime", e);
          if (currentUser.photoURL) setCurrentUserMinime(currentUser.photoURL);
        }
      };
      fetchMinime();
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (!currentUser.uid || !targetUser.uid) return;

    const finalReceiverName = receiverIlchonName.trim();
    const finalRequesterName = requesterIlchonName.trim();

    if (!finalReceiverName || !finalRequesterName) {
      alert('일촌명을 입력해주세요.');
      return;
    }

    setIsSubmitting(true);
    try {
      // 중복 신청 체크
      const { query, collection, where, getDocs } = await import('firebase/firestore');
      const q = query(
        collection(db, 'ilchonRequests'),
        where('requesterId', '==', currentUser.uid),
        where('receiverId', '==', targetUser.uid)
      );
      const q2 = query(
        collection(db, 'ilchonRequests'),
        where('requesterId', '==', targetUser.uid),
        where('receiverId', '==', currentUser.uid)
      );

      const [snap1, snap2] = await Promise.all([getDocs(q), getDocs(q2)]);
      const allDocs = [...snap1.docs, ...snap2.docs].map(d => d.data());

      if (allDocs.some(d => d.status === 'accepted')) {
        alert('이미 일촌인 상태입니다.');
        onClose();
        return;
      }
      if (allDocs.some(d => d.status === 'pending')) {
        alert('이미 진행 중인 일촌 신청이 있습니다. 쪽지함을 확인해주세요.');
        onClose();
        return;
      }

      await addDoc(collection(db, 'ilchonRequests'), {
        requesterId: currentUser.uid || '',
        requesterName: currentUser.displayName || '이름없음',
        requesterPhoto: currentUserMinime || '/1.png',
        receiverId: targetUser.uid || '',
        receiverName: targetUser.displayName || '이름없음',
        receiverIlchonName: finalReceiverName || '',
        requesterIlchonName: finalRequesterName || '',
        message: message || '',
        status: 'pending',
        createdAt: serverTimestamp()
      });
      alert('일촌 신청을 보냈습니다.');
      onClose();
    } catch (e: any) {
      console.error(e);
      if (e.code === 'permission-denied') {
        alert('일촌 신청 권한이 제한되었습니다. (사유: 관리자 미승인 혹은 보안 규칙 오류)');
      } else {
        alert('일촌 신청 중 오류가 발생했습니다.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-transparent">
      <div className="fixed inset-0 bg-black/20" onClick={onClose}></div>
      
      <div 
        className="relative z-10 w-[420px] h-[550px] bg-no-repeat bg-center bg-[length:100%_100%] font-['Dotum'] text-[12px]"
        style={{ backgroundImage: "url('/ilchon_call.jpg')" }}
      >
        {/* 닫기 버튼 */}
        <button 
          onClick={onClose} 
          className="absolute top-[18px] right-[24px] text-gray-500 hover:text-red-500 font-bold text-lg leading-none bg-transparent"
        >
          ×
        </button>

        {/* 1. 보내는 이 이름 */}
        <div className="absolute top-[65px] left-[105px] font-bold text-blue-700 text-[13px]">
          {currentUser.displayName}
        </div>

        {/* 2. 미니미 이미지 */}
        <img 
          src={currentUserMinime} 
          alt="My Avatar" 
          className="absolute top-[88px] left-[55px] w-[65px] object-contain drop-shadow-md"
          referrerPolicy="no-referrer"
        />

        {/* 3. ~님께 일촌을 신청합니다 */}
        <div className="absolute top-[128px] left-[148px] text-blue-700 font-bold text-[12px]">
          {targetUser.displayName}님께 일촌을 신청합니다.
        </div>

        {/* 4. 호칭 설정 영역 (첫 번째 줄) — 직접 입력 */}
        <div className="absolute top-[235px] left-[40px] flex items-center font-bold text-gray-600 tracking-tighter text-[11px]">
          <span className="text-blue-700">{targetUser.displayName}</span>님을&nbsp;
          <span className="text-blue-700">{currentUser.displayName}</span>님의
          <input
            type="text"
            className="border border-black p-0.5 text-[11px] h-[20px] w-[75px] ml-1 font-normal"
            value={receiverIlchonName}
            onChange={(e) => setReceiverIlchonName(e.target.value)}
            placeholder="친한친구"
            maxLength={10}
          />
          <span className="ml-1">으로</span>
        </div>

        {/* 5. 호칭 설정 영역 (두 번째 줄) — 직접 입력 */}
        <div className="absolute top-[260px] left-[40px] flex items-center font-bold text-gray-600 tracking-tighter text-[11px]">
          <span className="text-blue-700">{currentUser.displayName}</span>님을&nbsp;
          <span className="text-blue-700">{targetUser.displayName}</span>님의
          <input
            type="text"
            className="border border-black p-0.5 text-[11px] h-[20px] w-[75px] ml-1 font-normal"
            value={requesterIlchonName}
            onChange={(e) => setRequesterIlchonName(e.target.value)}
            placeholder="친한친구"
            maxLength={10}
          />
          <span className="ml-1">으로</span>
        </div>

        {/* 6. 메시지 텍스트 박스 */}
        <textarea 
          className="absolute top-[388px] left-[40px] w-[340px] h-[52px] border border-gray-400 p-2 resize-none text-[12px] bg-transparent outline-none"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />

        {/* 7. 이미지 버튼들 */}
        <div className="absolute bottom-[23px] left-1/2 -translate-x-1/2 flex gap-3">
          <button 
            onClick={handleSubmit} 
            disabled={isSubmitting}
            className="hover:opacity-90 active:scale-95 outline-none bg-transparent border-none p-0"
          >
            <img src="/send.jpg" alt="보내기" className="cursor-pointer h-[26px]" />
          </button>
          <button 
            onClick={onClose}
            className="hover:opacity-90 active:scale-95 outline-none bg-transparent border-none p-0"
          >
            <img src="/cancel.jpg" alt="취소" className="cursor-pointer h-[26px]" />
          </button>
        </div>

      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { db } from '../lib/firebase';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';

interface IlchonInboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  requests: any[];
}

export function IlchonInboxModal({ isOpen, onClose, requests }: IlchonInboxModalProps) {
  const [processingId, setProcessingId] = useState<string | null>(null);
  // 여러 건의 신청을 한 건씩 보여주기 위한 인덱스
  const [currentIndex, setCurrentIndex] = useState(0);

  if (!isOpen) return null;

  const currentReq = requests[currentIndex];
  const total = requests.length;

  const handleAccept = async (request: any) => {
    setProcessingId(request.id);
    try {
      const { query, collection, where, getDocs } = await import('firebase/firestore');

      // 1. 현재 요청 수락
      await updateDoc(doc(db, 'ilchonRequests', request.id), {
        status: 'accepted',
        updatedAt: serverTimestamp()
      });

      // 2. 중복 신청건 일괄 처리
      const q = query(
        collection(db, 'ilchonRequests'),
        where('requesterId', '==', request.requesterId),
        where('receiverId', '==', request.receiverId),
        where('status', '==', 'pending')
      );
      const dupSnap = await getDocs(q);
      const updates = dupSnap.docs.map(d => updateDoc(d.ref, {
        status: 'accepted',
        updatedAt: serverTimestamp()
      }));
      await Promise.all(updates);

      alert(`${request.requesterName}님의 일촌 신청을 수락했습니다.`);

      // 다음 건으로 이동하거나 닫기
      if (currentIndex < total - 1) {
        setCurrentIndex(currentIndex);
      } else {
        onClose();
      }
    } catch (e: any) {
      console.error(e);
      if (e.code === 'permission-denied') {
        alert('일촌 수락 권한이 없습니다. (관리자 권한이 동기화되지 않았을 수 있습니다.)');
      } else {
        alert('일촌 수락 처리 중 오류가 발생했습니다.');
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (request: any) => {
    if (!confirm('정말 거절하시겠습니까?')) return;
    setProcessingId(request.id);
    try {
      const { query, collection, where, getDocs } = await import('firebase/firestore');

      // 1. 현재 요청 거절
      await updateDoc(doc(db, 'ilchonRequests', request.id), {
        status: 'rejected',
        updatedAt: serverTimestamp()
      });

      // 2. 중복 신청건 일괄 처리
      const q = query(
        collection(db, 'ilchonRequests'),
        where('requesterId', '==', request.requesterId),
        where('receiverId', '==', request.receiverId),
        where('status', '==', 'pending')
      );
      const dupSnap = await getDocs(q);
      const updates = dupSnap.docs.map(d => updateDoc(d.ref, {
        status: 'rejected',
        updatedAt: serverTimestamp()
      }));
      await Promise.all(updates);

      // 다음 건으로 이동하거나 닫기
      if (currentIndex < total - 1) {
        setCurrentIndex(currentIndex);
      } else {
        onClose();
      }
    } catch (e: any) {
      console.error(e);
      if (e.code === 'permission-denied') {
        alert('일촌 거절 권한이 없습니다. (관리자 권한이 동기화되지 않았을 수 있습니다.)');
      } else {
        alert('일촌 거절 처리 중 오류가 발생했습니다.');
      }
    } finally {
      setProcessingId(null);
    }
  };

  // 신청이 없을 때
  if (total === 0) {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40">
        <div className="bg-white border border-gray-400 shadow-lg font-['Dotum'] w-[380px] flex flex-col items-center py-12 gap-4">
          <div className="text-[14px] text-gray-500">새로운 일촌 신청이 없습니다.</div>
          <button
            onClick={onClose}
            className="px-6 py-1.5 bg-white border border-gray-400 text-[12px] text-gray-600 hover:bg-gray-50"
          >
            닫기
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40">
      <div
        className="relative w-[380px] h-[520px] bg-no-repeat bg-center bg-[length:100%_100%] font-['Dotum'] text-[12px]"
        style={{ backgroundImage: "url('/ilchon_check.jpg')" }}
      >
        {/* 닫기 버튼 */}
        <button
          onClick={onClose}
          className="absolute top-[14px] right-[20px] text-gray-500 hover:text-red-500 font-bold text-lg leading-none bg-transparent"
        >
          ×
        </button>

        {/* 건수 표시 (복수 신청 시) */}
        {total > 1 && (
          <div className="absolute top-[15px] left-[110px] text-[11px] text-gray-500">
            {currentIndex + 1} / {total}건
          </div>
        )}

        {/* 1. 보내는 이 이름 - "보낸이 :" 텍스트 우측에 배치 */}
        <div className="absolute top-[86px] left-[88px] font-bold text-blue-700 text-[13px]">
          {currentReq.requesterName}
        </div>

        {/* 2. 신청자 미니미 */}
        <img
          src={currentReq.requesterPhoto || '/1.png'}
          alt="미니미"
          className="absolute top-[105px] left-[40px] w-[60px] object-contain drop-shadow-md"
        />

        {/* 3. ~님께서 ~님과 일촌맺기를 희망합니다 (원본참고: 2줄) */}
        <div className="absolute top-[130px] left-[150px] text-blue-700 font-bold text-[12px] leading-snug">
          <span>{currentReq.requesterName}</span>님께서 <span>{currentReq.receiverName}</span>님과<br />
          일촌맺기를 희망합니다.
        </div>

        {/* 4. 신청 메시지 (읽기전용) */}
        <div className="absolute top-[225px] left-[35px] w-[310px] h-[90px] text-[12px] text-gray-700 overflow-y-auto bg-transparent leading-snug px-1">
          {currentReq.message}
        </div>

        {/* 5. 일촌명 정보 - "아래 일촌명으로..." 아래, 연한 가로선 위에 배치 */}
        <div className="absolute top-[345px] left-[35px] text-[12px] text-blue-700 font-bold">
          {currentReq.requesterName}({currentReq.requesterIlchonName})
          &nbsp;·&nbsp;
          {currentReq.receiverName}({currentReq.receiverIlchonName})
        </div>

        {/* 6. 이전/다음 탐색 (복수 건 시) - 버튼 위쪽 */}
        {total > 1 && (
          <div className="absolute bottom-[60px] left-1/2 -translate-x-1/2 flex gap-3">
            <button
              onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
              disabled={currentIndex === 0}
              className="text-[11px] px-2 py-0.5 border border-gray-400 bg-white hover:bg-gray-50 disabled:opacity-30"
            >
              ◀ 이전
            </button>
            <button
              onClick={() => setCurrentIndex(Math.min(total - 1, currentIndex + 1))}
              disabled={currentIndex === total - 1}
              className="text-[11px] px-2 py-0.5 border border-gray-400 bg-white hover:bg-gray-50 disabled:opacity-30"
            >
              다음 ▶
            </button>
          </div>
        )}

        {/* 7. 예/아니오 이미지 버튼 - 흰 바탕 안에 들어오도록 위로 올림 */}
        <div className="absolute bottom-[40px] left-[150px] flex gap-2 items-center">
          <button
            onClick={() => handleAccept(currentReq)}
            disabled={processingId === currentReq.id}
            className="hover:opacity-80 active:scale-95 transition-all outline-none border-none bg-transparent p-0 disabled:opacity-40"
          >
            <img src="/yesBtn.jpg" alt="예" className="cursor-pointer h-[26px] object-contain" />
          </button>
          <button
            onClick={() => handleReject(currentReq)}
            disabled={processingId === currentReq.id}
            className="hover:opacity-80 active:scale-95 transition-all outline-none border-none bg-transparent p-0 disabled:opacity-40"
          >
            <img src="/noBtn.jpg" alt="아니오" className="cursor-pointer h-[26px] object-contain" />
          </button>
        </div>
      </div>
    </div>
  );
}

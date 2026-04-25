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

const PRESET_NAMES = [
  '친한친구',
  '직장동료',
  '클럽친구',
  '학교동창',
  '평생지기',
  '나의반쪽',
  '멋진선배',
  '이쁜동생',
  '직접입력',
];

export const IlchonRequestModal: React.FC<IlchonRequestModalProps> = ({ isOpen, onClose, targetUser, currentUser }) => {
  const [receiverIlchonName, setReceiverIlchonName] = useState('친한친구'); // 나를 부를 명칭
  const [requesterIlchonName, setRequesterIlchonName] = useState('친한친구'); // 상대방을 부를 명칭
  const [customReceiverName, setCustomReceiverName] = useState('');
  const [customRequesterName, setCustomRequesterName] = useState('');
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

    const finalReceiverName = receiverIlchonName === '직접입력' ? customReceiverName : receiverIlchonName;
    const finalRequesterName = requesterIlchonName === '직접입력' ? customRequesterName : requesterIlchonName;

    if (!finalReceiverName.trim() || !finalRequesterName.trim()) {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-transparent">
      {/* Background overlay (slightly dim or transparent depending) */}
      <div className="fixed inset-0 bg-black/10" onClick={onClose}></div>
      
      <div className="bg-white w-[420px] shadow-[0_0_10px_rgba(0,0,0,0.2)] border border-gray-400 relative z-10 flex flex-col font-sans">
        {/* Header */}
        <div className="bg-[#fafafa] border-b border-gray-300 px-3 py-2 flex justify-between items-center">
          <div className="font-bold text-[#ff6600] flex items-center gap-1 text-[13px]">
            <span className="text-[#ff6600] pb-[2px]">♡</span> 일촌 신청
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 font-light text-xl leading-none">×</button>
        </div>

        {/* Content */}
        <div className="p-4 bg-white">
          <div className="flex items-start gap-4 mb-4">
            <div className="w-[60px] h-[60px] bg-[#0a463a] flex items-center justify-center">
              <img 
                src={currentUserMinime} 
                alt="My Avatar" 
                className="w-[50px] h-[50px] object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="pt-1 text-[12px] text-[#333]">
              <span className="font-bold text-[#145287] text-[13px]">{targetUser.displayName}</span>
              <span className="text-[13px]">님께</span><br/>
              <span className="text-[13px]">일촌을 신청합니다.</span>
            </div>
          </div>

          {/* Dotted border container */}
          <div className="border border-dashed border-[#dce2e8] bg-[#f9f9f9] p-3 mb-4 text-[12px]">
            {/* 나를 어떻게 부를까 */}
            <div className="flex items-center gap-2 mb-2">
              <div className="w-36 text-right text-gray-500">
                <span className="text-[#ff6600] font-bold">일촌</span> 님을 {targetUser.displayName}님의
              </div>
              <div className="flex items-center gap-1">
                <select 
                  className="border border-[#ccc] p-[2px] bg-white text-[12px] h-[22px]"
                  value={receiverIlchonName}
                  onChange={(e) => setReceiverIlchonName(e.target.value)}
                >
                  {PRESET_NAMES.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                {receiverIlchonName === '직접입력' && (
                  <input 
                    type="text" 
                    className="border border-[#ccc] p-[2px] w-16 h-[22px] text-[12px]" 
                    value={customReceiverName}
                    onChange={(e) => setCustomReceiverName(e.target.value)}
                    maxLength={10}
                  />
                )}
                <span className="text-gray-600">로</span>
              </div>
            </div>

            {/* 상대를 어떻게 부를까 */}
            <div className="flex items-center gap-2">
              <div className="w-36 text-right text-gray-500">
                {targetUser.displayName}님을 <span className="text-[#ff6600] font-bold">일촌</span> 님의
              </div>
              <div className="flex items-center gap-1">
                <select 
                  className="border border-[#ccc] p-[2px] bg-white text-[12px] h-[22px]"
                  value={requesterIlchonName}
                  onChange={(e) => setRequesterIlchonName(e.target.value)}
                >
                  {PRESET_NAMES.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                {requesterIlchonName === '직접입력' && (
                  <input 
                    type="text" 
                    className="border border-[#ccc] p-[2px] w-16 h-[22px] text-[12px]" 
                    value={customRequesterName}
                    onChange={(e) => setCustomRequesterName(e.target.value)}
                    maxLength={10}
                  />
                )}
                <span className="text-gray-600">로</span>
              </div>
            </div>
            
            <div className="mt-2 pt-2 border-t border-dashed border-[#dce2e8] ml-[150px] text-[11px] text-[#888] leading-tight">
              바꾸고 싶어요<br/>
              예) 상대방을 나의 멋진 선배로 나를 상대방의 예쁜 후배로
            </div>
          </div>

          <div className="mb-4">
            <textarea 
              className="w-full border border-[#ccc] p-3 h-[70px] resize-none text-[12px] text-[#333]"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="일촌 신청 메시지를 입력해주세요."
            />
          </div>

          <div className="text-center text-[11px] text-[#666] mb-4">
            상대방이 동의하시면 일촌이 맺어집니다
          </div>

          <div className="flex justify-center gap-3">
            <button 
              onClick={handleSubmit} 
              disabled={isSubmitting}
              className="px-4 py-1.5 bg-white border border-[#ccc] hover:bg-gray-50 flex items-center gap-1 text-[12px] text-[#333]"
            >
              ✉️ 보내기
            </button>
            <button 
              onClick={onClose}
              className="px-4 py-1.5 bg-white border border-[#ccc] hover:bg-gray-50 flex items-center gap-1 text-[12px] text-red-600"
            >
              ✕ 취소
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


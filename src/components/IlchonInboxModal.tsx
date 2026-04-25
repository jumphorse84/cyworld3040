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

  if (!isOpen) return null;

  const handleAccept = async (request: any) => {
    setProcessingId(request.id);
    try {
      const { query, collection, where, getDocs } = await import('firebase/firestore');
      
      // 1. 현재 요청 수락
      await updateDoc(doc(db, 'ilchonRequests', request.id), {
        status: 'accepted',
        updatedAt: serverTimestamp()
      });

      // 2. 혹시 모를 중복 신청건들도 같이 처리 (쪽지함 정리)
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
    } catch (e) {
      console.error(e);
      alert('일촌 수락 처리 중 오류가 발생했습니다.');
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

      // 2. 혹시 모를 중복 신청건들도 같이 처리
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

    } catch (e) {
      console.error(e);
      alert('일촌 거절 처리 중 오류가 발생했습니다.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50">
      <div className="w-[500px] bg-[#f5f5f5] border border-gray-400 font-['Dotum'] relative shadow-lg">
        {/* Header */}
        <div className="bg-[#4d4d4d] text-white px-3 py-1.5 flex justify-between items-center text-[11px] font-bold">
          <span>일촌 신청 쪽지함</span>
          <button onClick={onClose} className="hover:text-gray-300">X</button>
        </div>

        <div className="p-4 bg-white min-h-[300px] max-h-[500px] overflow-y-auto">
          {requests.length === 0 ? (
            <div className="flex items-center justify-center h-full text-[12px] text-gray-500 py-10">
              새로운 일촌 신청이 없습니다.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {requests.map(req => (
                <div key={req.id} className="border border-[#789bbb] bg-[#f0f8ff] p-3 text-[12px]">
                  <div className="flex items-start gap-3">
                    <img src={req.requesterPhoto || '/1.png'} alt="미니미" className="w-[40px] h-[40px] bg-white border border-gray-300" />
                    <div className="flex-1">
                      <div className="text-[#0966b4] mb-1">
                        <strong>{req.requesterName}</strong>님이 일촌을 신청했습니다!
                      </div>
                      <div className="mb-2 text-gray-600 border-l-[3px] border-[#cedbeb] pl-2 py-1 my-2 bg-white">
                        {req.message}
                      </div>
                      <div className="text-[11px] text-gray-500 grid grid-cols-[80px_1fr] gap-y-1 mb-3">
                        <span className="font-bold text-gray-600">신청한 일촌명:</span>
                        <span>{req.requesterName} ({req.requesterIlchonName}) 👉 {req.receiverName} ({req.receiverIlchonName})</span>
                        <span className="font-bold text-gray-600">신청일:</span>
                        <span>{req.createdAt?.toDate().toLocaleString()}</span>
                      </div>
                      <div className="flex gap-1 justify-end">
                        <button 
                          onClick={() => handleAccept(req)}
                          disabled={processingId === req.id}
                          className="px-3 py-1 bg-[#ff6600] text-white border border-[#d65500] text-[11px] hover:bg-[#e65c00] disabled:opacity-50"
                        >
                          수락
                        </button>
                        <button 
                          onClick={() => handleReject(req)}
                          disabled={processingId === req.id}
                          className="px-3 py-1 bg-white text-gray-700 border border-gray-400 text-[11px] hover:bg-gray-100 disabled:opacity-50"
                        >
                          거절
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-300 p-2 flex justify-end bg-[#eee] gap-2">
          <button 
            type="button" 
            onClick={onClose}
            className="px-3 py-1 bg-white border border-gray-400 text-gray-600 text-[11px] hover:bg-gray-100"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}

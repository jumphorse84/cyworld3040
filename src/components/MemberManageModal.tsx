import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { UserX, UserCheck, Trash2, Search, X } from 'lucide-react';

interface MemberManageModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MemberManageModal({ isOpen, onClose }: MemberManageModalProps) {
  const [members, setMembers] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const q = query(collection(db, 'members'));
    const unsub = onSnapshot(q, (snapshot) => {
      const allMembers = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as any));
      // 이메일이나 이름이 있는 정상 계정만 표시 (익명 등 필터링)
      const validMembers = allMembers.filter((m: any) => m.email || m.displayName);
      // 가입일 내림차순 정렬 (최신 가입자가 위로 오도록)
      validMembers.sort((a: any, b: any) => {
        const timeA = a.requestedAt?.toMillis?.() || 0;
        const timeB = b.requestedAt?.toMillis?.() || 0;
        return timeB - timeA;
      });
      setMembers(validMembers);
    }, (err) => {
      console.error("Member manage listener error:", err);
    });
    return () => unsub();
  }, [isOpen]);

  const toggleApproval = async (id: string, currentStatus: boolean) => {
    if (!confirm(currentStatus ? "이 회원의 접근을 차단(정지)하시겠습니까?" : "이 회원의 가입을 승인하시겠습니까?")) return;
    try {
      await updateDoc(doc(db, 'members', id), { isApproved: !currentStatus });
    } catch (e) {
      console.error(e);
      alert("상태 변경 중 오류가 발생했습니다.");
    }
  };

  const deleteMember = async (id: string) => {
    if (!confirm("이 회원을 완전히 삭제(강제 탈퇴)하시겠습니까?\n이 작업은 되돌릴 수 없습니다.")) return;
    try {
      await deleteDoc(doc(db, 'members', id));
      alert("회원 데이터가 삭제되었습니다.");
    } catch (e) {
      console.error(e);
      alert("회원 삭제 중 오류가 발생했습니다.");
    }
  };

  if (!isOpen) return null;

  const filteredMembers = members.filter(m => 
    (m.displayName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (m.email || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-[650px] border border-gray-400 shadow-2xl relative flex flex-col max-h-[90vh]">
        
        {/* 헤더 */}
        <div className="bg-[#f0f0f0] border-b border-gray-300 p-2.5 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2">
            <UserCheck size={16} className="text-[#ff6600]" />
            <span className="font-bold text-[13px] text-gray-700">전체 회원 관리</span>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-red-500 font-bold px-1"><X size={16} /></button>
        </div>

        <div className="p-4 flex-1 flex flex-col overflow-hidden bg-gray-50">
          {/* 검색 영역 */}
          <div className="flex items-center gap-2 mb-3 bg-white p-2 border border-gray-300 rounded-sm shrink-0">
            <Search size={14} className="text-gray-400" />
            <input 
              type="text" 
              placeholder="이름 또는 이메일 검색..." 
              className="flex-1 outline-none text-[12px]"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <div className="text-[11px] text-gray-500 font-bold whitespace-nowrap border-l border-gray-200 pl-2">
              총 {filteredMembers.length}명
            </div>
          </div>

          {/* 테이블 컨테이너 */}
          <div className="bg-white border border-gray-300 rounded-sm flex-1 overflow-auto custom-scrollbar">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-[#f9f9f9] border-b border-gray-300 sticky top-0 z-10 shadow-sm">
                <tr>
                  <th className="p-2 font-bold text-gray-600 border-r border-gray-200 w-[140px]">이름 / 이메일</th>
                  <th className="p-2 font-bold text-gray-600 border-r border-gray-200 text-center w-[70px]">가입일</th>
                  <th className="p-2 font-bold text-gray-600 border-r border-gray-200 text-center w-[60px]">도토리</th>
                  <th className="p-2 font-bold text-gray-600 border-r border-gray-200 text-center w-[60px]">상태</th>
                  <th className="p-2 font-bold text-gray-600 text-center w-[120px]">권한 관리</th>
                </tr>
              </thead>
              <tbody>
                {filteredMembers.length > 0 ? filteredMembers.map(m => {
                  const dateStr = m.requestedAt?.toDate ? 
                    m.requestedAt.toDate().toLocaleDateString('ko-KR', { year: '2-digit', month: '2-digit', day: '2-digit' }) : 
                    '알 수 없음';
                    
                  return (
                    <tr key={m.id} className="border-b border-gray-100 hover:bg-[#fff9f2] transition-colors">
                      <td className="p-2 border-r border-gray-100">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-gray-100 border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
                            <img src={m.photoURL || '/1.png'} alt="" className="w-full h-full object-cover" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-[#1a5b7a] truncate">{m.displayName || '이름없음'}</span>
                            <span className="text-[10px] text-gray-400 truncate" title={m.email}>{m.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="p-2 border-r border-gray-100 text-center text-gray-500 whitespace-nowrap">
                        {dateStr}
                      </td>
                      <td className="p-2 border-r border-gray-100 text-center font-bold text-[#ff6600]">
                        {m.dotori || 0}
                      </td>
                      <td className="p-2 border-r border-gray-100 text-center">
                        {m.isApproved ? (
                          <span className="bg-green-100 text-green-700 px-1.5 py-0.5 rounded text-[10px] font-bold">승인됨</span>
                        ) : (
                          <span className="bg-red-100 text-red-700 px-1.5 py-0.5 rounded text-[10px] font-bold animate-pulse">대기중</span>
                        )}
                      </td>
                      <td className="p-2 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => toggleApproval(m.id, m.isApproved)}
                            className={`px-2 py-1 rounded-sm text-[10px] font-bold transition-all flex items-center gap-1 ${
                              m.isApproved 
                                ? 'bg-gray-100 text-gray-600 border border-gray-300 hover:bg-gray-200' 
                                : 'bg-[#ff6600] text-white border border-[#e55000] hover:brightness-110'
                            }`}
                            title={m.isApproved ? "클릭 시 계정 차단" : "클릭 시 승인 처리"}
                          >
                            {m.isApproved ? <UserX size={10} /> : <UserCheck size={10} />}
                            {m.isApproved ? '차단' : '승인'}
                          </button>
                          
                          <button
                            onClick={() => deleteMember(m.id)}
                            className="p-1 rounded-sm text-red-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                            title="회원 데이터 영구 삭제"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-gray-400">
                      <div className="flex flex-col items-center gap-2">
                        <UserX size={24} className="text-gray-300" />
                        조건에 맞는 회원이 없습니다.
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

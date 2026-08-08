import React, { useState, useEffect } from 'react';
import { X, Search, ChevronDown, Check } from 'lucide-react';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs, doc, updateDoc, increment, deleteDoc } from 'firebase/firestore';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export default function DotoriGrantModal({ isOpen, onClose }: Props) {
  const [members, setMembers] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [amount, setAmount] = useState<number>(10);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedForDelete, setSelectedForDelete] = useState<string[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const fetchMembers = async () => {
      try {
        const q = query(collection(db, 'members'), where('isApproved', '==', true));
        const snap = await getDocs(q);
        const data = snap.docs.map(d => ({ uid: d.id, ...d.data() }));
        // 중복 포함 전체 목록 표시 (수동 삭제를 위해)
        setMembers(data);
      } catch (e) {
        console.error("멤버 로딩 실패:", e);
      }
    };
    fetchMembers();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleGrant = async () => {
    if (!selectedUser) return alert('지급할 대상을 선택하세요.');
    const finalAmount = amount === 0 ? Number(customAmount) : amount;
    if (finalAmount <= 0) return alert('올바른 도토리 수량을 입력하세요.');

    if (!confirm(`${selectedUser.displayName} 님에게 도토리 ${finalAmount}개를 지급하시겠습니까?`)) return;

    setIsSubmitting(true);
    try {
      await updateDoc(doc(db, 'members', selectedUser.uid), {
        dotori: increment(finalAmount)
      });
      alert('도토리 지급이 완료되었습니다.');
      onClose();
      setSelectedUser(null);
      setAmount(10);
      setCustomAmount('');
    } catch (e: any) {
      console.error(e);
      alert(`지급 실패: ${e.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteMember = async (e: React.MouseEvent, m: any) => {
    e.stopPropagation();
    if (!confirm(`${m.displayName} (${m.email}) 유저를 정말로 삭제하시겠습니까? (이 작업은 되돌릴 수 없습니다)`)) return;
    
    try {
      await deleteDoc(doc(db, 'members', m.uid));
      setMembers(prev => prev.filter(member => member.uid !== m.uid));
      if (selectedUser?.uid === m.uid) setSelectedUser(null);
      setSelectedForDelete(prev => prev.filter(id => id !== m.uid));
      alert('유저가 삭제되었습니다.');
    } catch (err: any) {
      console.error(err);
      alert(`삭제 실패: ${err.message}`);
    }
  };

  const handleBulkDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedForDelete.length === 0) return;
    if (!confirm(`선택한 ${selectedForDelete.length}개의 유저 데이터를 영구 삭제하시겠습니까?`)) return;
    
    setIsDeleting(true);
    try {
      await Promise.all(selectedForDelete.map(uid => deleteDoc(doc(db, 'members', uid))));
      setMembers(prev => prev.filter(m => !selectedForDelete.includes(m.uid)));
      if (selectedUser && selectedForDelete.includes(selectedUser.uid)) setSelectedUser(null);
      setSelectedForDelete([]);
      alert('선택한 유저들이 성공적으로 삭제되었습니다.');
    } catch (err: any) {
      console.error(err);
      alert(`일괄 삭제 실패: ${err.message}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const toggleSelectForDelete = (e: React.MouseEvent, uid: string) => {
    e.stopPropagation();
    setSelectedForDelete(prev => 
      prev.includes(uid) ? prev.filter(id => id !== uid) : [...prev, uid]
    );
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[200]">
      <div className="bg-white w-[360px] rounded shadow-xl overflow-hidden border border-gray-300">
        {/* 헤더 */}
        <div className="bg-[#ff6600] px-4 py-2.5 flex justify-between items-center text-white">
          <span className="font-bold text-[13px]">🌰 도토리 수동 지급 (관리자)</span>
          <button onClick={onClose} className="hover:text-orange-200 transition-colors">
            <X size={16} />
          </button>
        </div>

        <div className="p-5 font-['Dotum'] text-[12px] text-gray-700">
          
          {/* 유저 선택 */}
          <div className="mb-4">
            <label className="block font-bold mb-1">지급 대상 선택</label>
            <div className="relative">
              <div 
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="w-full border border-gray-300 p-2 rounded cursor-pointer flex justify-between items-center hover:border-gray-400 bg-white"
              >
                {selectedUser ? (
                  <div className="flex items-center gap-2">
                    <img src={selectedUser.photoURL || '/1.png'} alt="프로필" className="w-5 h-5 rounded-full object-cover" />
                    <span>{selectedUser.displayName} <span className="text-gray-400">({selectedUser.email})</span></span>
                  </div>
                ) : (
                  <span className="text-gray-400">유저를 선택하세요...</span>
                )}
                <ChevronDown size={14} className="text-gray-500" />
              </div>

              {isDropdownOpen && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded shadow-lg z-10 flex flex-col">
                  {/* 일괄 삭제 액션바 */}
                  {selectedForDelete.length > 0 && (
                    <div className="bg-red-50 p-2 border-b border-red-100 flex justify-between items-center sticky top-0 z-20">
                      <span className="text-red-600 font-bold text-[11px]">{selectedForDelete.length}명 선택됨</span>
                      <button 
                        onClick={handleBulkDelete}
                        disabled={isDeleting}
                        className="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-[10px] font-bold disabled:opacity-50 transition-colors"
                      >
                        {isDeleting ? '삭제 중...' : '일괄 삭제'}
                      </button>
                    </div>
                  )}
                  
                  <div className="max-h-[250px] overflow-y-auto">
                    {members.map(m => (
                      <div 
                        key={m.uid} 
                        onClick={() => { setSelectedUser(m); setIsDropdownOpen(false); }}
                        className={`p-2 hover:bg-orange-50 cursor-pointer flex items-center justify-between border-b border-gray-100 last:border-0 group ${selectedForDelete.includes(m.uid) ? 'bg-red-50/50' : ''}`}
                      >
                        <div className="flex items-center gap-2">
                          <div 
                            className="p-1 cursor-pointer"
                            onClick={(e) => toggleSelectForDelete(e, m.uid)}
                          >
                            <input 
                              type="checkbox" 
                              checked={selectedForDelete.includes(m.uid)}
                              readOnly
                              className="w-3.5 h-3.5 cursor-pointer accent-red-500"
                            />
                          </div>
                          <img src={m.photoURL || '/1.png'} alt="프로필" className="w-6 h-6 rounded-full object-cover border border-gray-200" />
                          <div>
                            <div className="font-bold">{m.displayName} <span className="font-normal text-gray-400 text-[9px]">{m.uid.substring(0,6)}...</span></div>
                            <div className="text-[10px] text-gray-500">{m.email}</div>
                          </div>
                        </div>
                        <button 
                          onClick={(e) => handleDeleteMember(e, m)}
                          className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all p-1"
                          title="유저 데이터 영구 삭제"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                    {members.length === 0 && <div className="p-3 text-center text-gray-400">승인된 유저가 없습니다.</div>}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 수량 선택 */}
          <div className="mb-6">
            <label className="block font-bold mb-1">지급 수량</label>
            <div className="grid grid-cols-4 gap-2 mb-2">
              {[10, 30, 50, 100].map(val => (
                <button
                  key={val}
                  onClick={() => setAmount(val)}
                  className={`py-1.5 rounded border transition-colors ${
                    amount === val ? 'bg-[#ff6600] text-white border-[#ff6600] font-bold' : 'bg-white border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {val}개
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 mt-2">
              <button
                onClick={() => setAmount(0)}
                className={`py-1.5 px-3 rounded border transition-colors whitespace-nowrap ${
                  amount === 0 ? 'bg-[#ff6600] text-white border-[#ff6600] font-bold' : 'bg-white border-gray-300 hover:bg-gray-50'
                }`}
              >
                직접 입력
              </button>
              <input
                type="number"
                disabled={amount !== 0}
                value={customAmount}
                onChange={e => setCustomAmount(e.target.value)}
                placeholder="도토리 개수 입력"
                className="flex-1 border border-gray-300 p-1.5 rounded disabled:bg-gray-100 disabled:text-gray-400 outline-none focus:border-[#ff6600]"
              />
            </div>
          </div>

          <button
            onClick={handleGrant}
            disabled={isSubmitting || !selectedUser}
            className="w-full bg-[#333] text-white font-bold py-2.5 rounded hover:bg-black transition-colors disabled:opacity-50 flex justify-center items-center gap-2"
          >
            {isSubmitting ? '지급 처리 중...' : <><Check size={16} /> 선택한 유저에게 도토리 지급</>}
          </button>

        </div>
      </div>
    </div>
  );
}

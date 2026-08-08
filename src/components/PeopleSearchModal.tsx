import React, { useState, useEffect, useRef } from 'react';
import { collection, query, where, getDocs, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useNavigate } from 'react-router-dom';
import { Search, X, User, ChevronRight } from 'lucide-react';

interface PeopleSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
}

export default function PeopleSearchModal({ isOpen, onClose, initialQuery = '' }: PeopleSearchModalProps) {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [results, setResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSearchTerm(initialQuery);
      setResults([]);
      setHasSearched(false);
      setTimeout(() => inputRef.current?.focus(), 100);
      if (initialQuery.trim()) {
        doSearch(initialQuery.trim());
      }
    }
  }, [isOpen, initialQuery]);

  const doSearch = async (term: string) => {
    if (!term.trim()) return;
    setIsSearching(true);
    setHasSearched(true);
    try {
      // members 컬렉션에서 isApproved된 회원만 검색
      const snap = await getDocs(query(collection(db, 'members'), where('isApproved', '==', true)));
      const allMembers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      // 이름 또는 이메일에서 검색어 포함 여부 (대소문자 무시)
      const lowerTerm = term.toLowerCase();
      const filtered = allMembers.filter((m: any) =>
        m.email !== 'admin@system.internal' && (
          (m.displayName || '').toLowerCase().includes(lowerTerm) ||
          (m.email || '').toLowerCase().includes(lowerTerm)
        )
      );
      setResults(filtered);
    } catch (e) {
      console.error('People search error:', e);
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearch = () => doSearch(searchTerm);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
    if (e.key === 'Escape') onClose();
  };

  const goToMinihompi = (uid: string) => {
    onClose();
    navigate(`/minihompi/${uid}`);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-[9999] flex items-start justify-center pt-[120px]">
      <div className="bg-white w-full max-w-[520px] border border-gray-400 shadow-2xl rounded-sm">
        
        {/* 헤더 */}
        <div className="bg-gradient-to-r from-[#ff6600] to-[#ff3300] p-3 flex justify-between items-center">
          <div className="flex items-center gap-2 text-white">
            <Search size={15} />
            <span className="font-bold text-[13px]">사람검색</span>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* 검색 입력 */}
        <div className="p-4 border-b border-gray-200 bg-[#f9f9f9]">
          <div className="flex gap-2">
            <div className="flex-1 flex items-center border-[2px] border-[#ff3300] bg-white overflow-hidden rounded-[3px]">
              <Search size={14} className="ml-3 text-gray-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                placeholder="이름을 입력하세요"
                className="flex-1 px-2 py-2 outline-none text-[13px] font-bold text-[#333]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={handleKeyDown}
              />
              {searchTerm && (
                <button onClick={() => { setSearchTerm(''); setResults([]); setHasSearched(false); }} className="mr-2 text-gray-300 hover:text-gray-500">
                  <X size={13} />
                </button>
              )}
            </div>
            <button
              onClick={handleSearch}
              disabled={isSearching || !searchTerm.trim()}
              className="bg-[#ff3300] text-white px-5 py-2 font-bold text-[13px] rounded-[3px] hover:brightness-110 disabled:opacity-50 transition-all shrink-0"
            >
              검색
            </button>
          </div>
          <div className="mt-1.5 text-[10px] text-gray-400">이름으로 포레스트 3040 회원을 검색할 수 있습니다.</div>
        </div>

        {/* 검색 결과 */}
        <div className="max-h-[360px] overflow-y-auto custom-scrollbar">
          {isSearching ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2">
              <div className="w-6 h-6 border-2 border-gray-200 border-t-[#ff6600] rounded-full animate-spin"></div>
              <span className="text-[12px] text-gray-400">검색 중...</span>
            </div>
          ) : hasSearched ? (
            results.length > 0 ? (
              <>
                <div className="px-4 py-2 bg-[#f0f0f0] border-b border-gray-200 text-[11px] text-gray-500 font-bold">
                  검색 결과 <span className="text-[#ff3300]">{results.length}명</span>
                </div>
                <ul>
                  {results.map(member => (
                    <li key={member.id}>
                      <button
                        onClick={() => goToMinihompi(member.id)}
                        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[#fff6f2] transition-colors border-b border-gray-100 text-left group"
                      >
                        {/* 프로필 이미지 */}
                        <div className="w-10 h-10 rounded-full bg-[#e1f5fe] border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
                          {member.photoURL ? (
                            <img src={member.photoURL} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <User size={18} className="text-gray-400" />
                          )}
                        </div>
                        {/* 회원 정보 */}
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-[13px] text-[#333] group-hover:text-[#ff6600] transition-colors truncate">
                            {member.displayName || '이름없음'}
                          </div>
                          <div className="text-[11px] text-gray-400 truncate">{member.email || ''}</div>
                        </div>
                        {/* 미니홈피 바로가기 아이콘 */}
                        <div className="flex items-center gap-1 shrink-0 text-[11px] text-[#ff6600] opacity-0 group-hover:opacity-100 transition-opacity">
                          <span className="font-bold">미니홈피</span>
                          <ChevronRight size={13} />
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 gap-2 text-gray-400">
                <User size={32} className="text-gray-200" />
                <div className="text-[13px] font-bold">검색 결과가 없습니다.</div>
                <div className="text-[11px]">
                  <span className="text-[#ff6600] font-bold">"{searchTerm}"</span>에 해당하는 회원이 없습니다.
                </div>
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center py-10 gap-2 text-gray-300">
              <Search size={28} className="text-gray-200" />
              <div className="text-[12px]">이름을 입력하고 검색해보세요</div>
            </div>
          )}
        </div>

        {/* 푸터 */}
        <div className="p-3 border-t border-gray-200 bg-[#f9f9f9] text-center">
          <button onClick={onClose} className="text-[11px] text-gray-500 hover:text-[#ff6600] font-bold hover:underline">
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}

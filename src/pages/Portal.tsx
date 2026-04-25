import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { auth, db } from '../lib/firebase';
import { signInWithPopup, GoogleAuthProvider, OAuthProvider, onAuthStateChanged, signOut, signInAnonymously } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, query, collection, where, updateDoc, serverTimestamp } from 'firebase/firestore';
import { UserCheck, Clock, ShieldAlert, ListMusic } from 'lucide-react';

export default function Portal() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [memberInfo, setMemberInfo] = useState<any>(null);
  const [pendingMembers, setPendingMembers] = useState<any[]>([]);
  const [isAuthInitialized, setIsAuthInitialized] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [isMinimeModalOpen, setIsMinimeModalOpen] = useState(false);
  const [adminListError, setAdminListError] = useState<string | null>(null);
  const showAdminFeatures = isAdminLoggedIn;
  
  const minimeList = ['/1.png', '/2.png'];

  // 관리자 권한 자동 부여 및 회원 정보 감시
  useEffect(() => {
    let unsubMember: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const memberRef = doc(db, 'members', u.uid);
        
        // 실시간 업데이트 리스너 설정을 await 블록 전에 실행하여 아바타 1초 지연을 방지함
        unsubMember = onSnapshot(memberRef, (docSnap) => {
          if (docSnap.exists()) {
            setMemberInfo(docSnap.data());
          }
          setIsAuthInitialized(true);
        }, (err) => {
          console.warn("Member profile listener permission/internal error muted:", err.message);
          setIsAuthInitialized(true);
        });

        // 이미 DB 상에서 관리자인지 확인하여 새로고침 시에도 관리자 모드 유지
        try {
          const adminSnap = await getDoc(doc(db, 'admins', u.uid));
          if (adminSnap.exists()) {
            setIsAdminLoggedIn(true);
          }
        } catch (e) {
          console.log("Admin check skip (or permission denied):", e);
        }

        // 만약 'admin' 아이디로 mock 로그인이 이미 되어있는 상태에서 뒤늦게 구글 로그인을 했다면
        // 즉시 실제 관리자 권한을 부여함
        if (isAdminLoggedIn && !u.isAnonymous) {
          try {
            await setDoc(doc(db, 'admins', u.uid), {
              email: u.email || 'admin@system.internal',
              secret: '8369',
              promotedAt: serverTimestamp(),
              role: 'super_admin'
            });
            await updateDoc(memberRef, { isApproved: true });
            console.log("Promoted to admin");
          } catch (e) {
            console.error("Promotion error:", e);
          }
        }

        // 최초 문서 존재 확인 및 생성 로직
        try {
          const memberSnap = await getDoc(memberRef);
          if (!memberSnap.exists()) {
            const newMember = {
              uid: u.uid,
              email: u.email,
              displayName: u.displayName,
              photoURL: u.photoURL,
              isApproved: false,
              requestedAt: serverTimestamp(),
              minime: '/1.png'
            };
            await setDoc(memberRef, newMember);
          }
        } catch (e) {
          console.error("멤버 데이터 로드/생성 실패:", e);
        }
      } else {
        setMemberInfo(null);
        setIsAuthInitialized(true);
        if (unsubMember) {
          unsubMember();
          unsubMember = null;
        }
      }
    });

    return () => {
      unsubAuth();
      if (unsubMember) (unsubMember as () => void)();
    };
  }, [isAdminLoggedIn]);

  // 관리자 모드일 때 승인 대기 명단 실시간 감시
  useEffect(() => {
    // 관리자 로그인 상태(UI)면 시도함. 실제 권한 부족시 error state로 출력됨
    if (!showAdminFeatures) {
      setPendingMembers([]);
      return;
    }

    const q = query(collection(db, 'members'), where('isApproved', '==', false));
    const unsub = onSnapshot(q, (snapshot) => {
      setPendingMembers(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      setAdminListError(null);
    }, (err) => {
      // 권한 부족 시 콘솔에만 기록 (사용자에게 반복적인 에러 팝업 방지)
      console.log("Admin member list listener error (Silent):", err.message);
      setAdminListError(err.message);
    });

    return () => unsub();
  }, [showAdminFeatures, user]);

  const approveMember = async (uid: string) => {
    try {
      await updateDoc(doc(db, 'members', uid), { isApproved: true });
      alert("회원 승인이 완료되었습니다.");
    } catch (e: any) {
      console.error(e);
      if (e.code === 'permission-denied') {
        alert("승인 권한이 없습니다. (관리자 계정이 아님)");
      } else {
        alert("승인 처리 중 오류 발생");
      }
    }
  };

  const handleEmailLogin = async () => {
    if (email === 'admin' && password === '8369') {
      setIsAdminLoggedIn(true); // 우선 UI는 즉시 관리자 모드로 전환
      
      try {
        // 배경에서 익명 로그인 시도 (데이터베이스 권한용)
        let currentUser = auth.currentUser;
        
        // 만약 이미 로그인된 유저가 있다면 (구글 로그인 등), 그 유저에게 권한을 부여
        if (currentUser) {
          await setDoc(doc(db, 'admins', currentUser.uid), {
            email: currentUser.email || 'admin@system.internal',
            secret: '8369',
            promotedAt: serverTimestamp(),
            role: 'super_admin'
          });
          await updateDoc(doc(db, 'members', currentUser.uid), { isApproved: true });
          alert("현재 계정에 관리자 권한이 동기화되었습니다.");
          return;
        }

        // 로그인된 유저가 없다면 익명 로그인 시도
        try {
          const cred = await signInAnonymously(auth);
          currentUser = cred.user;

          if (currentUser) {
            await setDoc(doc(db, 'admins', currentUser.uid), {
              email: 'admin@system.internal',
              secret: '8369',
              promotedAt: serverTimestamp(),
              role: 'super_admin'
            });
            
            const savedMinime = localStorage.getItem('admin_custom_minime') || '/1.png';
            const memberRef = doc(db, 'members', currentUser.uid);
            await setDoc(memberRef, {
              uid: currentUser.uid,
              email: 'admin@system.internal',
              displayName: '최고관리자',
              photoURL: savedMinime,
              isApproved: true,
              minime: savedMinime,
              requestedAt: serverTimestamp()
            });
            alert("관리자 모드로 접속되었습니다.");
          }
        } catch (authErr: any) {
          // AI Studio 콘솔 에러 루프를 막기 위해 console.error 대신 console.warn 사용
          console.warn("Background auth skipped:", authErr.message);
          if (authErr.code === 'auth/admin-restricted-operation' || authErr.code === 'auth/operation-not-allowed') {
            alert("관리자 모드로 접속되었습니다. (미리보기)\n\n실제 회원 승인을 처리하려면 Firebase 콘솔(Authentication)에서 '익명(Anonymous) 로그인'을 활성화해주세요.");
          }
        }
      } catch (e: any) {
        console.error("Admin action error:", e);
        alert("관리자 권한 설정 중 오류가 발생했습니다.");
      }
    } else {
      alert("이메일 회원가입이 아직 준비되지 않았습니다.\n일반 사용자는 아래의 구글로그인을 이용해주세요.");
    }
  };

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') return;
      console.error(error);
      if (error.code === 'auth/unauthorized-domain') {
        alert("현재 접속하신 도메인이 Firebase 승인 목록에 없습니다.\n\n해결방법 1: 우측 상단의 '새 탭에서 열기' 버튼을 클릭해서 연 뒤 로그인해보세요.\n\n해결방법 2: Firebase Console > Authentication > Settings > Authorized domains 에 현재 주소(가운데 '-dev-'나 '-pre-' 포함)를 추가해주세요.");
      } else {
        alert(`로그인 중 오류가 발생했습니다: ${error.message}`);
      }
    }
  };

  const handleKakaoLogin = async () => {
    try {
      // 카카오 로그인은 Firebase OIDC 커스텀 프로바이더로 연동해야 동작합니다.
      const provider = new OAuthProvider('oidc.kakao');
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error("Kakao Login Error:", error);
      alert("카카오 로그인을 활성화하려면 별도의 서버 설정(Firebase Console 연동)이 필요합니다.");
    }
  };

  const updateMinime = async (newMinime: string) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'members', user.uid), {
        minime: newMinime
      });
      // 관리자 모크 로그인 시 익명 유저가 계속 바뀌므로 로컬스토리지에 저장해 유지
      if (isAdminLoggedIn) {
        localStorage.setItem('admin_custom_minime', newMinime);
      }
      setIsMinimeModalOpen(false);
    } catch (error) {
      console.error("Minime update error:", error);
      alert("미니미 변경 중 오류가 발생했습니다.");
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.warn("Logout error:", e);
    } finally {
      setIsAdminLoggedIn(false);
      setEmail('');
      setPassword('');
      setUser(null);
      setMemberInfo(null);
    }
  };

  return (
    <div className="min-h-screen bg-white font-['Dotum', '돋움', sans-serif] text-[#333] text-[12px] pb-10">
      {/* 최상단 네비게이션 */}
      <div className="border-b border-gray-200 bg-[#f9f9f9]">
        <div className="max-w-[980px] mx-auto flex justify-between items-center py-1.5 text-[11px] text-gray-500">
          <div className="flex gap-2">
            <span className="hover:underline cursor-pointer">네이트를 시작페이지로</span>
            <span>|</span>
            <span className="hover:underline cursor-pointer">쥬니어네이버</span>
          </div>
          <div className="flex gap-3">
            <span className="font-bold text-black hover:underline cursor-pointer">NATE</span>
            <span className="hover:underline cursor-pointer">메일</span>
            <span className="hover:underline cursor-pointer">뉴스</span>
            <span className="hover:underline cursor-pointer">판</span>
            <span className="hover:underline cursor-pointer">네이트온</span>
            <span className="hover:underline cursor-pointer">싸이월드</span>
          </div>
        </div>
      </div>

      {/* 헤더 영역 (검색창, 메뉴) */}
      <div className="max-w-[980px] mx-auto pt-6 pb-3 flex items-center justify-between border-b-[3px] border-[#ff6600]">
        
        {/* 로고 */}
        <div className="flex flex-col items-center gap-1 cursor-pointer" onClick={() => navigate('/')}>
          <div className="w-[64px] h-[64px] bg-[#ff6600] rounded-full flex items-center justify-center text-white text-3xl font-bold shadow-inner">
            ☻
          </div>
          <div className="font-black text-[15px] text-[#333] tracking-tighter">FOREST<span className="text-[#ff6600]">3040</span></div>
        </div>

        {/* 중앙 검색 영역 */}
        <div className="flex-1 px-8">
          <div className="flex items-center gap-5 mb-3 text-[13px] font-bold text-[#333]">
            <span className="text-[#ff6600] cursor-pointer">미니홈피</span>
            <span className="cursor-pointer hover:underline">블로그</span>
            <span className="cursor-pointer hover:underline">클럽</span>
            <span className="cursor-pointer hover:underline">선물가게</span>
            <span className="cursor-pointer hover:underline">뮤직</span>
            <span className="cursor-pointer hover:underline">동영상</span>
          </div>
          <div className="flex items-center">
            <div className="border-[3px] border-[#ff3300] flex w-[420px] rounded-[3px] overflow-hidden">
              <select className="px-2 py-1.5 outline-none border-r border-gray-300 text-gray-600 bg-white font-bold">
                <option>통합검색</option>
                <option>사람검색</option>
              </select>
              <input type="text" className="flex-1 px-3 outline-none font-bold text-[#ff3300]" />
              <button className="bg-[#ff3300] text-white px-5 py-1.5 font-bold text-[14px]">검색</button>
            </div>
            <div className="ml-4 text-gray-500 font-bold text-[12px] flex items-center gap-1 cursor-pointer hover:underline">
              <span className="text-[#ff3300]">🔍 사람검색</span>
            </div>
          </div>
        </div>
        
        {/* 우측 상단 배너 */}
        <div className="w-[200px] cursor-pointer">
          <img src="https://picsum.photos/seed/adbanner/200/70" alt="ad" className="border border-gray-200" />
        </div>
      </div>

      {/* 메인 콘텐츠 3단 그리드 */}
      <div className="max-w-[980px] mx-auto mt-4 grid grid-cols-[210px_1fr_240px] gap-4">
        
        {/* 왼쪽 컬럼 (로그인 박스 & 메뉴) */}
        <div>
          {/* 로그인 / 내 정보 박스 */}
          <div className="border border-gray-300 bg-[#f9f9f9] p-3 mb-4 ring-1 ring-white shadow-sm min-h-[220px]">
            {!isAuthInitialized ? (
              <div className="flex flex-col items-center justify-center h-full pt-10">
                <div className="w-6 h-6 border-2 border-gray-200 border-t-[#ff6600] rounded-full animate-spin mb-2"></div>
                <div className="text-[10px] text-gray-500">정보를 불러오는 중입니다...</div>
              </div>
            ) : (user || isAdminLoggedIn) ? (
              <div className="flex flex-col">
                {/* 미니미 변경 모달 */}
      {isMinimeModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-[400px] border border-gray-400 shadow-2xl relative">
            <div className="bg-[#f0f0f0] border-b border-gray-300 p-2 flex justify-between items-center">
              <span className="font-bold text-[12px] text-gray-700">미니미 변경</span>
              <button onClick={() => setIsMinimeModalOpen(false)} className="text-gray-500 hover:text-red-500 font-bold">×</button>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-2 gap-4">
                {minimeList.map((src, idx) => (
                  <div 
                    key={idx}
                    className={`border-2 p-4 cursor-pointer flex flex-col items-center gap-2 rounded-lg transition-all ${memberInfo?.minime === src ? 'border-[#ff6600] bg-[#fffaf5]' : 'border-gray-200 hover:border-gray-300'}`}
                    onClick={() => updateMinime(src)}
                  >
                    <div className="w-[100px] h-[100px] bg-[#e1f5fe]/30 rounded-lg flex items-center justify-center relative overflow-hidden">
                      <div className="absolute top-1 left-2 w-4 h-4 bg-blue-100/40 rounded-full blur-[2px]"></div>
                      <img src={src} alt={`miinime-${idx}`} className="w-[80px] h-[80px] object-contain relative z-10" />
                    </div>
                    <span className={`text-[11px] font-bold ${memberInfo?.minime === src ? 'text-[#ff6600]' : 'text-gray-500'}`}>
                      {idx + 1}번 미니미 {memberInfo?.minime === src && '(사용중)'}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-6 text-center">
                <button 
                  onClick={() => setIsMinimeModalOpen(false)}
                  className="w-full bg-[#aaa] text-white py-2 font-bold text-[13px] rounded-lg hover:bg-gray-500"
                >
                  닫기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 헤더 */}
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-[12px] text-[#333]">{showAdminFeatures ? '포레스트(관리자)' : user?.displayName || '게스트'}님</span>
                  <div className="flex gap-1">
                    <span className="text-[10px] text-gray-500 hover:underline cursor-pointer">내 정보수정</span>
                    <button onClick={handleLogout} className="text-[10px] border border-gray-300 bg-white px-1 py-px text-gray-500 hover:bg-gray-50">로그아웃</button>
                  </div>
                </div>

                {/* 상단 통계 (일촌, 메일, 쪽지) */}
                <div className="flex gap-2 text-[11px] font-bold text-[#333] mb-1.5 ml-1">
                  <span>일촌ON <span className="text-[#ff6600]">0</span></span>
                  <span className="text-gray-300">|</span>
                  <span>메일 <span className="text-[#ff6600]">0</span></span>
                  <span className="text-gray-300">|</span>
                  <span>쪽지 <span className="text-[#ff6600]">0</span></span>
                </div>

                {/* 미니미 및 주요 활동 정보 */}
                <div className="flex gap-2 mb-2 border-t border-dotted border-gray-300 pt-2 pb-1 bg-white ring-1 ring-gray-100 p-2 rounded-sm shadow-[inset_0_1px_3px_rgba(0,0,0,0.05)]">
                  {/* 프로필 이미지 (미니미) - 구름 배경 느낌 */}
                  <div 
                    className="w-[85px] h-[95px] bg-[#e1f5fe] border border-gray-200 flex items-center justify-center overflow-hidden shrink-0 relative rounded-sm cursor-pointer hover:ring-2 hover:ring-[#ff6600]/30 transition-all group/minime"
                    onClick={() => (user || isAdminLoggedIn) && setIsMinimeModalOpen(true)}
                    title="클릭하여 미니미 변경"
                  >
                    {/* 단순 구름 효과 장식 */}
                    <div className="absolute top-1 left-2 w-4 h-4 bg-white/60 rounded-full blur-[2px]"></div>
                    <div className="absolute top-4 right-2 w-6 h-4 bg-white/40 rounded-full blur-[3px]"></div>
                    <div className="absolute bottom-2 left-4 w-8 h-5 bg-white/50 rounded-full blur-[4px]"></div>
                    
                    <img 
                      src={memberInfo?.minime || "/1.png"} 
                      alt="Avatar" 
                      className="w-[75px] h-[75px] object-contain relative z-10 group-hover/minime:scale-110 transition-transform" 
                      referrerPolicy="no-referrer"
                    />
                    
                    {/* 변경 오버레이 */}
                    <div className="absolute inset-0 bg-black/10 opacity-0 group-hover/minime:opacity-100 flex items-center justify-center transition-opacity z-20">
                      <span className="text-[10px] text-white font-bold bg-black/40 px-1 rounded-sm">CHANGE</span>
                    </div>
                  </div>

                  {/* 우측 세부 통계 */}
                  <div className="flex-1 text-[11px] flex flex-col gap-0.5 text-gray-500 justify-start pl-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-[55px] shrink-0">오늘방문자</span> 
                      <span className="text-[#ff6600] font-bold">0</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-[55px] shrink-0">새게시물</span> 
                      <span className="text-[#ff6600] font-bold">0</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-[55px] shrink-0">일촌신청</span> 
                      <span className="text-[#ff6600] font-bold">0</span>
                    </div>
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="w-[55px] shrink-0 text-[#aaa]">초대</span> 
                      <span className="text-[#aaa] font-bold">0</span>
                    </div>

                    {/* 도토리 영역 */}
                    <div className="flex items-center gap-2 mt-1 border-t border-gray-100 pt-1.5">
                      <div className="flex items-center gap-1">
                        <span className="text-[14px]">🌰</span>
                        <span className="text-[#ff6600] font-bold">0</span>
                      </div>
                      <button className="border border-gray-300 bg-white px-1 py-0.5 text-[10px] text-gray-600 rounded-sm hover:bg-gray-50 flex items-center justify-center font-bold">
                        충전
                      </button>
                    </div>
                  </div>
                </div>

                {/* 내 미니홈피 가기 버튼 - 디자인 수정 */}
                {memberInfo && !memberInfo.isApproved && !showAdminFeatures ? (
                  <div className="bg-[#fff4e5] border border-[#ffcc80] p-2 rounded-sm mb-2 text-center">
                    <div className="flex items-center justify-center gap-1 text-[#e65100] font-bold text-[11px] mb-1">
                      <Clock size={12} /> 승인 대기 중
                    </div>
                    <div className="text-[10px] text-gray-600 leading-tight">
                      관리자의 승인이 필요합니다.<br/>잠시만 기다려주세요!
                    </div>
                  </div>
                ) : (
                  <div className="mb-3 space-y-1.5">
                    <button 
                      onClick={() => navigate(`/minihompi/${showAdminFeatures ? 'admin' : user?.uid}`, showAdminFeatures ? { state: { isAdmin: true } } : {})}
                      className="w-full h-9 bg-[#aaa] bg-gradient-to-b from-[#bbb] to-[#888] border border-[#777] text-white font-bold text-[13px] rounded-[10px] hover:brightness-105 active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center gap-2 shadow-[0_1px_2px_rgba(0,0,0,0.2)]"
                    >
                      <span className="text-[12px] opacity-80">▶</span> 내 미니홈피 가기
                    </button>
                    {!showAdminFeatures && (
                      <button 
                        onClick={() => navigate(`/minihompi/admin`)}
                        className="w-full h-9 bg-[#488e17] bg-gradient-to-b from-[#5aa922] to-[#397211] border border-[#2b590e] text-white font-bold text-[13px] rounded-[10px] hover:brightness-105 active:shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] flex items-center justify-center gap-2 shadow-[0_1px_2px_rgba(0,0,0,0.2)]"
                      >
                        <span className="text-[12px] opacity-80">▶</span> 포레스트 미니홈피 가기
                      </button>
                    )}
                  </div>
                )}

                {/* 관리자 승인 메뉴 (관리자 권한 있을 때만 노출) */}
                {showAdminFeatures && (
                  <div className="mb-3 border-2 border-[#ff6600] p-2 bg-white rounded-sm shadow-sm">
                    <div className="flex items-center justify-between gap-1 text-[#ff6600] font-bold text-[11px] mb-2 border-b border-[#ff6600]/20 pb-1">
                       <span className="flex items-center gap-1"><UserCheck size={14} /> 가입 승인 관리</span>
                       <span className="bg-[#ff6600] text-white px-1 rounded-full text-[9px]">{pendingMembers.length}</span>
                    </div>
                    
                    {adminListError ? (
                      <div className="py-2 text-center flex flex-col items-center">
                        <div className="text-[11px] text-red-500 mb-1 font-bold">권한이 차단되었습니다!</div>
                        <div className="text-[9px] text-gray-500 max-w-[160px] break-keep mb-2 leading-relaxed">
                          현재 익명 로그인(Anonymous Auth)이 활성화되지 않은 상태에서 접근을 시도하여 시스템에서 차단(Permission denied)했습니다.
                        </div>
                        <a 
                          href="https://console.firebase.google.com/project/cyworld3040/authentication/providers" 
                          target="_blank" 
                          rel="noreferrer"
                          className="bg-blue-500 text-white px-2 py-1 rounded text-[10px] font-bold hover:bg-blue-600 transition-colors shadow-sm"
                        >
                          본진 Firebase 활성화하러 가기 &rarr;
                        </a>
                      </div>
                    ) : pendingMembers.length > 0 ? (
                      <div className="flex flex-col gap-2 max-h-[150px] overflow-y-auto custom-scrollbar pr-1">
                        {pendingMembers.map(m => (
                          <div key={m.id} className="flex items-center justify-between gap-1 border-b border-gray-100 pb-1">
                             <div className="flex items-center gap-1 truncate">
                                <img src={m.photoURL} alt="" className="w-4 h-4 rounded-full border border-gray-200" />
                                <span className="truncate text-[10px] font-bold text-gray-700">{m.displayName || m.email}</span>
                             </div>
                             <button 
                               onClick={() => approveMember(m.id)}
                               className="shrink-0 bg-[#ff6600] text-white px-1.5 py-0.5 rounded-sm text-[9px] hover:bg-[#e55000] font-bold transition-colors"
                             >
                               승인
                             </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-4 text-center">
                        <div className="text-[10px] text-gray-400 mb-1">승인 대기 중인 회원이 없습니다.</div>
                        <div className="text-[9px] text-gray-300">새로운 지체가 가입하면 여기에 나타납니다.</div>
                      </div>
                    )}
                  </div>
                )}

                {/* 하단 유틸 메뉴 */}
                <div className="flex justify-between items-center text-[10px] text-gray-500 mb-2 px-1 border-t border-gray-200 pt-2">
                   <button className="hover:underline flex items-center gap-1 font-bold text-gray-600">
                    <ListMusic size={11} className="text-gray-400" />
                    내 BGM앨범
                  </button>
                  <span className="text-gray-300">|</span>
                  <button className="hover:underline flex items-center gap-1 font-bold text-gray-600">
                    <span className="bg-[#3eb3c7] rounded-full w-3 h-3 flex items-center justify-center text-[8px] text-white">📧</span>
                    문자보내기
                  </button>
                </div>

                {/* 바로가기 드롭다운 */}
                <select className="w-full border border-gray-300 text-[11px] p-1 text-gray-600 outline-none hover:border-gray-400">
                  <option>바로가기</option>
                  <option>내 블로그</option>
                  <option>내 클럽</option>
                </select>

              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex justify-end gap-2 text-[10px] text-gray-500 mb-1">
                  <span className="flex items-center gap-1"><input type="checkbox" /> 보안 1단계</span>
                  <span className="flex items-center gap-1"><input type="checkbox" /> IP보안</span>
                </div>
                <div className="flex gap-1 mb-1">
                  <div className="flex flex-col gap-1 flex-1">
                    <input 
                      type="text" 
                      placeholder="이메일 입력 (관리자는 'admin')" 
                      className="border border-gray-300 px-1.5 py-1 text-[11px] outline-none hover:border-[#ff6600] focus:bg-[#f0f8ff]" 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleEmailLogin()}
                    />
                    <input 
                      type="password" 
                      placeholder="비밀번호" 
                      className="border border-gray-300 px-1.5 py-1 text-[11px] outline-none hover:border-[#ff6600] focus:bg-[#f0f8ff]" 
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleEmailLogin()}
                    />
                  </div>
                  <button onClick={handleEmailLogin} className="w-[56px] border border-[#555] bg-gradient-to-b from-white to-[#e6e6e6] text-[#333] font-bold hover:brightness-95">
                    로그인
                  </button>
                </div>
                <div className="flex justify-between text-[11px] text-gray-500 mb-2 px-1">
                  <span className="hover:underline cursor-pointer">회원가입</span>
                  <span className="hover:underline cursor-pointer">아이디/비밀번호찾기</span>
                </div>
                <div className="flex flex-col gap-1">
                  <button 
                    onClick={handleLogin} 
                    className="w-full bg-white border border-[#4285F4] text-[#4285F4] py-1.5 font-bold flex items-center justify-center gap-2 hover:bg-[#f2f6ff]"
                  >
                    <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="G" className="w-4 h-4" />
                    Google로 1초 가입/로그인
                  </button>
                  <button 
                    onClick={handleKakaoLogin} 
                    className="w-full bg-[#FEE500] border border-[#FEE500] text-[#191919] py-1.5 font-bold flex items-center justify-center gap-2 hover:bg-[#ebd300]"
                  >
                    <img src="https://upload.wikimedia.org/wikipedia/commons/e/e3/KakaoTalk_logo.svg" alt="K" className="w-4 h-4" />
                    카카오계정으로 1초 가입/로그인
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 왼쪽 배너 */}
          <div className="mb-4">
            <img src="https://picsum.photos/seed/ad3/210/100" alt="ad" className="border border-gray-200" />
            <div className="text-[10px] font-bold text-center mt-1 text-gray-500">포근한 3040 미니룸 스킨 출시!</div>
          </div>

          {/* 서비스 카테고리 */}
          <div className="border border-gray-300 bg-white">
            <div className="bg-[#f0f0f0] p-1.5 text-[11px] font-bold border-b border-gray-300">FOREST 서비스</div>
            <div className="p-3 text-[12px] flex flex-col gap-2">
              <div className="flex gap-4">
                <span className="font-bold text-[#ff6600] w-[60px] cursor-pointer hover:underline">미니홈피</span>
                <span className="text-gray-600 cursor-pointer hover:underline">뮤직</span>
              </div>
              <div className="flex gap-4">
                <span className="font-bold w-[60px] cursor-pointer hover:underline">클럽</span>
                <span className="text-gray-600 cursor-pointer hover:underline">동영상</span>
              </div>
              <div className="flex gap-4">
                <span className="text-gray-600 w-[60px] cursor-pointer hover:underline">블로그</span>
                <span className="text-gray-600 cursor-pointer hover:underline">뉴스</span>
              </div>
            </div>
            <div className="bg-[#f9f9f9] border-t border-gray-300 p-2 text-center text-[11px] font-bold text-gray-500 cursor-pointer hover:text-[#ff6600]">
              ▶ 선물가게 바로가기
            </div>
          </div>
        </div>

        {/* 중앙 컬럼 (대형 배너 & 뉴스) */}
        <div className="flex flex-col gap-4">
          
          {/* 최상단 프로모션 배너 */}
          <div className="border-[3px] border-[#ff3300] bg-[#fff6f6] h-[100px] flex justify-between items-center px-6 relative cursor-pointer group overflow-hidden">
            <div className="absolute right-0 top-0 bottom-0 w-[200px] bg-[url('https://picsum.photos/seed/dance/300/100')] bg-cover opacity-50"></div>
            <div className="relative z-10">
              <h2 className="text-[22px] font-black text-[#ff3300] tracking-tighter mb-1">겨울수련회 사전등록 오픈!</h2>
              <p className="text-[13px] font-bold text-[#333]">12.15 ~ 12.16 등록하고 도토리 50개 즉시지급 받자!!</p>
            </div>
            <div className="relative z-10 w-[70px] h-[70px] bg-[#ff3300] text-white rounded-full flex items-center justify-center font-bold shadow-lg group-hover:scale-105 transition-transform">
              GO!
            </div>
          </div>

          {/* 슬라이드 배너 영역 */}
          <div className="border border-gray-300 h-[140px] flex overflow-hidden cursor-pointer">
            <div className="flex-1 bg-gradient-to-r from-[#4facfe] to-[#00f2fe] p-5 flex flex-col justify-center">
              <span className="bg-white/20 text-white w-max px-2 py-0.5 text-[10px] font-bold mb-2">포레스트 TODAY 이벤트</span>
              <h3 className="text-white text-xl font-bold mb-1">오늘을 위해 준비했어</h3>
              <p className="text-white text-[12px] opacity-90">일촌 파도타기로 새 지체를 만나보세요</p>
            </div>
            <div className="w-[180px] bg-[url('https://picsum.photos/seed/deco/180/140')] bg-cover"></div>
          </div>

          {/* 뉴스 & 새소식 보드 */}
          <div className="border border-gray-300 p-4 bg-white mt-1">
            <div className="flex justify-between items-end mb-3 border-b-2 border-[#555] pb-1">
              <div className="font-bold text-[14px]">시냇가푸른나무교회 소식</div>
              <div className="text-[11px] flex gap-3 text-gray-500 font-bold">
                <span className="text-[#333]">종합</span>
                <span className="hover:underline cursor-pointer">청년부</span>
                <span className="hover:underline cursor-pointer">예배</span>
                <span className="hover:underline cursor-pointer">선교</span>
              </div>
            </div>
            <ul className="space-y-[7px] text-[12px] text-[#333]">
              <li className="flex gap-2 items-center hover:cursor-pointer group">
                <span className="text-white bg-gray-400 text-[9px] px-1 py-0.5">공지</span>
                <span className="group-hover:underline">돌아오는 주일 셀 편성 결과 안내 (11월부터 적용)</span>
              </li>
              <li className="flex gap-2 items-center hover:cursor-pointer group">
                <span className="text-white bg-red-400 text-[9px] px-1 py-0.5">HOT</span>
                <span className="group-hover:underline font-bold text-[#ff3300]">수련회 신청 시작, 조기 마감 주의!</span>
              </li>
              <li className="flex gap-2 items-center hover:cursor-pointer group">
                <span className="text-white bg-gray-400 text-[9px] px-1 py-0.5">보도</span>
                <span className="group-hover:underline text-gray-600">"청년의 때에 창조주를 기억하라" - 주일 설교 요약</span>
              </li>
              <li className="flex gap-2 items-center hover:cursor-pointer group">
                <span className="text-white bg-gray-400 text-[9px] px-1 py-0.5">안내</span>
                <span className="group-hover:underline text-gray-600">수련회 조별 회식비 지원 공지 (영수증 필수)</span>
              </li>
              <li className="flex gap-2 items-center hover:cursor-pointer group">
                <span className="text-white bg-[#5a8ba8] text-[9px] px-1 py-0.5">모임</span>
                <span className="group-hover:underline text-gray-600">포레스트 3040 미니홈피 오픈 기념 치킨 파티</span>
              </li>
            </ul>
          </div>
        </div>

        {/* 오른쪽 컬럼 (실시간 검색, 추천 샵 등) */}
        <div className="flex flex-col gap-4">
          
          {/* 실시간 검색어 박스 */}
          <div className="border border-gray-300 bg-white">
            <div className="bg-[#f0f0f0] p-1.5 flex justify-between items-center border-b border-gray-300">
              <span className="font-bold text-[11px]">실시간 검색어</span>
              <div className="flex">
                <button className="border border-gray-300 w-[18px] h-[16px] flex items-center justify-center text-[8px] bg-white text-gray-500">▲</button>
                <button className="border border-gray-300 w-[18px] h-[16px] flex items-center justify-center text-[8px] bg-white text-gray-500 ml-[-1px]">▼</button>
              </div>
            </div>
            <div className="p-2.5 flex flex-col gap-[5px] text-[12px]">
              <div className="flex justify-between items-center hover:bg-gray-50 cursor-pointer">
                <div className="flex gap-2 w-full"><span className="text-[#ff3300] font-bold w-[12px]">1</span><span className="hover:underline">겨울 수련회</span></div>
                <span className="text-[#ff3300] text-[9px] w-[20px] text-right">▲ 24</span>
              </div>
              <div className="flex justify-between items-center hover:bg-gray-50 cursor-pointer">
                <div className="flex gap-2 w-full"><span className="text-[#ff3300] font-bold w-[12px]">2</span><span className="hover:underline">찬양팀 라인업</span></div>
                <span className="text-gray-400 text-[9px] w-[20px] text-right">-</span>
              </div>
              <div className="flex justify-between items-center hover:bg-gray-50 cursor-pointer">
                <div className="flex gap-2 w-full"><span className="text-gray-500 font-bold w-[12px]">3</span><span className="hover:underline">수련회 회비</span></div>
                <span className="text-[#ff3300] text-[9px] w-[20px] text-right">▲ 12</span>
              </div>
              <div className="flex justify-between items-center hover:bg-gray-50 cursor-pointer">
                <div className="flex gap-2 w-full"><span className="text-gray-500 font-bold w-[12px]">4</span><span className="hover:underline">조편성 결과</span></div>
                <span className="text-[#333] text-[9px] w-[20px] text-right">▼ 5</span>
              </div>
              <div className="flex justify-between items-center hover:bg-gray-50 cursor-pointer">
                <div className="flex gap-2 w-full"><span className="text-gray-500 font-bold w-[12px]">5</span><span className="hover:underline">오늘의 식단</span></div>
                <span className="text-[#ff3300] text-[9px] w-[20px] text-right">▲ 2</span>
              </div>
            </div>
          </div>

          {/* 우측 중앙 광고/이벤트 박스 */}
          <div className="bg-[#f2fbff] border border-[#aedff3] h-[120px] flex flex-col justify-center items-center text-center cursor-pointer hover:bg-[#e4ebf0]">
            <div className="text-[24px] font-black tracking-tighter text-[#ff6600] leading-none mb-1">2024.12</div>
            <div className="text-[13px] font-bold text-[#649cb4]">포레스트의<br/>새로운 생각!</div>
          </div>

          {/* 선물가게 프리뷰 */}
          <div className="border border-gray-300 bg-white">
            <div className="bg-[#f0f0f0] p-1.5 flex justify-between items-center border-b border-gray-300">
              <span className="font-bold text-[11px] text-[#ff6600]">선물가게</span>
              <span className="text-[9px] text-gray-500">스킨 | 미니미 | 음악 <span className="border border-gray-300 px-0.5 ml-1 bg-white cursor-pointer">+</span></span>
            </div>
            <div className="p-2 grid grid-cols-2 gap-2">
              <div className="flex flex-col items-center group cursor-pointer">
                <div className="w-[85px] h-[85px] border border-gray-200 mb-1 overflow-hidden">
                  <img src="https://picsum.photos/seed/gift1/85/85" className="w-full h-full object-cover group-hover:scale-110 transition-transform" alt="gift" />
                </div>
                <span className="text-[11px] text-center leading-tight group-hover:underline">스킨 눈내리는 마을</span>
              </div>
              <div className="flex flex-col items-center group cursor-pointer">
                <div className="w-[85px] h-[85px] border border-gray-200 mb-1 overflow-hidden">
                  <img src="https://picsum.photos/seed/gift2/85/85" className="w-full h-full object-cover group-hover:scale-110 transition-transform" alt="gift" />
                </div>
                <span className="text-[11px] text-center leading-tight group-hover:underline">스킨 따스한 방안</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

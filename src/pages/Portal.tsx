import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { auth, db, storage } from '../lib/firebase';
import { signInWithPopup, GoogleAuthProvider, OAuthProvider, onAuthStateChanged, signOut, signInAnonymously } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, query, collection, where, updateDoc, serverTimestamp, deleteDoc, getDocs, orderBy, limit, addDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { UserCheck, UserX, Clock, ShieldAlert, ListMusic, Users } from 'lucide-react';
import MessageInboxModal from '../components/MessageInboxModal';
import MessageSendModal from '../components/MessageSendModal';
import { IlchonInboxModal } from '../components/IlchonInboxModal';
import DotoriRechargeModal from '../components/DotoriRechargeModal';
import MemberManageModal from '../components/MemberManageModal';
import PeopleSearchModal from '../components/PeopleSearchModal';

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
  const [isInboxOpen, setIsInboxOpen] = useState(false);
  const [isMsgSendOpen, setIsMsgSendOpen] = useState(false);
  const [replyReceiver, setReplyReceiver] = useState<{ userId: string; displayName: string } | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [latestNewcomer, setLatestNewcomer] = useState<string>('새가족');
  const [unreadCount, setUnreadCount] = useState(0);
  const [isIlchonInboxOpen, setIsIlchonInboxOpen] = useState(false);
  const [pendingIlchonRequests, setPendingIlchonRequests] = useState<any[]>([]);
  const ilchonAutoPopupShownRef = React.useRef(false);
  const [isRechargeOpen, setIsRechargeOpen] = useState(false);
  const [isMemberManageOpen, setIsMemberManageOpen] = useState(false);
  const [isPeopleSearchOpen, setIsPeopleSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState('통합검색');
  const [myIlchonsSent, setMyIlchonsSent] = useState<any[]>([]);
  const [myIlchonsReceived, setMyIlchonsReceived] = useState<any[]>([]);
  const [retreatPosterUrl, setRetreatPosterUrl] = useState<string | null>(null);
  
  // 수련회 홈페이지 통합 관련 상태
  const [activeNoticeTab, setActiveNoticeTab] = useState('수련회');
  const [expandedNoticeId, setExpandedNoticeId] = useState<string | null>('schedule');
  const [retreatModalContent, setRetreatModalContent] = useState<string | null>(null);
  const noticeAreaRef = useRef<HTMLDivElement>(null);

  // 추가 기능 상태
  const [retreatComments, setRetreatComments] = useState<any[]>([]);
  const [newCommentText, setNewCommentText] = useState('');
  
  const [logoClickCount, setLogoClickCount] = useState(0);
  const [isEasterEggOpen, setIsEasterEggOpen] = useState(false);
  
  const [isRegListOpen, setIsRegListOpen] = useState(false);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  
  // 하드코딩된 사전등록 명단 (방법 B 수동 업데이트)
  const registeredMembers = [
    { name: '김포레', group: '1조' },
    { name: '이스트', group: '2조' },
    { name: '박영희', group: '1조' },
    { name: '최동훈', group: '1조' },
    { name: '강민호', group: '2조' },
    { name: '윤아람', group: '2조' },
  ];

  const handleSearchSubmit = () => {
    if (searchCategory === '사람검색' || searchCategory === '통합검색') {
      setIsPeopleSearchOpen(true);
    }
  };
  
  const baseMinimeList = ['/1.png', '/2.png'];
  const minimeList = showAdminFeatures ? [...baseMinimeList, '/admin.png'] : baseMinimeList;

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
              dotori: 0,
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

  // 임시 마이그레이션: 기존 DB에 남아있는 '최고관리자'를 '포레스트'로 변경
  useEffect(() => {
    const migrateAdminName = async () => {
      try {
        const q = query(collection(db, 'members'), where('email', '==', 'admin@system.internal'));
        const snap = await getDocs(q);
        snap.forEach(d => {
          if (d.data().displayName === '최고관리자') {
            updateDoc(doc(db, 'members', d.id), { displayName: '포레스트' });
          }
        });
      } catch (e) {
        console.log('Migration skipped:', e);
      }
    };
    migrateAdminName();
  }, []);

  // 관리자 모드일 때 승인 대기 명단 실시간 감시
  useEffect(() => {
    // 관리자 로그인 상태(UI)면 시도함. 실제 권한 부족시 error state로 출력됨
    if (!showAdminFeatures) {
      setPendingMembers([]);
      return;
    }

    const q = query(collection(db, 'members'), where('isApproved', '==', false));
    const unsub = onSnapshot(q, (snapshot) => {
      const allPending = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as any));
      // 이메일이나 이름이 없는 비정상 계정(익명 유저 등) 필터링
      const validPending = allPending.filter((m: any) => m.email || m.displayName);
      setPendingMembers(validPending);
      setAdminListError(null);
    }, (err) => {
      // 권한 부족 시 콘솔에만 기록 (사용자에게 반복적인 에러 팝업 방지)
      console.log("Admin member list listener error (Silent):", err.message);
      setAdminListError(err.message);
    });

    return () => unsub();
  }, [showAdminFeatures, user]);

  // 쪽지 실시간 리스너 (일반 유저 + 관리자 'admin' receiverId 병합)
  useEffect(() => {
    if (!user) { setMessages([]); setUnreadCount(0); return; }

    let userMsgs: any[] = [];
    let adminMsgs: any[] = [];
    const merge = () => {
      // 중복 제거 후 병합
      const all = [...userMsgs, ...adminMsgs.filter(a => !userMsgs.find(u => u.id === a.id))];
      setMessages(all);
      setUnreadCount(all.filter(m => !m.isRead && !m.isDeletedByReceiver).length);
    };

    const q1 = query(collection(db, 'messages'), where('receiverId', '==', user.uid));
    const unsub1 = onSnapshot(q1, (snap) => {
      userMsgs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      merge();
    }, (e) => console.log('Message listener (uid) error:', e.message));

    // 관리자일 때: receiverId='admin' 인 쪽지도 수신
    let unsub2 = () => {};
    if (showAdminFeatures) {
      const q2 = query(collection(db, 'messages'), where('receiverId', '==', 'admin'));
      unsub2 = onSnapshot(q2, (snap) => {
        adminMsgs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        merge();
      }, (e) => console.log('Message listener (admin) error:', e.message));
    }

    return () => { unsub1(); unsub2(); };
  }, [user, showAdminFeatures]);

  // 일촌 신청 실시간 리스너 + 로그인 직후 자동 팝업
  useEffect(() => {
    if (!user) { setPendingIlchonRequests([]); ilchonAutoPopupShownRef.current = false; return; }

    let userReqs: any[] = [];
    let adminReqs: any[] = [];
    const merge = () => {
      const all = [...userReqs, ...adminReqs.filter(a => !userReqs.find(u => u.id === a.id))];
      setPendingIlchonRequests(all);
      // 로그인 후 최초 1회, 신청이 있으면 자동 팝업
      if (!ilchonAutoPopupShownRef.current && all.length > 0) {
        ilchonAutoPopupShownRef.current = true;
        setIsIlchonInboxOpen(true);
      }
    };

    const q1 = query(
      collection(db, 'ilchonRequests'),
      where('receiverId', '==', user.uid),
      where('status', '==', 'pending')
    );
    const unsub1 = onSnapshot(q1, (snap) => {
      userReqs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      merge();
    }, (e) => console.log('Ilchon request listener (uid) error:', e.message));

    // 관리자일 때: receiverId='admin' 인 일촌 신청도 수신
    let unsub2 = () => {};
    if (showAdminFeatures) {
      const q2 = query(
        collection(db, 'ilchonRequests'),
        where('receiverId', '==', 'admin'),
        where('status', '==', 'pending')
      );
      unsub2 = onSnapshot(q2, (snap) => {
        adminReqs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        merge();
      }, (e) => console.log('Ilchon request listener (admin) error:', e.message));
    }

    return () => { unsub1(); unsub2(); };
  }, [user, showAdminFeatures]);

  // 내 일촌(승인됨) 실시간 리스너
  useEffect(() => {
    if (!user) {
      setMyIlchonsSent([]);
      setMyIlchonsReceived([]);
      return;
    }
    const q1 = query(collection(db, 'ilchonRequests'), where('requesterId', '==', user.uid), where('status', '==', 'accepted'));
    const q2 = query(collection(db, 'ilchonRequests'), where('receiverId', '==', user.uid), where('status', '==', 'accepted'));
    
    const unsub1 = onSnapshot(q1, (snap) => {
      setMyIlchonsSent(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (e) => console.log('Ilchon sent listener error:', e.message));
    const unsub2 = onSnapshot(q2, (snap) => {
      setMyIlchonsReceived(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (e) => console.log('Ilchon received listener error:', e.message));
    return () => { unsub1(); unsub2(); };
  }, [user?.uid]);

  const myIlchons = [...myIlchonsSent, ...myIlchonsReceived];

  useEffect(() => {
    // 가장 최근 승인된 멤버 1명 가져오기
    const q = query(
      collection(db, 'members'),
      where('isApproved', '==', true),
      orderBy('requestedAt', 'desc'),
      limit(1)
    );
    const unsub = onSnapshot(q, (snap) => {
      if (!snap.empty) {
        setLatestNewcomer(snap.docs[0].data().displayName || '새로운');
      }
    }, (err) => {
      console.warn("Error fetching latest newcomer:", err.message);
      // 복합 인덱스가 없어서 에러가 발생할 경우를 대비한 폴백 로직
      if (err.message.includes('index')) {
        const fallbackQ = query(collection(db, 'members'), limit(20));
        onSnapshot(fallbackQ, (fallbackSnap) => {
          const approved = fallbackSnap.docs.map(d => d.data()).filter(d => d.isApproved);
          // requestedAt 기준으로 내림차순 정렬 (클라이언트 단 처리)
          approved.sort((a, b) => {
            const timeA = a.requestedAt?.toMillis ? a.requestedAt.toMillis() : 0;
            const timeB = b.requestedAt?.toMillis ? b.requestedAt.toMillis() : 0;
            return timeB - timeA;
          });
          if (approved.length > 0) {
            setLatestNewcomer(approved[0].displayName || '새로운');
          }
        });
      }
    });
    return () => unsub();
  }, []);

  // 수련회 기대평 실시간 리스너
  useEffect(() => {
    const q = query(collection(db, 'retreatComments'), orderBy('createdAt', 'desc'), limit(20));
    const unsub = onSnapshot(q, (snapshot) => {
      const comments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setRetreatComments(comments);
    });
    return () => unsub();
  }, []);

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
            
            const savedMinime = localStorage.getItem('admin_custom_minime') || '/admin.png';
            const memberRef = doc(db, 'members', currentUser.uid);
            await setDoc(memberRef, {
              uid: currentUser.uid,
              email: 'admin@system.internal',
              displayName: '포레스트',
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

  useEffect(() => {
    if (window.Kakao && !window.Kakao.isInitialized()) {
      window.Kakao.init('5470bb583a19e4747018f5a47d1334f3');
    }
  }, []);

  const handleOpenMyBgm = () => {
    const targetUserId = showAdminFeatures ? 'admin' : (user?.uid || 'admin');
    navigate(`/minihompi/${targetUserId}`, { state: { tab: '쥬크박스' } });
  };

  const handleShareRetreatKakao = async () => {
    const retreatUrl = window.location.origin;
    let targetImageUrl = retreatPosterUrl;

    if (!targetImageUrl) {
      try {
        const posterRef = ref(storage, 'public_assets/retreat_poster.png');
        try {
          targetImageUrl = await getDownloadURL(posterRef);
        } catch (e) {
          const res = await fetch('/retreat_poster.png');
          const blob = await res.blob();
          const snapshot = await uploadBytes(posterRef, blob);
          targetImageUrl = await getDownloadURL(snapshot.ref);
        }
        setRetreatPosterUrl(targetImageUrl);
      } catch (err) {
        console.error("Poster URL error:", err);
        targetImageUrl = 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=800';
      }
    }

    if (window.Kakao && window.Kakao.Share) {
      window.Kakao.Share.sendDefault({
        objectType: 'feed',
        content: {
          title: '🌿 [FOREST3040] 2026 가을 수련회 초청',
          description: '9월 11일(금)~13일(주일) 2박 3일 | 양평 블루룸스타 리조트!\n수련회 전체 일정 및 신청 정보를 확인해보세요 ✨',
          imageUrl: targetImageUrl,
          link: {
            mobileWebUrl: retreatUrl,
            webUrl: retreatUrl,
          },
        },
        buttons: [
          {
            title: '수련회 소식 보기',
            link: {
              mobileWebUrl: retreatUrl,
              webUrl: retreatUrl,
            },
          },
        ],
      });
    } else {
      navigator.clipboard.writeText(retreatUrl).then(() => {
        alert('수련회 초청 링크가 클립보드에 복사되었습니다!');
      }).catch(() => {
        alert(`수련회 링크: ${retreatUrl}`);
      });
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
      <div className="max-w-[980px] mx-auto pt-6 pb-3 flex flex-col md:flex-row items-center justify-between border-b-[3px] border-[#ff6600] px-2 md:px-0 gap-4 md:gap-0">
        
        {/* 로고 */}
        <div 
          className="flex flex-col items-center gap-1 cursor-pointer select-none" 
          onClick={() => {
            const newCount = logoClickCount + 1;
            setLogoClickCount(newCount);
            if (newCount === 5) {
              setIsEasterEggOpen(true);
              setLogoClickCount(0); // reset
            } else if (newCount > 5 || newCount === 0) {
               navigate('/');
            }
          }}
        >
          <div className="w-[64px] h-[64px] bg-[#ff6600] rounded-full flex items-center justify-center text-white text-3xl font-bold shadow-inner transition-transform active:scale-95">
            ☻
          </div>
          <div className="font-black text-[15px] text-[#333] tracking-tighter">FOREST<span className="text-[#ff6600]">3040</span></div>
        </div>

        {/* 중앙 검색 영역 */}
        <div className="flex-1 w-full md:w-auto px-4 md:px-8">
          <div className="flex items-center justify-center md:justify-start gap-5 mb-3 text-[13px] font-bold text-[#333]">
            <span className="text-[#ff6600] cursor-pointer">미니홈피</span>
            <span className="cursor-pointer hover:underline" onClick={() => {
              setActiveNoticeTab('전체');
              noticeAreaRef.current?.scrollIntoView({ behavior: 'smooth' });
            }}>뉴스</span>
            <span className="cursor-pointer hover:underline font-bold text-[#ff6600]" onClick={() => navigate('/gift-shop')}>선물가게</span>
            <span className="cursor-pointer hover:underline" onClick={() => setIsVideoModalOpen(true)}>수련회 동영상</span>
          </div>
          <div className="flex items-center justify-center md:justify-start">
            <div className="border-[3px] border-[#ff3300] flex w-full md:w-[420px] rounded-[3px] overflow-hidden">
              <select
                className="px-2 py-1.5 outline-none border-r border-gray-300 text-gray-600 bg-white font-bold"
                value={searchCategory}
                onChange={(e) => setSearchCategory(e.target.value)}
              >
                <option>통합검색</option>
                <option>사람검색</option>
              </select>
              <input
                type="text"
                className="flex-1 px-3 outline-none font-bold text-[#ff3300]"
                placeholder="검색어를 입력하세요"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearchSubmit()}
              />
              <button
                onClick={handleSearchSubmit}
                className="bg-[#ff3300] text-white px-5 py-1.5 font-bold text-[14px] hover:brightness-110 transition-all"
              >
                검색
              </button>
            </div>
            <div
              className="ml-4 text-gray-500 font-bold text-[12px] flex items-center gap-1 cursor-pointer hover:underline"
              onClick={() => { setSearchCategory('사람검색'); setIsPeopleSearchOpen(true); }}
            >
              <span className="text-[#ff3300]">🔍 사람검색</span>
            </div>
          </div>
        </div>
        
        {/* 우측 상단 배너 */}
        <div className="w-full md:w-[200px] cursor-pointer flex justify-center mt-2 md:mt-0">
          <img src="https://picsum.photos/seed/adbanner/200/70" alt="ad" className="border border-gray-200 hidden md:block" />
        </div>
      </div>

      {/* 메인 콘텐츠 3단 그리드 */}
      <div className="max-w-[980px] mx-auto mt-4 flex flex-col md:grid md:grid-cols-[210px_1fr_240px] gap-4 px-2 md:px-0">
        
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
                <div className="flex justify-between items-center mb-1 gap-1 min-w-0">
                  <span className="font-bold text-[12px] text-[#333] truncate whitespace-nowrap" title={showAdminFeatures ? '포레스트(관리자)' : user?.displayName || '게스트'}>
                    {showAdminFeatures ? '포레스트(관리자)' : user?.displayName || '게스트'}님
                  </span>
                  <div className="flex gap-1 shrink-0">
                    <span className="text-[10px] text-gray-500 hover:underline cursor-pointer whitespace-nowrap">내 정보수정</span>
                    <button onClick={handleLogout} className="text-[10px] border border-gray-300 bg-white px-1 py-px text-gray-500 hover:bg-gray-50 whitespace-nowrap">로그아웃</button>
                  </div>
                </div>

                {/* 상단 통계 (일촌, 메일, 쪽지) */}
                <div className="flex gap-2 text-[11px] font-bold text-[#333] mb-1.5 ml-1">
                  <span>일촌ON <span className="text-[#ff6600]">0</span></span>
                  <span className="text-gray-300">|</span>
                  <span>메일 <span className="text-[#ff6600]">0</span></span>
                  <span className="text-gray-300">|</span>
                  <button onClick={() => setIsInboxOpen(true)} className="hover:underline">
                    쪽지 <span className={unreadCount > 0 ? 'text-[#ff6600] animate-pulse' : 'text-[#ff6600]'}>{unreadCount}</span>
                  </button>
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
                      <button
                        onClick={() => pendingIlchonRequests.length > 0 && setIsIlchonInboxOpen(true)}
                        className={pendingIlchonRequests.length > 0 ? 'text-[#ff6600] font-bold hover:underline cursor-pointer' : 'text-[#ff6600] font-bold'}
                      >
                        {pendingIlchonRequests.length}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="w-[55px] shrink-0 text-[#aaa]">초대</span> 
                      <span className="text-[#aaa] font-bold">0</span>
                    </div>

                    {/* 도토리 영역 */}
                    <div className="flex items-center gap-2 mt-1 border-t border-gray-100 pt-1.5">
                      <div className="flex items-center gap-1">
                        <span className="text-[14px]">🌰</span>
                        <span className="text-[#ff6600] font-bold">{memberInfo?.dotori ?? 0}</span>
                      </div>
                      <button 
                        onClick={() => setIsRechargeOpen(true)}
                        className="border border-gray-300 bg-white px-1 py-0.5 text-[10px] text-gray-600 rounded-sm hover:bg-gray-50 flex items-center justify-center font-bold"
                      >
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

                  {/* 전체 회원 관리 버튼 */}
                  <button
                    onClick={() => setIsMemberManageOpen(true)}
                    className="w-full mt-2 border border-[#ff6600]/30 bg-[#fff8f4] hover:bg-[#fff0e6] text-[#ff6600] font-bold text-[11px] py-1.5 rounded-sm flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Users size={12} />
                    전체 회원 관리
                  </button>
                  </div>
                )}

                {/* 하단 유틸 메뉴 */}
                <div className="flex justify-between items-center text-[10px] text-gray-500 mb-2 px-1 border-t border-gray-200 pt-2">
                   <button 
                    onClick={handleOpenMyBgm}
                    className="hover:underline flex items-center gap-1 font-bold text-gray-600 cursor-pointer"
                    title="내 쥬크박스로 이동"
                  >
                    <ListMusic size={11} className="text-[#3eb3c7]" />
                    내 BGM앨범
                  </button>
                  <span className="text-gray-300">|</span>
                  <button 
                    onClick={handleShareRetreatKakao}
                    className="hover:underline flex items-center gap-1 font-bold text-gray-600 cursor-pointer"
                    title="카카오톡으로 수련회 소식 공유하기"
                  >
                    <img src="https://upload.wikimedia.org/wikipedia/commons/e/e3/KakaoTalk_logo.svg" alt="K" className="w-3.5 h-3.5" />
                    수련회 공유
                  </button>
                </div>

                {/* 일촌 파도타기 드롭다운 */}
                <select 
                  className="w-full border border-gray-300 text-[11px] p-1 text-gray-600 outline-none hover:border-gray-400 cursor-pointer"
                  onChange={(e) => {
                    if (e.target.value) {
                      navigate(`/minihompi/${e.target.value}`);
                    }
                  }}
                  defaultValue=""
                >
                  <option value="">★일촌 파도타기</option>
                  {myIlchons.map((il: any) => {
                    const isRequester = il.requesterId === user?.uid;
                    const friendName = isRequester ? il.receiverName : il.requesterName;
                    const friendIlchonName = isRequester ? il.receiverIlchonName : il.requesterIlchonName;
                    const friendId = isRequester ? il.receiverId : il.requesterId;
                    return (
                      <option key={il.id} value={friendId}>
                        {friendName} ({friendIlchonName})
                      </option>
                    );
                  })}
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
              <span className="cursor-pointer" onClick={() => navigate('/gift-shop')}>▶ 선물가게 바로가기</span>
            </div>
          </div>
          
          {/* 사전등록 명단 보기 버튼 (기능 4) */}
          <button
            onClick={() => setIsRegListOpen(true)}
            className="w-full mt-4 bg-gradient-to-b from-[#fff] to-[#f0f0f0] border border-[#dcdcdc] text-[#333] font-bold text-[11px] py-2 rounded shadow-sm hover:brightness-95 flex items-center justify-center gap-2 transition-all"
          >
            <span className="text-[14px]">📝</span> 수련회 사전등록 명단 보기
          </button>
        </div>

        {/* 중앙 컬럼 (대형 배너 & 뉴스) */}
        <div className="flex flex-col gap-4">
          
          {/* 최상단 프로모션 배너 */}
          <div 
            className="border-[3px] border-[#ff3300] bg-[#fff6f6] flex justify-between items-center p-3 relative cursor-pointer group overflow-hidden rounded-sm shadow-sm"
            onClick={() => window.open('https://docs.google.com/forms/d/e/1FAIpQLSdCAcgJtAx68RzmsNpNmpoYIzbGGKO_Iwvm6TA7taX8RMxWCA/viewform', '_blank')}
          >
            <div className="flex gap-4 items-center relative z-10 w-full">
              <img src="/retreat_poster.png" alt="수련회 포스터" className="w-[75px] h-[95px] object-cover rounded border border-[#ff3300]/30 shadow-sm shrink-0" />
              <div className="flex-1">
                <span className="bg-[#ff3300] text-white text-[9px] font-bold px-1.5 py-0.5 rounded-sm mb-1 inline-block">사전등록 진행 중</span>
                <h2 className="text-[18px] font-black text-[#ff3300] tracking-tighter">가을수련회 사전등록 오픈!</h2>
                <p className="text-[11px] font-bold text-[#333]">9월 11일(금)~13일(주일) 2박3일 | 양평 블룸비스타 리조트</p>
                <p className="text-[10px] text-gray-500 mt-0.5">회복을 넘어 성장이 있는 자리로 여러분을 초대합니다 ✨</p>
              </div>
              <div className="shrink-0 w-[50px] h-[50px] bg-[#ff3300] text-white rounded-full flex items-center justify-center font-bold shadow-md group-hover:scale-105 transition-transform text-[13px]">
                GO!
              </div>
            </div>
          </div>

          {/* 슬라이드 배너 영역 */}
          <div className="border border-gray-300 h-[140px] flex overflow-hidden cursor-pointer">
            <div 
              className="flex-1 bg-gradient-to-r from-[#4facfe] to-[#00f2fe] p-5 flex flex-col justify-center hover:brightness-105"
              onClick={() => {
                setActiveNoticeTab('수련회');
                setExpandedNoticeId('schedule');
                noticeAreaRef.current?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              <span className="bg-white/20 text-white w-max px-2 py-0.5 text-[10px] font-bold mb-2">포레스트 TODAY 이벤트</span>
              <h3 className="text-white text-xl font-bold mb-1">수련회 타임테이블 전격 공개!</h3>
              <p className="text-white text-[12px] opacity-90">2박 3일간의 꽉 찬 일정을 확인하세요</p>
            </div>
            <div 
              className="w-[180px] bg-[url('https://picsum.photos/seed/deco/180/140')] bg-cover hover:brightness-110"
              onClick={() => setRetreatModalContent('map')}
              title="리조트 약도 보기"
            >
              <div className="w-full h-full bg-black/30 flex items-center justify-center">
                <span className="text-white font-bold text-[12px] text-center drop-shadow-md">블룸비스타 리조트<br/>어디까지 가봤니?</span>
              </div>
            </div>
          </div>

          {/* 수련회 기대평 티커 */}
          <div className="border border-[#ff6600] bg-[#fffaf5] p-2 mt-1 flex items-center gap-3 shadow-sm rounded-sm">
            <style>{`
              @keyframes ticker {
                0% { transform: translateX(100%); }
                100% { transform: translateX(-100%); }
              }
            `}</style>
            <div className="font-bold text-[#ff6600] text-[12px] whitespace-nowrap shrink-0">기대평 남기기 💬</div>
            <div className="flex-1 overflow-hidden relative h-5">
              <div 
                className="whitespace-nowrap text-[11px] text-gray-700 leading-5" 
                style={{ animation: 'ticker 20s linear infinite' }}
              >
                {retreatComments.length > 0 ? retreatComments.map(c => (
                  <span key={c.id} className="mr-8">
                    <span className="font-bold text-[#333] mr-1">{c.authorName}:</span>
                    {c.text}
                  </span>
                )) : <span>아직 기대평이 없습니다. 첫 번째 기대평을 남겨주세요!</span>}
              </div>
            </div>
            <div className="flex gap-1 shrink-0">
              <input 
                type="text" 
                className="border border-gray-300 px-1.5 py-0.5 text-[11px] outline-none w-[120px]" 
                placeholder="한 줄 평 쓰기..."
                value={newCommentText}
                onChange={(e) => setNewCommentText(e.target.value)}
                onKeyDown={async (e) => {
                  if (e.key === 'Enter' && newCommentText.trim()) {
                    if (!user && !isAdminLoggedIn) {
                      alert('로그인 후 이용 가능합니다.');
                      return;
                    }
                    try {
                      await addDoc(collection(db, 'retreatComments'), {
                        text: newCommentText.trim(),
                        authorName: user?.displayName || '포레스트',
                        createdAt: serverTimestamp()
                      });
                      setNewCommentText('');
                    } catch (err) {
                      console.error(err);
                      alert('등록 중 오류가 발생했습니다.');
                    }
                  }
                }}
              />
              <button 
                className="bg-[#ff6600] text-white px-2 py-0.5 text-[11px] font-bold"
                onClick={async () => {
                  if (!newCommentText.trim()) return;
                  if (!user && !isAdminLoggedIn) {
                    alert('로그인 후 이용 가능합니다.');
                    return;
                  }
                  try {
                    await addDoc(collection(db, 'retreatComments'), {
                      text: newCommentText.trim(),
                      authorName: user?.displayName || '포레스트',
                      createdAt: serverTimestamp()
                    });
                    setNewCommentText('');
                  } catch (err) {
                    console.error(err);
                    alert('등록 중 오류가 발생했습니다.');
                  }
                }}
              >
                등록
              </button>
            </div>
          </div>

          {/* 뉴스 & 새소식 보드 */}
          <div ref={noticeAreaRef} className="border border-gray-300 p-4 bg-white mt-1 min-h-[220px]">
            <div className="flex justify-between items-end mb-3 border-b-2 border-[#555] pb-1">
              <div className="font-bold text-[14px]">FOREST3040 소식</div>
              <div className="text-[11px] flex gap-3 text-gray-500 font-bold">
                <span className={`cursor-pointer ${activeNoticeTab === '종합' ? 'text-[#333] border-b border-[#333]' : 'hover:underline'}`} onClick={() => setActiveNoticeTab('종합')}>종합</span>
                <span className={`cursor-pointer ${activeNoticeTab === '모임' ? 'text-[#333] border-b border-[#333]' : 'hover:underline'}`} onClick={() => setActiveNoticeTab('모임')}>모임</span>
                <span className={`cursor-pointer ${activeNoticeTab === '나눔' ? 'text-[#333] border-b border-[#333]' : 'hover:underline'}`} onClick={() => setActiveNoticeTab('나눔')}>나눔</span>
                <span className={`cursor-pointer ${activeNoticeTab === '수련회' ? 'text-[#ff3300] border-b border-[#ff3300]' : 'hover:underline text-[#ff3300]'}`} onClick={() => setActiveNoticeTab('수련회')}>수련회</span>
              </div>
            </div>
            {activeNoticeTab === '수련회' ? (
              <div className="space-y-[2px]">
                {/* 수련회 공식 포스터/초대장 */}
                <div className="border border-gray-200 rounded-sm overflow-hidden mb-1">
                  <div 
                    className="flex gap-2 items-center cursor-pointer bg-[#fff6f6] p-1.5 hover:bg-[#ffebeb]"
                    onClick={() => setExpandedNoticeId(expandedNoticeId === 'poster' ? null : 'poster')}
                  >
                    <span className="text-white bg-[#ff3300] text-[9px] font-bold px-1 py-0.5">초대장</span>
                    <span className="font-bold text-[#ff3300] text-[12px] flex-1">가을 수련회 공식 초대장 (포스터) 💌</span>
                    <span className="text-gray-400 text-[10px]">{expandedNoticeId === 'poster' ? '▲' : '▼'}</span>
                  </div>
                  {expandedNoticeId === 'poster' && (
                    <div className="p-3 bg-white text-center border-t border-gray-200 flex flex-col items-center">
                      <img 
                        src="/retreat_poster.png" 
                        alt="가을 수련회 공식 초대장" 
                        className="max-w-[440px] w-full rounded-sm shadow-md border border-gray-200" 
                      />
                    </div>
                  )}
                </div>
                {/* 수련회 탭 내용 (아코디언) */}
                <div className="border border-gray-200 rounded-sm overflow-hidden mb-1">
                  <div 
                    className="flex gap-2 items-center cursor-pointer bg-gray-50 p-1.5 hover:bg-gray-100"
                    onClick={() => setExpandedNoticeId(expandedNoticeId === 'schedule' ? null : 'schedule')}
                  >
                    <span className="text-white bg-red-400 text-[9px] px-1 py-0.5">필독</span>
                    <span className="font-bold text-[#333] text-[12px] flex-1">이번 가을 수련회 전체 일정표 안내</span>
                    <span className="text-gray-400 text-[10px]">{expandedNoticeId === 'schedule' ? '▲' : '▼'}</span>
                  </div>
                  {expandedNoticeId === 'schedule' && (
                    <div className="p-3 bg-white text-[11px] text-gray-600 border-t border-gray-200 overflow-x-auto">
                      <table className="w-full border-collapse text-[10px] leading-tight">
                        <thead>
                          <tr>
                            <th className="border border-gray-300 bg-[#e8f4f8] px-1 py-1 text-center font-bold text-[#333] w-[50px]">시간</th>
                            <th className="border border-gray-300 bg-[#fff2cc] px-1 py-1 text-center font-bold text-[#333]">1일차 9/11(금)</th>
                            <th className="border border-gray-300 bg-[#d9f2d9] px-1 py-1 text-center font-bold text-[#333]">2일차 9/12(토)</th>
                            <th className="border border-gray-300 bg-[#fce4ec] px-1 py-1 text-center font-bold text-[#333]">3일차 9/13(주일)</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">7:00</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#f0faf0]" rowSpan={2}>아침 선택 프로그램<br/><span className="text-[9px] text-gray-500">나이테 산책(러닝) / 포레스트 모닝(보이는라디오 QT)</span></td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center">기상 및 짐정리</td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">8:00</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center">조별 브런치 타임<br/><span className="text-[9px] text-gray-500">(간편식 조식)</span></td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">9:00</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#f0faf0]">아침식사 및 휴식</td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center">체크아웃</td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">10:00</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#f0faf0]" rowSpan={2}>주제 프로그램 ①<br/><span className="text-[9px] text-gray-500">(원데이클래스/재능나눔 → 사전신청)</span></td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center font-bold text-[#c62828]">주일예배</td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">11:00</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center">단체사진</td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">12:00</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#f0faf0]">점심식사 / 낮잠 / 휴식</td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center text-[#1565c0] font-bold">파송 - 나이테 하나를 새기고, 세상으로!</td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">13:00</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">14:00</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#f0faf0]" rowSpan={2}>주제 프로그램 ②<br/><span className="text-[9px] text-gray-500">(공동체 액티비티)</span></td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">15:00</td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#fffde7]">등록 및 입실<br/><span className="text-[9px] text-gray-500">(접수 / 방배정 / 웰컴키트)</span></td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">16:00</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">17:00</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#f0faf0]">이동 및 정비</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">18:00</td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#fffde7]">저녁식사</td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#f0faf0]">저녁식사</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">19:00</td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#fffde7] font-bold" rowSpan={2}>첫째날 저녁집회<br/><span className="text-[9px] text-gray-500 font-normal">(담임목사님)</span></td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#f0faf0] font-bold" rowSpan={2}>둘째날 저녁집회<br/><span className="text-[9px] text-gray-500 font-normal">(한정호 목사님)</span></td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">20:00</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">21:00</td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#fffde7]">개인정비 및 취침</td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#f0faf0]">개인정비 및 취침</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">22:00</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5 text-center bg-[#f0faf0]">유퇴모임 + 야식</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                          </tr>
                          <tr>
                            <td className="border border-gray-300 bg-gray-50 px-1 py-0.5 text-center font-bold">23:00</td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                            <td className="border border-gray-300 px-1 py-0.5"></td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="border border-gray-200 rounded-sm overflow-hidden mb-1">
                  <div 
                    className="flex gap-2 items-center cursor-pointer bg-gray-50 p-1.5 hover:bg-gray-100"
                    onClick={() => setExpandedNoticeId(expandedNoticeId === 'checklist' ? null : 'checklist')}
                  >
                    <span className="text-white bg-gray-400 text-[9px] px-1 py-0.5">안내</span>
                    <span className="font-bold text-[#333] text-[12px] flex-1">수련회 필수 준비물 체크리스트 🎒</span>
                    <span className="text-gray-400 text-[10px]">{expandedNoticeId === 'checklist' ? '▲' : '▼'}</span>
                  </div>
                  {expandedNoticeId === 'checklist' && (
                    <div className="p-3 bg-white text-[11px] text-gray-600 border-t border-gray-200 flex flex-col gap-1">
                      <label><input type="checkbox" className="mr-1"/> 개인 세면도구 (칫솔, 치약, 수건 2장)</label>
                      <label><input type="checkbox" className="mr-1"/> 여벌 옷 및 편한 운동화</label>
                      <label><input type="checkbox" className="mr-1"/> 개인 성경책 (어플 가능) 및 필기도구</label>
                      <label><input type="checkbox" className="mr-1"/> 개인 상비약</label>
                    </div>
                  )}
                </div>

                <div className="border border-gray-200 rounded-sm overflow-hidden mb-1">
                  <div 
                    className="flex gap-2 items-center cursor-pointer bg-gray-50 p-1.5 hover:bg-gray-100"
                    onClick={() => setExpandedNoticeId(expandedNoticeId === 'groups' ? null : 'groups')}
                  >
                    <span className="text-white bg-blue-400 text-[9px] px-1 py-0.5">결과</span>
                    <span className="font-bold text-[#333] text-[12px] flex-1">두구두구! 가을 수련회 조 편성 결과 발표!</span>
                    <span className="text-gray-400 text-[10px]">{expandedNoticeId === 'groups' ? '▲' : '▼'}</span>
                  </div>
                  {expandedNoticeId === 'groups' && (
                    <div className="p-3 bg-white text-[11px] text-gray-600 border-t border-gray-200">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="border border-blue-100 p-2 bg-blue-50/50">
                          <div className="font-bold text-blue-600 mb-1">1조 (조장: 김포레)</div>
                          이철수, 박영희, 최동훈, 정지아
                        </div>
                        <div className="border border-green-100 p-2 bg-green-50/50">
                          <div className="font-bold text-green-600 mb-1">2조 (조장: 이스트)</div>
                          강민호, 조수진, 임현우, 윤아람
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                
                <div className="border border-gray-200 rounded-sm overflow-hidden">
                  <div className="flex gap-2 items-center cursor-pointer bg-gray-50 p-1.5 hover:bg-gray-100">
                    <span className="text-white bg-[#5a8ba8] text-[9px] px-1 py-0.5">모집</span>
                    <span className="font-bold text-[#333] text-[12px] flex-1">수련회 찬양팀 / 자원봉사자 모집 중</span>
                  </div>
                </div>

              </div>
            ) : (
              <ul className="space-y-[7px] text-[12px] text-[#333]">
                <li className="flex gap-2 items-center hover:cursor-pointer group">
                  <span className="text-white bg-gray-400 text-[9px] px-1 py-0.5">공지</span>
                  <span className="group-hover:underline">이번 주일 FOREST3040 전체 모임 안내 (오후 2시)</span>
                </li>
                <li className="flex gap-2 items-center hover:cursor-pointer group" onClick={() => setActiveNoticeTab('수련회')}>
                  <span className="text-white bg-red-400 text-[9px] px-1 py-0.5">HOT</span>
                  <span className="group-hover:underline font-bold text-[#ff3300]">가을 수련회 사전등록 혜택, 이번 주 마감!</span>
                </li>
                <li className="flex gap-2 items-center hover:cursor-pointer group">
                  <span className="text-white bg-[#4caf50] text-[9px] px-1 py-0.5">나눔</span>
                  <span className="group-hover:underline text-gray-600">"요즘 우리의 고민" - 직장과 신앙 사이 (칼럼)</span>
                </li>
                <li className="flex gap-2 items-center hover:cursor-pointer group">
                  <span className="text-white bg-gray-400 text-[9px] px-1 py-0.5">안내</span>
                  <span className="group-hover:underline text-gray-600">9월 신규 셀(목장) 편성 및 리더 오리엔테이션</span>
                </li>
                <li className="flex gap-2 items-center hover:cursor-pointer group">
                  <span className="text-white bg-[#5a8ba8] text-[9px] px-1 py-0.5">모임</span>
                  <span className="group-hover:underline text-gray-600">3040 등산 동호회 '산오름' 첫 산행 후기 📸</span>
                </li>
              </ul>
            )}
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
              <div className="flex justify-between items-center hover:bg-gray-50 cursor-pointer" onClick={() => setRetreatModalContent('food')}>
                <div className="flex gap-2 w-full"><span className="text-[#ff3300] font-bold w-[12px]">1</span><span className="hover:underline">오늘의 식단</span></div>
                <span className="text-[#ff3300] text-[9px] w-[20px] text-right">▲ 24</span>
              </div>
              <div className="flex justify-between items-center hover:bg-gray-50 cursor-pointer" onClick={() => { setActiveNoticeTab('수련회'); setExpandedNoticeId('groups'); noticeAreaRef.current?.scrollIntoView({ behavior: 'smooth' }); }}>
                <div className="flex gap-2 w-full"><span className="text-[#ff3300] font-bold w-[12px]">2</span><span className="hover:underline">조편성 결과</span></div>
                <span className="text-[#ff3300] text-[9px] w-[20px] text-right">▲ 18</span>
              </div>
              <div className="flex justify-between items-center hover:bg-gray-50 cursor-pointer" onClick={() => setRetreatModalContent('praise')}>
                <div className="flex gap-2 w-full"><span className="text-gray-500 font-bold w-[12px]">3</span><span className="hover:underline">찬양팀 라인업</span></div>
                <span className="text-gray-400 text-[9px] w-[20px] text-right">-</span>
              </div>
              <div className="flex justify-between items-center hover:bg-gray-50 cursor-pointer" onClick={() => setRetreatModalContent('fee')}>
                <div className="flex gap-2 w-full"><span className="text-gray-500 font-bold w-[12px]">4</span><span className="hover:underline">수련회 회비</span></div>
                <span className="text-[#ff3300] text-[9px] w-[20px] text-right">▲ 12</span>
              </div>
              <div className="flex justify-between items-center hover:bg-gray-50 cursor-pointer" onClick={() => setActiveNoticeTab('수련회')}>
                <div className="flex gap-2 w-full"><span className="text-gray-500 font-bold w-[12px]">5</span><span className="hover:underline">겨울 수련회</span></div>
                <span className="text-[#333] text-[9px] w-[20px] text-right">▼ 5</span>
              </div>
            </div>
          </div>

          {/* 우측 중앙 새가족 환영 박스 */}
          <div className="bg-[#fff9e6] border border-[#ffdf73] h-[120px] flex flex-col justify-center items-center text-center cursor-pointer hover:bg-[#fff4cc] transition-colors group">
            <div className="text-[22px] font-black tracking-tighter text-[#ff8c00] leading-none mb-1 group-hover:scale-110 transition-transform">🎉 Welcome!</div>
            <div className="text-[12px] font-bold text-[#b56500] mt-1">{latestNewcomer} 가정의<br/>새가족 등록을 환영합니다!</div>
          </div>

          {/* 선물가게 프리뷰 */}
          <div className="border border-gray-300 bg-white">
            <div className="bg-[#f0f0f0] p-1.5 flex justify-between items-center border-b border-gray-300">
              <span className="font-bold text-[11px] text-[#ff6600]">선물가게</span>
              <span className="text-[9px] text-gray-500">스킨 | 미니미 | 음악 <span className="border border-gray-300 px-0.5 ml-1 bg-white cursor-pointer" onClick={() => navigate('/gift-shop')}>+</span></span>
            </div>
            <div className="p-2 flex flex-col gap-2 cursor-pointer" onClick={() => navigate('/gift-shop')}>
              <div className="flex items-center gap-2 hover:bg-gray-50 p-1 rounded">
                <div className="w-8 h-8 bg-indigo-100 rounded flex items-center justify-center text-lg flex-shrink-0">🎵</div>
                <div>
                  <div className="text-[11px] font-bold text-gray-700">BGM 음악</div>
                  <div className="text-[10px] text-gray-400">최신 인기 음악 구매</div>
                </div>
              </div>
              <div className="flex items-center gap-2 hover:bg-gray-50 p-1 rounded">
                <div className="w-8 h-8 bg-blue-100 rounded flex items-center justify-center text-lg flex-shrink-0">🌊</div>
                <div>
                  <div className="text-[11px] font-bold text-gray-700">미니홈피 스킨</div>
                  <div className="text-[10px] text-gray-400">나만의 홈피 꾸미기</div>
                </div>
              </div>
              <div className="text-center text-[10px] text-[#ff6600] font-bold border-t border-gray-100 pt-1.5 hover:underline">▶ 선물가게 전체보기</div>
            </div>
          </div>

        </div>
      </div>

      {/* 쪽지 받은쪽지함 모달 */}
      {isInboxOpen && (
        <MessageInboxModal
          isOpen={isInboxOpen}
          onClose={() => setIsInboxOpen(false)}
          currentUser={user}
          messages={messages}
          onReply={(receiver) => {
            setIsInboxOpen(false);
            setReplyReceiver(receiver);
            setIsMsgSendOpen(true);
          }}
        />
      )}

      {/* 일촌 신청 팝업 (로그인 직후 자동 + 수동 클릭) */}
      <IlchonInboxModal
        isOpen={isIlchonInboxOpen}
        onClose={() => setIsIlchonInboxOpen(false)}
        requests={pendingIlchonRequests}
      />

      {/* 답장쓰기 모달 */}
      {isMsgSendOpen && replyReceiver && (
        <MessageSendModal
          isOpen={isMsgSendOpen}
          onClose={() => { setIsMsgSendOpen(false); setReplyReceiver(null); }}
          currentUser={user}
          receiver={replyReceiver}
        />
      )}

      {/* 도토리 충전 모달 */}
      <DotoriRechargeModal
        isOpen={isRechargeOpen}
        onClose={() => setIsRechargeOpen(false)}
        currentDotori={memberInfo?.dotori ?? 0}
        onSendMessage={() => {
          setReplyReceiver({ userId: 'admin', displayName: '포레스트' });
          setIsMsgSendOpen(true);
        }}
      />

      {/* 전체 회원 관리 모달 (관리자 전용) */}
      <MemberManageModal
        isOpen={isMemberManageOpen}
        onClose={() => setIsMemberManageOpen(false)}
      />

      {/* 사람검색 모달 */}
      <PeopleSearchModal
        isOpen={isPeopleSearchOpen}
        onClose={() => setIsPeopleSearchOpen(false)}
        initialQuery={searchQuery}
      />

      {/* 수련회 공통 팝업 모달 */}
      {retreatModalContent && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-[400px] border border-[#ff6600] shadow-2xl relative">
            <div className="bg-[#ff6600] text-white p-2 flex justify-between items-center">
              <span className="font-bold text-[12px]">
                {retreatModalContent === 'food' && '🍽️ 오늘의 식단'}
                {retreatModalContent === 'praise' && '🎸 찬양팀 라인업'}
                {retreatModalContent === 'fee' && '💰 수련회 회비 납부 안내'}
                {retreatModalContent === 'map' && '📍 리조트 오시는 길'}
              </span>
              <button onClick={() => setRetreatModalContent(null)} className="text-white hover:text-gray-200 font-bold text-lg leading-none">&times;</button>
            </div>
            <div className="p-6 text-[12px] text-gray-700 max-h-[60vh] overflow-y-auto">
              {retreatModalContent === 'food' && (
                <div className="text-center">
                  <div className="text-[40px] mb-2">🥩</div>
                  <h3 className="font-bold text-[16px] mb-4 text-[#ff3300]">금요일 저녁은 바베큐 파티!</h3>
                  <div className="text-left border border-gray-200 bg-gray-50 p-3 rounded">
                    <p className="mb-2"><strong>1일차 저녁:</strong> 무한리필 바베큐, 소시지 구이</p>
                    <p className="mb-2"><strong>2일차 아침:</strong> 아메리칸 브렉퍼스트 (호텔식)</p>
                    <p className="mb-2"><strong>2일차 점심:</strong> 닭갈비 볶음밥</p>
                    <p><strong>2일차 저녁:</strong> 제육볶음 정식</p>
                  </div>
                </div>
              )}
              {retreatModalContent === 'praise' && (
                <div>
                  <h3 className="font-bold text-[14px] mb-3">저녁 집회 찬양 콘티 (Setlist)</h3>
                  <ul className="space-y-3">
                    <li className="flex gap-2 border-b border-gray-100 pb-2">
                      <span className="text-blue-500">▶</span>
                      <div>
                        <div className="font-bold">은혜 (Grace)</div>
                        <div className="text-[10px] text-gray-500">마커스 워십</div>
                      </div>
                    </li>
                    <li className="flex gap-2 border-b border-gray-100 pb-2">
                      <span className="text-blue-500">▶</span>
                      <div>
                        <div className="font-bold">나는 주만 높이리</div>
                        <div className="text-[10px] text-gray-500">제이어스(J-US)</div>
                      </div>
                    </li>
                    <li className="flex gap-2 pb-2">
                      <span className="text-blue-500">▶</span>
                      <div>
                        <div className="font-bold">내 모든 삶의 행동 주 안에</div>
                        <div className="text-[10px] text-gray-500">천관웅</div>
                      </div>
                    </li>
                  </ul>
                  <div className="mt-4 text-center">
                    <a href="https://youtube.com" target="_blank" rel="noreferrer" className="text-blue-500 hover:underline">유튜브로 미리 듣기</a>
                  </div>
                </div>
              )}
              {retreatModalContent === 'fee' && (
                <div className="text-center">
                  <div className="text-[40px] mb-2">🌰</div>
                  <h3 className="font-bold text-[14px] mb-2">도토리 대신 회비를 충전해주세요!</h3>
                  <div className="bg-[#fff4e5] border border-[#ffcc80] p-4 text-left rounded my-4">
                    <div className="font-bold text-[#e65100] mb-1">국민은행 123456-78-901234</div>
                    <div className="text-gray-600 text-[11px] mb-2">예금주: 포레스트청년부</div>
                    <ul className="list-disc pl-4 text-[11px]">
                      <li>직장인: 50,000원</li>
                      <li>학생/취준생: 30,000원</li>
                      <li className="mt-1 text-gray-500">입금자명: 이름+목장 (예: 홍길동1목장)</li>
                    </ul>
                  </div>
                </div>
              )}
              {retreatModalContent === 'map' && (
                <div className="text-center">
                  <h3 className="font-bold text-[14px] mb-2">양평 블룸비스타 리조트</h3>
                  <div className="w-full h-[150px] bg-gray-200 mb-3 flex items-center justify-center border border-gray-300">
                    <span className="text-gray-500">(지도 API 또는 약도 이미지 공간)</span>
                  </div>
                  <p className="text-[11px] text-gray-600 mb-4">경기 양평군 강하면 강남로 316</p>
                  <a href="https://map.kakao.com" target="_blank" rel="noreferrer" className="bg-[#fee500] text-[#191919] px-4 py-2 font-bold rounded hover:brightness-95 block">카카오맵 길찾기</a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      {/* 사전등록 명단 모달 */}
      {isRegListOpen && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-[400px] border border-gray-400 shadow-2xl relative">
            <div className="bg-[#f0f0f0] border-b border-gray-300 p-2 flex justify-between items-center">
              <span className="font-bold text-[12px] text-gray-700">📝 가을수련회 신청자 명단</span>
              <button onClick={() => setIsRegListOpen(false)} className="text-gray-500 hover:text-red-500 font-bold">×</button>
            </div>
            <div className="p-4 text-[12px]">
              <div className="bg-blue-50 border border-blue-200 text-blue-700 p-2 text-center font-bold mb-3 rounded">
                현재 총 {registeredMembers.length}명이 신청 완료했습니다! 🎉
              </div>
              <div className="grid grid-cols-2 gap-2 max-h-[300px] overflow-y-auto custom-scrollbar pr-1">
                {registeredMembers.map((m, idx) => (
                  <div key={idx} className="flex justify-between items-center bg-gray-50 border border-gray-200 p-1.5 rounded">
                    <span className="font-bold">{m.name}</span>
                    <span className="text-[10px] text-gray-500 bg-white px-1 border border-gray-100 rounded">{m.group}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 text-[10px] text-gray-400 text-center">
                * 구글폼 신청 결과가 관리자에 의해 수동으로 업데이트되는 명단입니다.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 이스터에그 모달 */}
      {isEasterEggOpen && (
        <div className="fixed inset-0 bg-black/60 z-[110] flex items-center justify-center p-4">
          <div className="bg-white w-[300px] border-[3px] border-[#ff3300] shadow-2xl relative rounded-lg overflow-hidden animate-bounce">
            <div className="bg-[#ff3300] text-white p-2 text-center font-black text-[14px]">
              🎉 보물찾기 성공! 🎉
            </div>
            <div className="p-5 text-center flex flex-col items-center">
              <div className="text-[50px] mb-2">🎁</div>
              <h3 className="font-bold text-[16px] text-gray-800 mb-2">매점 특별 간식 교환권</h3>
              <p className="text-[11px] text-gray-600 break-keep mb-4">
                이 화면을 캡처해서 수련회 당일 스태프에게 보여주시면 시크릿 야식을 드립니다! 🤫
              </p>
              <button 
                onClick={() => setIsEasterEggOpen(false)} 
                className="bg-[#333] text-white px-4 py-1.5 font-bold text-[12px] rounded hover:bg-black transition-colors"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* 수련회 동영상 모달 */}
      {isVideoModalOpen && (
        <div className="fixed inset-0 bg-black/70 z-[120] flex items-center justify-center p-4">
          <div className="bg-white rounded shadow-2xl relative overflow-hidden w-full max-w-[800px] border border-gray-600">
            <div className="bg-[#333] text-white p-2 flex justify-between items-center">
              <span className="font-bold text-[13px]">🎬 수련회 동영상</span>
              <button onClick={() => setIsVideoModalOpen(false)} className="text-gray-400 hover:text-white font-bold text-[18px] leading-none">&times;</button>
            </div>
            <div className="p-4 bg-black flex justify-center">
              <iframe 
                width="100%" 
                height="450" 
                src="https://www.youtube.com/embed/fX-k-y3EkQc?autoplay=1" 
                title="수련회 홍보 영상" 
                frameBorder="0" 
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
                allowFullScreen
              ></iframe>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

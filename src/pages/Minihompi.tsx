import React, { useState, useEffect, useRef } from 'react';
import { db, auth } from '../lib/firebase';
import { 
  onAuthStateChanged, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut 
} from 'firebase/auth';
import { 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  updateDoc, 
  query, 
  orderBy, 
  where,
  limit, 
  addDoc, 
  serverTimestamp, 
  getDoc, 
  increment, 
  deleteDoc 
} from 'firebase/firestore';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { getColRef, getDocRef } from '../lib/dbUtils';
import { 
  ChevronDown, 
  Settings, 
  Camera, 
  ChevronRight, 
  Search, 
  Shuffle,
  Play,
  Square,
  Upload,
  Image as ImageIcon
} from 'lucide-react';
import { IlchonRequestModal } from '../components/IlchonRequestModal';
import { IlchonInboxModal } from '../components/IlchonInboxModal';

const DEFAULT_BGM = { title: 'Lofi Hip Hop Radio', artist: 'Lofi Girl', youtubeId: 'jfKfPfyJRdk' };

// ======================= 상수 및 초기 데이터 =======================
import { 
  WALLPAPERS, 
  FLOORS, 
  FURNITURE_ITEMS 
} from '../constants/miniroomData';

// Modularized Components
import PhotoAlbumSidebar from '../components/PhotoAlbumSidebar';
import PhotoView from '../components/PhotoView';
import CaptureModal from '../components/CaptureModal';
import HistoryModal from '../components/HistoryModal';
import HomeView from '../components/HomeView';
import ProfileView from '../components/ProfileView';
import DiaryView from '../components/DiaryView';
import JukeboxView from '../components/JukeboxView';
import MiniroomView from '../components/MiniroomView';
import GuestbookView from '../components/GuestbookView';
import BgmWidget from '../components/BgmWidget';
import MiniroomReadonly from '../components/MiniroomReadonly';
import IlchonManageModal from '../components/IlchonManageModal';

const TABS = ['홈', '프로필', '게시판', '쥬크박스', '미니룸', '사진첩', '방명록'];

const INITIAL_MINIROOM = {
  background: 'https://picsum.photos/seed/room1/800/400',
  placedItems: [
    { 
      instanceId: 'char-init', 
      item: { id: 'character_man', name: '숲지기(남)', type: 'character', isSprite: false, isMultiDir: true, price: 0, width: 65, height: 110, icon: '/3.png', thumbnail: '/1.png', emoji: false },
      x: 50, 
      y: 75 
    }
  ]
};

// ======================= 메인 컴포넌트 =======================

export default function Minihompi() {
  const navigate = useNavigate();
  const location = useLocation();
  const { userId } = useParams();
  const [isCaptureModalOpen, setIsCaptureModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('홈');
  const [user, setUser] = useState<any>(null);
  const [isApproved, setIsApproved] = useState<boolean | null>(null);
  const [wallpaper, setWallpaper] = useState(WALLPAPERS[6]);
  const [floor, setFloor] = useState(FLOORS[0]);
  const [miniroom, setMiniroom] = useState(INITIAL_MINIROOM);
  const [guestbookEntries, setGuestbookEntries] = useState<any[]>([]);
  const [diaryEntries, setDiaryEntries] = useState<any[]>([]);
  const [visitorCount, setVisitorCount] = useState({ today: 0, total: 0 });
  const [profile, setProfile] = useState({
    name: '포레스트',
    status: '오늘도 행복한 하루..☆',
    image: 'https://picsum.photos/seed/avatar/200/200',
    email: 'forest3040@cyworld.com',
    title: '★포레스트 멤버여러분 환영합니다★',
    birthdate: '2024.12.01',
    gender: '남성',
    intro: '안녕하세요! 시냇가푸른나무교회 포레스트 3040입니다.\n\n추억이 깃든 이 공간에서 여러분과 소통하고 싶어요.\n일촌 신청은 언제나 환영입니다! 🌊✨'
  });
  const [isAdmin, setIsAdmin] = useState(location.state?.isAdmin || false);
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    // 소유자 여부 판단
    if (user && userId === user.uid) {
      setIsOwner(true);
    } else {
      setIsOwner(false);
    }
  }, [user, userId]);

  useEffect(() => {
    // 페이지 진입 시 관리자 모드 초기화 (location.state에서 온 경우만 유지)
    if (location.state?.isAdmin) {
      setIsAdmin(true);
    }
  }, [location.state]);
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [isEditingStatus, setIsEditingStatus] = useState(false);
  const [editedStatus, setEditedStatus] = useState('');
  const [editedImage, setEditedImage] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [statusHistory, setStatusHistory] = useState<any[]>([]);
  const [mood, setMood] = useState({ text: '행복', emoji: '🌷' });
  const [isMoodOpen, setIsMoodOpen] = useState(false);
  const [ilchonTab, setIlchonTab] = useState<'홈주인' | '나'>('홈주인');
  const [folders, setFolders] = useState<any[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>('1');
  const [photoEntries, setPhotoEntries] = useState<any[]>([]);
  const [jukeboxEntries, setJukeboxEntries] = useState<any[]>([]);
  const [friendSayEntries, setFriendSayEntries] = useState<any[]>([]);
  const [isPlayingBgm, setIsPlayingBgm] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [roomData, setRoomData] = useState({
    placedItems: [] as {instanceId: string, item: any, x: number, y: number}[]
  });
  const [isIlchonRequestModalOpen, setIsIlchonRequestModalOpen] = useState(false);
  const [isIlchonInboxOpen, setIsIlchonInboxOpen] = useState(false);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [isIlchonManageOpen, setIsIlchonManageOpen] = useState(false);
  const [currentUserMemberInfo, setCurrentUserMemberInfo] = useState<any>(null);

  const handleSaveProfileStatus = async () => {
    try {
      await updateDoc(doc(db, 'minihompi', userId), {
        status: editedStatus,
        image: editedImage,
        updatedAt: new Date()
      });
      setIsEditingStatus(false);
      // alert('저장되었습니다.');
    } catch (e) {
      console.error(e);
    }
  };

  const [sidebarStats, setSidebarStats] = useState({ dday: 50, attendees: 50, sponsorship: 50 });
  const [isSidebarStatsEditOpen, setIsSidebarStatsEditOpen] = useState(false);
  const [tempSidebarStats, setTempSidebarStats] = useState({ dday: 50, attendees: 50, sponsorship: 50 });
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [isMobileBgmOpen, setIsMobileBgmOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const moods = [
    { text: '지겨움', emoji: '💤' },
    { text: '쓸쓸', emoji: '🧹' },
    { text: '행복', emoji: '🌷' },
    { text: '화이팅', emoji: '❗' },
    { text: '즐거움', emoji: '🎵' },
    { text: '설렘', emoji: '💖' },
  ];

  // 1. 일촌 신청 수신 리스너 (로그인한 유저 기준)
  useEffect(() => {
    let unsubs: (() => void)[] = [];
    if (user && user.uid && isApproved) {
      // 일반 유저 본인 UID로 온 요청
      const q1 = query(
        collection(db, 'ilchonRequests'),
        where('receiverId', '==', user.uid),
        where('status', '==', 'pending')
      );
      unsubs.push(onSnapshot(q1, (snapshot) => {
        setPendingRequests(prev => {
          const others = prev.filter(p => p.receiverId !== user.uid);
          return [...others, ...snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))];
        });
      }, (err) => {
        console.error("Ilchon Request Listener Error (UID):", err);
      }));

      // 본인이 어드민이거나, 어드민 페이지에 소유권으로 들어온 경우 admin 계정으로 온 요청도 수신
      if (isAdmin || (userId === 'admin' && isOwner)) {
        const q2 = query(
          collection(db, 'ilchonRequests'),
          where('receiverId', '==', 'admin'),
          where('status', '==', 'pending')
        );
        unsubs.push(onSnapshot(q2, (snapshot) => {
          setPendingRequests(prev => {
            const others = prev.filter(p => p.receiverId !== 'admin');
            return [...others, ...snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))];
          });
        }, (err) => {
          console.error("Ilchon Request Listener Error (Admin UID):", err);
        }));
      }
    }
    return () => unsubs.forEach(unsub => unsub());
  }, [user, isAdmin, userId, isOwner, isApproved]);

  // 일촌 상태 관리
  const [ilchonStatus, setIlchonStatus] = useState<string | null>(null);

  useEffect(() => {
    let unsubs: (() => void)[] = [];
    if (user && !isOwner && userId && isApproved) {
      // 1. 내가 보낸 일촌 신청 상태
      const q1 = query(
        collection(db, 'ilchonRequests'),
        where('requesterId', '==', user.uid),
        where('receiverId', '==', userId)
      );
      unsubs.push(onSnapshot(q1, (snap) => {
        if (!snap.empty) {
          // If any request is accepted, users are ilchons. Otherwise just pick the first one's status.
          const docs = snap.docs.map(d => d.data());
          const hasAccepted = docs.some(d => d.status === 'accepted');
          const hasPending = docs.some(d => d.status === 'pending');
          
          if (hasAccepted) {
            setIlchonStatus('accepted');
          } else if (hasPending) {
            setIlchonStatus('pending');
          } else {
            setIlchonStatus(docs[0].status);
          }
        }
      }, (err) => {
        console.error("Ilchon Status Listener Error (Sent):", err);
      }));

      // 2. 상대방이 나에게 보낸 일촌 신청 상태
      const q2 = query(
        collection(db, 'ilchonRequests'),
        where('requesterId', '==', userId),
        where('receiverId', '==', user.uid)
      );
      unsubs.push(onSnapshot(q2, (snap) => {
        if (!snap.empty) {
          const docs = snap.docs.map(d => d.data());
          const hasAccepted = docs.some(d => d.status === 'accepted');
          const hasPending = docs.some(d => d.status === 'pending');
          
          if (hasAccepted) {
            setIlchonStatus('accepted');
          } else if (hasPending) {
            setIlchonStatus('pending');
          } else {
            setIlchonStatus(docs[0].status);
          }
        }
      }, (err) => {
        console.error("Ilchon Status Listener Error (Received):", err);
      }));
    } else {
      setIlchonStatus(null);
    }
    
    return () => unsubs.forEach(unsub => unsub());
  }, [user, isOwner, userId, isApproved]);

  const [ownerIlchons, setOwnerIlchons] = useState<any[]>([]);
  const [myIlchons, setMyIlchons] = useState<any[]>([]);

  // 홈주인의 일촌 목록 조회
  useEffect(() => {
    if (!userId) return;
    const q1 = query(collection(db, 'ilchonRequests'), where('requesterId', '==', userId), where('status', '==', 'accepted'));
    const q2 = query(collection(db, 'ilchonRequests'), where('receiverId', '==', userId), where('status', '==', 'accepted'));
    
    const unsub1 = onSnapshot(q1, (snap) => {
      const newDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setOwnerIlchons(prev => {
        const CombinedMap = new Map();
        prev.forEach(item => CombinedMap.set(item.id, item));
        newDocs.forEach(item => CombinedMap.set(item.id, item));
        return Array.from(CombinedMap.values());
      });
    });
    const unsub2 = onSnapshot(q2, (snap) => {
      const newDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setOwnerIlchons(prev => {
        const CombinedMap = new Map();
        prev.forEach(item => CombinedMap.set(item.id, item));
        newDocs.forEach(item => CombinedMap.set(item.id, item));
        return Array.from(CombinedMap.values());
      });
    });
    return () => { unsub1(); unsub2(); };
  }, [userId]);

  // 나의 일촌 목록 조회
  useEffect(() => {
    if (!user?.uid) {
      setMyIlchons([]);
      return;
    }
    const q1 = query(collection(db, 'ilchonRequests'), where('requesterId', '==', user.uid), where('status', '==', 'accepted'));
    const q2 = query(collection(db, 'ilchonRequests'), where('receiverId', '==', user.uid), where('status', '==', 'accepted'));
    
    const unsub1 = onSnapshot(q1, (snap) => {
      const newDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setMyIlchons(prev => {
        const CombinedMap = new Map();
        prev.forEach(item => CombinedMap.set(item.id, item));
        newDocs.forEach(item => CombinedMap.set(item.id, item));
        return Array.from(CombinedMap.values());
      });
    });
    const unsub2 = onSnapshot(q2, (snap) => {
      const newDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setMyIlchons(prev => {
        const CombinedMap = new Map();
        prev.forEach(item => CombinedMap.set(item.id, item));
        newDocs.forEach(item => CombinedMap.set(item.id, item));
        return Array.from(CombinedMap.values());
      });
    });
    return () => { unsub1(); unsub2(); };
  }, [user?.uid]);

  // 폴더 실시간 동기화
  const updateFoldersInDB = async (newFolders: any[]) => {
    try {
      await setDoc(getDocRef(db, userId, 'config', 'photoAlbum'), { folders: newFolders }, { merge: true });
    } catch (e) {
      console.error("Error updating folders:", e);
    }
  };

  const saveFolders = async () => {
    try {
      await updateFoldersInDB(folders);
      alert("폴더 구성이 저장되었습니다.");
    } catch (e) {
      console.error("Save error:", e);
      alert("저장 중 오류가 발생했습니다.");
    }
  };

  const [minihompiOwnerInfo, setMinihompiOwnerInfo] = useState<any>(null);

  // Real-time Data Sync
  useEffect(() => {
    let unsubs: (() => void)[] = [];
    let unsubAuth = () => {};

    if (!userId) return;

    try {
      if (userId === 'admin') {
        setMinihompiOwnerInfo({
          uid: 'admin',
          displayName: '포레스트', // admin's name
          photoURL: '/1.png' // default admin image
        });
      } else {
        unsubs.push(onSnapshot(doc(db, 'members', userId), (docSnap) => {
          if (docSnap.exists()) {
            setMinihompiOwnerInfo(docSnap.data());
          }
        }, (e) => console.log('Muted listener error:', e.message)));
      }
    } catch(e) {}

    unsubAuth = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      
      if (u) {
        // 승인 상태 확인
        try {
          const memberRef = doc(db, 'members', u.uid);
          const memberSnap = await getDoc(memberRef);
          if (memberSnap.exists()) {
            setIsApproved(memberSnap.data().isApproved);
          } else {
            setIsApproved(false);
          }
        } catch (e) {
          console.error("멤버 승인 상태 로딩 실패:", e);
          setIsApproved(false);
        }
      } else {
        setIsApproved(null);
      }
    });


    const canViewData = isApproved || (user && user.uid === userId) || user?.email?.match(/admin/);

    if (!canViewData && userId !== 'admin') {
      // Do not start listeners if not authorized
      return () => {
        unsubAuth();
      };
    }

    // 방문자 수 일간 스냅 및 세션 방어 로직
    const visitorRef = getDocRef(db, userId, 'stats', 'visitors');
    if (canViewData) {
      getDoc(visitorRef).then((docSnap) => {
        const todayString = new Date().toDateString();
        const hasVisitedToday = sessionStorage.getItem(`visited_today_${userId || 'guest'}`) === todayString;

        if (!hasVisitedToday) {
          if (docSnap.exists()) {
            const data = docSnap.data();
            const lastDate = data.date || '';

            if (lastDate !== todayString) {
              updateDoc(visitorRef, { today: 1, total: increment(1), date: todayString });
            } else {
              updateDoc(visitorRef, { today: increment(1), total: increment(1) });
            }
          } else {
            setDoc(visitorRef, { today: 1, total: 1, date: todayString });
          }
          sessionStorage.setItem(`visited_today_${userId || 'guest'}`, todayString);
        }
      }).catch(e => console.log("Visitor stats access denied or error:", e));
    }

    unsubs.push(onSnapshot(getDocRef(db, userId, 'miniroom', 'default'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as any;
        setMiniroom(data);
        if (data.placedItems) {
          setRoomData({ placedItems: data.placedItems });
        } else if (data.items) {
          // 구버전 데이터 호환 (x, y가 0-100 범위가 아닐 수 있으므로 무시하거나 변환)
          // 여기서는 신규로 덮어씌움
          setRoomData({ placedItems: [] });
        }
      } else if (user && user.uid === userId) {
        setDoc(getDocRef(db, userId, 'miniroom', 'default'), INITIAL_MINIROOM).catch(e => console.log('Silenced:', e.message));
        setMiniroom(INITIAL_MINIROOM as any);
        setRoomData(INITIAL_MINIROOM as any);
      }
    }, (e) => console.log('Ignored map rule:', e.message)));

    unsubs.push(onSnapshot(query(getColRef(db, userId, 'guestbook'), orderBy('createdAt', 'desc'), limit(20)), (snapshot) => {
      setGuestbookEntries(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (e) => console.log('Ignored map rule:', e.message)));

    unsubs.push(onSnapshot(query(getColRef(db, userId, 'diary'), orderBy('createdAt', 'desc'), limit(10)), (snapshot) => {
      setDiaryEntries(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (e) => console.log('Ignored map rule:', e.message)));

    unsubs.push(onSnapshot(query(getColRef(db, userId, 'photos'), orderBy('createdAt', 'desc'), limit(50)), (snapshot) => {
      setPhotoEntries(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (e) => console.log('Ignored map rule:', e.message)));

    unsubs.push(onSnapshot(query(getColRef(db, userId, 'jukebox'), orderBy('createdAt', 'desc')), (snapshot) => {
      setJukeboxEntries(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (e) => console.log('Ignored map rule:', e.message)));

    unsubs.push(onSnapshot(query(getColRef(db, userId, 'friendSays'), orderBy('createdAt', 'desc'), limit(10)), (snapshot) => {
      setFriendSayEntries(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (e) => console.log('Ignored map rule:', e.message)));

    unsubs.push(onSnapshot(query(getColRef(db, userId, 'statusHistory'), orderBy('createdAt', 'desc')), (snapshot) => {
      setStatusHistory(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (e) => console.log('Ignored map rule:', e.message)));

    unsubs.push(onSnapshot(getDocRef(db, userId, 'stats', 'visitors'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setVisitorCount({ today: data.today || 0, total: data.total || 0 });
      }
    }, (e) => console.log('Ignored map rule:', e.message)));

    unsubs.push(onSnapshot(getDocRef(db, userId, 'config', 'sidebarStats'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setSidebarStats({
          dday: data.dday || 50,
          attendees: data.attendees || 50,
          sponsorship: data.sponsorship || 50
        });
      } else if (user && user.uid === userId) {
        setDoc(getDocRef(db, userId, 'config', 'sidebarStats'), { dday: 0, attendees: 0, sponsorship: 0 }).catch(e => console.log('Silenced:', e.message));
      }
    }, (e) => console.log('Ignored map rule:', e.message)));

    unsubs.push(onSnapshot(getDocRef(db, userId, 'config', 'photoAlbum'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.folders) {
          setFolders(data.folders);
        }
      } else {
        // 데이터가 없을 경우 비워진 상태로 초기화
        const defaultFolders: any[] = [{ id: 'default', name: '기본 폴더' }];
        if (user && user.uid === userId) {
          setDoc(getDocRef(db, userId, 'config', 'photoAlbum'), { folders: defaultFolders }).catch(e => console.log('Silenced:', e.message));
        }
        setFolders(defaultFolders);
      }
    }, (e) => console.log('Ignored map rule:', e.message)));

    unsubs.push(onSnapshot(getDocRef(db, userId, 'config', 'profile'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setProfile(prev => ({ ...prev, ...data }));
        if (data.mood) setMood(data.mood);
        
        // 자동 타이틀 업데이트
        if (user && user.uid === userId) {
          const name = data.name || user?.displayName || '홍쓰';
          const oldTitles = [
            '★방가를 환영합니다★',
            '★방가로 환영합니다★',
            `★${name}님 방가를 환영합니다★`,
            `★${name}님 방가로 환영합니다★`,
            `★${name}님의 미니홈피★`,
            'Director. My Life'
          ];
          
          if (oldTitles.includes(data.title)) {
            const newTitle = '★포레스트 멤버여러분 환영합니다★';
            setDoc(getDocRef(db, userId, 'config', 'profile'), { title: newTitle }, { merge: true });
          }
        }
      } else if (user && user.uid === userId) {
        const name = user?.displayName || '홍쓰';
        const initProfile = {
          name: name,
          status: '오늘하루도 화이팅!',
          image: user?.photoURL || 'https://api.dicebear.com/7.x/pixel-art/svg?seed=user',
          email: user?.email || '',
          title: '★포레스트 멤버여러분 환영합니다★',
          birthdate: '',
          gender: '',
          intro: '안녕하세요! 제 미니홈피에 오신 것을 환영합니다.'
        };
        setDoc(getDocRef(db, userId, 'config', 'profile'), initProfile);
        setProfile(initProfile);
      }
    }, (e) => console.log('Ignored map rule:', e.message)));

    return () => {
      unsubAuth();
      unsubs.forEach(unsub => unsub && unsub());
    };
  }, [userId, user]);

  const handleUpdateSidebarStats = async () => {
    try {
      await setDoc(getDocRef(db, userId, 'config', 'sidebarStats'), tempSidebarStats, { merge: true });
      setIsSidebarStatsEditOpen(false);
    } catch (e) {
      console.error(e);
      alert('저장 중 오류가 발생했습니다.');
    }
  };

  // 방명록 작성
  const handleAddGuestbook = async (content: string) => {
    if (!content.trim()) return;
    try {
      await addDoc(getColRef(db, userId, 'guestbook'), {
        content,
        author: user?.displayName || '게스트',
        authorImage: user?.photoURL || 'https://api.dicebear.com/7.x/pixel-art/svg?seed=Guest',
        createdAt: serverTimestamp()
      });
    } catch (e: any) {
      console.error(e);
      if (e.code === 'permission-denied') {
        alert("방명록을 작성할 권한이 없습니다. 일촌 맺기 및 관리자 승인 후 이용 가능합니다.");
      } else {
        alert("방명록 작성 중 오류가 발생했습니다.");
      }
    }
  };

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
        // 사용자가 취소한 경우이므로 무시
        return;
      }
      console.error("Login Error:", error);
    }
  };

  const handleAdminLogin = () => {
    if (adminPassword === '8369') {
      setIsAdmin(true);
      setIsAdminLoginOpen(false);
      setAdminPassword('');
      alert("관리자 모드로 접속되었습니다.");
    } else {
      alert("비밀번호가 틀렸습니다.");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('이미지 파일만 업로드할 수 있습니다.');
      return;
    }

    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const img = new Image();
      img.onload = async () => {
        // Canvas를 이용한 이미지 압축 및 크기 조정
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // 최대 가로 세로 800px로 제한 (용량 최적화)
        const MAX_SIZE = 800;
        if (width > height) {
          if (width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        // 0.7 퀄리티로 압축하여 결과 추출
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.7);
        setEditedImage(compressedBase64);
        
        try {
          // 상태 즉시 업데이트 (로컬)
          setProfile(prev => ({ ...prev, image: compressedBase64 }));
          // DB 저장
          await setDoc(getDocRef(db, userId, 'config', 'profile'), { image: compressedBase64 }, { merge: true });
        } catch (e) {
          console.error("Image upload failed:", e);
          alert("파일 용량이 너무 크거나 저장을 할 수 없습니다. 다른 이미지를 시도해 보세요.");
        }
        
        setIsUploading(false);
      };
      img.src = event.target?.result as string;
    };
    reader.onerror = () => {
      alert('파일을 읽는 중 오류가 발생했습니다.');
      setIsUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleUpdateStatus = async () => {
    if (!editedStatus.trim()) return;
    try {
      // 프로필 업데이트
      const newProfile = { status: editedStatus, image: editedImage };
      setProfile(prev => ({ ...prev, ...newProfile }));
      await setDoc(getDocRef(db, userId, 'config', 'profile'), newProfile, { merge: true });
      
      // 히스토리에 추가
      await addDoc(getColRef(db, userId, 'statusHistory'), {
        content: editedStatus,
        mood: mood,
        image: editedImage,
        createdAt: serverTimestamp()
      });

      setIsEditingStatus(false);
    } catch (e) {
      console.error(e);
      alert("업데이트 중 오류가 발생했습니다.");
    }
  };

  const handleDeleteHistory = async (id: string) => {
    if (!isAdmin) return;
    if (!confirm("이 히스토리를 삭제하시겠습니까?")) return;
    try {
      await deleteDoc(getDocRef(db, userId, 'statusHistory', id));
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogout = () => {
    signOut(auth);
    navigate('/');
  };

  if (userId !== 'admin' && !isAdmin && isApproved === false) {
    return (
      <div className="min-h-screen bg-[#f0f0f0] flex items-center justify-center p-4">
        <div className="bg-white border-2 border-[#ff6600] p-10 rounded-lg shadow-xl text-center max-w-md">
          <div className="text-6xl mb-4">🔒</div>
          <h2 className="text-2xl font-bold text-[#ff6600] mb-4 font-['Dotum']">접근이 제한되었습니다</h2>
          <p className="text-gray-600 mb-6 leading-relaxed">
            포레스트 미니홈피는 관리자의 승인을 받은 멤버만 이용할 수 있습니다.<br/>
            승인이 완료될 때까지 잠시만 기다려주세요.
          </p>
          <button 
            onClick={() => navigate('/')}
            className="bg-[#ff6600] text-white px-6 py-2 rounded-full font-bold hover:brightness-110 transition-all font-['Dotum']"
          >
            포털로 돌아가기
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex ${isMobile ? 'bg-[#f0f0f0] items-start' : 'bg-[#9b9b9b] items-center justify-center p-4'} font-['Dotum', '돋움', sans-serif] select-none overflow-x-hidden relative`}>
      {/* 격자 무늬 배경 장식 */}
      {!isMobile && (
        <div className="absolute inset-0 pointer-events-none opacity-[0.12]" 
             style={{ 
               backgroundImage: 'linear-gradient(#000 1px, transparent 1px), linear-gradient(90deg, #000 1px, transparent 1px)', 
               backgroundSize: '22px 22px' 
             }}></div>
      )}

      {/* 메인 프레임 */}
      <CaptureModal 
        ownerId={userId}
        isOpen={isCaptureModalOpen} 
        onClose={() => setIsCaptureModalOpen(false)} 
        wallpaper={wallpaper} 
        floor={floor} 
        placedItems={roomData.placedItems} 
        user={user} 
        onSuccess={() => {
          setIsCaptureModalOpen(false);
          setActiveTab('게시판');
        }}
      />
      <HistoryModal 
        isOpen={isHistoryOpen} 
        onClose={() => setIsHistoryOpen(false)} 
        history={statusHistory} 
        isAdmin={isAdmin}
        onDelete={handleDeleteHistory}
      />
      {/* 일촌 파도타기 신청 현황 모달 */}
      <IlchonInboxModal
        isOpen={isIlchonInboxOpen}
        onClose={() => setIsIlchonInboxOpen(false)}
        requests={pendingRequests}
      />
      {/* 일촌 관리 모달 */}
      {isIlchonManageOpen && user && (
        <IlchonManageModal
          isOpen={isIlchonManageOpen}
          onClose={() => setIsIlchonManageOpen(false)}
          currentUser={{ uid: user.uid, displayName: user.displayName || currentUserMemberInfo?.displayName || '나' }}
          isAdmin={isAdmin}
        />
      )}

      {/* ================= 모바일 레이아웃 ================= */}
      {isMobile && (
        <div className="w-full flex flex-col items-center">
          {/* Top App Bar */}
          <div className="w-full h-[50px] bg-[#1a93c4] flex items-center justify-between px-4 sticky top-0 z-50 shadow-sm">
            <div className="text-white font-bold text-[14px]">
              {profile.name}님의 미니홈피
            </div>
            <div className="flex gap-4 text-white text-[18px]">
              <span>⚙️</span>
              <span>🔗</span>
              <span onClick={() => setIsMobileBgmOpen(true)} className="cursor-pointer">🎵</span>
              <span>🌊</span>
            </div>
          </div>
          
          <div className="w-full max-w-[600px] px-3 py-4 flex flex-col gap-4 flex-1">
            
            {activeTab === '홈' ? (
              <>
            {/* 1. Profile Card */}
            <div className="bg-white rounded-[15px] p-5 shadow-sm border border-gray-100 flex flex-col gap-4">
              <div className="flex gap-4 items-center">
                <div className="w-[80px] h-[80px] rounded-[25px] border border-gray-200 overflow-hidden bg-gray-50 flex-shrink-0">
                  <img src={profile.image} alt="Profile" className="w-full h-full object-cover" />
                </div>
                <div className="flex flex-col flex-1 justify-center">
                  <div className="font-bold text-[15px] text-[#3eb3c7] mb-1">{profile.name}</div>
                  <div className="text-[12px] text-gray-700">{profile.title}</div>
                  <div className="text-[10px] text-gray-400 mt-2 flex gap-2">
                    <span className="text-[#3eb3c7]">TODAY 15</span>
                    <span>|</span>
                    <span>TOTAL 1,234</span>
                  </div>
                </div>
              </div>
              
              <div className="text-[12px] text-gray-600 leading-relaxed px-1">
                {isEditingStatus ? (
                  <div className="flex flex-col gap-2 w-full mt-2 bg-gray-50 p-2 rounded border border-gray-200">
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] text-[#3eb3c7] font-bold">PROFILE IMAGE</span>
                      <div className="flex gap-1 items-center">
                        <input 
                          type="text"
                          className="flex-1 border border-gray-300 rounded-sm px-1 py-0.5 outline-none text-[9px]"
                          placeholder="URL 입력 또는 파일 선택"
                          value={editedImage}
                          onChange={(e) => setEditedImage(e.target.value)}
                        />
                        <button 
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isUploading}
                          className="bg-[#f0f0f0] border border-gray-300 rounded-sm p-1 hover:bg-gray-100 disabled:opacity-50"
                        >
                          <span className="text-[10px]">업로드</span>
                        </button>
                      </div>
                      {isUploading && <span className="text-[8px] text-blue-500 animate-pulse">이미지 변환 중...</span>}
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] text-[#3eb3c7] font-bold">STATUS TEXT</span>
                      <textarea 
                        className="w-full border border-gray-300 rounded-sm p-1 outline-none resize-none min-h-[60px] text-[10px]"
                        value={editedStatus}
                        onChange={(e) => setEditedStatus(e.target.value)}
                      />
                    </div>
                    <div className="flex justify-end gap-1 mt-1">
                      <button onClick={handleSaveProfileStatus} className="bg-white border border-gray-300 px-2 py-0.5 text-[9px] font-bold hover:bg-gray-50 text-gray-700">저장</button>
                      <button onClick={() => setIsEditingStatus(false)} className="bg-white border border-gray-300 px-2 py-0.5 text-[9px] font-bold hover:bg-gray-50 text-gray-700">취소</button>
                    </div>
                  </div>
                ) : (
                  <span className="whitespace-pre-wrap">{profile.intro}</span>
                )}
              </div>

              {isOwner && (
                <div className="flex gap-2 justify-end">
                  <button onClick={() => { setEditedStatus(profile.status); setEditedImage(profile.image || ''); setIsEditingStatus(true); }} className="text-[10px] text-gray-400 font-bold hover:text-[#ff6600]">▶ EDIT</button>
                  <button onClick={() => setIsHistoryOpen(true)} className="text-[10px] text-gray-400 font-bold hover:text-[#ff6600]">▶ HISTORY</button>
                </div>
              )}

              <div className="w-full border-t border-gray-100 border-dashed"></div>
              <div className="flex justify-between items-center text-[12px]">
                <div className="relative">
                  <div 
                    onClick={() => setIsMoodOpen(!isMoodOpen)}
                    className="flex items-center gap-2 cursor-pointer hover:opacity-80"
                  >
                    <span className="text-[#3eb3c7] font-bold text-[11px]">Today is..</span>
                    <span>{mood.emoji} {mood.text}</span>
                  </div>
                  {isMoodOpen && (
                    <div className="absolute top-full left-0 w-[120px] bg-white border border-gray-300 mt-1 shadow-lg z-50">
                      {moods.map((m) => (
                        <div 
                          key={m.text}
                          onClick={() => { 
                            setMood(m); 
                            setIsMoodOpen(false); 
                            if (isOwner || isAdmin) {
                              setDoc(getDocRef(db, userId, 'config', 'profile'), { mood: m }, { merge: true });
                            }
                          }}
                          className="px-2 py-1.5 text-[11px] hover:bg-[#f0f8ff] cursor-pointer flex items-center gap-2 border-b border-gray-100 last:border-0"
                        >
                          <span>{m.emoji}</span>
                          <span className="text-gray-700">{m.text}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-3 text-gray-500 font-bold">
                  <span><span className="text-[#3eb3c7]">일촌</span> 37</span>
                  <span><span className="text-[#3eb3c7]">즐겨찾기</span> 0</span>
                </div>
              </div>
              
              <div className="flex gap-2 mt-1">
                <select 
                  className="flex-1 border border-gray-300 rounded text-[11px] p-1 text-gray-600 bg-gray-50 outline-none"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      navigate(`/minihompi/${e.target.value}`);
                      e.target.value = '';
                    }
                  }}
                >
                  <option value="" disabled>★ 일촌 파도타기</option>
                  {ownerIlchons.map(ilchon => {
                    const isRequester = ilchon.requesterId === userId;
                    const friendId = isRequester ? ilchon.receiverId : ilchon.requesterId;
                    const friendIlchonName = isRequester ? ilchon.receiverIlchonName : ilchon.requesterIlchonName;
                    const friendName = isRequester ? ilchon.receiverName : ilchon.requesterName;
                    return (
                      <option key={ilchon.id} value={friendId}>
                        {friendName} ({friendIlchonName})
                      </option>
                    );
                  })}
                </select>
                {isOwner && (
                  <button onClick={() => setIsIlchonManageOpen(true)} className="border border-gray-300 rounded px-3 text-[11px] text-gray-600 bg-gray-50 hover:bg-gray-100 flex gap-1 items-center">
                    ♥ 일촌 관리
                    {pendingRequests.length > 0 && (
                       <span className="bg-[#ff6600] text-white text-[9px] px-1 rounded-full animate-pulse">
                         {pendingRequests.length}
                       </span>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* 1.5 Recent Posts Card */}
            <div className="bg-white rounded-[15px] p-5 shadow-sm border border-gray-100 flex flex-col gap-3">
              <div className="font-bold text-[12px] text-[#3eb3c7]">Updated News</div>
              <div className="w-full border-t border-gray-100 border-dashed"></div>
              <div className="flex flex-col gap-2">
                <div className="flex justify-between items-center text-[12px]">
                  <span className="text-gray-600 truncate hover:underline cursor-pointer">사진첩에 새 사진이 있습니다.</span>
                  <span className="text-gray-400 text-[10px] whitespace-nowrap ml-2">12:30</span>
                </div>
                <div className="flex justify-between items-center text-[12px]">
                  <span className="text-gray-600 truncate hover:underline cursor-pointer">방명록에 새 글이 있습니다.</span>
                  <span className="text-gray-400 text-[10px] whitespace-nowrap ml-2">어제</span>
                </div>
              </div>
            </div>

            {/* 2. Menu / Stats Card */}
            <div className="bg-white rounded-[15px] p-5 shadow-sm border border-gray-100 flex flex-col gap-4">
               <div className="grid grid-cols-4 gap-2 text-center text-[11px] text-gray-600 font-bold mb-2">
                 <div onClick={() => setActiveTab('게시판')} className="flex flex-col gap-1 items-center cursor-pointer hover:text-[#3eb3c7]">
                   <span className="text-[18px]">📋</span>
                   <span>게시판</span>
                 </div>
                 <div onClick={() => setActiveTab('사진첩')} className="flex flex-col gap-1 items-center cursor-pointer hover:text-[#3eb3c7]">
                   <span className="text-[18px]">📷</span>
                   <span>사진첩</span>
                 </div>
                 <div onClick={() => setActiveTab('방명록')} className="flex flex-col gap-1 items-center cursor-pointer hover:text-[#3eb3c7]">
                   <span className="text-[18px]">📝</span>
                   <span>방명록</span>
                 </div>
                 <div onClick={() => setActiveTab('미니룸')} className="flex flex-col gap-1 items-center cursor-pointer hover:text-[#3eb3c7]">
                   <span className="text-[18px]">🏠</span>
                   <span>미니룸</span>
                 </div>
               </div>
            </div>
            
            {/* 3. Miniroom Card */}
            <div className="bg-white rounded-[15px] p-5 shadow-sm border border-gray-100 flex flex-col gap-4">
              <div className="flex justify-between items-center">
                 <div className="font-bold text-[14px] text-[#3eb3c7]">미니룸</div>
                 {isOwner && (
                   <button onClick={() => setActiveTab('미니룸')} className="text-[10px] text-gray-400 hover:text-[#ff6600]">
                     미니룸 관리 ▶
                   </button>
                 )}
              </div>
              <div className="border border-gray-200 rounded-[10px] overflow-hidden">
                <MiniroomReadonly 
                  wallpaper={wallpaper}
                  floor={floor}
                  placedItems={roomData.placedItems}
                />
              </div>
            </div>
            
            {/* 4. Guestbook Input Card */}
            <div className="bg-white rounded-[15px] p-5 shadow-sm border border-gray-100 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[12px] text-[#3eb3c7]">일촌평</span>
                <span className="text-[10px] text-gray-400">남기기</span>
              </div>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  placeholder="일촌평을 남겨주세요." 
                  className="flex-1 border border-gray-300 rounded text-[11px] p-2 outline-none bg-gray-50"
                />
                <button className="bg-[#ff6600] text-white px-4 rounded text-[11px] font-bold whitespace-nowrap">
                  확인
                </button>
              </div>
            </div>
            </>
            ) : (
              <div className="bg-white rounded-[15px] p-2 shadow-sm border border-gray-100 min-h-[500px]">
                <div className="flex justify-between mb-2 px-2 pt-2">
                  <h2 className="font-bold text-[#3eb3c7]">{activeTab}</h2>
                  <button onClick={() => setActiveTab('홈')} className="text-[10px] text-gray-400 font-bold border border-gray-200 px-2 rounded-sm hover:bg-gray-50">홈으로 돌아가기 ▶</button>
                </div>
                <div className="w-full">
                  {activeTab === '프로필' && <ProfileView ownerId={userId} profile={profile} statusHistory={statusHistory} setProfile={setProfile} isAdmin={isAdmin} isOwner={isOwner} />}
                  {activeTab === '게시판' && <DiaryView ownerId={userId} entries={diaryEntries} isAdmin={isAdmin || isOwner} />}
                  {activeTab === '쥬크박스' && <JukeboxView ownerId={userId} isAdmin={isAdmin || isOwner} jukeboxEntries={jukeboxEntries} />}
                  {activeTab === '미니룸' && <MiniroomView ownerId={userId} wallpaper={wallpaper} setWallpaper={setWallpaper} floor={floor} setFloor={setFloor} roomData={roomData} onSave={setRoomData} isAdmin={isAdmin} canEdit={isAdmin || isOwner} />}
                  {activeTab === '사진첩' && <PhotoView ownerId={userId} isAdmin={isAdmin || isOwner} selectedFolderId={selectedFolderId} folders={folders} />}
                  {activeTab === '방명록' && <GuestbookView ownerId={userId} entries={guestbookEntries} onAdd={handleAddGuestbook} isOwner={isOwner} user={user} />}
                </div>
              </div>
            )}
            
          </div>
          
          {/* Mobile BGM Player Modal */}
          {isMobileBgmOpen && (
            <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4">
              <div className="bg-white rounded-[15px] w-full max-w-[400px] overflow-hidden flex flex-col">
                <div className="bg-[#1a93c4] p-3 flex justify-between items-center">
                  <span className="text-white font-bold text-[13px]">BGM Player</span>
                  <button onClick={() => setIsMobileBgmOpen(false)} className="text-white font-bold text-[14px]">X</button>
                </div>
                <div className="p-4">
                  <BgmWidget jukeboxEntries={jukeboxEntries} />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= 데스크탑 레이아웃 ================= */}
      {!isMobile && (
      <div className="relative bg-[#76adcf] p-[10px] rounded-[15px] shadow-2xl border border-[#5a8ba8] flex max-w-[850px] w-full h-[680px] z-10">
        
        {/* 내부 흰색 프레임 */}
        <div className="flex-1 bg-[#f0f0f0] rounded-[10px] border border-[#5a8ba8] flex p-4 relative shadow-inner">
          
          {/* 게시판 바인더 링 */}
          <div className="absolute left-[236px] top-1/2 -translate-y-1/2 flex flex-col gap-16 z-20">
            {[1, 2].map((i) => (
              <div key={i} className="flex flex-col gap-2">
                <div className="w-10 h-3 bg-gradient-to-b from-gray-300 via-gray-100 to-gray-400 rounded-full border border-gray-400 shadow-[2px_2px_2px_rgba(0,0,0,0.2)] -ml-5"></div>
                <div className="w-10 h-3 bg-gradient-to-b from-gray-300 via-gray-100 to-gray-400 rounded-full border border-gray-400 shadow-[2px_2px_2px_rgba(0,0,0,0.2)] -ml-5"></div>
              </div>
            ))}
          </div>

          {/* 왼쪽 사이드바 */}
          <div className="w-[220px] flex flex-col pr-4 border-r border-dashed border-gray-400 h-full">
            {/* 방문자 수 */}
            <div className="text-[10px] text-center mb-2 font-mono tracking-wider">
              <span className="text-[#3eb3c7] font-bold">TODAY</span> <span className="text-[#ff0000] font-bold ml-1">{visitorCount.today}</span>
              <span className="mx-2 text-gray-300">|</span>
              <span className="text-[#3eb3c7] font-bold">TOTAL</span> <span className="text-black font-bold ml-1">{visitorCount.total}</span>
            </div>

            {/* 프로필 박스 (전체 높이 차지) */}
            <div className="flex-1 border border-gray-300 bg-white rounded-sm shadow-sm flex flex-col overflow-hidden">
              {activeTab === '사진첩' ? (
                <PhotoAlbumSidebar 
                  isAdmin={isAdmin} 
                  folders={folders} 
                  setFolders={setFolders} 
                  onSave={saveFolders} 
                  selectedFolderId={selectedFolderId}
                  onSelectFolder={setSelectedFolderId}
                />
              ) : (
                <>
                  <div className="p-4 flex flex-col flex-1">
                    {/* 프로필 이미지 표시 영역 */}
                    {(isEditingStatus ? editedImage : profile.image) && (
                      <div className="w-full mb-3">
                        <div className="w-full aspect-square border border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden rounded-sm">
                          <img src={isEditingStatus ? editedImage : profile.image} alt="Profile" className="w-full h-full object-cover" />
                        </div>
                      </div>
                    )}

                    <div className="w-full border-t border-dotted border-gray-400 mb-3"></div>

                    {/* TODAY IS */}
                    <div className="w-full mb-4 relative flex justify-center">
                      <button 
                        onClick={() => setIsMoodOpen(!isMoodOpen)}
                        className="border border-gray-300 py-1 px-3 flex items-center justify-center gap-3 text-[11px] bg-white hover:bg-gray-50 min-w-[130px]"
                      >
                        <span className="text-[#3eb3c7] font-bold text-[10px]">TODAY IS<span className="text-[#3eb3c7] opacity-50">..</span></span>
                        <span className="text-black flex items-center gap-1">{mood.emoji} {mood.text}</span>
                      </button>
                      
                      {isMoodOpen && (
                        <div className="absolute top-full left-1/2 -translate-x-1/2 w-[120px] bg-white border border-gray-300 mt-1 shadow-lg z-50">
                          {moods.map((m) => (
                            <div 
                              key={m.text}
                              onClick={() => { 
                                setMood(m); 
                                setIsMoodOpen(false); 
                                if (isOwner || isAdmin) {
                                  setDoc(getDocRef(db, userId, 'config', 'profile'), { mood: m }, { merge: true });
                                }
                              }}
                              className="px-2 py-1.5 text-[11px] hover:bg-[#f0f8ff] cursor-pointer flex items-center gap-2 border-b border-gray-100 last:border-0"
                            >
                              <span>{m.emoji}</span>
                              <span>{m.text}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* 상태 메시지 (flex-1로 남은 공간 차지) */}
                    <div className="w-full text-[11px] text-gray-800 leading-relaxed flex-1 whitespace-pre-wrap">
                      {isEditingStatus ? (
                        <div className="flex flex-col gap-2 w-full mt-2">
                          <div className="flex flex-col gap-1">
                            <span className="text-[9px] text-[#3eb3c7] font-bold">PROFILE IMAGE</span>
                            <div className="flex gap-1 items-center">
                              <input 
                                type="text"
                                className="flex-1 border border-gray-300 rounded-sm px-1 py-0.5 outline-none text-[9px]"
                                placeholder="URL 입력 또는 파일 선택"
                                value={editedImage}
                                onChange={(e) => setEditedImage(e.target.value)}
                              />
                              <input 
                                type="file" 
                                ref={fileInputRef}
                                className="hidden" 
                                accept="image/*"
                                onChange={handleFileChange}
                              />
                              <button 
                                onClick={() => fileInputRef.current?.click()}
                                disabled={isUploading}
                                className="bg-[#f0f0f0] border border-gray-300 rounded-sm p-1 hover:bg-gray-100 disabled:opacity-50"
                                title="내 컴퓨터에서 업로드"
                              >
                                <Upload size={10} className="text-gray-600" />
                              </button>
                            </div>
                            {isUploading && <span className="text-[8px] text-blue-500 animate-pulse">이미지 변환 중...</span>}
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-[9px] text-[#3eb3c7] font-bold">STATUS TEXT</span>
                            <textarea 
                              className="w-full border border-gray-300 rounded-sm p-1 outline-none resize-none min-h-[60px] text-[10px]"
                              value={editedStatus}
                              onChange={(e) => setEditedStatus(e.target.value)}
                            />
                          </div>
                          <div className="flex gap-1 justify-end">
                            <button onClick={handleUpdateStatus} className="bg-[#ff6600] text-white text-[9px] px-2 py-0.5 rounded-sm active:shadow-inner font-bold">저장</button>
                            <button onClick={() => setIsEditingStatus(false)} className="bg-gray-400 text-white text-[9px] px-2 py-0.5 rounded-sm active:shadow-inner font-bold">취소</button>
                          </div>
                        </div>
                      ) : profile.status}
                    </div>

                    {/* 하단 정보 영역 */}
                    <div className="w-full mt-4">
                      {/* HISTORY & EDIT */}
                      <div className="flex justify-between items-center mb-1">
                        <div className="flex gap-2">
                          {(isAdmin || isOwner) && (
                            <span 
                              onClick={() => { 
                                setEditedStatus(profile.status); 
                                setEditedImage(profile.image || '');
                                setIsEditingStatus(true); 
                              }}
                              className="text-[#ff6600] text-[9px] font-bold flex items-center cursor-pointer hover:underline"
                            >
                              <Play size={8} className="fill-current mr-0.5" /> EDIT
                            </span>
                          )}
                          <span 
                            onClick={() => setIsHistoryOpen(true)}
                            className="text-[#ff6600] text-[9px] font-bold flex items-center cursor-pointer hover:underline"
                          >
                            <Play size={8} className="fill-current mr-0.5" /> HISTORY
                          </span>
                        </div>
                        <div className="flex gap-1">
                          <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[5px] border-t-gray-400 cursor-pointer"></div>
                          <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[5px] border-b-gray-400 cursor-pointer"></div>
                        </div>
                      </div>
                      <div className="w-full border-t border-dotted border-gray-400 mb-2"></div>

                      {/* 이름, 성별, 생일 */}
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-1">
                          <span className="font-bold text-[#1a5b7a] text-[12px]">{profile.name}</span>
                          <span className="text-[#ff6600] border border-[#ff6600] rounded-[2px] px-[2px] text-[8px] leading-none py-[1px]">♂</span>
                          <span className="text-gray-400 text-[9px]">{profile.birthdate}</span>
                        </div>
                        {(!isOwner && user) && (
                          <button
                            onClick={() => !ilchonStatus && setIsIlchonRequestModalOpen(true)}
                            disabled={!!ilchonStatus}
                            className={`border px-1 py-0.5 text-[9px] flex items-center gap-0.5 whitespace-nowrap ${
                              ilchonStatus ? 'bg-[#f5f5f5] border-[#ddd] text-gray-400 cursor-not-allowed' : 'bg-white border-gray-300 text-[#ff6600] hover:bg-gray-100'
                            }`}
                            title={ilchonStatus === 'accepted' ? "이미 일촌입니다" : ilchonStatus === 'pending' ? "일촌 신청 대기중" : "일촌 맺기"}
                          >
                            <span className={ilchonStatus ? "text-gray-400" : "text-[#ff6600]"}>♡</span> {
                              ilchonStatus === 'accepted' ? '일촌' : 
                              ilchonStatus === 'pending' ? '신청 대기중' : '일촌 맺기'
                            }
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between mt-1">
                        <div className="text-[#ff6600] text-[10px] truncate">{profile.email}</div>
                        {user && pendingRequests.length > 0 && (
                          <button
                            onClick={() => setIsIlchonInboxOpen(true)}
                            className="bg-[#ff6600] text-white px-1.5 py-0.5 text-[9px] hover:bg-[#e65c00] flex items-center gap-0.5 whitespace-nowrap animate-pulse font-bold rounded"
                            title="일촌 신청 쪽지함"
                          >
                            💌 일촌 신청 ({pendingRequests.length})
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {user && minihompiOwnerInfo && (
                    <IlchonRequestModal
                      isOpen={isIlchonRequestModalOpen}
                      onClose={() => setIsIlchonRequestModalOpen(false)}
                      targetUser={minihompiOwnerInfo}
                      currentUser={{ 
                        uid: user.uid, 
                        displayName: user.displayName || '이름없음',
                        photoURL: user.photoURL
                      }}
                    />
                  )}

                  <IlchonInboxModal
                    isOpen={isIlchonInboxOpen}
                    onClose={() => setIsIlchonInboxOpen(false)}
                    requests={pendingRequests}
                  />

                  {/* 일촌 파도타기 (프로필 박스 하단에 통합) */}
                  <div className="px-4 pb-4">
                    <div className="flex gap-1 mb-[-1px]">
                      <button 
                        onClick={() => setIlchonTab('홈주인')}
                        className={`border border-gray-300 border-b-0 px-3 py-1 text-[11px] rounded-t-sm z-10 relative ${ilchonTab === '홈주인' ? 'bg-[#f0f0f0] font-bold text-gray-700' : 'bg-white text-gray-500'}`}
                      >
                        홈주인
                      </button>
                      <button 
                        onClick={() => setIlchonTab('나')}
                        className={`border border-gray-300 border-b-0 px-3 py-1 text-[11px] rounded-t-sm z-10 relative ${ilchonTab === '나' ? 'bg-[#f0f0f0] font-bold text-gray-700' : 'bg-white text-gray-500'}`}
                      >
                        나
                      </button>
                    </div>
                    <div className="border border-gray-300 p-2 bg-[#f0f0f0] rounded-b-sm rounded-tr-sm">
                      <div className="relative border border-gray-400 bg-[#b2d4e5]">
                        <select 
                          className="w-full text-[11px] p-1 outline-none bg-transparent appearance-none pr-6 cursor-pointer font-['Dotum']"
                          onChange={(e) => {
                            if (e.target.value) navigate(`/minihompi/${e.target.value}`);
                          }}
                        >
                          {ilchonTab === '홈주인' ? (
                            <>
                              <option value="">★일촌 파도타기</option>
                              {ownerIlchons.map(il => {
                                const isRequester = il.requesterId === userId;
                                const friendName = isRequester ? il.receiverName : il.requesterName;
                                const friendIlchonName = isRequester ? il.receiverIlchonName : il.requesterIlchonName;
                                const friendId = isRequester ? il.receiverId : il.requesterId;
                                return (
                                  <option key={il.id} value={friendId}>
                                    {friendName} ({friendIlchonName})
                                  </option>
                                );
                              })}
                            </>
                          ) : (
                            <>
                              <option value="">★나의 1촌---------</option>
                              {myIlchons.map(il => {
                                const isRequester = il.requesterId === user.uid;
                                const friendName = isRequester ? il.receiverName : il.requesterName;
                                const friendIlchonName = isRequester ? il.receiverIlchonName : il.requesterIlchonName;
                                const friendId = isRequester ? il.receiverId : il.requesterId;
                                return (
                                  <option key={il.id} value={friendId}>
                                    {friendName} ({friendIlchonName})
                                  </option>
                                );
                              })}
                            </>
                          )}
                        </select>
                        <div className="absolute right-0 top-0 bottom-0 w-5 bg-[#c8d4c8] border-l border-gray-400 flex items-center justify-center pointer-events-none shadow-[inset_1px_1px_0_rgba(255,255,255,0.8),inset_-1px_-1px_0_rgba(0,0,0,0.3)]">
                          <div className="w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-t-[4px] border-t-black"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 메인 콘텐츠 영역 */}
          <div className="flex-1 flex flex-col pl-6 min-w-0">
            {/* 상단 바 */}
            <div className="flex items-end justify-between mb-2 pb-1 border-b-2 border-[#2d8db7]">
              <div className="flex items-center gap-2">
                {isEditingTitle ? (
                  <div className="flex items-center gap-1">
                    <input 
                      type="text" 
                      value={editedTitle}
                      onChange={(e) => setEditedTitle(e.target.value)}
                      className="text-[15px] font-bold text-[#5a8ba8] border border-gray-300 px-1 outline-none w-[200px]"
                      autoFocus
                    />
                    <button 
                      onClick={async () => {
                        const newTitle = { title: editedTitle };
                        setProfile(prev => ({ ...prev, ...newTitle }));
                        try {
                          await setDoc(getDocRef(db, userId, 'config', 'profile'), newTitle, { merge: true });
                          setIsEditingTitle(false);
                        } catch (e) {
                          console.error("Title Update Error:", e);
                          alert("제목 수정 중 권한 에러가 발생했습니다.");
                        }
                      }}
                      className="bg-[#5a8ba8] text-white text-[10px] px-2 py-0.5 rounded-sm"
                    >
                      저장
                    </button>
                  </div>
                ) : (
                  <>
                    <h1 className="text-[16px] font-bold text-[#5a8ba8] tracking-wide">{profile.title}</h1>
                    {(isAdmin || isOwner) && (
                      <button 
                        onClick={() => {
                          setEditedTitle(profile.title);
                          setIsEditingTitle(true);
                        }}
                        className="bg-[#5a8ba8] text-white text-[9px] px-1.5 py-0.5 rounded-sm font-bold border border-[#3d6b88] shadow-[inset_1px_1px_0_rgba(255,255,255,0.3)] hover:bg-[#4a7a98]"
                      >
                        EDIT
                      </button>
                    )}
                  </>
                )}
              </div>
              <div className="flex items-center gap-2 text-[10px] relative">
                <span className="text-gray-400 font-mono mr-1">forest3040.com</span>
                
                {isAdminLoginOpen ? (
                  <div className="flex items-center gap-1 bg-white border border-gray-300 rounded-sm px-1 py-0.5 shadow-sm z-50">
                    <input 
                      type="password"
                      placeholder="PW"
                      className="w-12 outline-none text-[9px]"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAdminLogin()}
                      autoFocus
                    />
                    <button onClick={handleAdminLogin} className="text-[#ff6600] font-bold">확인</button>
                    <button onClick={() => setIsAdminLoginOpen(false)} className="text-gray-400 text-[12px] ml-1">×</button>
                  </div>
                ) : (
                  <button 
                    onClick={() => {
                      if (isAdmin) {
                        setIsAdmin(false);
                        alert("관리자 모드가 해제되었습니다.");
                      } else {
                        setIsAdminLoginOpen(true);
                      }
                    }} 
                    className={`px-2 py-0.5 rounded-sm transition-all active:scale-95 ${isAdmin ? 'bg-[#ff6600] text-white font-bold' : 'text-gray-500 hover:text-black border border-gray-200'}`}
                  >
                    {isAdmin ? '관리자중' : '관리'}
                  </button>
                )}

                {user ? (
                  <button onClick={handleLogout} className="text-gray-500 hover:text-black">로그아웃</button>
                ) : (
                  <button onClick={handleLogin} className="text-[#ff6600] font-bold hover:underline">로그인</button>
                )}
              </div>
            </div>

            {/* 콘텐츠 컨테이너 */}
            <div className="flex-1 border border-gray-300 rounded-sm bg-white p-4 overflow-y-auto relative shadow-inner custom-scrollbar">
              {activeTab === '홈' && <HomeView ownerId={userId} miniroom={miniroom} diaryEntries={diaryEntries} guestbookEntries={guestbookEntries} photoEntries={photoEntries} friendSayEntries={friendSayEntries} user={user} folders={folders} setActiveTab={setActiveTab} wallpaper={wallpaper} floor={floor} roomData={roomData} onCapture={() => setIsCaptureModalOpen(true)} />}
              {activeTab === '프로필' && <ProfileView ownerId={userId} profile={profile} isAdmin={isAdmin || isOwner} />}
              {activeTab === '게시판' && <DiaryView ownerId={userId} entries={diaryEntries} user={user} isAdmin={isAdmin || isOwner} />}
              {activeTab === '쥬크박스' && <JukeboxView ownerId={userId} isAdmin={isAdmin || isOwner} jukeboxEntries={jukeboxEntries} />}
              {activeTab === '미니룸' && <MiniroomView ownerId={userId} wallpaper={wallpaper} setWallpaper={setWallpaper} floor={floor} setFloor={setFloor} roomData={roomData} onSave={setRoomData} isAdmin={isAdmin} canEdit={isAdmin || isOwner} />}
              {activeTab === '사진첩' && <PhotoView ownerId={userId} isAdmin={isAdmin || isOwner} selectedFolderId={selectedFolderId} folders={folders} />}
              {activeTab === '방명록' && <GuestbookView ownerId={userId} entries={guestbookEntries} onAdd={handleAddGuestbook} isOwner={isOwner} user={user} />}
            </div>
          </div>

          {/* 우측 탭 메뉴 */}
          <div className="absolute right-[-62px] top-[40px] flex flex-col gap-[2px] z-0">
            {TABS.map((tab) => (
              <button 
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`w-[60px] py-1 text-center text-[11px] rounded-r-[6px] border border-l-0 transition-colors ${
                  (activeTab === tab)
                  ? 'bg-white text-black border-gray-300 font-bold z-10 relative -left-[2px] shadow-[-2px_0_0_white]' 
                  : 'bg-[#5ea1b8] text-white border-[#4d8b9e] hover:bg-[#4d8b9e]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

           {/* ======================= 우측 떠있는 위젯 ======================= */}
          <div className="hidden xl:flex absolute right-[-260px] top-[30px] w-[180px] flex-col gap-1 z-0 pointer-events-auto">
            <div className="bg-[#f5f5f5] border border-gray-400 relative">
              {/* 싸이월드 홈 */}
              <div className="bg-[#4d4d4d] text-white text-center py-1.5 text-[11px] font-bold border-b-[3px] border-[#ffb400] tracking-widest cursor-pointer hover:bg-[#333]">
                싸이월드 홈
              </div>

              {/* 편집 모달 */}
              {isAdmin && isSidebarStatsEditOpen && (
                <div className="absolute top-8 left-0 right-0 bg-white border border-gray-400 p-2 z-50 shadow-lg text-[10px]">
                  <div className="mb-2"><strong>상태 게이지 설정 (0~100)</strong></div>
                  <div className="flex items-center justify-between mb-1">
                    <span>수련회D-day</span>
                    <input type="number" min="0" max="100" className="w-10 border" value={tempSidebarStats.dday} onChange={e => setTempSidebarStats({...tempSidebarStats, dday: Number(e.target.value)})} />
                  </div>
                  <div className="flex items-center justify-between mb-1">
                    <span>참석자</span>
                    <input type="number" min="0" max="100" className="w-10 border" value={tempSidebarStats.attendees} onChange={e => setTempSidebarStats({...tempSidebarStats, attendees: Number(e.target.value)})} />
                  </div>
                  <div className="flex items-center justify-between mb-2">
                    <span>후원</span>
                    <input type="number" min="0" max="100" className="w-10 border" value={tempSidebarStats.sponsorship} onChange={e => setTempSidebarStats({...tempSidebarStats, sponsorship: Number(e.target.value)})} />
                  </div>
                  <div className="flex justify-end gap-1">
                    <button className="bg-gray-200 px-2 py-0.5" onClick={() => setIsSidebarStatsEditOpen(false)}>취소</button>
                    <button className="bg-[#5a8ba8] text-white px-2 py-0.5" onClick={handleUpdateSidebarStats}>저장</button>
                  </div>
                </div>
              )}

              <div className="p-2.5 bg-white">
                {/* 게이지 바 */}
                <div className="flex items-center justify-between text-[11px] mb-[3px] text-gray-700 font-['Dotum']">
                  <span className="w-[70px] shrink-0 whitespace-nowrap">수련회D-day</span>
                  <div className="flex-1 bg-gray-300 h-[5px] mx-1 rounded-full overflow-hidden border-t border-b border-[#dfdfdf]"><div className="bg-[#e45b2b]" style={{ width: `${sidebarStats.dday}%`, height: '100%' }}></div></div>
                  <button className="text-[10px] bg-gray-100 border border-gray-300 w-4 h-3 shrink-0 flex items-center justify-center text-gray-600 hover:bg-gray-200" onClick={() => isAdmin && setIsSidebarStatsEditOpen(!isSidebarStatsEditOpen)}>-</button>
                </div>
                <div className="flex items-center justify-between text-[11px] mb-[3px] text-gray-700 font-['Dotum']">
                  <span className="w-[70px] shrink-0 whitespace-nowrap">참석자</span>
                  <div className="flex-1 bg-gray-300 h-[5px] mx-1 rounded-full overflow-hidden border-t border-b border-[#dfdfdf]"><div className="bg-[#89a81e]" style={{ width: `${sidebarStats.attendees}%`, height: '100%' }}></div></div>
                  <button className="text-[10px] bg-gray-100 border border-gray-300 w-4 h-3 shrink-0 flex items-center justify-center text-gray-600 hover:bg-gray-200" onClick={() => isAdmin && setIsSidebarStatsEditOpen(!isSidebarStatsEditOpen)}>-</button>
                </div>
                <div className="flex items-center justify-between text-[11px] mb-2 text-gray-700 font-['Dotum']">
                  <span className="w-[70px] shrink-0 whitespace-nowrap">후원</span>
                  <div className="flex-1 bg-gray-300 h-[5px] mx-1 rounded-full overflow-hidden border-t border-b border-[#dfdfdf]"><div className="bg-[#2495b4]" style={{ width: `${sidebarStats.sponsorship}%`, height: '100%' }}></div></div>
                  <button className="text-[10px] bg-gray-100 border border-gray-300 w-4 h-3 shrink-0 flex items-center justify-center text-gray-600 hover:bg-gray-200" onClick={() => isAdmin && setIsSidebarStatsEditOpen(!isSidebarStatsEditOpen)}>-</button>
                </div>

                <div className="w-full border-t border-dotted border-gray-400 mb-2"></div>
                
                {/* 심볼 */}
                <div className="text-center text-[11px] text-gray-700 mb-2 font-['Dotum']">
                  심볼을 자랑해 주세요
                </div>

                <div className="w-full border-t border-dotted border-gray-400 mb-1.5"></div>

                {/* 스크랩 / 즐겨찾기 */}
                <div className="text-[11px] text-gray-600 mb-1 font-['Dotum'] whitespace-nowrap">
                  <span className="text-gray-700">스크랩</span> 334<span className="inline-block bg-[#ff6e0d] text-white text-[8px] w-[10px] h-[10px] text-center leading-[10px] rounded-sm mx-0.5" style={{ fontSize: '7px' }}>n</span> <span className="text-gray-300 mx-0.5">|</span> <span className="text-gray-700">즐겨찾기</span> 0
                </div>

                {/* 사용중인 아이템 */}
                <div className="text-[11px] text-[#2d8db7] font-['Dotum'] mb-1 font-bold cursor-pointer hover:underline">
                  사용중인 아이템 ▶
                </div>

                {/* 선물함 / 소망상자 */}
                <div className="text-[11px] text-gray-600 font-['Dotum'] mb-1">
                  <span className="text-gray-700">선물함</span> 20 <span className="text-gray-300 mx-0.5">|</span> <span className="text-gray-700">소망상자</span> 4
                </div>
              </div>

              {/* BGM 플레이어 (내장형) */}
              <BgmWidget jukeboxEntries={jukeboxEntries} inline={true} />
            </div>

            {/* 하단 버튼 2개 */}
            <div className="flex gap-[1px] h-6 mt-1">
              <button className="flex-1 bg-[#f4cd43] border border-[#d8b021] text-gray-700 text-[10px] font-['Dotum'] font-bold hover:brightness-105 active:brightness-95">
                랜덤 미니홈피 가기
              </button>
              <button onClick={handleLogout} className="w-[60px] bg-[#f4cd43] border border-[#d8b021] text-gray-700 text-[10px] font-['Dotum'] font-bold hover:brightness-105 active:brightness-95">
                로그아웃
              </button>
            </div>
          </div>
         </div>
       </div>
      )}
    </div>
  );
}






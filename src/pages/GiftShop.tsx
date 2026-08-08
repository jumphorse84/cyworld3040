import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db, storage } from '../lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import {
  collection, doc, getDoc, onSnapshot, addDoc, deleteDoc, updateDoc, setDoc,
  runTransaction, serverTimestamp, query, orderBy
} from 'firebase/firestore';
import { ShoppingBag, Music, Home, Smile, User, Layout, Plus, Trash2, PlusCircle, Settings, Eye } from 'lucide-react';
import DotoriGrantModal from '../components/DotoriGrantModal';

interface ShopItem {
  id: string;
  name: string;
  category: string;
  price: number;
  author: string;
  icon: string;
  bgColor: string;
  imageUrl?: string;
  youtubeId?: string;
  style?: string; // cy-frame, cy-bottom-art, cy-pattern, cover
}

const INITIAL_SKINS = [
  { name: '해바라기 요정', author: '포레스트운영자', price: 5, icon: '🌻', bgColor: '#fef08a', imageUrl: 'https://images.unsplash.com/photo-1551893478-d726eaf0442c?auto=format&fit=crop&q=80&w=1000', style: 'cy-frame' },
  { name: '별이 빛나는 밤', author: '스킨마스터', price: 10, icon: '🌟', bgColor: '#1e3a8a', imageUrl: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&q=80&w=1000', style: 'cy-bottom-art' },
  { name: '안개 낀 새벽 숲', author: '포레스트운영자', price: 7, icon: '🌲', bgColor: '#166534', imageUrl: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&q=80&w=1000', style: 'cy-bottom-art' },
  { name: '햇살 가득 숲속길', author: '자연주의', price: 8, icon: '🍃', bgColor: '#bbf7d0', imageUrl: 'https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&q=80&w=1000', style: 'cy-frame' },
  { name: '가을 단풍 나무', author: '가을타는사람', price: 6, icon: '🍁', bgColor: '#fed7aa', imageUrl: 'https://images.unsplash.com/photo-1507371341162-763b5e419408?auto=format&fit=crop&q=80&w=1000', style: 'cy-bottom-art' }
];

const COLOR_OPTIONS = [
  { value: 'bg-blue-100', label: '스카이블루' },
  { value: 'bg-amber-100', label: '빈티지옐로우' },
  { value: 'bg-pink-100', label: '파스텔핑크' },
  { value: 'bg-indigo-100', label: '인디고' },
  { value: 'bg-green-100', label: '민트그린' },
  { value: 'bg-purple-100', label: '라벤더' },
  { value: 'bg-orange-50', label: '연오렌지' },
  { value: 'bg-stone-100', label: '스톤그레이' },
  { value: 'bg-rose-50', label: '로즈베일' },
];

const CATEGORIES = [
  { id: 'all', label: '전체', icon: <ShoppingBag size={14} /> },
  { id: 'bgm', label: 'BGM (음악)', icon: <Music size={14} /> },
  { id: 'skin', label: '미니홈피 스킨', icon: <Layout size={14} /> },
  { id: 'miniroom', label: '미니룸 / 소품', icon: <Home size={14} /> },
  { id: 'minimi', label: '미니미', icon: <Smile size={14} /> },
  { id: 'avatar', label: '아바타 의상', icon: <User size={14} /> },
];

export default function GiftShop() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [dotori, setDotori] = useState(0);
  const [items, setItems] = useState<ShopItem[]>([]);
  const [myJukeboxIds, setMyJukeboxIds] = useState<string[]>([]);
  const [mySkinIds, setMySkinIds] = useState<string[]>([]);
  const [equippedSkinId, setEquippedSkinId] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isGrantModalOpen, setIsGrantModalOpen] = useState(false);

  const [newItem, setNewItem] = useState({
    name: '', category: 'bgm', price: 6, author: '',
    icon: '🎵', bgColor: 'bg-indigo-100', youtubeId: '',
    style: 'cover', imageUrl: ''
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [skinPreviewUrl, setSkinPreviewUrl] = useState<string>('');

  // activeCategory 변경 시 등록 폼 카테고리 자동 동기화
  useEffect(() => {
    if (activeCategory !== 'all') {
      setNewItem(prev => ({
        ...prev,
        category: activeCategory,
        icon: activeCategory === 'bgm' ? '🎵' : (activeCategory === 'skin' ? '🌻' : '🎁'),
        youtubeId: activeCategory === 'bgm' ? prev.youtubeId : '',
        bgColor: activeCategory === 'skin' ? '#fef08a' : 'bg-indigo-100',
        style: 'cover'
      }));
      setImageFile(null);
      setSkinPreviewUrl('');
    }
  }, [activeCategory]);

  // Auth + admin check
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', u.uid));
          setIsAdmin(adminSnap.exists());
        } catch { setIsAdmin(false); }
      } else {
        setIsAdmin(false);
      }
    });
    return () => unsub();
  }, []);

  // Load dotori balance and equippedSkinId
  useEffect(() => {
    if (!user) { setDotori(0); setEquippedSkinId(''); return; }
    const unsub = onSnapshot(doc(db, 'members', user.uid), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setDotori(data.dotori ?? 0);
        setEquippedSkinId(data.equippedSkinId ?? '');
      }
    }, () => {});
    return () => unsub();
  }, [user]);

  // Load shop items (real-time)
  useEffect(() => {
    const q = query(collection(db, 'shopItems'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setItems(snap.docs.map(d => ({ id: d.id, ...d.data() } as ShopItem)));
    }, (e) => console.log('shopItems listener error:', e.message));
    return () => unsub();
  }, []);

  // Load user's owned jukebox song IDs (to show "보유중" badge)
  useEffect(() => {
    if (!user) { setMyJukeboxIds([]); return; }
    const unsub = onSnapshot(collection(db, 'users', user.uid, 'jukebox'), (snap) => {
      setMyJukeboxIds(snap.docs.map(d => d.id));
    }, () => {});
    return () => unsub();
  }, [user]);

  // Load user's owned skins
  useEffect(() => {
    if (!user) { setMySkinIds([]); return; }
    const unsub = onSnapshot(collection(db, 'users', user.uid, 'inventory'), (snap) => {
      setMySkinIds(snap.docs.map(d => d.id));
    }, () => {});
    return () => unsub();
  }, [user]);

  const displayItems = activeCategory === 'all'
    ? items
    : items.filter(i => i.category === activeCategory);

  // Admin: add item to Firestore
  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.name.trim() || !newItem.author.trim()) return alert('상품명과 아티스트(제작자)를 입력하세요.');
    if (newItem.category === 'bgm' && !newItem.youtubeId.trim()) return alert('BGM의 YouTube ID를 입력하세요.');
    if (['skin', 'miniroom', 'minimi', 'avatar'].includes(newItem.category) && !imageFile) return alert('이미지를 첨부하세요.');

    try {
      let finalImageUrl = '';
      if (['skin', 'miniroom', 'minimi', 'avatar'].includes(newItem.category) && imageFile) {
        // Firebase Storage 규칙(Rules)이 skins 폴더만 허용되어 있을 가능성이 높아 모든 업로드를 skins 폴더로 통일합니다.
        const storageRef = ref(storage, `skins/${Date.now()}_${imageFile.name}`);
        const snapshot = await uploadBytes(storageRef, imageFile);
        finalImageUrl = await getDownloadURL(snapshot.ref);
      }

      const extractId = (url: string) => {
        const match = url.match(/(?:v=|youtu\.be\/)([^&?]+)/);
        return match ? match[1] : url.trim();
      };

      await addDoc(collection(db, 'shopItems'), {
        name: newItem.name.trim(),
        category: newItem.category,
        price: Number(newItem.price),
        author: newItem.author.trim(),
        icon: newItem.icon || '🎁',
        bgColor: newItem.bgColor,
        youtubeId: newItem.category === 'bgm' ? extractId(newItem.youtubeId) : '',
        imageUrl: finalImageUrl,
        style: newItem.category === 'skin' ? newItem.style : '',
        createdAt: serverTimestamp(),
      });
      alert('상품이 등록되었습니다!');
      setNewItem({ name: '', category: activeCategory !== 'all' ? activeCategory : 'bgm', price: 6, author: '', icon: '🎵', bgColor: 'bg-indigo-100', youtubeId: '', style: 'cover', imageUrl: '' });
      setImageFile(null);
      setSkinPreviewUrl('');
    } catch (e: any) {
      console.error(e);
      alert(`상품 등록 오류: ${e?.code || e?.message || String(e)}`);
    }
  };

  // Admin: delete item
  const handleDeleteItem = async (id: string, name: string) => {
    if (!confirm(`'${name}' 상품을 삭제하시겠습니까?`)) return;
    await deleteDoc(doc(db, 'shopItems', id));
  };

  // User: buy BGM via Transaction
  const handleBuyBgm = async (item: ShopItem) => {
    if (!user) return alert('로그인이 필요합니다.');
    if (isPurchasing) return;
    setIsPurchasing(true);
    const memberRef = doc(db, 'members', user.uid);
    const jukeboxRef = doc(db, 'users', user.uid, 'jukebox', item.id);
    try {
      await runTransaction(db, async (tx) => {
        const [memberDoc, jukeboxDoc] = await Promise.all([tx.get(memberRef), tx.get(jukeboxRef)]);
        if (jukeboxDoc.exists()) throw new Error('이미 보유한 곡입니다.');
        
        const isUserAdmin = isAdmin || user.uid === 'admin';
        if (!isUserAdmin) {
          const currentDotori = memberDoc.data()?.dotori ?? 0;
          if (currentDotori < item.price) throw new Error(`도토리가 부족합니다. (현재: ${currentDotori}개, 필요: ${item.price}개)`);
          tx.update(memberRef, { dotori: currentDotori - item.price });
        }
        
        tx.set(jukeboxRef, {
          title: item.name,
          artist: item.author,
          youtubeId: item.youtubeId ?? '',
          isBgm: false,
          purchasedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
        });
      });
      alert('🎵 구매 완료! 내 미니홈피 쥬크박스에서 확인하세요.');
    } catch (e: any) {
      alert(e.message || '구매 중 오류가 발생했습니다.');
    } finally {
      setIsPurchasing(false);
    }
  };

  // User: buy Inventory Item (Skin, Minimi, Miniroom, etc) via Transaction
  const handleBuyInventoryItem = async (item: ShopItem) => {
    if (!user) return alert('로그인이 필요합니다.');
    if (isPurchasing) return;
    setIsPurchasing(true);
    const memberRef = doc(db, 'members', user.uid);
    const inventoryRef = doc(db, 'users', user.uid, 'inventory', item.id);
    try {
      await runTransaction(db, async (tx) => {
        const [memberDoc, inventoryDoc] = await Promise.all([tx.get(memberRef), tx.get(inventoryRef)]);
        if (inventoryDoc.exists()) throw new Error('이미 보유한 아이템입니다.');
        
        const isUserAdmin = isAdmin || user.uid === 'admin';
        if (!isUserAdmin) {
          const currentDotori = memberDoc.data()?.dotori ?? 0;
          if (currentDotori < item.price) throw new Error(`도토리가 부족합니다. (현재: ${currentDotori}개, 필요: ${item.price}개)`);
          tx.update(memberRef, { dotori: currentDotori - item.price });
        }

        const cleanItem = Object.fromEntries(Object.entries(item).filter(([_, v]) => v !== undefined));
        tx.set(inventoryRef, {
          ...cleanItem,
          purchasedAt: serverTimestamp(),
        });
      });
      const emoji = item.category === 'skin' ? '🌸' : item.category === 'minimi' ? '🕺' : '🎁';
      const extraMsg = item.category === 'skin' ? ' 바로 장착해보세요.' : ' 내 미니홈피 미니룸 설정에서 확인해보세요.';
      alert(`${emoji} '${item.name}' 구매 완료!${extraMsg}`);
    } catch (e: any) {
      alert(e.message || '구매 중 오류가 발생했습니다.');
    } finally {
      setIsPurchasing(false);
    }
  };

  // User: equip Skin
  const handleEquipSkin = async (item: ShopItem) => {
    if (!user) return alert('로그인이 필요합니다.');
    try {
      const memberRef = doc(db, 'members', user.uid);
      await updateDoc(memberRef, { equippedSkinId: item.id });
      alert(`✨ '${item.name}' 스킨이 장착되었습니다! 내 미니홈피에서 확인해보세요.`);
    } catch (e: any) {
      alert('스킨 장착 중 오류가 발생했습니다.');
      console.error(e);
    }
  };

  // Helper to render Skin Card
  const renderSkinCard = (item: ShopItem) => {
    const isOwned = mySkinIds.includes(item.id);
    const isEquipped = equippedSkinId === item.id;
    return (
      <div key={item.id} className="flex flex-col group relative h-full">
        {/* 스킨 썸네일 (정사각형) */}
        <div className="w-full aspect-square bg-gray-100 rounded-xl overflow-hidden relative shadow-sm border border-gray-200 mb-2 flex-shrink-0">
          {item.imageUrl ? (
            <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-4xl">{item.icon}</div>
          )}
          
          {/* 우측 상단 테마색 힌트 */}
          <div className="absolute top-2 right-2 flex flex-col gap-1 items-end">
            <div className="px-1.5 py-0.5 bg-white/90 backdrop-blur rounded text-[9px] font-bold text-gray-700 flex items-center gap-1 shadow-sm border border-white/50">
              <span className="w-2.5 h-2.5 rounded-full shadow-inner" style={{backgroundColor: item.bgColor}}></span>
              테마색
            </div>
          </div>
          
          {/* 좌측 하단 이모지 포인트 */}
          <div className="absolute bottom-1 left-2 text-2xl drop-shadow-md">
            {item.icon}
          </div>
          
          {/* 장착 상태 태그 */}
          {isEquipped && (
            <div className="absolute top-0 left-0 bg-blue-500 text-white text-[9px] font-bold px-2 py-1 rounded-br-lg shadow-sm">
              장착 중
            </div>
          )}

          {/* 미리보기 오버레이 버튼 */}
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[1px]">
            <button 
              onClick={() => {
                if (!user) return alert('로그인이 필요합니다.');
                navigate(`/minihompi/${user.uid}`, { state: { previewSkin: item } });
              }}
              className="bg-white/90 text-black text-xs font-bold px-4 py-2 rounded-full shadow-lg flex items-center gap-1 hover:bg-white hover:scale-105 transition-all"
            >
              <Eye size={14} /> 내 홈피에 적용해보기
            </button>
          </div>
        </div>

        {/* 스킨 정보 및 가격 */}
        <div className="px-1 flex-1 flex flex-col">
          <div className="font-bold text-sm text-gray-800 truncate leading-tight">{item.name}</div>
          <div className="text-[10px] text-gray-500 truncate mt-0.5">{item.author}</div>
          <div className="mt-auto pt-1">
            {!isOwned && (
              <div className="text-xs font-bold text-[#ff6600]">🌰 {item.price}개</div>
            )}
          </div>
        </div>

        {/* 하단 구매/장착 버튼 그룹 */}
        <div className="flex gap-1 mt-2 px-1">
          {isEquipped ? (
            <button disabled className="flex-1 py-1.5 bg-gray-200 text-gray-400 text-[10px] font-bold rounded cursor-not-allowed border border-gray-200">
              장착완료
            </button>
          ) : isOwned ? (
            <button onClick={() => handleEquipSkin(item)} className="flex-1 py-1.5 bg-blue-500 text-white text-[10px] font-bold rounded hover:bg-blue-600 transition-colors shadow-sm">
              장착하기
            </button>
          ) : (
            <button onClick={() => handleBuyInventoryItem(item)} disabled={isPurchasing} className="flex-1 py-1.5 bg-[#ff6600] text-white text-[10px] font-bold rounded hover:bg-[#e55000] disabled:opacity-50 transition-colors shadow-sm">
              구매하기
            </button>
          )}
        </div>
      </div>
    );
  };

  // Helper to render Normal Card
  const renderNormalCard = (item: ShopItem) => {
    const owned = item.category === 'bgm' ? myJukeboxIds.includes(item.id) : mySkinIds.includes(item.id);
    return (
      <div key={item.id} className="border border-gray-200 p-3 rounded hover:shadow-md transition-shadow flex flex-col h-full bg-white">
        {/* 썸네일 */}
        <div className={`w-full aspect-square ${item.bgColor} rounded border border-gray-100 mb-2.5 flex items-center justify-center overflow-hidden flex-shrink-0`}>
          {item.category === 'bgm' && item.youtubeId ? (
            <img
              src={`https://img.youtube.com/vi/${item.youtubeId}/mqdefault.jpg`}
              alt={item.name}
              className="w-full h-full object-cover"
            />
          ) : item.imageUrl ? (
            <img src={item.imageUrl} alt={item.name} className="w-full h-full object-contain p-2" />
          ) : (
            <span className="text-4xl">{item.icon}</span>
          )}
        </div>
        <div className="flex-1 flex flex-col">
          <p className="text-[10px] text-gray-400 mb-0.5">{item.author}</p>
          <p className="text-[12px] font-bold text-gray-800 truncate" title={item.name}>{item.name}</p>
        </div>
        <div className="mt-2.5 flex justify-between items-center">
          <span className="text-[#ff6600] font-bold text-[12px]">🌰 {item.price}</span>
          {owned ? (
            <span className="bg-gray-100 text-gray-500 text-[10px] px-2 py-1 rounded-sm font-bold">보유중</span>
          ) : (
            <button
              onClick={() => item.category === 'bgm' ? handleBuyBgm(item) : handleBuyInventoryItem(item)}
              disabled={isPurchasing}
              className="bg-[#ff6600] text-white text-[10px] px-3 py-1 rounded-sm font-bold hover:bg-[#e55000] disabled:opacity-50 transition-colors"
            >
              구입
            </button>
          )}
        </div>
      </div>
    );
  };

  // Admin: Seed Initial Skins
  const handleSeedSkins = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('기본 스킨 5종을 DB에 등록하시겠습니까? (중복 추가 주의)')) return;
    try {
      for (const skin of INITIAL_SKINS) {
        await addDoc(collection(db, 'shopItems'), {
          ...skin,
          category: 'skin',
          youtubeId: '',
          createdAt: serverTimestamp(),
        });
      }
      alert('기본 스킨 등록이 완료되었습니다!');
    } catch (e: any) {
      alert(`오류: ${e.message}`);
    }
  };

  // Admin: Acquire All Items
  const handleAcquireAllItems = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    if (!confirm('모든 아이템과 스킨을 관리자 계정에 무료로 추가하시겠습니까?')) return;
    
    try {
      for (const item of items) {
        if (item.category === 'skin' && !mySkinIds.includes(item.id)) {
          const cleanItem = Object.fromEntries(Object.entries(item).filter(([_, v]) => v !== undefined));
          await setDoc(doc(db, 'users', user.uid, 'inventory', item.id), {
            ...cleanItem,
            purchasedAt: serverTimestamp(),
          });
        } else if (item.category === 'bgm' && !myJukeboxIds.includes(item.id)) {
          await setDoc(doc(db, 'users', user.uid, 'jukebox', item.id), {
            title: item.name,
            artist: item.author,
            youtubeId: item.youtubeId ?? '',
            isBgm: false,
            purchasedAt: serverTimestamp(),
            createdAt: serverTimestamp(),
          });
        }
      }
      alert('모든 아이템을 성공적으로 획득했습니다!');
    } catch (err: any) {
      alert(`오류 발생: ${err.message}`);
    }
  };

  return (
    <div className="min-h-screen bg-white font-['Dotum','돋움',sans-serif] text-[#333] text-[12px] pb-10">
      {/* 상단 미니 네비 */}
      <div className="border-b border-gray-200 bg-[#f9f9f9]">
        <div className="max-w-[980px] mx-auto flex justify-between items-center py-1.5 text-[11px] text-gray-500">
          <div className="flex gap-2">
            <span className="hover:underline cursor-pointer" onClick={() => navigate('/')}>FOREST3040 메인</span>
            <span>|</span>
            <span className="font-bold text-[#ff6600]">선물가게</span>
          </div>
          <div className="flex gap-3">
            {user ? (
              <span className="text-gray-600">
                {isAdmin ? '관리자' : user.displayName || '회원'} 님 |{' '}
                <span className="text-[#ff6600] font-bold">🌰 {dotori}개</span>
              </span>
            ) : (
              <span className="cursor-pointer hover:underline text-[#ff6600]" onClick={() => navigate('/')}>로그인 하러가기</span>
            )}
          </div>
        </div>
      </div>

      {/* 헤더 */}
      <div className="max-w-[980px] mx-auto pt-5 pb-3 flex items-center justify-between border-b-[3px] border-[#ff6600]">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
          <div className="w-[52px] h-[52px] bg-[#ff6600] rounded-full flex items-center justify-center text-white text-2xl font-bold shadow-inner">
            {isAdmin ? <Settings size={22} /> : <Smile size={22} />}
          </div>
          <div>
            <div className="font-black text-[18px] text-[#333] tracking-tighter flex items-center gap-2">
              <span>cyworld <span className="text-[#ff6600]">선물가게</span></span>
              {isAdmin && (
                <>
                  <span className="text-[12px] text-gray-400 font-normal ml-1">[관리자 모드]</span>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsGrantModalOpen(true);
                    }}
                    className="ml-2 bg-[#ff6600] text-white text-[10px] px-2 py-1 rounded shadow-sm hover:bg-[#e55000] font-normal"
                  >
                    도토리 수동 지급
                  </button>
                  <button 
                    onClick={handleSeedSkins}
                    className="ml-1 bg-green-600 text-white text-[10px] px-2 py-1 rounded shadow-sm hover:bg-green-700 font-normal"
                  >
                    기본 스킨 세팅
                  </button>
                  <button 
                    onClick={handleAcquireAllItems}
                    className="ml-1 bg-purple-600 text-white text-[10px] px-2 py-1 rounded shadow-sm hover:bg-purple-700 font-normal"
                  >
                    모든 아이템 무료 획득
                  </button>
                </>
              )}
            </div>
            <div className="text-[10px] text-gray-400">FOREST3040 회원 전용 아이템샵</div>
          </div>
        </div>
        <button onClick={() => navigate('/')} className="text-[11px] border border-gray-300 px-3 py-1.5 rounded-sm hover:bg-gray-50 text-gray-600">
          ← 포털로 돌아가기
        </button>
      </div>

      {/* 카테고리 탭 */}
      <div className="border-b border-gray-200 bg-[#f9f9f9]">
        <div className="max-w-[980px] mx-auto flex text-[12px] font-bold">
          {CATEGORIES.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`flex items-center gap-1.5 px-5 py-3 border-b-[3px] transition-colors ${
                activeCategory === cat.id
                  ? 'border-[#ff6600] text-[#ff6600]'
                  : 'border-transparent text-gray-600 hover:text-[#ff6600]'
              }`}
            >
              {cat.icon} {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* 메인 컨텐츠 */}
      <div className="max-w-[980px] mx-auto mt-5 px-2">

        {/* ── 관리자 뷰 ── */}
        {isAdmin ? (
          <div className="flex gap-5 items-start">
            {/* 등록 폼 */}
            <div className="w-[320px] flex-shrink-0 bg-white border border-gray-200 rounded shadow-sm p-5">
              <h2 className="text-[14px] font-bold mb-4 flex items-center gap-2 border-b-2 border-gray-700 pb-2">
                <PlusCircle size={16} className="text-[#ff6600]" /> 신규 상품 등록
              </h2>
              <form onSubmit={handleAddItem} className="flex flex-col gap-3 text-[12px]">
                {/* 현재 선택된 카테고리 표시 */}
                {activeCategory === 'all' ? (
                  <div className="py-6 text-center text-gray-400 text-[11px] border border-dashed border-gray-200 rounded">
                    좌측 탭에서 원하는 카테고리를 먼저 선택해주세요.
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2 py-1.5 px-3 bg-orange-50 border border-orange-100 rounded text-[11px] font-bold text-[#ff6600]">
                      {CATEGORIES.find(c => c.id === activeCategory)?.icon}
                      <span>{CATEGORIES.find(c => c.id === activeCategory)?.label} 등록 중</span>
                    </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    {newItem.category === 'bgm' ? '곡명' : '상품명'}
                  </label>
                  <input
                    type="text" required
                    value={newItem.name}
                    onChange={e => setNewItem({ ...newItem, name: e.target.value })}
                    placeholder={newItem.category === 'bgm' ? '예: Y (Please Tell Me Why)' : '예: 여름 바다 스킨'}
                    className="w-full border border-gray-300 rounded p-1.5 outline-none focus:border-[#ff6600]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    {newItem.category === 'bgm' ? '아티스트' : '제작자'}
                  </label>
                  <input
                    type="text" required
                    value={newItem.author}
                    onChange={e => setNewItem({ ...newItem, author: e.target.value })}
                    placeholder={newItem.category === 'bgm' ? '예: 프리스타일' : '예: 스킨마스터'}
                    className="w-full border border-gray-300 rounded p-1.5 outline-none focus:border-[#ff6600]"
                  />
                </div>
                {newItem.category === 'bgm' && (
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">YouTube URL 또는 ID</label>
                    <input
                      type="text"
                      value={newItem.youtubeId}
                      onChange={e => setNewItem({ ...newItem, youtubeId: e.target.value })}
                      placeholder="예: https://youtu.be/kYJm3W-c9j0"
                      className="w-full border border-gray-300 rounded p-1.5 outline-none focus:border-[#ff6600]"
                    />
                  </div>
                )}
                {/* 아이콘 이모지 / 가격 — BGM은 아이콘 제외 */}
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="block font-bold text-gray-700 mb-1">가격 (도토리)</label>
                    <input
                      type="number" min={1}
                      value={newItem.price}
                      onChange={e => setNewItem({ ...newItem, price: Number(e.target.value) })}
                      className="w-full border border-gray-300 rounded p-1.5 outline-none focus:border-[#ff6600]"
                    />
                  </div>
                  {newItem.category !== 'bgm' && (
                    <div className="flex-1">
                      <label className="block font-bold text-gray-700 mb-1">아이콘 이모지</label>
                      <input
                        type="text"
                        value={newItem.icon}
                        onChange={e => setNewItem({ ...newItem, icon: e.target.value })}
                        className="w-full border border-gray-300 rounded p-1.5 outline-none focus:border-[#ff6600]"
                      />
                    </div>
                  )}
                </div>
                {/* 배경색 */}
                {newItem.category !== 'bgm' && (
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      {newItem.category === 'skin' ? '배경 테마색 (Frame Color)' : '배경 테마색'}
                    </label>
                    {newItem.category === 'skin' ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={newItem.bgColor}
                          onChange={e => setNewItem({ ...newItem, bgColor: e.target.value })}
                          className="w-10 h-10 p-1 bg-white border border-gray-300 rounded cursor-pointer"
                        />
                        <span className="text-xs text-gray-500 uppercase">{newItem.bgColor}</span>
                      </div>
                    ) : (
                      <select
                        value={newItem.bgColor}
                        onChange={e => setNewItem({ ...newItem, bgColor: e.target.value })}
                        className="w-full border border-gray-300 rounded p-1.5 outline-none focus:border-[#ff6600]"
                      >
                        {COLOR_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
                
                {/* 스킨 전용: 스타일 */}
                {newItem.category === 'skin' && (
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">싸이월드 감성 디자인</label>
                    <select 
                      value={newItem.style} 
                      onChange={e => setNewItem({ ...newItem, style: e.target.value })}
                      className="w-full border border-gray-300 p-2 text-sm rounded outline-none focus:border-[#ff6600] bg-orange-50 font-semibold"
                    >
                      <option value="cy-frame">🌸 싸이월드 액자 테두리 (풍경/인물 추천)</option>
                      <option value="cy-bottom-art">🌃 하단 일러스트 강조 (풍경 추천)</option>
                      <option value="cy-pattern">🎀 아기자기 패턴 반복 (도트 등 패턴용)</option>
                      <option value="cover">🖼️ 기본 (단순 꽉 채우기)</option>
                    </select>
                  </div>
                )}

                {/* 이미지 업로드 */}
                {['skin', 'miniroom', 'minimi', 'avatar'].includes(newItem.category) && (
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">이미지 첨부</label>
                    <input 
                      type="file" 
                      accept="image/*"
                      onChange={e => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setImageFile(file);
                          const reader = new FileReader();
                          reader.onloadend = () => setSkinPreviewUrl(reader.result as string);
                          reader.readAsDataURL(file);
                        }
                      }} 
                      className="w-full border border-gray-300 p-1 text-xs rounded focus:outline-none focus:border-[#ff6600] bg-white cursor-pointer file:mr-3 file:py-1.5 file:px-3 file:rounded-sm file:border-0 file:text-xs file:font-bold file:bg-[#ff6600] file:text-white hover:file:bg-[#e55000] file:cursor-pointer file:transition-colors text-gray-600" 
                    />
                  </div>
                )}

                {/* 미리보기 */}
                <div className="flex justify-center py-2 bg-gray-50 border border-gray-100 rounded">
                  {newItem.category === 'bgm' ? (
                    newItem.youtubeId.trim() ? (
                      <img
                        src={`https://img.youtube.com/vi/${
                          (() => { const m = newItem.youtubeId.match(/(?:v=|youtu\.be\/)([^&?]+)/); return m ? m[1] : newItem.youtubeId.trim(); })()
                        }/mqdefault.jpg`}
                        alt="thumbnail preview"
                        className="w-full max-w-[200px] rounded object-cover"
                      />
                    ) : (
                      <div className="w-[200px] h-[112px] bg-gray-200 rounded flex items-center justify-center text-gray-400 text-[11px]">
                        YouTube URL 입력 시 썸네일이 표시됩니다
                      </div>
                    )
                  ) : ['skin', 'miniroom', 'minimi', 'avatar'].includes(newItem.category) ? (
                    skinPreviewUrl ? (
                      <div className="w-full max-w-[200px] h-32 bg-gray-200 rounded border border-gray-300 overflow-hidden relative flex items-center justify-center">
                         <img src={skinPreviewUrl} alt="미리보기" className={`w-full h-full ${newItem.category === 'skin' ? 'object-cover' : 'object-contain p-2'}`} />
                         {newItem.category === 'skin' && <div className="absolute inset-0 border-4 border-dashed rounded opacity-50" style={{borderColor: newItem.bgColor}}></div>}
                      </div>
                    ) : (
                      <div className="w-[200px] h-32 bg-gray-200 rounded flex flex-col items-center justify-center text-gray-400 text-[11px]">
                        <span>이미지를 업로드하면</span>
                        <span>미리보기가 표시됩니다</span>
                      </div>
                    )
                  ) : (
                    <div className={`w-16 h-16 ${newItem.bgColor} rounded flex items-center justify-center text-3xl border border-black/5`}>
                      {newItem.icon}
                    </div>
                  )}
                </div>
                <button type="submit" className="w-full bg-gray-800 text-white font-bold py-2.5 rounded hover:bg-black transition-colors">
                  상품 등록하기
                </button>
                  </>
                )}
              </form>
            </div>

            {/* 진열 목록 */}
            <div className="flex-1 bg-white border border-gray-200 rounded shadow-sm p-5">
              <div className="flex justify-between items-end mb-4 border-b-2 border-gray-700 pb-2">
                <h2 className="text-[14px] font-bold flex items-center gap-2">
                  <Layout size={16} className="text-[#ff6600]" /> 진열된 상품 관리
                </h2>
                <span className="text-[11px] text-gray-400">총 {items.length}개</span>
              </div>
              {items.length === 0 ? (
                <div className="py-16 text-center text-gray-400">등록된 상품이 없습니다.</div>
              ) : (
                <div className="grid grid-cols-3 gap-3 max-h-[600px] overflow-y-auto pr-1">
                  {items.map(item => (
                    <div key={item.id} className="border border-gray-200 rounded p-2.5 flex items-center gap-2 relative group">
                      <div className={`w-14 h-10 flex-shrink-0 rounded overflow-hidden flex items-center justify-center ${
                        item.category === 'bgm' ? '' : item.bgColor
                      }`}>
                        {item.category === 'bgm' && item.youtubeId ? (
                          <img
                            src={`https://img.youtube.com/vi/${item.youtubeId}/default.jpg`}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        ) : item.imageUrl ? (
                          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-contain p-1" />
                        ) : (
                          <span className="text-xl">{item.icon}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[9px] text-gray-400 uppercase">{item.category}</p>
                        <p className="text-[11px] font-bold truncate">{item.name}</p>
                        <p className="text-[10px] text-gray-500 truncate">{item.author}</p>
                        <p className="text-[10px] text-[#ff6600] font-bold">🌰 {item.price}개</p>
                      </div>
                      <button
                        onClick={() => handleDeleteItem(item.id, item.name)}
                        className="absolute right-1.5 top-1.5 p-1 bg-white border border-red-200 text-red-400 rounded hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

        ) : (
          /* ── 유저 뷰 ── */
          <div>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-[16px] font-bold">
                <span className="text-[#ff6600] italic mr-1">HOT</span>
                {CATEGORIES.find(c => c.id === activeCategory)?.label ?? '전체'} 아이템
              </h2>
              {user && (
                <div className="flex items-center gap-2 text-[12px]">
                  <span className="text-gray-500">보유 도토리:</span>
                  <span className="font-bold text-[#ff6600]">🌰 {dotori}개</span>
                </div>
              )}
            </div>

            {activeCategory === 'all' ? (
              <div className="flex flex-col gap-10">
                {CATEGORIES.filter(c => c.id !== 'all').map(category => {
                  const categoryItems = items.filter(i => i.category === category.id);
                  if (categoryItems.length === 0) return null;
                  
                  return (
                    <div key={category.id}>
                      <div className="flex justify-between items-end mb-3 border-b-2 border-gray-800 pb-2">
                        <h3 className="text-[15px] font-bold flex items-center gap-2">
                          {category.icon} <span className="text-[#ff6600]">HOT</span> {category.label}
                        </h3>
                        <button onClick={() => setActiveCategory(category.id)} className="text-xs text-gray-500 hover:text-[#ff6600] font-bold">
                          더보기 →
                        </button>
                      </div>
                      
                      {/* 수평 스크롤 컨테이너 */}
                      <div className="flex overflow-x-auto gap-4 pb-4 snap-x snap-mandatory">
                        {categoryItems.map(item => (
                          <div key={item.id} className={`flex-shrink-0 snap-start ${category.id === 'skin' ? 'w-[160px] sm:w-[180px]' : 'w-[140px] sm:w-[160px]'}`}>
                            {category.id === 'skin' ? renderSkinCard(item) : renderNormalCard(item)}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {items.length === 0 && (
                  <div className="py-20 text-center text-gray-400">등록된 아이템이 없습니다.</div>
                )}
              </div>
            ) : displayItems.length === 0 ? (
              <div className="py-20 text-center text-gray-400">해당 카테고리에 등록된 아이템이 없습니다.</div>
            ) : activeCategory === 'skin' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {displayItems.map(renderSkinCard)}
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-4">
                {displayItems.map(renderNormalCard)}
              </div>
            )}

            {!user && (
              <div className="mt-8 py-8 text-center border border-dashed border-gray-300 rounded text-gray-400">
                <p className="mb-2">로그인 후 아이템을 구매할 수 있습니다.</p>
                <button onClick={() => navigate('/')} className="text-[#ff6600] font-bold hover:underline">로그인하러 가기 →</button>
              </div>
            )}
          </div>
        )}
      </div>

      <DotoriGrantModal 
        isOpen={isGrantModalOpen} 
        onClose={() => setIsGrantModalOpen(false)} 
      />
    </div>
  );
}

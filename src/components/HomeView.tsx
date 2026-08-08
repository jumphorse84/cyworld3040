import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Settings } from 'lucide-react';
import { addDoc, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { db, storage } from '../lib/firebase';
import { getColRef, getDocRef } from '../lib/dbUtils';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import html2canvas from 'html2canvas-pro';
import AnimatedSpriteCharacter from './AnimatedSpriteCharacter';
import { getFloorStyle } from './MiniroomReadonly';
import NameContextMenu from './NameContextMenu';

interface HomeViewProps {
  ownerId?: string;
  miniroom: any;
  diaryEntries: any[];
  guestbookEntries?: any[];
  photoEntries?: any[];
  folders?: any[];
  friendSayEntries?: any[];
  jukeboxEntries?: any[];
  user?: any;
  setActiveTab?: (tab: string) => void;
  wallpaper: any;
  floor: any;
  roomData: any;
  onCapture: () => void;
  isOwner?: boolean;
  isAdmin?: boolean;
  ilchonStatus?: string | null;
  currentIlchonName?: string;
  onIlchonRequest?: (targetUser: any) => void;
}

export default function HomeView({ ownerId, miniroom, diaryEntries, guestbookEntries = [], photoEntries = [], folders = [], friendSayEntries = [], jukeboxEntries = [], user, setActiveTab, wallpaper, floor, roomData, onCapture, isOwner, isAdmin, ilchonStatus, currentIlchonName, onIlchonRequest }: HomeViewProps) {
  const [newFriendSay, setNewFriendSay] = useState('');
  const [isCapturing, setIsCapturing] = useState(false);
  const [canvasSnapshots, setCanvasSnapshots] = useState<Record<string, string>>({});
  const captureRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  React.useEffect(() => {
    if (window.Kakao && !window.Kakao.isInitialized()) {
      window.Kakao.init('5470bb583a19e4747018f5a47d1334f3');
    }
  }, []);

  const handleKakaoShare = async () => {
    if (!captureRef.current) return;
    
    // Step 1: Snapshot all canvases BEFORE React re-render removes them
    const snapshots: Record<string, string> = {};
    captureRef.current.querySelectorAll('canvas').forEach((c) => {
      const id = c.closest('[data-instance-id]')?.getAttribute('data-instance-id');
      if (id) {
        try { snapshots[id] = c.toDataURL('image/png'); } catch(e) { /* ignore */ }
      }
    });
    setCanvasSnapshots(snapshots);
    setIsCapturing(true);
    
    try {
      // Wait for React to re-render DOM with static <img> placeholders
      await new Promise(resolve => setTimeout(resolve, 200));

      const canvas = await html2canvas(captureRef.current, {
        useCORS: true,
        scale: 2,
        backgroundColor: null,
        logging: false
      });
      
      const dataUrl = canvas.toDataURL('image/png');
      
      const fileName = `miniroom_shares/${ownerId || 'home'}_${Date.now()}.png`;
      const storageRef = ref(storage, fileName);
      await uploadString(storageRef, dataUrl, 'data_url');
      const downloadURL = await getDownloadURL(storageRef);
      
      if (window.Kakao) {
        window.Kakao.Share.sendDefault({
          objectType: 'feed',
          content: {
            title: 'FOREST3040 미니룸에 놀러오세요!',
            description: '아기자기하게 꾸며진 나만의 공간, 미니룸을 구경해보세요.',
            imageUrl: downloadURL,
            link: {
              mobileWebUrl: window.location.href,
              webUrl: window.location.href,
            },
          },
          buttons: [
            {
              title: '미니홈피 방문하기',
              link: {
                mobileWebUrl: window.location.href,
                webUrl: window.location.href,
              },
            },
          ],
        });
      }
    } catch (err: any) {
      console.error(err);
      alert(`카카오톡 전송 중 오류가 발생했습니다.\n원인: ${err?.message || JSON.stringify(err)}`);
    } finally {
      setIsCapturing(false);
      setCanvasSnapshots({});
    }
  };

  const handleAddFriendSay = async () => {
    if (!user) {
      alert("로그인 후 이용 가능합니다.");
      return;
    }
    if (!isOwner && !isAdmin && ilchonStatus !== 'accepted') {
      alert("일촌만 일촌평을 남길 수 있습니다. 일촌을 맺어주세요!");
      return;
    }
    if (!newFriendSay.trim()) return;

    let authorName = user?.displayName || user?.email?.split('@')[0];
    if (!authorName && isAdmin) authorName = '포레스트';
    if (!authorName) authorName = '익명';
    if (currentIlchonName) {
      authorName = currentIlchonName + " " + authorName;
    } else if (isOwner) {
      authorName = "주인장 " + authorName;
    }

    try {
      await addDoc(getColRef(db, ownerId, 'friendSays'), {
        content: newFriendSay,
        author: authorName,
        userId: isAdmin ? 'admin' : user.uid,
        createdAt: serverTimestamp()
      });
      setNewFriendSay('');
    } catch (e) {
      console.error(e);
      alert("일촌평 등록 오류");
    }
  };

  const handleDeleteFriendSay = async (id: string) => {
    if (!window.confirm('정말 삭제하시겠습니까?')) return;
    try {
      await deleteDoc(getDocRef(db, ownerId, 'friendSays', id));
    } catch (e) {
      console.error(e);
      alert('일촌평 삭제 중 오류가 발생했습니다.');
    }
  };

  const getTodayStr = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}.${month}.${day}`; // adjust if needed based on format
  };

  const checkIsToday = (timestamp: any) => {
    if (!timestamp) return false;
    // Handle both Firebase Timestamp and standard dates
    const date = timestamp.seconds ? new Date(timestamp.seconds * 1000) : new Date(timestamp);
    return date.toDateString() === new Date().toDateString();
  };

  const diaryTodayCount = diaryEntries.filter(d => d.date === getTodayStr() || checkIsToday(d.createdAt)).length;
  const guestbookTodayCount = guestbookEntries.filter(g => checkIsToday(g.createdAt)).length;
  const photoTodayCount = photoEntries.filter(p => checkIsToday(p.createdAt)).length;
  const jukeboxTodayCount = jukeboxEntries.filter(j => checkIsToday(j.createdAt)).length;

  const getTs = (timestamp: any) => {
    if (!timestamp) return 0;
    if (timestamp.toDate) return timestamp.toDate().getTime();
    if (timestamp.seconds) return timestamp.seconds * 1000;
    return new Date(timestamp).getTime();
  };

  const allPosts = [
    ...diaryEntries.map(d => ({
      id: d.id,
      type: '게시판',
      title: d.content?.split('\n')[0] || '내용 없음',
      ts: getTs(d.createdAt),
      color: '#6b7bba'
    })),
    ...photoEntries.map(p => ({
      id: p.id,
      type: '사진첩',
      title: p.title || '제목 없음',
      ts: getTs(p.createdAt),
      color: '#c25e5e'
    })),
    ...guestbookEntries.map(g => ({
      id: g.id,
      type: '방명록',
      title: g.content?.split('\n')[0] || '내용 없음',
      ts: getTs(g.createdAt),
      color: '#78c278' 
    }))
  ].sort((a, b) => b.ts - a.ts);

  const displayPosts = allPosts.slice(0, 4);

  const stats = {
    게시판: { today: diaryTodayCount, total: diaryEntries.length, tab: '게시판' },
    쥬크박스: { today: jukeboxTodayCount, total: jukeboxEntries.length, tab: '쥬크박스' },
    사진첩: { today: photoTodayCount, total: photoEntries.length, tab: '사진첩' },
    방명록: { today: guestbookTodayCount, total: guestbookEntries.length, tab: '방명록' }
  };

  return (
    <div className="flex flex-col relative h-full">
      {isCapturing && (
        <div className="absolute inset-0 bg-black/60 z-[200] flex flex-col items-center justify-center rounded-sm">
          <div className="text-[50px] animate-bounce mb-4">📸</div>
          <div className="text-white font-bold text-[14px] bg-[#ff6600] px-5 py-3 rounded-full shadow-lg border border-white/50">
            미니룸 사진을 인화 중입니다... 찰칵!
          </div>
        </div>
      )}
      <section className="flex justify-between items-start mb-6">
        {/* 최근게시물 (Updated News) */}
        <div className="flex-1 max-w-[320px]">
          <div className="flex items-end gap-2 border-b border-gray-200 pb-1 mb-2">
            <h3 className="text-[12px] font-bold text-[#5ea1b8]">최근게시물</h3>
          </div>
          <div className="flex flex-col gap-[3px] text-[11px] font-['Dotum'] min-h-[50px] justify-center">
            {displayPosts.length === 0 ? (
              <div className="text-gray-400 py-2">최근 게시물이 없습니다.</div>
            ) : (
              displayPosts.map((post: any, idx: number) => (
                <div key={post.id || idx} className="flex items-center gap-1.5 truncate">
                  <span 
                    style={{ backgroundColor: post.color }} 
                    className="text-white text-[9px] px-1 rounded-sm shrink-0"
                  >
                    {post.type}
                  </span>
                  <span 
                    className="truncate text-gray-600 hover:text-blue-500 hover:underline cursor-pointer transition-colors"
                    onClick={() => {
                      if (setActiveTab && ['게시판', '사진첩', '방명록'].includes(post.type)) {
                        setActiveTab(post.type);
                      }
                    }}
                  >
                    {post.title}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 메뉴별 업데이트 현황 표 */}
        <div className="w-[220px] shrink-0 mt-5">
          <div className="text-[11px] bg-white flex flex-col font-['Dotum'] border-t border-gray-200 border-dashed">
            <div className="flex border-b border-gray-200 border-dashed last:border-0 h-[22px]">
              <div 
                className="flex-1 px-1 flex items-center min-w-0 cursor-pointer hover:bg-gray-50 transition-colors group"
                onClick={() => setActiveTab && setActiveTab('게시판')}
              >
                <span className="text-gray-600 truncate mr-0.5 group-hover:text-blue-500">게시판</span>
                <span className="text-[#5ea1b8] text-[10px] tracking-tighter">{stats.게시판.today}<span className="text-gray-400">/{stats.게시판.total}</span></span>
                {stats.게시판.today > 0 && (
                  <span className="ml-[2px] bg-[#f4a42c] border border-[#d28114] text-white text-[8px] rounded-sm px-[2px] leading-none h-[11px] flex items-center font-sans tracking-tighter shadow-sm transform scale-90 origin-left animate-blink">N</span>
                )}
              </div>
              <div 
                className="flex-1 px-1 flex items-center min-w-0 cursor-pointer hover:bg-gray-50 transition-colors group"
                onClick={() => setActiveTab && setActiveTab('쥬크박스')}
              >
                <span className="text-gray-600 truncate mr-0.5 group-hover:text-blue-500">쥬크박스</span>
                <span className="text-[#5ea1b8] text-[10px] tracking-tighter">{stats.쥬크박스.today}<span className="text-gray-400">/{stats.쥬크박스.total}</span></span>
                {stats.쥬크박스.today > 0 && (
                  <span className="ml-[2px] bg-[#f4a42c] border border-[#d28114] text-white text-[8px] rounded-sm px-[2px] leading-none h-[11px] flex items-center font-sans tracking-tighter shadow-sm transform scale-90 origin-left animate-blink">N</span>
                )}
              </div>
            </div>
            <div className="flex border-b border-gray-200 border-dashed last:border-0 h-[22px]">
              <div 
                className="flex-1 px-1 flex items-center min-w-0 cursor-pointer hover:bg-gray-50 transition-colors group"
                onClick={() => setActiveTab && setActiveTab('사진첩')}
              >
                <span className="text-gray-600 truncate mr-0.5 group-hover:text-blue-500">사진첩</span>
                <span className="text-[#5ea1b8] text-[10px] tracking-tighter">{stats.사진첩.today}<span className="text-gray-400">/{stats.사진첩.total}</span></span>
                {stats.사진첩.today > 0 && (
                  <span className="ml-[2px] bg-[#f4a42c] border border-[#d28114] text-white text-[8px] rounded-sm px-[2px] leading-none h-[11px] flex items-center font-sans tracking-tighter shadow-sm transform scale-90 origin-left animate-blink">N</span>
                )}
              </div>
              <div 
                className="flex-1 px-1 flex items-center min-w-0 cursor-pointer hover:bg-gray-50 transition-colors group"
                onClick={() => setActiveTab && setActiveTab('방명록')}
              >
                <span className="text-gray-600 truncate mr-0.5 group-hover:text-blue-500">방명록</span>
                <span className="text-[#5ea1b8] text-[10px] tracking-tighter">{stats.방명록.today}<span className="text-gray-400">/{stats.방명록.total}</span></span>
                {stats.방명록.today > 0 && (
                  <span className="ml-[2px] bg-[#f4a42c] border border-[#d28114] text-white text-[8px] rounded-sm px-[2px] leading-none h-[11px] flex items-center font-sans tracking-tighter shadow-sm transform scale-90 origin-left animate-blink">N</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between border-b border-gray-200 pb-1 mb-2">
          <div className="flex items-end gap-2">
            <h3 className="text-[12px] font-bold text-[#8eb038]">Mini Room</h3>
            <span className="text-[9px] text-gray-400 font-mono tracking-widest uppercase">EXPRESS YOURSELF</span>
          </div>
          <span className="text-[11px] font-bold text-[#8eb038] font-['Dotum']">어느 숲 속</span>
        </div>
        
        
        <div 
          ref={captureRef}
          className="w-full aspect-[16/9] border border-gray-300 rounded-sm relative overflow-hidden shadow-inner select-none bg-white"
          style={getFloorStyle(floor)}
        >
          {/* Floor is the base background */}
          
          {/* Left Baseboard */}
          <div className="absolute top-0 left-0 w-full h-full" style={{ backgroundColor: wallpaper.baseLeft, clipPath: 'polygon(0 0, 50% 0, 50% 50%, 0 90%)' }}></div>
          {/* Left Wall */}
          <div className="absolute top-0 left-0 w-full h-full" style={{ 
            background: wallpaper.pattern === 'stripe' ? `repeating-linear-gradient(to right, ${wallpaper.left}, ${wallpaper.left} 4px, ${wallpaper.stripeColor} 4px, ${wallpaper.stripeColor} 8px)` : wallpaper.left,
            clipPath: 'polygon(0 0, 50% 0, 50% 41%, 0 81%)' 
          }}></div>
          
          {/* Right Baseboard */}
          <div className="absolute top-0 left-0 w-full h-full" style={{ backgroundColor: wallpaper.baseRight, clipPath: 'polygon(50% 0, 100% 0, 100% 90%, 50% 50%)' }}></div>
          {/* Right Wall */}
          <div className="absolute top-0 left-0 w-full h-full" style={{ 
            background: wallpaper.pattern === 'stripe' ? `repeating-linear-gradient(to right, ${wallpaper.right}, ${wallpaper.right} 4px, ${wallpaper.stripeColor} 4px, ${wallpaper.stripeColor} 8px)` : wallpaper.right,
            clipPath: 'polygon(50% 0, 100% 0, 100% 81%, 50% 41%)' 
          }}></div>
          
          {/* Corner Vertical Line */}
          <div className="absolute top-0 left-1/2 w-[1px] h-[50%] opacity-20" style={{ backgroundColor: 'black' }}></div>

          {/* Draggable Items */}
          {(() => {
            const items = roomData.placedItems || [];
            const hasCharacter = items.some((p: any) => p.item?.type === 'character');
            const displayItems = hasCharacter ? items : [
              ...items,
              { 
                instanceId: 'char-default-fallback', 
                item: { id: 'character_man', name: '숲지기(남)', type: 'character', isSprite: false, isMultiDir: true, price: 0, width: 65, height: 110, icon: '/3.png', thumbnail: '/1.png', emoji: false },
                x: 50, 
                y: 75 
              }
            ];
            
            return displayItems.map((p: any) => ({ ...p, type: 'item', id: p.instanceId }))
              .sort((a, b) => a.y - b.y)
              .map(el => {
                const isBubble = el.item.type === 'bubble';

                return (
                   <div
                     key={el.id}
                     data-instance-id={el.instanceId}
                     className="absolute flex flex-col items-center group cursor-default"
                     style={{ left: `${el.x}%`, top: `${el.y}%`, transform: 'translate(-50%, -100%)' }}
                   >
                     <div style={{ transform: `rotate(${el.rotation || 0}deg)`, transformOrigin: 'center bottom', width: '100%', height: '100%' }} className="relative flex flex-col items-center justify-end">
                       {isBubble ? (
                          <div className="relative bg-white border border-gray-300 text-[10px] px-3 py-1.5 rounded-sm shadow-sm min-w-[60px]">
                            <div className="text-center font-bold text-gray-700">{el.item.text}</div>
                            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-white border-b border-r border-gray-300 transform rotate-45"></div>
                          </div>
                        ) : el.item.isSprite ? (
                           isCapturing && canvasSnapshots[el.instanceId] ? (
                             <div style={{ width: el.item.width, height: el.item.height }} className="relative flex items-center justify-center z-10 pointer-events-none">
                               <img 
                                 src={canvasSnapshots[el.instanceId]} 
                                 style={{ width: '100%', height: '100%', objectFit: 'contain', imageRendering: 'pixelated' }}
                               />
                             </div>
                           ) : (
                             <div style={{ width: el.item.width, height: el.item.height }} className="relative flex items-center justify-center z-10 pointer-events-auto">
                                <AnimatedSpriteCharacter 
                                  width={el.item.width} 
                                  height={el.item.height} 
                                  icon={el.item.icon} 
                                  idleSequence={el.item.idleSequence}
                                  greetSequence={el.item.greetSequence}
                                  heartSequence={el.item.heartSequence}
                                  frames={el.item.frames}
                                  noBreathing={el.item.noBreathing}
                                  actionSequences={el.item.actionSequences}
                                 />
                             </div>
                           )
                        ) : el.item.isMultiDir ? (
                          <div 
                           style={{ 
                             width: el.item.width, 
                             height: el.item.height,
                             backgroundImage: `url(${el.item.icon})`,
                             backgroundSize: '400% 100%',
                             backgroundPosition: `${(el.direction || 0) * 33.3333}% 0%`,
                             imageRendering: 'pixelated',
                           }} 
                           className="relative pointer-events-none z-10 filter drop-shadow-[0_2px_2px_rgba(0,0,0,0.2)]"
                          />
                       ) : (
                          <div style={{ width: el.item.width, height: el.item.height }} className="relative flex items-center justify-center pointer-events-none z-10">
                            {el.item.emoji ? (
                              <span style={{ fontSize: `${el.item.height * 0.8}px` }} className="drop-shadow-md">{el.item.icon}</span>
                            ) : (
                              <img 
                                src={el.item.icon.startsWith('/') ? window.location.origin + el.item.icon : el.item.icon} 
                                className={`w-full h-full object-bottom object-contain filter drop-shadow-[0_4px_3px_rgba(0,0,0,0.3)] ${el.item.icon === '/yb.gif' ? 'scale-[2.5] origin-bottom mix-blend-multiply !drop-shadow-none' : ''}`} 
                                style={{ imageRendering: 'pixelated' }} 
                              />
                            )}
                          </div>
                       )}
                     </div>
                     
                     {/* Floor shadow */}
                     {!isBubble && (el.item.isSprite || el.item.isMultiDir) && <div className="absolute bottom-[6px] w-[50%] h-1.5 bg-black/25 rounded-[100%] blur-[1px] z-0 pointer-events-none origin-center"></div>}
                   </div>
                );
              });
          })()}
          <button 
            className="absolute bottom-3 right-3 w-[28px] h-[28px] bg-white border border-gray-200 rounded-full flex items-center justify-center shadow-sm hover:bg-gray-100 transition-colors z-50 group cursor-pointer"
            title="미니룸 캡쳐하기"
            onClick={onCapture}
          >
            <Camera size={14} className="text-gray-700 group-hover:scale-110 transition-transform cursor-pointer" />
          </button>
        </div>
        
        {/* Miniroom Footer Links */}
        <div className="flex justify-between items-center mt-1 text-[11px] text-gray-500 font-['Dotum']">
          <div className="flex gap-3">
            <span className="cursor-pointer hover:underline text-[#5a8ba8]">▶ 미니룸/미니미관리</span>
            <span className="cursor-pointer hover:underline text-[#5a8ba8]">▶ 깜짝링크<span className="text-gray-400">[0]</span></span>
          </div>
          <div className="flex gap-3 items-center">
            <span className="cursor-pointer hover:underline text-[#5a8ba8]">▶ 미니룸 답글달기<span className="text-gray-400">[0]</span></span>
            <span onClick={handleKakaoShare} className={`cursor-pointer hover:underline text-[#5a8ba8] flex items-center gap-0.5 ${isCapturing ? 'opacity-50 pointer-events-none' : ''}`}>▶ 카카오톡 전송<div className="w-2 h-2 bg-[#f9e000] border border-[#d4b900] rounded-[1px]"></div></span>
          </div>
        </div>
      </section>

      <section className="font-['Dotum'] mt-6">
        <div className="flex items-center gap-2 bg-[#f9f2f2] border-t border-b border-gray-300 py-2 px-3 mb-2">
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[#3eb3c7] font-bold text-[12px]">Friends say</span>
            <Settings size={16} className="text-gray-400 cursor-pointer hover:rotate-90 transition-transform" style={{ fill: 'currentColor' }} />
          </div>
          <input 
            type="text" 
            placeholder="일촌과 나누고 싶은 이야기를 남겨보세요~!" 
            className="flex-1 border border-gray-300 px-2 py-1 text-[11px] text-gray-600 outline-none"
            value={newFriendSay}
            onChange={(e) => setNewFriendSay(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddFriendSay()}
          />
          <button 
            className="px-3 py-1 bg-[#f4f4f4] border border-gray-400 text-[11px] text-gray-800 hover:bg-gray-200 active:bg-gray-300"
            onClick={handleAddFriendSay}
          >
            확인
          </button>
        </div>
        
        <div className="space-y-0 text-[12px] text-gray-700">
          {friendSayEntries.length === 0 ? (
            <div className="text-gray-400 text-center py-4 border-b border-gray-200">등록된 일촌평이 없습니다.</div>
          ) : (
            friendSayEntries.map((entry) => {
              const displayDate = entry.createdAt?.seconds 
                ? new Date(entry.createdAt.seconds * 1000).toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\. /g, '.').replace('.', '')
                : '';
              
              return (
                <div key={entry.id} className="flex items-center py-1.5 border-b border-gray-200 group">
                  <span className="shrink-0 mr-1 text-gray-400">·</span>
                  <span className="truncate flex-1">{entry.content?.replace(/^▶\s*/, '')} <span className="text-gray-600">(<NameContextMenu
                      userId={entry.userId}
                      displayName={entry.author}
                      currentUser={user}
                      pageOwnerId={ownerId}
                      ilchonStatus={ilchonStatus}
                      onIlchonRequest={onIlchonRequest}
                      className="text-[#3eb3c7]"
                    />)</span></span>
                  {displayDate && <span className="text-gray-400 text-[10px] ml-2 tracking-tighter shrink-0">{displayDate}</span>}
                  {(isOwner || isAdmin || user?.uid === entry.userId || entry.userId === 'admin') && (
                    <button 
                      onClick={() => handleDeleteFriendSay(entry.id)}
                      className="ml-2 text-gray-300 hover:text-red-500 text-[10px] opacity-0 group-hover:opacity-100 transition-opacity shrink-0 font-bold"
                      title="삭제"
                    >
                      ✕
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

import React, { useState } from 'react';
import { 
  deleteDoc, 
  updateDoc, 
  arrayUnion, 
  arrayRemove 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getDocRef } from '../lib/dbUtils';
import { MoreHorizontal, Heart, MessageSquare } from 'lucide-react';
import MiniroomReadonly from './MiniroomReadonly';

function DiaryItem({ ownerId, diary, user, isAdmin }: any) {
  const [commentText, setCommentText] = useState('');
  
  const hasLiked = user && diary.likes?.includes(user.uid);
  const timeStr = diary.createdAt?.toDate ? diary.createdAt.toDate().toLocaleString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute:'2-digit' }).replace(/\./g, '.').replace(' ', '') : '2024.05.20';

  const handleDelete = async () => {
    if (!isAdmin) return;
    if (!confirm("정말 삭제하시겠습니까?")) return;
    try {
      await deleteDoc(getDocRef(db, ownerId, 'diary', diary.id));
      alert("삭제되었습니다.");
    } catch (e) {
      console.error(e);
    }
  };

  const handleLike = async () => {
    if (!user) return alert("로그인이 필요합니다.");
    const diaryRef = getDocRef(db, ownerId, 'diary', diary.id);
    try {
      if (hasLiked) {
        await updateDoc(diaryRef, { likes: arrayRemove(user.uid) });
      } else {
        await updateDoc(diaryRef, { likes: arrayUnion(user.uid) });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddComment = async () => {
    if (!user) return alert("로그인이 필요합니다.");
    if (!commentText.trim()) return;
    const diaryRef = getDocRef(db, ownerId, 'diary', diary.id);
    try {
      await updateDoc(diaryRef, {
        comments: arrayUnion({
          userId: user.uid,
          userEmail: user.email || '익명사용자',
          text: commentText,
          createdAt: new Date().toISOString()
        })
      });
      setCommentText('');
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="bg-white border-t-2 border-b border-gray-200 overflow-hidden font-['Dotum'] pb-4 mb-6 relative">
      {/* Header */}
      <div className="px-3 py-2 flex justify-between items-center border-b border-gray-100">
         <div className="flex gap-2 items-center">
           <span className="text-[12px] font-bold text-gray-800">{diary.userEmail?.split('@')[0] || '게스트'}</span>
         </div>
         <div className="flex items-center gap-2 text-gray-400">
            {isAdmin && <button onClick={handleDelete} className="text-[10px] text-red-400 hover:underline mr-2 shrink-0">삭제</button>}
            <span className="text-[10px] font-tahoma text-gray-400">{timeStr}</span>
            <MoreHorizontal size={14} className="cursor-pointer" />
         </div>
      </div>
      
      {/* Context Title */}
      <div className="px-4 py-3">
         <h2 className="text-[13px] font-bold text-gray-800">{diary.content?.split('\n')[0] || "나의 미니룸"}</h2>
      </div>
      
      {/* Room Snapshot */}
      {diary.roomSnapshot && (
         <div className="px-4 mb-3">
           <div className="w-full relative shadow-sm rounded-sm overflow-hidden border border-gray-200">
             <MiniroomReadonly 
               wallpaper={diary.roomSnapshot.wallpaper} 
               floor={diary.roomSnapshot.floor} 
               placedItems={diary.roomSnapshot.placedItems} 
             />
           </div>
         </div>
      )}
      
      {/* Content */}
      <div className="px-4 text-[12px] text-gray-700 leading-relaxed whitespace-pre-wrap mb-4">
         {diary.content?.includes('\n') ? diary.content.substring(diary.content.indexOf('\n') + 1) : diary.content}
      </div>
      
      {/* Actions */}
      <div className="px-4 flex items-center gap-4 text-[11px] text-gray-500 mb-2 font-bold border-b border-dashed border-gray-200 pb-3">
         <button 
           onClick={handleLike}
           className={`flex items-center gap-1.5 cursor-pointer transition-colors ${hasLiked ? 'text-red-500' : 'hover:text-red-500'}`}
         >
           <Heart size={14} className={hasLiked ? 'fill-current' : ''} /> 공감 {diary.likes?.length || 0}
         </button>
         <div className="flex items-center gap-1.5 cursor-pointer hover:text-[#2d8db7] transition-colors text-gray-400">
           <MessageSquare size={14} /> 댓글 {diary.comments?.length || 0}
         </div>
      </div>

      {/* Comments List */}
      {diary.comments && diary.comments.length > 0 && (
         <div className="px-4 mb-3 space-y-1.5">
           {diary.comments.map((comment: any, cIdx: number) => (
             <div key={cIdx} className="text-[11px] flex gap-1.5">
               <span className="font-bold text-[#2d8db7] shrink-0">{comment.userEmail?.split('@')[0]}:</span>
               <span className="text-gray-600 leading-tight">{comment.text}</span>
             </div>
           ))}
         </div>
      )}
      
      {/* Comment Input */}
      <div className="px-4">
         <div className="bg-[#f9f9f9] border border-gray-200 rounded-sm p-1.5 flex gap-2 items-center">
           <input 
             type="text" 
             className="w-full bg-transparent text-[11px] outline-none px-2" 
             placeholder="댓글을 입력하세요"
             value={commentText}
             onChange={(e) => setCommentText(e.target.value)}
             onKeyDown={(e) => e.key === 'Enter' && handleAddComment()}
           />
           <button 
             onClick={handleAddComment}
             className="bg-white border border-gray-300 text-gray-600 text-[10px] px-3 py-1 rounded-sm hover:bg-gray-50 shrink-0 font-bold"
           >
             등록
           </button>
         </div>
      </div>
    </div>
  );
}

export default function DiaryView({ ownerId, entries, user, isAdmin }: any) {
  return (
    <div className="space-y-6">
      {entries.length === 0 ? (
        <div className="text-center py-10 text-gray-400 text-[11px]">작성된 게시글이 없습니다.</div>
      ) : (
        entries.map((diary: any) => (
          <DiaryItem key={diary.id} ownerId={ownerId} diary={diary} user={user} isAdmin={isAdmin} />
        ))
      )}
    </div>
  );
}

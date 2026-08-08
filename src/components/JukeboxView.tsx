import React, { useState } from 'react';
import { ShoppingBag, PlayCircle, Plus, Trash2 } from 'lucide-react';
import { addDoc, serverTimestamp, deleteDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getColRef, getDocRef } from '../lib/dbUtils';

export default function JukeboxView({ ownerId, isAdmin, jukeboxEntries = [], dotori = 0, onRechargeClick }: any) {
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newArtist, setNewArtist] = useState('');
  const [newYoutubeId, setNewYoutubeId] = useState('');

  const handleAdd = async () => {
    if (!isAdmin) return;
    if (!newTitle.trim() || !newArtist.trim() || !newYoutubeId.trim()) return;

    const extractYoutubeId = (url: string) => {
      const regExp = /^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
      const match = url.match(regExp);
      if (match && match[2].length === 11) {
        return match[2];
      }
      if (/^[a-zA-Z0-9_-]{11}$/.test(url)) {
        return url;
      }
      return null;
    };

    const videoId = extractYoutubeId(newYoutubeId.trim());
    
    if (!videoId) {
      alert("유효한 YouTube URL 또는 11자리 동영상 ID를 입력해주세요.");
      return;
    }

    try {
      await addDoc(getColRef(db, ownerId, 'jukebox'), {
        title: newTitle,
        artist: newArtist,
        youtubeId: videoId,
        isMain: jukeboxEntries.length === 0, // Make it main if it's the first song
        createdAt: serverTimestamp()
      });
      setNewTitle('');
      setNewArtist('');
      setNewYoutubeId('');
      setIsAdding(false);
    } catch (e) {
      console.error(e);
      alert("곡 추가 중 오류가 발생했습니다.");
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    if (confirm("이 곡을 쥬크박스에서 삭제하시겠습니까?")) {
      await deleteDoc(getDocRef(db, ownerId, 'jukebox', id));
    }
  };

  const [selectedBgmIds, setSelectedBgmIds] = useState<string[]>([]);

  React.useEffect(() => {
    setSelectedBgmIds(jukeboxEntries.filter((s: any) => s.isBgm).map((s: any) => s.id));
  }, [jukeboxEntries]);

  const handleRegisterBgm = async () => {
    if (!isAdmin) return;
    try {
      for (const song of jukeboxEntries) {
        const isBgm = selectedBgmIds.includes(song.id);
        if (!!song.isBgm !== isBgm) {
          await updateDoc(getDocRef(db, ownerId, 'jukebox', song.id), { isBgm });
        }
      }
      alert('배경음악이 등록되었습니다.');
    } catch (e) {
      console.error(e);
      alert('배경음악 등록 중 오류가 발생했습니다.');
    }
  };

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editArtist, setEditArtist] = useState('');

  const handleStartEdit = (song: any) => {
    setEditingId(song.id);
    setEditTitle(song.title);
    setEditArtist(song.artist);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editTitle.trim() || !editArtist.trim()) return;
    try {
      await updateDoc(getDocRef(db, ownerId, 'jukebox', id), {
        title: editTitle.trim(),
        artist: editArtist.trim()
      });
      setEditingId(null);
    } catch (e) {
      console.error(e);
      alert('수정 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="space-y-4 font-['Dotum']">
      {isAdmin && (
        <div className="bg-[#f0f8ff] p-3 border border-[#b8d9f5] rounded-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag size={16} className="text-[#2d8db7]" />
            <span className="text-[11px] font-bold text-[#2d8db7]">보유 도토리: {dotori}개</span>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setIsAdding(!isAdding)} className="bg-white border border-[#2d8db7] text-[#2d8db7] text-[10px] px-2 py-1 rounded-sm shadow-sm flex items-center gap-1">
              <Plus size={12} /> 곡 추가
            </button>
            <button onClick={onRechargeClick} className="bg-[#ff6600] text-white text-[10px] px-2 py-1 rounded-sm shadow-sm">충전하기</button>
          </div>
        </div>
      )}

      {isAdding && isAdmin && (
        <div className="bg-gray-50 border border-gray-200 p-3 rounded-sm space-y-2 text-[11px]">
          <div className="font-bold text-[#2d8db7] mb-2 flex items-center gap-1">
            <PlayCircle size={14} /> 새 곡 등록
          </div>
          <div className="flex gap-2 items-center">
            <span className="w-16">곡명</span>
            <input type="text" value={newTitle} onChange={e => setNewTitle(e.target.value)} className="flex-1 border p-1 rounded-sm" placeholder="예: Y (Please Tell Me Why)" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="w-16">아티스트</span>
            <input type="text" value={newArtist} onChange={e => setNewArtist(e.target.value)} className="flex-1 border p-1 rounded-sm" placeholder="예: 프리스타일" />
          </div>
          <div className="flex gap-2 items-center">
            <span className="w-16">YouTube URL</span>
            <input type="text" value={newYoutubeId} onChange={e => setNewYoutubeId(e.target.value)} className="flex-1 border p-1 rounded-sm" placeholder="영상 URL 또는 ID (예: QwertyUiop)" />
          </div>
          <div className="text-right pt-2">
            <button onClick={handleAdd} className="bg-[#2d8db7] text-white px-3 py-1 rounded-sm">등록하기</button>
          </div>
        </div>
      )}

      {isAdmin && (
        <div className="flex justify-end mt-2">
          <button 
            onClick={handleRegisterBgm} 
            className="bg-[#f0f0f0] border border-gray-300 text-gray-700 hover:bg-gray-200 text-[11px] px-3 py-1 rounded-sm shadow-sm font-bold active:shadow-inner"
          >
            배경음악 등록
          </button>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-sm overflow-hidden mt-1">
        <table className="w-full text-[11px]">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="py-2 px-3 text-center font-bold text-gray-500 w-8">
                {/* select all checkbox could go here if wanted */}
                BGM
              </th>
              <th className="py-2 px-3 text-left font-bold text-gray-500">곡명</th>
              <th className="py-2 px-3 text-left font-bold text-gray-500 relative max-w-[80px]">아티스트</th>
              {isAdmin && <th className="py-2 px-2 text-center font-bold text-gray-500 w-20">관리</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {jukeboxEntries.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-8 text-center text-gray-400">등록된 곡이 없습니다.</td>
              </tr>
            ) : (
              jukeboxEntries.map((song: any) => (
                <React.Fragment key={song.id}>
                  <tr className="hover:bg-gray-50 group">
                    <td className="py-2 px-3 text-center">
                      <input 
                        type="checkbox" 
                        checked={selectedBgmIds.includes(song.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedBgmIds([...selectedBgmIds, song.id]);
                          } else {
                            setSelectedBgmIds(selectedBgmIds.filter(id => id !== song.id));
                          }
                        }}
                        className="cursor-pointer"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-10 h-7 flex-shrink-0 bg-gray-200 rounded-sm overflow-hidden border border-gray-300">
                          <img src={`https://img.youtube.com/vi/${song.youtubeId}/default.jpg`} alt="thumbnail" className="w-full h-full object-cover" />
                        </div>
                        <span className="text-[#2d8db7] font-bold truncate max-w-[130px]">{song.title}</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-gray-600 truncate max-w-[100px]">{song.artist}</td>
                    {isAdmin && (
                      <td className="py-2 px-2 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => editingId === song.id ? setEditingId(null) : handleStartEdit(song)}
                            className="text-gray-400 hover:text-yellow-500 transition-colors text-[13px]"
                            title="수정"
                          >
                            ✏️
                          </button>
                          <button onClick={() => handleDelete(song.id)} className="text-gray-400 hover:text-red-500 transition-colors" title="삭제">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                  {editingId === song.id && (
                    <tr className="bg-yellow-50 border-t border-yellow-200">
                      <td colSpan={4} className="px-3 py-2">
                        <div className="flex items-center gap-2 text-[11px]">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={e => setEditTitle(e.target.value)}
                            placeholder="곡명"
                            className="border border-gray-300 px-2 py-1 rounded-sm flex-1 outline-none"
                          />
                          <input
                            type="text"
                            value={editArtist}
                            onChange={e => setEditArtist(e.target.value)}
                            placeholder="아티스트"
                            className="border border-gray-300 px-2 py-1 rounded-sm w-[100px] outline-none"
                          />
                          <button
                            onClick={() => handleSaveEdit(song.id)}
                            className="bg-[#2d8db7] text-white px-2 py-1 rounded-sm"
                          >
                            저장
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="bg-gray-200 text-gray-600 px-2 py-1 rounded-sm"
                          >
                            취소
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

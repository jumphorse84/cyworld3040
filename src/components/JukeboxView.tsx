import React, { useState } from 'react';
import { ShoppingBag, PlayCircle, Plus, CheckCircle, Trash2 } from 'lucide-react';
import { addDoc, serverTimestamp, deleteDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getColRef, getDocRef } from '../lib/dbUtils';

export default function JukeboxView({ ownerId, isAdmin, jukeboxEntries = [] }: any) {
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newArtist, setNewArtist] = useState('');
  const [newYoutubeId, setNewYoutubeId] = useState('');

  const handleAdd = async () => {
    if (!isAdmin) return;
    if (!newTitle.trim() || !newArtist.trim() || !newYoutubeId.trim()) return;

    // extract youtube ID if user pasted full url
    let videoId = newYoutubeId.trim();
    if (videoId.includes('v=')) {
      videoId = videoId.split('v=')[1].split('&')[0];
    } else if (videoId.includes('youtu.be/')) {
      videoId = videoId.split('youtu.be/')[1].split('?')[0];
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

  const handleSetMain = async (id: string) => {
    if (!isAdmin) return;
    // 1. Set all current to false (client side map for quick update but firestore needs individual updates)
    // For simplicity, update all other main songs to false in DB
    const currentMains = jukeboxEntries.filter((s: any) => s.isMain);
    try {
      for (const mainSong of currentMains) {
        if (mainSong.id !== id) {
          await updateDoc(getDocRef(db, ownerId, 'jukebox', mainSong.id), { isMain: false });
        }
      }
      // 2. Set chosen to true
      await updateDoc(getDocRef(db, ownerId, 'jukebox', id), { isMain: true });
    } catch (e) {
      console.error(e);
      alert("메인 곡 설정 중 오류가 발생했습니다.");
    }
  };

  return (
    <div className="space-y-4 font-['Dotum']">
      <div className="bg-[#f0f8ff] p-3 border border-[#b8d9f5] rounded-sm flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingBag size={16} className="text-[#2d8db7]" />
          <span className="text-[11px] font-bold text-[#2d8db7]">보유 도토리: 15개</span>
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <button onClick={() => setIsAdding(!isAdding)} className="bg-white border border-[#2d8db7] text-[#2d8db7] text-[10px] px-2 py-1 rounded-sm shadow-sm flex items-center gap-1">
              <Plus size={12} /> 곡 추가
            </button>
          )}
          <button className="bg-[#ff6600] text-white text-[10px] px-2 py-1 rounded-sm shadow-sm">충전하기</button>
        </div>
      </div>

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

      <div className="bg-white border border-gray-200 rounded-sm overflow-hidden mt-4">
        <table className="w-full text-[11px]">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="py-2 px-3 text-left font-bold text-gray-500 w-8">BGM</th>
              <th className="py-2 px-3 text-left font-bold text-gray-500">곡명</th>
              <th className="py-2 px-3 text-left font-bold text-gray-500 relative max-w-[80px]">아티스트</th>
              {isAdmin && <th className="py-2 px-2 text-center font-bold text-gray-500 w-16">관리</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {jukeboxEntries.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-8 text-center text-gray-400">등록된 곡이 없습니다.</td>
              </tr>
            ) : (
              jukeboxEntries.map((song: any) => (
                <tr key={song.id} className="hover:bg-gray-50 group">
                  <td className="py-2 px-3 text-center">
                    {song.isMain ? (
                      <CheckCircle size={14} className="text-[#ff6600] inline-block" />
                    ) : isAdmin && (
                      <button onClick={() => handleSetMain(song.id)} className="text-gray-300 hover:text-[#5ea1b8] text-[9px] border border-gray-300 hover:border-[#5ea1b8] rounded-sm px-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        대표
                      </button>
                    )}
                  </td>
                  <td className="py-2 px-3 text-[#2d8db7] font-bold truncate max-w-[150px]">{song.title}</td>
                  <td className="py-2 px-3 text-gray-600 truncate max-w-[100px]">{song.artist}</td>
                  {isAdmin && (
                    <td className="py-2 px-2 text-center">
                      <button onClick={() => handleDelete(song.id)} className="text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Trash2 size={13} />
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

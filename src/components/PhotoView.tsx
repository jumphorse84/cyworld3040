import React, { useState, useEffect, useRef } from 'react';
import { 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  deleteDoc, 
  updateDoc, 
  addDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getColRef, getDocRef } from '../lib/dbUtils';
import { FolderInput, Eraser, ImagePlus, Upload } from 'lucide-react';

interface PhotoViewProps {
  ownerId?: string;
  isAdmin: boolean;
  selectedFolderId: string | null;
  folders: any[];
}

export default function PhotoView({ ownerId, isAdmin, selectedFolderId, folders }: PhotoViewProps) {
  const [photos, setPhotos] = useState<any[]>([]);
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<string[]>([]);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [newPhoto, setNewPhoto] = useState({ title: '', content: '', url: '', folderId: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  // When selectedFolderId changes, default the register modal's folder
  useEffect(() => {
    if (selectedFolderId) {
      setNewPhoto(prev => ({ ...prev, folderId: selectedFolderId }));
    }
  }, [selectedFolderId]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert("이미지 파일만 업로드 가능합니다.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800; // 최대 너비
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          // Check compressed size (rough estimate)
          if (dataUrl.length > 900000) {
              alert("이미지 용량이 너무 큽니다. 다른 이미지를 선택해주세요.");
              return;
          }
          setNewPhoto(prev => ({ ...prev, url: dataUrl }));
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = ''; // Reset input
  };

  useEffect(() => {
    let q;
    if (selectedFolderId) {
      q = query(
        getColRef(db, ownerId, 'photos'),
        where('folderId', '==', String(selectedFolderId)),
        orderBy('createdAt', 'desc')
      );
    } else {
      q = query(
        getColRef(db, ownerId, 'photos'),
        orderBy('createdAt', 'desc')
      );
    }
    const unsub = onSnapshot(q, (snapshot) => {
      setPhotos(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => {
      console.log("PhotoView silent error:", err.message);
    });
    return () => unsub();
  }, [selectedFolderId, ownerId]);

  const toggleSelect = (id: string) => {
    setSelectedPhotoIds(prev => 
      prev.includes(id) ? prev.filter(pId => pId !== id) : [...prev, id]
    );
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    if (confirm("이 사진을 사진첩에서 삭제하시겠습니까?")) {
      await deleteDoc(getDocRef(db, ownerId, 'photos', id));
      setSelectedPhotoIds(prev => prev.filter(pId => pId !== id));
    }
  };

  const handleSelectedDelete = async () => {
    if (!isAdmin) return;
    if (selectedPhotoIds.length === 0) return alert("삭제할 사진을 선택하세요.");
    if (confirm(`선택한 ${selectedPhotoIds.length}개의 사진을 삭제하시겠습니까?`)) {
      for (const id of selectedPhotoIds) {
        await deleteDoc(getDocRef(db, ownerId, 'photos', id));
      }
      setSelectedPhotoIds([]);
    }
  };

  const handleSelectedMove = async () => {
    if (selectedPhotoIds.length === 0) return alert("이동할 사진을 선택하세요.");
    const folderNames = folders.map((f: any) => f.name).join(', ');
    const targetName = prompt(`이동할 폴더 이름을 정확히 입력하세요:\n(${folderNames})`);
    if (!targetName) return;

    const targetFolder = folders.find((f: any) => f.name === targetName.trim());
    if (!targetFolder) return alert("존재하지 않는 폴더명입니다.");

    for (const id of selectedPhotoIds) {
      await updateDoc(getDocRef(db, ownerId, 'photos', id), { folderId: targetFolder.id });
    }
    alert(`${selectedPhotoIds.length}개의 사진이 '${targetFolder.name}'(으)로 이동되었습니다.`);
    setSelectedPhotoIds([]);
  };

  const handleRegister = async () => {
    const finalFolderId = newPhoto.folderId || selectedFolderId;
    if (!finalFolderId) return alert("사진을 등록할 폴더를 선택해주세요.");
    if (!newPhoto.title.trim() || !newPhoto.url.trim()) return alert("제목과 이미지 URL은 필수입니다.");
    try {
      await addDoc(getColRef(db, ownerId, 'photos'), {
        title: newPhoto.title,
        content: newPhoto.content,
        url: newPhoto.url,
        folderId: String(finalFolderId),
        author: '관리자',
        date: new Date().toLocaleString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(/\//g, '.'),
        scrapCount: 0,
        createdAt: serverTimestamp()
      });
      setIsRegisterOpen(false);
      setNewPhoto({ title: '', content: '', url: '', folderId: '' });
    } catch (e) {
      console.error(e);
      alert("등록 중 오류가 발생했습니다.");
    }
  };

  return (
    <div className="space-y-4 font-['Dotum']">
      {/* Photo Register Modal */}
      {isRegisterOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[300] p-4 font-sans">
          <div className="bg-white border-2 border-gray-400 p-5 shadow-2xl max-w-[400px] w-full space-y-4 rounded-sm">
            <h3 className="text-[13px] font-bold text-gray-800 border-b-2 border-[#ff6600] pb-2 font-['Dotum']">새 사진 등록</h3>
            <div className="space-y-3">
              <div>
                <label className="text-[10px] text-gray-500 block mb-1">폴더 선택</label>
                <select 
                  value={newPhoto.folderId || (selectedFolderId || '')}
                  onChange={(e) => setNewPhoto(prev => ({ ...prev, folderId: e.target.value }))}
                  className="w-full border border-gray-300 p-2 text-[11px] outline-none"
                >
                  <option value="" disabled>폴더를 선택하세요</option>
                  {folders.map(f => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] text-gray-500 block mb-1">제목</label>
                <input 
                  type="text" 
                  value={newPhoto.title}
                  onChange={(e) => setNewPhoto(prev => ({ ...prev, title: e.target.value }))}
                  className="w-full border border-gray-300 p-2 text-[11px] outline-none focus:border-[#ff6600]"
                  placeholder="추억의 제목을 입력하세요"
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-500 block mb-1">이미지</label>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={newPhoto.url.startsWith('data:') ? '직접 업로드한 이미지' : newPhoto.url}
                    onChange={(e) => setNewPhoto(prev => ({ ...prev, url: e.target.value }))}
                    className="flex-1 border border-gray-300 p-2 text-[11px] outline-none focus:border-[#ff6600]"
                    placeholder="URL 입력 또는 파일 업로드"
                    disabled={newPhoto.url.startsWith('data:')}
                  />
                  <input 
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    ref={fileInputRef}
                    onChange={handleFileChange}
                  />
                  {newPhoto.url.startsWith('data:') ? (
                    <button 
                      type="button"
                      onClick={() => setNewPhoto(prev => ({ ...prev, url: '' }))}
                      className="bg-gray-100 border border-gray-300 px-2 rounded-sm text-[10px] text-red-500 font-bold"
                    >
                      지우기
                    </button>
                  ) : (
                    <button 
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="bg-[#f0f0f0] border border-gray-300 px-2 rounded-sm text-[10px] text-gray-700 font-bold flex items-center gap-1 hover:bg-gray-200"
                    >
                      <Upload size={12} />
                      업로드
                    </button>
                  )}
                </div>
                {newPhoto.url && (
                  <div className="mt-2 w-full aspect-video bg-gray-50 border border-dashed border-gray-300 rounded-sm overflow-hidden flex items-center justify-center">
                    <img src={newPhoto.url} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                  </div>
                )}
              </div>
              <div>
                <label className="text-[10px] text-gray-500 block mb-1">내용</label>
                <textarea 
                  value={newPhoto.content}
                  onChange={(e) => setNewPhoto(prev => ({ ...prev, content: e.target.value }))}
                  className="w-full border border-gray-300 p-2 text-[11px] outline-none focus:border-[#ff6600] h-20 resize-none font-['Dotum']"
                  placeholder="그날의 감성을 적어보세요..."
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={handleRegister}
                className="flex-1 bg-[#ff6600] text-white py-2 text-[11px] font-bold rounded-sm shadow-sm"
              >
                등록하기
              </button>
              <button 
                onClick={() => setIsRegisterOpen(false)}
                className="flex-1 bg-gray-100 text-gray-600 py-2 text-[11px] font-bold rounded-sm border border-gray-300"
              >
                취소
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Controls */}
      <div className="flex justify-end gap-1 mb-2">
        <button 
          onClick={handleSelectedMove}
          className="bg-white border border-gray-300 px-2 py-0.5 rounded-sm shadow-sm flex items-center gap-1 hover:bg-gray-50 h-[22px]"
        >
          <FolderInput size={11} className="text-orange-500 fill-orange-100" />
          <span className="text-[10px] text-gray-700 font-bold">이동</span>
        </button>
        {isAdmin && (
          <button 
            onClick={handleSelectedDelete}
            className="bg-white border border-gray-300 px-2 py-0.5 rounded-sm shadow-sm flex items-center gap-1 hover:bg-gray-50 h-[22px]"
          >
            <Eraser size={11} className="text-[#2d8db7] fill-blue-50" />
            <span className="text-[10px] text-gray-700 font-bold">삭제</span>
          </button>
        )}
        {isAdmin && (
          <button 
            onClick={() => setIsRegisterOpen(true)}
            className="bg-white border border-gray-300 px-2 py-0.5 rounded-sm shadow-sm flex items-center gap-1 hover:bg-gray-50 h-[22px]"
          >
            <ImagePlus size={11} className="text-orange-500 fill-orange-100" />
            <span className="text-[10px] text-gray-700 font-bold">사진등록</span>
          </button>
        )}
      </div>

      {/* Photo Posts */}
      <div className="space-y-12">
        {photos.length === 0 ? (
          <div className="text-center py-20 text-gray-400 text-[11px] bg-white border border-gray-200">
            {selectedFolderId ? '등록된 사진이 없습니다.' : '폴더를 선택해주세요.'}
          </div>
        ) : (
          photos.map((photo) => {
            const isSelected = selectedPhotoIds.includes(photo.id);
            return (
              <div key={photo.id} className={`bg-white border-t-2 border-gray-800 shadow-sm overflow-hidden transition-colors ${isSelected ? 'ring-2 ring-green-500/20' : ''}`}>
                {/* Post Header */}
                <div className="bg-[#f2f2f2] px-3 py-1.5 flex items-center gap-2 border-b border-gray-300">
                  <div 
                    onClick={() => toggleSelect(photo.id)}
                    className="w-3.5 h-3.5 border border-green-600 bg-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                  >
                    {isSelected && <div className="w-1.5 h-1.5 bg-green-500"></div>}
                  </div>
                  <span className="text-[12px] font-bold text-gray-800 flex-1 truncate">{photo.title}</span>
                </div>

              {/* Info Bar */}
              <div className="px-3 py-1 flex items-center justify-between border-b border-dotted border-gray-300 bg-white">
                <div className="flex items-center gap-1 text-[10px]">
                  <span className="text-gray-400 font-bold tracking-tighter uppercase italic opacity-70">NAME &raquo;</span>
                  <span className="text-[#2d8db7] font-bold">{photo.author}</span>
                </div>
                <div className="flex items-center gap-4 text-[10px]">
                  <div className="flex items-center gap-1">
                    <span className="text-gray-400 font-bold tracking-tighter uppercase italic opacity-70">DATE &raquo;</span>
                    <span className="text-gray-600">{photo.date}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-gray-400 font-bold tracking-tighter uppercase italic opacity-70">SCRAP &raquo;</span>
                    <span className="text-red-500 font-bold">{photo.scrapCount}</span>
                  </div>
                </div>
              </div>

              {/* Image Area */}
              <div className="relative overflow-hidden bg-gray-50 group">
                <img 
                  src={photo.url} 
                  alt="Memory" 
                  className="w-full h-auto block min-h-[300px] object-contain"
                  referrerPolicy="no-referrer"
                />
                
                {/* Overlay Sparkle/Rain Effect (Visual Polish) */}
                <div className="absolute inset-0 pointer-events-none opacity-10">
                   {[...Array(15)].map((_, i) => (
                     <div 
                      key={i} 
                      className="absolute w-1 h-3 bg-white rounded-full animate-pulse"
                      style={{ 
                        left: `${Math.random() * 100}%`, 
                        top: `${Math.random() * 100}%`,
                        opacity: Math.random()
                      }}
                     ></div>
                   ))}
                </div>
              </div>
              
              {/* Content text */}
              <div className="p-5 text-[12px] text-gray-700 leading-relaxed font-['Dotum'] min-h-[80px] whitespace-pre-wrap">
                {photo.content}
              </div>

              {/* Bottom Actions */}
              <div className="px-4 py-3 border-t border-dotted border-gray-200 flex justify-end gap-3 bg-gray-50/30">
                <button className="text-[10px] text-gray-500 hover:text-[#2d8db7] transition-colors flex items-center gap-1 font-bold">
                  스크랩
                </button>
                <button className="text-[10px] text-gray-500 hover:text-[#2d8db7] transition-colors flex items-center gap-1 font-bold">
                  수정
                </button>
                <button onClick={() => handleDelete(photo.id)} className="text-[10px] text-gray-400 hover:text-red-500 transition-colors flex items-center gap-1 font-bold">
                  삭제
                </button>
              </div>
            </div>
            );
          })
        )}
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { 
  ChevronDown, 
  Folder, 
  FolderOpen, 
  ChevronRight, 
  Settings, 
  Plus, 
  Trash2, 
  Edit 
} from 'lucide-react';

interface PhotoAlbumSidebarProps {
  isAdmin: boolean;
  folders: any[];
  setFolders: React.Dispatch<React.SetStateAction<any[]>>;
  onSave: () => void;
  selectedFolderId: string | null;
  onSelectFolder: (id: string | null) => void;
}

export default function PhotoAlbumSidebar({ 
  isAdmin, 
  folders, 
  setFolders, 
  onSave, 
  selectedFolderId, 
  onSelectFolder 
}: PhotoAlbumSidebarProps) {
  const [isManaging, setIsManaging] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editedName, setEditedName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');

  const handleToggleManage = () => {
    if (isManaging) {
      if (onSave) onSave();
      setIsManaging(false);
    } else {
      setIsManaging(true);
    }
  };

  const moveFolder = (id: string, direction: 'up' | 'down') => {
    setFolders((prev: any[]) => {
      const index = prev.findIndex((f: any) => String(f.id) === String(id));
      if (index === -1) return prev;
      if (direction === 'up' && index === 0) return prev;
      if (direction === 'down' && index === prev.length - 1) return prev;

      const newFolders = [...prev];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      [newFolders[index], newFolders[targetIndex]] = [newFolders[targetIndex], newFolders[index]];
      return newFolders;
    });
  };

  const deleteFolder = (id: string) => {
    setFolders((currentFolders: any[]) => currentFolders.filter((f: any) => String(f.id) !== String(id)));
    setConfirmDeleteId(null);
  };

  const handleEditStart = (folder: any) => {
    setEditingFolderId(folder.id);
    setEditedName(folder.name);
  };

  const handleEditSave = (id: string) => {
    if (!editedName.trim()) return setEditingFolderId(null);
    setFolders((prev: any[]) => prev.map((f: any) => String(f.id) === String(id) ? { ...f, name: editedName.trim() } : f));
    setEditingFolderId(null);
  };

  const addFolder = () => {
    if (!newName.trim()) return setIsAdding(false);
    setFolders((prev: any[]) => [...prev, { id: Date.now().toString(), name: newName.trim(), count: 0 }]);
    setNewName('');
    setIsAdding(false);
  };

  return (
    <div className="flex-1 flex flex-col font-['Dotum'] bg-[#e9f1f3] rounded-sm overflow-hidden select-none">
      {/* Header */}
      <div className="p-4 pt-6 bg-gradient-to-b from-[#f8fafb] to-[#e9f1f3] border-b border-[#c8dce2] flex justify-between items-center">
        <div>
          <div className="text-[9px] text-[#2d8db7] font-bold tracking-tighter leading-tight italic opacity-70">
            SAVE MY MEMORY
          </div>
          <div className="text-[14px] text-[#2d8db7] font-bold tracking-tight leading-tight mt-0.5">
            PHOTO ALBUM
          </div>
        </div>
        <div className="bg-[#2d8db7] text-white text-[9px] px-1.5 py-0.5 rounded-[2px] flex items-center gap-1 cursor-pointer hover:bg-[#25799e]">
          태그 <ChevronDown size={8} />
        </div>
      </div>

      {/* Directory Tree */}
      <div className="p-4 pt-6 flex-1 overflow-y-auto">
        <div 
          onClick={() => onSelectFolder(null)}
          className={`flex items-center gap-1.5 font-bold cursor-pointer hover:text-[#2d8db7] text-[11px] mb-3 ${!selectedFolderId ? 'text-[#ff6600]' : 'text-gray-700'}`}
        >
          <FolderOpen size={14} className={`${!selectedFolderId ? 'text-[#ff6600]' : 'text-[#2d8db7]'} fill-current opacity-60`} />
          <span>전체보기</span>
        </div>
        
        <div className="ml-2 space-y-3 border-l border-dotted border-gray-400 pl-3">
          {folders.map((folder: any) => (
            <div key={folder.id} className="flex items-center justify-between group">
              <div className="flex items-center gap-1.5 text-gray-600 cursor-pointer hover:text-[#2d8db7] text-[11px] flex-1 min-w-0">
                <Folder size={13} className="text-yellow-400 fill-yellow-400 group-hover:fill-yellow-300 shrink-0" />
                {editingFolderId === folder.id ? (
                  <div className="flex items-center gap-1 flex-1">
                    <input 
                      type="text" 
                      value={editedName}
                      onChange={(e) => setEditedName(e.target.value)}
                      className="w-full border border-gray-300 px-1 py-0 text-[10px] outline-none"
                      autoFocus
                      onKeyDown={(e) => e.key === 'Enter' && handleEditSave(folder.id)}
                    />
                    <button type="button" onClick={() => handleEditSave(folder.id)} className="text-[9px] text-[#2d8db7] font-bold">OK</button>
                    <button type="button" onClick={() => setEditingFolderId(null)} className="text-[9px] text-gray-400 transition-colors hover:text-red-400">×</button>
                  </div>
                ) : (
                  <span 
                    className={`truncate ${selectedFolderId === folder.id ? 'text-[#ff6600] font-bold underline decoration-dotted' : ''}`} 
                    onClick={() => !isManaging && onSelectFolder(folder.id)}
                  >
                    {folder.name}
                  </span>
                )}
              </div>
              
              {isManaging && (
                <div className="flex gap-1 items-center shrink-0 ml-1">
                  <div className="flex flex-col gap-0">
                    <button type="button" onClick={() => moveFolder(folder.id, 'up')} className="text-gray-400 hover:text-[#2d8db7]">
                      <ChevronRight size={10} className="-rotate-90" />
                    </button>
                    <button type="button" onClick={() => moveFolder(folder.id, 'down')} className="text-gray-400 hover:text-[#2d8db7]">
                      <ChevronRight size={10} className="rotate-90" />
                    </button>
                  </div>
                  <button type="button" onClick={() => handleEditStart(folder)} className="text-[9px] text-gray-400 hover:text-[#2d8db7]">수정</button>
                  <button type="button" onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(folder.id); }} className="text-[9px] text-gray-400 hover:text-red-500 px-1 py-0.5">×</button>
                </div>
              )}
            </div>
          ))}

          {confirmDeleteId && (
            <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[200] p-4">
              <div className="bg-white border-2 border-gray-400 p-4 shadow-xl max-w-[200px] w-full text-center space-y-4">
                <div className="text-[11px] text-gray-800 font-bold leading-relaxed">정말 이 폴더를<br/>삭제하시겠습니까?</div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => deleteFolder(confirmDeleteId)}
                    className="flex-1 bg-red-500 text-white py-1 text-[10px] font-bold rounded-sm border border-red-600 shadow-[inset_1px_1px_0_rgba(255,255,255,0.2)]"
                  >
                    삭제
                  </button>
                  <button 
                    onClick={() => setConfirmDeleteId(null)}
                    className="flex-1 bg-gray-100 text-gray-600 py-1 text-[10px] font-bold rounded-sm border border-gray-300"
                  >
                    취소
                  </button>
                </div>
              </div>
            </div>
          )}

          {isManaging && (
            <div className="mt-4">
              {isAdding ? (
                <div className="flex items-center gap-1.5 ml-2">
                  <Folder size={13} className="text-[#2d8db7] fill-blue-50" />
                  <div className="flex items-center gap-1 flex-1">
                    <input 
                      type="text" 
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="w-full border border-gray-300 px-1 py-0 text-[10px] outline-none"
                      autoFocus
                      placeholder="폴더명 입력"
                      onKeyDown={(e) => e.key === 'Enter' && addFolder()}
                    />
                    <button type="button" onClick={addFolder} className="text-[9px] text-[#2d8db7] font-bold">확인</button>
                    <button type="button" onClick={() => setIsAdding(false)} className="text-[9px] text-gray-400">취소</button>
                  </div>
                </div>
              ) : (
                <div 
                  onClick={() => setIsAdding(true)}
                  className="flex items-center gap-1.5 text-[#2d8db7] cursor-pointer hover:underline text-[11px] font-bold"
                >
                  <Folder size={13} className="text-[#2d8db7] fill-blue-50" />
                  <span>+ 폴더명 추가</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Decoration & Management Button */}
      <div className="mt-auto border-t border-[#c8dce2] bg-[#f8fafb]">
        {isAdmin && (
          <div className="p-3">
             <button 
              onClick={handleToggleManage}
              className={`w-full py-1.5 border rounded-sm text-[11px] flex items-center justify-center gap-1.5 shadow-sm transition-all group ${
                isManaging 
                ? 'bg-[#2d8db7] border-[#25799e] text-white hover:bg-[#25799e]' 
                : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
              }`}
             >
                <Settings size={12} className={isManaging ? 'text-white' : 'text-[#2d8db7]'} />
                <span className="font-bold">{isManaging ? '저장하기' : '폴더관리하기'}</span>
             </button>
          </div>
        )}
      </div>
    </div>
  );
}

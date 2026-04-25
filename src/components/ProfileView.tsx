import React, { useState } from 'react';
import { db } from '../lib/firebase';
import { setDoc } from 'firebase/firestore';
import { getDocRef } from '../lib/dbUtils';

export default function ProfileView({ ownerId, profile, isAdmin }: any) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedProfile, setEditedProfile] = useState({
    name: profile.name || '',
    email: profile.email || '',
    birthdate: profile.birthdate || '',
    gender: profile.gender || '',
    intro: profile.intro || ''
  });

  const handleSave = async () => {
    try {
      await setDoc(getDocRef(db, ownerId, 'config', 'profile'), editedProfile, { merge: true });
      setIsEditing(false);
    } catch (e) {
      console.error(e);
      alert('프로필 저장 중 오류가 발생했습니다.');
    }
  };

  const handleChange = (field: string, value: string) => {
    setEditedProfile(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 border border-gray-200 rounded-sm shadow-sm">
        <div className="flex justify-between items-center mb-3 border-b-2 border-[#2d8db7] pb-1">
          <h3 className="text-[12px] font-bold">기본 정보</h3>
          {isAdmin && !isEditing && (
            <button onClick={() => setIsEditing(true)} className="text-[10px] text-[#2d8db7] hover:underline">프로필 수정</button>
          )}
          {isAdmin && isEditing && (
            <div className="flex gap-2">
              <button onClick={() => setIsEditing(false)} className="text-[10px] text-gray-500 hover:underline">취소</button>
              <button onClick={handleSave} className="text-[10px] text-[#ff6600] font-bold hover:underline">저장</button>
            </div>
          )}
        </div>
        <div className="space-y-3 text-[11px]">
          <div className="flex items-center">
            <span className="w-20 text-gray-400 font-bold shrink-0">이름</span> 
            {isEditing ? (
              <input type="text" value={editedProfile.name} onChange={e => handleChange('name', e.target.value)} className="border border-gray-300 w-full px-1 py-0.5" />
            ) : (
              <span className="text-gray-700">{profile.name}</span>
            )}
          </div>
          <div className="flex items-center">
            <span className="w-20 text-gray-400 font-bold shrink-0">이메일</span> 
            {isEditing ? (
              <input type="text" value={editedProfile.email} onChange={e => handleChange('email', e.target.value)} className="border border-gray-300 w-full px-1 py-0.5" />
            ) : (
              <span className="text-gray-700">{profile.email}</span>
            )}
          </div>
          <div className="flex items-center">
            <span className="w-20 text-gray-400 font-bold shrink-0">생일</span> 
            {isEditing ? (
              <input type="text" value={editedProfile.birthdate} onChange={e => handleChange('birthdate', e.target.value)} className="border border-gray-300 w-full px-1 py-0.5" />
            ) : (
              <span className="text-gray-700">{profile.birthdate}</span>
            )}
          </div>
          <div className="flex items-center">
            <span className="w-20 text-gray-400 font-bold shrink-0">성별</span> 
            {isEditing ? (
              <input type="text" value={editedProfile.gender} onChange={e => handleChange('gender', e.target.value)} className="border border-gray-300 w-full px-1 py-0.5" />
            ) : (
              <span className="text-gray-700">{profile.gender}</span>
            )}
          </div>
        </div>
      </div>
      <div className="bg-white p-4 border border-gray-200 rounded-sm shadow-sm relative group">
        <h3 className="text-[12px] font-bold mb-3 border-b-2 border-[#2d8db7] pb-1">자기소개</h3>
        {isEditing ? (
          <textarea 
            className="w-full h-24 border border-gray-300 p-2 text-[11px] leading-relaxed resize-none"
            value={editedProfile.intro}
            onChange={e => handleChange('intro', e.target.value)}
          />
        ) : (
          <div className="text-[11px] leading-relaxed text-gray-600 bg-[#fcfcfc] p-3 border border-gray-100 rounded-sm whitespace-pre-wrap">
            {profile.intro}
          </div>
        )}
      </div>
    </div>
  );
}

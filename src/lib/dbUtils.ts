import { collection, doc, Firestore } from 'firebase/firestore';

export const getColRef = (db: Firestore, ownerId: string | undefined, col: string) => {
  const oId = ownerId || 'guest';
  return collection(db, oId === 'admin' ? col : `users/${oId}/${col}`);
};

export const getDocRef = (db: Firestore, ownerId: string | undefined, col: string, docStr: string) => {
  const oId = ownerId || 'guest';
  return doc(db, oId === 'admin' ? col : `users/${oId}/${col}`, docStr);
};

import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import { readFileSync } from 'fs';

const configStr = readFileSync('./firebase-applet-config.json', 'utf-8');
const config = JSON.parse(configStr);

const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function checkUsers() {
  try {
    const snap = await getDocs(collection(db, 'members'));
    console.log(`현재 생성된 미니홈피(회원) 수: ${snap.size}개`);
    
    snap.forEach(doc => {
      console.log(`- ${doc.id}: ${doc.data().displayName} (${doc.data().email})`);
    });
    process.exit(0);
  } catch(e) {
    console.error("에러 발생:", e);
    process.exit(1);
  }
}

checkUsers();

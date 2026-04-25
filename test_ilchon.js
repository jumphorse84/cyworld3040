import { initializeApp } from "firebase/app";
import { getFirestore, collection, addDoc, serverTimestamp } from "firebase/firestore";
import fs from 'fs';

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function test() {
  try {
    const res = await addDoc(collection(db, 'ilchonRequests'), {
      requesterId: 'test_req',
      requesterName: 'reqName',
      requesterPhoto: '/1.png',
      receiverId: 'test_rec',
      receiverName: 'recName',
      receiverIlchonName: 'r_ilchon',
      requesterIlchonName: 'q_ilchon',
      message: 'hello',
      status: 'pending',
      createdAt: serverTimestamp()
    });
    console.log("Success with ID: ", res.id);
  } catch (e) {
    console.log("FAILED: ", e);
  }
}
test();

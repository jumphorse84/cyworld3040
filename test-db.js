import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, setDoc, doc } from "firebase/firestore";
import { getAuth, signInAnonymously } from "firebase/auth";
import { readFileSync } from "fs";

const config = JSON.parse(readFileSync("./firebase-applet-config.json", "utf8"));
const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);
const auth = getAuth(app);

async function run() {
  console.log("Signing in anonymously...");
  const userCred = await signInAnonymously(auth);
  console.log("Signed in as:", userCred.user.uid);
  
  // Make self an admin
  await setDoc(doc(db, "admins", userCred.user.uid), {
    email: "test@system.internal",
    secret: "8369"
  });
  console.log("Granted admin role.");

  const s = await getDocs(collection(db, "members"));
  const members = [];
  s.forEach(d => members.push({ id: d.id, ...d.data() }));
  console.log("All members:", members);

  process.exit(0);
}
run().catch(e => {
  console.error("Error:", e);
  process.exit(1);
});

const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const serviceAccount = require('./serviceAccountKey.json');

initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

async function cleanupDuplicates() {
  const snap = await db.collection('members').get();
  const members = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  console.log('Total members:', members.length);
  
  const emails = {};
  members.forEach(m => {
    if (!emails[m.email]) emails[m.email] = [];
    emails[m.email].push(m);
  });
  
  let deletedCount = 0;
  
  for (const [email, users] of Object.entries(emails)) {
    if (users.length > 1) {
      console.log(`Duplicate found: ${email} (${users.length} docs)`);
      
      // Sort users: 
      // 1. the one whose document ID matches its uid (if any)
      // 2. newest created
      users.sort((a, b) => {
        if (a.id === a.uid && b.id !== b.uid) return -1;
        if (a.id !== a.uid && b.id === b.uid) return 1;
        return 0; // fallback
      });
      
      const keep = users[0];
      const duplicates = users.slice(1);
      
      console.log(`Keeping: ${keep.id}`);
      
      for (const dup of duplicates) {
        console.log(`Deleting duplicate: ${dup.id}`);
        await db.collection('members').doc(dup.id).delete();
        deletedCount++;
      }
    }
  }
  console.log(`Cleanup complete. Deleted ${deletedCount} duplicates.`);
}
cleanupDuplicates();

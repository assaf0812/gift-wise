const assert = require('node:assert/strict');
const { initializeApp, deleteApp } = require('firebase/app');
const { getAuth, connectAuthEmulator, createUserWithEmailAndPassword, signInWithEmailAndPassword } = require('firebase/auth');
const {
  initializeFirestore, connectFirestoreEmulator, doc, collection, getDoc, getDocs,
  query, where, setDoc, updateDoc, writeBatch
} = require('firebase/firestore/lite');

assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8185', 'Run through npm run test:roles');
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9199', 'Never use development Auth');

const apps = [];
let checks = 0;
const verify = (condition, message) => {
  assert.ok(condition, message);
  checks++;
};
const denied = async operation => {
  await assert.rejects(operation, error => error.code === 'permission-denied');
  checks++;
};

async function account(name) {
  const app = initializeApp({ projectId: 'demo-giftwise-roles', apiKey: 'demo-key' }, name);
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });
  const db = initializeFirestore(app, {});
  connectFirestoreEmulator(db, '127.0.0.1', 8185);
  const email = `${name}@example.com`;
  const { user } = await createUserWithEmailAndPassword(auth, email, 'original-password');
  return { auth, db, uid: user.uid, email };
}

const profile = (account, role, orgId) => ({
  email: account.email, displayName: account.email, role, orgId, createdAt: 1
});

async function archive(db, uid) {
  const source = doc(db, 'users', uid);
  const snapshot = await getDoc(source);
  const batch = writeBatch(db);
  batch.set(doc(db, 'removedUsers', uid), snapshot.data());
  batch.delete(source);
  await batch.commit();
  return snapshot.data();
}

async function restore(db, uid, data) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid), data);
  batch.delete(doc(db, 'removedUsers', uid));
  await batch.commit();
}

async function main() {
  const system = await account('system-manager');
  const setup = writeBatch(system.db);
  setup.set(doc(system.db, 'config', 'app'), { ownerUid: system.uid, createdAt: 1 });
  setup.set(doc(system.db, 'users', system.uid), profile(system, 'manager', null));
  await setup.commit();
  for (const id of ['a', 'b']) {
    await setDoc(doc(system.db, 'organizations', id), { name: id, createdAt: 1 });
    await setDoc(doc(system.db, 'gifts', id), { title: id, orgIds: [id] });
  }
  const managerA = await account('manager-a');
  const managerB = await account('manager-b');
  const userA = await account('user-a');
  const userB = await account('user-b');
  for (const [user, role, orgId] of [
    [managerA, 'org-manager', 'a'], [managerB, 'org-manager', 'b'],
    [userA, 'user', 'a'], [userB, 'user', 'b']
  ]) {
    await setDoc(doc(system.db, 'users', user.uid), profile(user, role, orgId));
  }
  verify((await getDocs(collection(system.db, 'users'))).size === 5, 'System manager lists all roles and organizations');
  await updateDoc(doc(system.db, 'users', userB.uid), { orgId: 'a', role: 'org-manager' });
  verify((await getDoc(doc(system.db, 'users', userB.uid))).data().orgId === 'a', 'System manager reassigns and promotes');
  await updateDoc(doc(system.db, 'users', userB.uid), { orgId: 'b', role: 'user' });

  verify((await getDoc(doc(managerA.db, 'organizations', 'a'))).exists(), 'Own branding is readable');
  verify((await getDoc(doc(managerA.db, 'gifts', 'a'))).exists(), 'Own gifts are readable');
  await denied(() => getDoc(doc(managerA.db, 'organizations', 'b')));
  await denied(() => getDoc(doc(managerA.db, 'gifts', 'b')));
  await denied(() => setDoc(doc(managerA.db, 'gifts', 'new'), { orgIds: ['a'] }));
  await denied(() => updateDoc(doc(managerA.db, 'organizations', 'a'), { name: 'changed' }));
  const ownUsers = await getDocs(query(collection(managerA.db, 'users'), where('orgId', '==', 'a')));
  verify(ownUsers.size === 2, 'Organization manager lists only their organization');
  await denied(() => getDocs(collection(managerA.db, 'users')));
  await denied(() => getDoc(doc(managerA.db, 'users', userB.uid)));
  await denied(() => updateDoc(doc(managerA.db, 'users', userB.uid), { displayName: 'changed' }));
  await denied(() => updateDoc(doc(managerA.db, 'users', userA.uid), { orgId: 'b' }));
  await denied(() => updateDoc(doc(managerA.db, 'users', managerA.uid), { role: 'manager', orgId: null }));
  await denied(() => updateDoc(doc(managerA.db, 'users', userA.uid), { role: 'manager', orgId: null }));
  await denied(() => updateDoc(doc(managerA.db, 'users', userA.uid), { email: 'other@example.com' }));

  const peer = await account('peer-manager-a');
  await setDoc(doc(managerA.db, 'users', peer.uid), profile(peer, 'org-manager', 'a'));
  verify((await getDoc(doc(peer.db, 'users', userA.uid))).exists(), 'Created organization manager can manage the same organization');
  const member = await account('new-member-a');
  await setDoc(doc(managerA.db, 'users', member.uid), profile(member, 'user', 'a'));
  verify((await getDoc(doc(member.db, 'organizations', 'a'))).exists(), 'Created member has access to own organization');
  const forbidden = await account('forbidden');
  await denied(() => setDoc(doc(managerA.db, 'users', forbidden.uid), profile(forbidden, 'manager', null)));
  await denied(() => setDoc(doc(managerA.db, 'users', forbidden.uid), profile(forbidden, 'user', 'b')));
  await denied(() => setDoc(doc(userA.db, 'users', forbidden.uid), profile(forbidden, 'org-manager', 'a')));
  await denied(() => getDocs(query(collection(userA.db, 'users'), where('orgId', '==', 'a'))));
  await denied(() => updateDoc(doc(userA.db, 'users', userA.uid), { role: 'org-manager' }));
  await denied(() => archive(managerA.db, managerA.uid));
  await updateDoc(doc(managerA.db, 'users', member.uid), { role: 'org-manager' });
  verify((await getDoc(doc(managerA.db, 'users', member.uid))).data().role === 'org-manager', 'Organization manager promotes own members');

  const archived = await archive(managerA.db, member.uid);
  verify(!(await getDoc(doc(system.db, 'users', member.uid))).exists(), 'Revocation removes the access-granting profile');
  await denied(() => getDoc(doc(member.db, 'gifts', 'a')));
  verify((await getDocs(query(collection(managerA.db, 'removedUsers'), where('orgId', '==', 'a')))).size === 1,
    'Organization manager can list their archived members');
  await denied(() => getDocs(collection(managerA.db, 'removedUsers')));
  await restore(managerA.db, member.uid, archived);
  verify(!(await getDoc(doc(system.db, 'removedUsers', member.uid))).exists(), 'Restoration clears the archive');
  await signInWithEmailAndPassword(member.auth, member.email, 'original-password');
  verify((await getDoc(doc(member.db, 'gifts', 'a'))).exists(), 'Restoration preserves UID, original password and tenant access');

  const foreignArchive = await archive(managerB.db, userB.uid);
  await denied(() => getDoc(doc(managerA.db, 'removedUsers', userB.uid)));
  await denied(() => setDoc(doc(managerA.db, 'users', userB.uid), { ...foreignArchive, orgId: 'a' }));
  await denied(() => restore(managerA.db, userB.uid, { ...foreignArchive, orgId: 'a' }));
  await restore(system.db, userB.uid, foreignArchive);
  verify((await getDoc(doc(userB.db, 'gifts', 'b'))).exists(), 'System manager restores members of other organizations');
  console.log(`PASS: ${checks} role, tenant-isolation and restoration checks`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  await Promise.all(apps.map(app => deleteApp(app)));
});

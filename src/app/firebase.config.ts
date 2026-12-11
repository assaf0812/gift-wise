// Firebase web app configuration
// Connected to: giftwise-9a749 (production Firebase project)
export const firebaseConfig = {
  apiKey: 'AIzaSyAz-mTkfnsJs8nhkQgFJ_dRgxfh_QWr9bg',
  authDomain: 'giftwise-9a749.firebaseapp.com',
  projectId: 'giftwise-9a749',
  storageBucket: 'giftwise-9a749.firebasestorage.app',
  messagingSenderId: '1021632732930',
  appId: '1:1021632732930:web:a00ba2d40657c14dd9ac1b',
  measurementId: 'G-7KS9G31CQG'
};

export const useEmulators = firebaseConfig.projectId.startsWith('demo-');

// Automated tests open the app with ?e2e=1 and use a second set of emulators (firebase.e2e.json),
// so they can never touch the local database you are working with.
const isE2eRun = useEmulators && typeof location !== 'undefined' && new URLSearchParams(location.search).has('e2e');

// Must match the ports in firebase.json (and firebase.e2e.json for test runs)
export const emulatorPorts = isE2eRun ? { auth: 9199, firestore: 8185 } : { auth: 9099, firestore: 8085 };

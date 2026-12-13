import { Injectable, computed, signal } from '@angular/core';
import { FirebaseApp, deleteApp, initializeApp } from 'firebase/app';
import {
  Auth,
  User,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  inMemoryPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut
} from 'firebase/auth';
import {
  Firestore,
  arrayRemove,
  arrayUnion,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  initializeFirestore,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore/lite';

import { emulatorPorts, firebaseConfig, useEmulators } from './firebase.config';
import { AppUser, Gift, Organization, UserRole, normalizeGift, normalizeOrganization, normalizeUser } from './models';

export type SessionStatus = 'loading' | 'needs-setup' | 'signed-out' | 'unassigned' | 'ready' | 'unavailable';

export interface NewUserInput {
  displayName: string;
  email: string;
  password: string;
  role: UserRole;
  orgId: string | null;
  userId?: string;
  birthday?: string;
  amount?: number;
}

const EMULATOR_HOST = '127.0.0.1';

const sortGifts = (gifts: Gift[]): Gift[] => [...gifts].sort((a, b) => b.createdAt - a.createdAt);
const sortByName = <T>(items: T[], name: (item: T) => string): T[] =>
  [...items].sort((a, b) => name(a).localeCompare(name(b), 'he'));

function chunks<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
}

const errorCode = (error: unknown): string =>
  typeof error === 'object' && error !== null && 'code' in error ? String((error as { code: unknown }).code) : '';

/** User-facing (Hebrew) text for Firebase and app errors. */
export function describeError(error: unknown): string {
  const code = errorCode(error) || (error instanceof Error ? error.message : '');
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-login-credentials':
      return 'אימייל או סיסמה שגויים.';
    case 'auth/invalid-email':
      return 'כתובת האימייל אינה תקינה.';
    case 'auth/missing-password':
      return 'יש להזין סיסמה.';
    case 'auth/weak-password':
      return 'הסיסמה חלשה מדי – נדרשים לפחות 6 תווים.';
    case 'auth/email-already-in-use':
      return 'כתובת האימייל כבר רשומה במערכת.';
    case 'existing-account-password-required':
      return 'חשבון הכניסה כבר קיים. לשחזור הגישה הזינו את הסיסמה הקיימת, או אפסו אותה ונסו שוב. הסרת גישה אינה מוחקת את הסיסמה.';
    case 'auth/too-many-requests':
      return 'יותר מדי ניסיונות. נסו שוב בעוד מספר דקות.';
    case 'auth/network-request-failed':
    case 'unavailable':
      return 'אין חיבור לשרת. בדקו את החיבור ונסו שוב.';
    case 'permission-denied':
      return 'אין לכם הרשאה לבצע פעולה זו.';
    case 'organization-has-users':
      return 'לא ניתן למחוק ארגון שמשויכים אליו משתמשים. שייכו אותם לארגון אחר תחילה.';
    case 'cannot-remove-self':
      return 'לא ניתן להסיר את המשתמש שאיתו אתם מחוברים.';
    case 'user-profile-not-found':
      return 'המשתמש אינו קיים ברשימת המשתמשים. רעננו את הדף ונסו שוב.';
    default:
      return 'הפעולה נכשלה. נסו שוב.';
  }
}

@Injectable({ providedIn: 'root' })
export class DataService {
  private readonly app: FirebaseApp = initializeApp(firebaseConfig);
  private readonly auth: Auth = getAuth(this.app);
  private readonly db: Firestore = initializeFirestore(this.app, { ignoreUndefinedProperties: true });
  private sessionRun = 0;
  private settingUp = false;

  readonly usingEmulators = useEmulators;
  readonly status = signal<SessionStatus>('loading');
  readonly signedInEmail = signal<string>('');
  readonly profile = signal<AppUser | null>(null);
  /** The signed-in user's own organization (null for system managers). */
  readonly organization = signal<Organization | null>(null);
  /** Only system managers get the whole catalog. */
  readonly gifts = signal<Gift[]>([]);
  /** Management lists, scoped to the organization for organization managers. */
  readonly organizations = signal<Organization[]>([]);
  readonly users = signal<AppUser[]>([]);
  readonly removedUsers = signal<AppUser[]>([]);
  readonly categories = signal<string[]>([]);
  readonly isManager = computed(() => this.profile()?.role === 'manager');
  readonly canManageUsers = computed(() => this.isManager() || this.profile()?.role === 'org-manager');
  readonly canManageGifts = computed(() => this.isManager() || this.profile()?.role === 'org-manager');

  // Super org-manager (Shufersal) has elevated permissions like system manager but as org-manager
  readonly isSuperOrgManager = computed(() => {
    const profile = this.profile();
    const org = this.organization();
    return profile?.role === 'org-manager' && org?.name === 'שופרסל';
  });

  readonly canManageOrganizations = computed(() => this.isManager() || this.isSuperOrgManager());
  readonly canManageAllUsers = computed(() => this.isManager() || this.isSuperOrgManager());

  constructor() {
    if (useEmulators) {
      connectAuthEmulator(this.auth, `http://${EMULATOR_HOST}:${emulatorPorts.auth}`, { disableWarnings: true });
      connectFirestoreEmulator(this.db, EMULATOR_HOST, emulatorPorts.firestore);
    }
    onAuthStateChanged(this.auth, user => {
      if (!this.settingUp) void this.loadSession(user);
    });
  }

  // ---------------------------------------------------------------------------
  // Session
  // ---------------------------------------------------------------------------
  async signIn(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(this.auth, email.trim(), password);
  }

  async signOutUser(): Promise<void> {
    await signOut(this.auth);
  }

  async sendPasswordReset(email: string): Promise<void> {
    await sendPasswordResetEmail(this.auth, email.trim());
  }

  retry(): void {
    void this.loadSession(this.auth.currentUser);
  }

  /** First run only: the security rules let exactly one account claim the manager role, while config/app does not exist. */
  async setupFirstManager(displayName: string, email: string, password: string, seedGifts: Gift[]): Promise<void> {
    this.settingUp = true;
    try {
      const user = await this.createOrSignIn(this.auth, email.trim(), password);
      const now = Date.now();
      const batch = writeBatch(this.db);
      batch.set(doc(this.db, 'config', 'app'), { ownerUid: user.uid, createdAt: now });
      batch.set(doc(this.db, 'users', user.uid), {
        email: email.trim(),
        displayName: displayName.trim(),
        role: 'manager',
        orgId: null,
        createdAt: now
      });
      await batch.commit();
      try {
        await this.writeGifts(seedGifts);
      } catch (error) {
        // Not fatal: the manager can restore the default catalog from the admin panel
        console.error('Seeding the catalog failed', error);
      }
    } catch (error) {
      await signOut(this.auth).catch(() => undefined);
      throw error;
    } finally {
      this.settingUp = false;
      await this.loadSession(this.auth.currentUser);
    }
  }

  private async loadSession(user: User | null): Promise<void> {
    const run = ++this.sessionRun;
    const isCurrent = () => run === this.sessionRun;
    this.status.set('loading');
    this.profile.set(null);
    this.organization.set(null);
    this.gifts.set([]);
    this.organizations.set([]);
    this.users.set([]);
    this.removedUsers.set([]);
    this.signedInEmail.set(user?.email ?? '');

    try {
      if (!user) {
        const configured = (await getDoc(doc(this.db, 'config', 'app'))).exists();
        if (isCurrent()) this.status.set(configured ? 'signed-out' : 'needs-setup');
        return;
      }

      const profileDoc = await getDoc(doc(this.db, 'users', user.uid));
      if (!isCurrent()) return;
      if (!profileDoc.exists()) {
        // Signed in, but this database has no manager yet (e.g. a new or reset database):
        // offer first-run setup instead of leaving the account stuck as "unassigned"
        const configured = (await getDoc(doc(this.db, 'config', 'app'))).exists();
        if (isCurrent()) this.status.set(configured ? 'unassigned' : 'needs-setup');
        return;
      }
      const profile = normalizeUser(user.uid, profileDoc.data());

      if (profile.role === 'manager') {
        const [gifts, organizations, users, removedUsers, categoriesDoc] = await Promise.all([
          getDocs(collection(this.db, 'gifts')),
          getDocs(collection(this.db, 'organizations')),
          getDocs(collection(this.db, 'users')),
          getDocs(collection(this.db, 'removedUsers')),
          getDoc(doc(this.db, 'config', 'categories'))
        ]);
        if (!isCurrent()) return;
        this.gifts.set(sortGifts(gifts.docs.map(d => normalizeGift({ ...d.data(), id: d.id }))));
        this.organizations.set(sortByName(organizations.docs.map(d => normalizeOrganization(d.id, d.data())), o => o.name));
        this.users.set(sortByName(users.docs.map(d => normalizeUser(d.id, d.data())), u => u.displayName || u.email));
        this.removedUsers.set(removedUsers.docs.map(d => normalizeUser(d.id, d.data())));
        const categoriesData = categoriesDoc.exists() ? categoriesDoc.data() : null;
        this.categories.set(Array.isArray(categoriesData?.['categories']) ? categoriesData['categories'] : ['תווי קנייה', 'טכנולוגיה', 'קולינריה', 'חוויות', 'לבית ולמשרד', 'לייף סטייל']);
      } else {
        if (!profile.orgId) {
          this.status.set('unassigned');
          return;
        }
        const [organization, gifts] = await Promise.all([
          getDoc(doc(this.db, 'organizations', profile.orgId)),
          getDocs(query(collection(this.db, 'gifts'), where('orgIds', 'array-contains', profile.orgId)))
        ]);
        if (!isCurrent()) return;
        if (!organization.exists()) {
          this.status.set('unassigned');
          return;
        }
        const orgData = normalizeOrganization(organization.id, organization.data());
        this.organization.set(orgData);
        this.gifts.set(sortGifts(gifts.docs.map(d => normalizeGift({ ...d.data(), id: d.id }))));

        if (profile.role === 'org-manager') {
          // Check if this is the super org-manager (Shufersal)
          const isSuperOrgManager = orgData.name === 'שופרסל';

          if (isSuperOrgManager) {
            // Super org-manager gets access to all organizations and users
            const [organizations, users, removedUsers, categoriesDoc] = await Promise.all([
              getDocs(collection(this.db, 'organizations')),
              getDocs(collection(this.db, 'users')),
              getDocs(collection(this.db, 'removedUsers')),
              getDoc(doc(this.db, 'config', 'categories'))
            ]);
            if (!isCurrent()) return;
            this.organizations.set(sortByName(organizations.docs.map(d => normalizeOrganization(d.id, d.data())), o => o.name));
            this.users.set(sortByName(users.docs.map(d => normalizeUser(d.id, d.data())), u => u.displayName || u.email));
            this.removedUsers.set(removedUsers.docs.map(d => normalizeUser(d.id, d.data())));
            const categoriesData = categoriesDoc.exists() ? categoriesDoc.data() : null;
            this.categories.set(Array.isArray(categoriesData?.['categories']) ? categoriesData['categories'] : ['תווי קנייה', 'טכנולוגיה', 'קולינריה', 'חוויות', 'לבית ולמשרד', 'לייף סטייל']);
          } else {
            // Regular org-manager only gets their own organization's users
            const [users, removedUsers, categoriesDoc] = await Promise.all([
              getDocs(query(collection(this.db, 'users'), where('orgId', '==', profile.orgId))),
              getDocs(query(collection(this.db, 'removedUsers'), where('orgId', '==', profile.orgId))),
              getDoc(doc(this.db, 'config', 'categories'))
            ]);
            if (!isCurrent()) return;
            this.organizations.set([orgData]);
            this.users.set(sortByName(users.docs.map(d => normalizeUser(d.id, d.data())), u => u.displayName || u.email));
            this.removedUsers.set(removedUsers.docs.map(d => normalizeUser(d.id, d.data())));
            const categoriesData = categoriesDoc.exists() ? categoriesDoc.data() : null;
            this.categories.set(Array.isArray(categoriesData?.['categories']) ? categoriesData['categories'] : ['תווי קנייה', 'טכנולוגיה', 'קולינריה', 'חוויות', 'לבית ולמשרד', 'לייף סטייל']);
          }
        }
      }

      this.profile.set(profile);
      this.status.set('ready');
    } catch (error) {
      console.error('Loading the session failed', error);
      if (isCurrent()) this.status.set('unavailable');
    }
  }

  // ---------------------------------------------------------------------------
  // Gifts (manager)
  // ---------------------------------------------------------------------------
  async saveGift(gift: Gift): Promise<void> {
    await setDoc(doc(this.db, 'gifts', gift.id), { ...gift });
    this.gifts.update(list => sortGifts([gift, ...list.filter(g => g.id !== gift.id)]));
  }

  async updateGift(id: string, updates: Partial<Gift>): Promise<void> {
    const existing = this.gifts().find(g => g.id === id);
    if (!existing) throw new Error(`Gift ${id} not found`);

    const updated = { ...existing, ...updates };
    await setDoc(doc(this.db, 'gifts', id), { ...updated });
    this.gifts.update(list => sortGifts([updated, ...list.filter(g => g.id !== id)]));
  }

  async addGifts(gifts: Gift[]): Promise<void> {
    await this.writeGifts(gifts);
    const ids = new Set(gifts.map(g => g.id));
    this.gifts.update(list => sortGifts([...gifts, ...list.filter(g => !ids.has(g.id))]));
  }

  async deleteGift(id: string): Promise<void> {
    await deleteDoc(doc(this.db, 'gifts', id));
    this.gifts.update(list => list.filter(g => g.id !== id));
  }

  async suspendGift(id: string, suspended: boolean): Promise<void> {
    await updateDoc(doc(this.db, 'gifts', id), { suspended });
    this.gifts.update(list => list.map(g => g.id === id ? { ...g, suspended } : g));
  }

  async updateGiftOrder(gifts: Gift[]): Promise<void> {
    const batch = writeBatch(this.db);
    gifts.forEach((gift, index) => {
      batch.update(doc(this.db, 'gifts', gift.id), { order: index });
    });
    await batch.commit();
    this.gifts.set(gifts.map((g, i) => ({ ...g, order: i })));
  }

  async replaceCatalog(gifts: Gift[]): Promise<void> {
    for (const chunk of chunks(this.gifts(), 400)) {
      const batch = writeBatch(this.db);
      chunk.forEach(g => batch.delete(doc(this.db, 'gifts', g.id)));
      await batch.commit();
    }
    this.gifts.set([]);
    await this.writeGifts(gifts);
    this.gifts.set(sortGifts(gifts));
  }

  // Small batches: a gift document can carry an embedded image, and a request is limited to 10 MiB
  private async writeGifts(gifts: Gift[]): Promise<void> {
    for (const chunk of chunks(gifts, 20)) {
      const batch = writeBatch(this.db);
      chunk.forEach(g => batch.set(doc(this.db, 'gifts', g.id), { ...g }));
      await batch.commit();
    }
  }

  // ---------------------------------------------------------------------------
  // Categories (manager and org-manager)
  // ---------------------------------------------------------------------------
  async addCategory(category: string): Promise<void> {
    const trimmed = category.trim();
    if (!trimmed || this.categories().includes(trimmed)) return;
    const updated = [...this.categories(), trimmed];
    await setDoc(doc(this.db, 'config', 'categories'), { categories: updated });
    this.categories.set(updated);
  }

  async updateCategory(oldName: string, newName: string): Promise<void> {
    const trimmed = newName.trim();
    if (!trimmed || oldName === trimmed) return;
    const updated = this.categories().map(c => c === oldName ? trimmed : c);
    await setDoc(doc(this.db, 'config', 'categories'), { categories: updated });
    this.categories.set(updated);
  }

  async deleteCategory(category: string): Promise<void> {
    const updated = this.categories().filter(c => c !== category);
    await setDoc(doc(this.db, 'config', 'categories'), { categories: updated });
    this.categories.set(updated);
  }

  async reorderCategories(categories: string[]): Promise<void> {
    await setDoc(doc(this.db, 'config', 'categories'), { categories });
    this.categories.set(categories);
  }

  // ---------------------------------------------------------------------------
  // Organizations (manager)
  // ---------------------------------------------------------------------------
  /** Saves the organization and makes exactly `giftIds` visible to it. */
  async saveOrganization(input: { id?: string; name: string; logoUrl?: string }, giftIds: string[]): Promise<Organization> {
    const existing = this.organizations().find(o => o.id === input.id);
    const organization: Organization = {
      id: input.id ?? doc(collection(this.db, 'organizations')).id,
      name: input.name.trim(),
      logoUrl: input.logoUrl,
      createdAt: existing?.createdAt ?? Date.now()
    };
    await setDoc(doc(this.db, 'organizations', organization.id), {
      name: organization.name,
      logoUrl: organization.logoUrl,
      createdAt: organization.createdAt
    });
    this.organizations.update(list => sortByName([organization, ...list.filter(o => o.id !== organization.id)], o => o.name));

    const selected = new Set(giftIds);
    await this.setGiftVisibility(
      organization.id,
      this.gifts().filter(g => g.orgIds.includes(organization.id) !== selected.has(g.id)),
      gift => selected.has(gift.id)
    );
    return organization;
  }

  async deleteOrganization(id: string): Promise<void> {
    if (this.users().some(u => u.orgId === id)) throw new Error('organization-has-users');
    await this.setGiftVisibility(id, this.gifts().filter(g => g.orgIds.includes(id)), () => false);
    await deleteDoc(doc(this.db, 'organizations', id));
    this.organizations.update(list => list.filter(o => o.id !== id));
  }

  private async setGiftVisibility(orgId: string, gifts: Gift[], visible: (gift: Gift) => boolean): Promise<void> {
    for (const chunk of chunks(gifts, 400)) {
      const batch = writeBatch(this.db);
      chunk.forEach(g =>
        batch.update(doc(this.db, 'gifts', g.id), { orgIds: visible(g) ? arrayUnion(orgId) : arrayRemove(orgId) })
      );
      await batch.commit();
    }
    const changed = new Set(gifts.map(g => g.id));
    this.gifts.update(list =>
      list.map(g => {
        if (!changed.has(g.id)) return g;
        const others = g.orgIds.filter(existingId => existingId !== orgId);
        return { ...g, orgIds: visible(g) ? [...others, orgId] : others };
      })
    );
  }

  // ---------------------------------------------------------------------------
  // Users (manager)
  // ---------------------------------------------------------------------------
  private assertCanManageUser(user: Pick<AppUser, 'role' | 'orgId'>): void {
    const profile = this.profile();
    if (profile?.role === 'manager') return;
    if (profile?.role === 'org-manager' && profile.orgId && user.orgId === profile.orgId && user.role !== 'manager') return;
    throw new Error('permission-denied');
  }

  async createUser(input: NewUserInput): Promise<AppUser> {
    this.assertCanManageUser(input);
    if (input.role !== 'manager' && (!input.orgId || !this.organizations().some(org => org.id === input.orgId))) {
      throw new Error('permission-denied');
    }
    const email = input.email.trim();
    const removed = this.removedUsers().find(u => u.email.toLowerCase() === email.toLowerCase());
    const uid = removed?.uid ?? await this.createAccount(email, input.password);
    const user: AppUser = {
      uid,
      email,
      displayName: input.displayName.trim(),
      role: input.role,
      orgId: input.role === 'manager' ? null : input.orgId,
      createdAt: removed?.createdAt ?? Date.now(),
      userId: input.userId,
      birthday: input.birthday,
      amount: input.amount
    };
    const batch = writeBatch(this.db);
    batch.set(doc(this.db, 'users', uid), {
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      orgId: user.orgId,
      createdAt: user.createdAt
    });
    if (removed) batch.delete(doc(this.db, 'removedUsers', uid));
    await batch.commit();
    this.removedUsers.update(list => list.filter(u => u.uid !== uid));
    this.users.update(list => sortByName([...list.filter(u => u.uid !== uid), user], u => u.displayName || u.email));
    return user;
  }

  async updateUser(uid: string, changes: Partial<Pick<AppUser, 'displayName' | 'role' | 'orgId' | 'userId' | 'birthday' | 'amount'>>): Promise<void> {
    const user = this.users().find(user => user.uid === uid);
    if (!user) throw new Error('user-profile-not-found');
    this.assertCanManageUser(user);
    this.assertCanManageUser({ ...user, ...changes });
    if (uid === this.profile()?.uid && (changes.role !== undefined || changes.orgId !== undefined)) {
      throw new Error('permission-denied');
    }
    await updateDoc(doc(this.db, 'users', uid), changes);
    this.users.update(list => list.map(u => (u.uid === uid ? { ...u, ...changes } : u)));
  }

  /** Archives the profile so a manager can restore access without changing the sign-in account. */
  async removeUser(uid: string): Promise<void> {
    if (uid === this.profile()?.uid) throw new Error('cannot-remove-self');
    const snapshot = await getDoc(doc(this.db, 'users', uid));
    if (!snapshot.exists()) throw new Error('user-profile-not-found');
    const user = normalizeUser(uid, snapshot.data());
    this.assertCanManageUser(user);
    const batch = writeBatch(this.db);
    batch.set(doc(this.db, 'removedUsers', uid), snapshot.data());
    batch.delete(doc(this.db, 'users', uid));
    await batch.commit();
    this.users.update(list => list.filter(u => u.uid !== uid));
    this.removedUsers.update(list => [...list.filter(u => u.uid !== uid), user]);
  }

  // A separate app instance, so creating an account does not replace the manager's own session
  private async createAccount(email: string, password: string): Promise<string> {
    const secondary = initializeApp(firebaseConfig, `account-creator-${Date.now()}`);
    try {
      const auth = initializeAuth(secondary, { persistence: inMemoryPersistence });
      if (useEmulators) {
        connectAuthEmulator(auth, `http://${EMULATOR_HOST}:${emulatorPorts.auth}`, { disableWarnings: true });
      }
      const user = await this.createOrSignIn(auth, email, password);
      await signOut(auth);
      return user.uid;
    } finally {
      await deleteApp(secondary);
    }
  }

  // Reuses an existing sign-in account when the same password is given (e.g. re-adding a removed user)
  private async createOrSignIn(auth: Auth, email: string, password: string): Promise<User> {
    try {
      return (await createUserWithEmailAndPassword(auth, email, password)).user;
    } catch (error) {
      if (errorCode(error) !== 'auth/email-already-in-use') throw error;
      try {
        return (await signInWithEmailAndPassword(auth, email, password)).user;
      } catch (signInError) {
        if (['auth/invalid-credential', 'auth/wrong-password', 'auth/invalid-login-credentials', 'auth/user-not-found'].includes(errorCode(signInError))) {
          throw new Error('existing-account-password-required');
        }
        throw signInError;
      }
    }
  }
}

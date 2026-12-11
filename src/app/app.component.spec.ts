import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { App } from './app.component';
import { DEFAULT_GIFTS } from './catalog-defaults';
import { DataService, NewUserInput, SessionStatus } from './data.service';
import { LoginComponent } from './login.component';
import { AppUser, Gift, Organization, normalizeGift, normalizeUser, parseCategories } from './models';
import { OrgAdminComponent } from './org-admin.component';

type PublicApi<T> = { [K in keyof T]: T[K] };

const MANAGER: AppUser = { uid: 'm1', email: 'manager@example.com', displayName: 'מנהלת', role: 'manager', orgId: null, createdAt: 1 };
const ACME: Organization = { id: 'acme', name: 'אקמה בע"מ', logoUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', createdAt: 1 };

/** In-memory stand-in for the Firebase-backed DataService. */
class FakeDataService implements PublicApi<DataService> {
  readonly usingEmulators = true;
  readonly status = signal<SessionStatus>('ready');
  readonly signedInEmail = signal(MANAGER.email);
  readonly profile = signal<AppUser | null>(MANAGER);
  readonly organization = signal<Organization | null>(null);
  readonly gifts = signal<Gift[]>(DEFAULT_GIFTS);
  readonly organizations = signal<Organization[]>([]);
  readonly users = signal<AppUser[]>([MANAGER]);
  readonly removedUsers = signal<AppUser[]>([]);
  readonly isManager = computed(() => this.profile()?.role === 'manager');
  readonly canManageUsers = computed(() => this.isManager() || this.profile()?.role === 'org-manager');

  async signIn(): Promise<void> {}
  async signOutUser(): Promise<void> {
    this.status.set('signed-out');
  }
  async sendPasswordReset(_email: string): Promise<void> {}
  retry(): void {}
  async setupFirstManager(): Promise<void> {}
  async saveGift(gift: Gift): Promise<void> {
    this.gifts.update(list => [gift, ...list.filter(g => g.id !== gift.id)]);
  }
  async addGifts(gifts: Gift[]): Promise<void> {
    this.gifts.update(list => [...gifts, ...list]);
  }
  async deleteGift(id: string): Promise<void> {
    this.gifts.update(list => list.filter(g => g.id !== id));
  }
  async replaceCatalog(gifts: Gift[]): Promise<void> {
    this.gifts.set(gifts);
  }
  async saveOrganization(input: { id?: string; name: string; logoUrl?: string }): Promise<Organization> {
    return { id: input.id ?? 'new-org', name: input.name, logoUrl: input.logoUrl, createdAt: 1 };
  }
  async deleteOrganization(): Promise<void> {}
  async createUser(input: NewUserInput): Promise<AppUser> {
    return { uid: 'new-user', email: input.email, displayName: input.displayName, role: input.role, orgId: input.orgId, createdAt: 1 };
  }
  async updateUser(_uid: string, _changes: Partial<Pick<AppUser, 'displayName' | 'role' | 'orgId'>>): Promise<void> {}
  async removeUser(): Promise<void> {}
}

describe('AppComponent', () => {
  let data: FakeDataService;
  let savedTheme: string | null;

  beforeEach(async () => {
    savedTheme = localStorage.getItem('theme');
    localStorage.removeItem('theme');
    await TestBed.configureTestingModule({
      declarations: [App, LoginComponent, OrgAdminComponent],
      providers: [{ provide: DataService, useClass: FakeDataService }]
    }).compileComponents();
    data = TestBed.inject(DataService) as unknown as FakeDataService;
  });

  afterEach(() => {
    if (savedTheme === null) localStorage.removeItem('theme');
    else localStorage.setItem('theme', savedTheme);
  });

  const render = () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    return { fixture, app: fixture.componentInstance, element: fixture.nativeElement as HTMLElement };
  };

  it('should render the GIFTWISE brand and catalog for a manager', () => {
    const { element } = render();
    expect(element.querySelector('header')?.textContent).toContain('GIFTWISE');
    expect(element.querySelectorAll('article.gift-card').length).toBe(DEFAULT_GIFTS.length);
  });

  it('toggles the full palette to red and gold and restores the original green appearance', () => {
    const { fixture, element } = render();
    const toggle = element.querySelector<HTMLButtonElement>('[aria-label="ערכת צבע אדום וזהב"]')!;
    const primary = element.querySelector<HTMLElement>('.bg-theme-600')!;
    const accent = element.querySelector<HTMLElement>('.bg-accent-400')!;
    const surface = element.querySelector<HTMLElement>('.bg-white\\/90')!;
    const glow = element.querySelector<HTMLElement>('.bg-theme-300\\/45')!;
    const visual = element.querySelector<HTMLElement>('article.gift-card [style]')!;
    const original = {
      primary: getComputedStyle(primary).backgroundColor,
      accent: getComputedStyle(accent).backgroundColor,
      surface: getComputedStyle(surface).backgroundColor,
      gradient: getComputedStyle(visual).backgroundImage
    };
    expect(original.primary).toBe('rgb(6, 128, 90)');
    toggle.click();
    fixture.detectChanges();

    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('theme')).toBe('red');
    expect(getComputedStyle(primary).backgroundColor).toBe('rgb(195, 24, 45)');
    expect(getComputedStyle(accent).backgroundColor).toBe('rgb(230, 185, 70)');
    expect(getComputedStyle(surface).backgroundColor).toBe('rgba(255, 252, 249, 0.9)');
    expect(getComputedStyle(glow).backgroundColor).toBe('rgba(253, 164, 175, 0.45)');
    expect(getComputedStyle(visual).backgroundImage).toContain('rgb(195, 24, 45)');
    expect(getComputedStyle(element.querySelector('h1 .bg-clip-text')!).backgroundImage).toContain('rgb(230, 185, 70)');

    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(getComputedStyle(primary).backgroundColor).toBe(original.primary);
    expect(getComputedStyle(accent).backgroundColor).toBe(original.accent);
    expect(getComputedStyle(surface).backgroundColor).toBe(original.surface);
    expect(getComputedStyle(visual).backgroundImage).toBe(original.gradient);
  });

  it('loads the saved red palette on login and applies it to management forms without recoloring photos', () => {
    localStorage.setItem('theme', 'red');
    data.status.set('signed-out');
    const { app, fixture, element } = render();
    expect(element.getAttribute('data-theme')).toBe('red');
    expect(getComputedStyle(element.querySelector('app-login .bg-page')!).backgroundColor).toBe('rgb(255, 247, 244)');
    expect(getComputedStyle(element.querySelector('app-login button[type="submit"]')!).backgroundColor).toBe('rgb(195, 24, 45)');

    data.status.set('ready');
    data.organizations.set([ACME]);
    data.gifts.update(list => [{ ...list[0], imageUrl: ACME.logoUrl }, ...list.slice(1)]);
    app.openAdminPanel('orgs');
    fixture.detectChanges();
    const checkbox = element.querySelector('app-org-admin input[type="checkbox"]')!;
    expect(getComputedStyle(checkbox).accentColor).toBe('rgb(195, 24, 45)');
    expect(getComputedStyle(element.querySelector('app-org-admin button[type="submit"]')!).backgroundColor).toBe('rgb(195, 24, 45)');
    expect(element.querySelector('article.gift-card img')?.getAttribute('src')).toBe(ACME.logoUrl!);
    expect(getComputedStyle(element.querySelector('article.gift-card img')!).filter).toBe('none');
  });

  it('should render an SVG icon inside every gift card', () => {
    const { element } = render();
    const cards = element.querySelectorAll('article.gift-card');
    expect(cards.length).toBeGreaterThan(0);
    expect(element.querySelectorAll('article.gift-card .card-visual-zoom svg').length).toBe(cards.length);
  });

  it('should show a product image as the card background instead of the icon', () => {
    const imageUrl = ACME.logoUrl!;
    data.gifts.update(list => [{ ...list[0], imageUrl }, ...list.slice(1)]);
    const { element } = render();

    const cards = element.querySelectorAll('article.gift-card');
    expect(cards[0].querySelector('img')?.getAttribute('src')).toBe(imageUrl);
    expect(cards[0].querySelector('.card-visual-zoom')).toBeNull();
    expect(cards[1].querySelector('img')).toBeNull();
    expect(cards[1].querySelector('.card-visual-zoom svg')).not.toBeNull();
  });

  it('should downscale an uploaded image and store it on the saved gift', async () => {
    const { app } = render();
    const canvas = document.createElement('canvas');
    canvas.width = 2000;
    canvas.height = 1000;
    canvas.getContext('2d')!.fillRect(0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>(resolve => canvas.toBlob(b => resolve(b!), 'image/png'));
    const file = new File([blob], 'product.png', { type: 'image/png' });

    await app.onGiftImageSelected({ target: { files: [file], value: 'product.png' } } as unknown as Event);

    const uploaded = new Image();
    uploaded.src = app.formImageUrl();
    await uploaded.decode();
    expect(app.formImageUrl()).toMatch(/^data:image\/jpeg;base64,/);
    expect([uploaded.width, uploaded.height]).toEqual([960, 480]);

    app.formTitle.set('מתנה עם תמונה');
    app.formShortDesc.set('תיאור קצר');
    app.formFullDesc.set('תיאור מלא');
    await app.saveSingleGift(new Event('submit'));

    expect(data.gifts()[0].title).toBe('מתנה עם תמונה');
    expect(data.gifts()[0].imageUrl).toBe(uploaded.src);
    expect(app.formImageUrl()).toBe('');
  });

  it('should reject a file that is not an image', async () => {
    const { app } = render();
    const file = new File(['title,price'], 'gifts.csv', { type: 'text/csv' });

    await app.onGiftImageSelected({ target: { files: [file], value: 'gifts.csv' } } as unknown as Event);

    expect(app.formImageUrl()).toBe('');
    expect(app.imageUploadError()).not.toBe('');
  });

  it('should filter by several categories at once and clear with "all"', () => {
    const { app, fixture, element } = render();
    const inEither = (gift: Gift) => gift.categories.some(c => c === 'טכנולוגיה' || c === 'חוויות');
    const techOnly = DEFAULT_GIFTS.filter(g => g.categories.includes('טכנולוגיה')).length;

    app.toggleCategory('טכנולוגיה');
    expect(app.filteredGifts().length).toBe(techOnly);

    app.toggleCategory('חוויות');
    fixture.detectChanges();
    expect(app.filteredGifts().length).toBe(DEFAULT_GIFTS.filter(inEither).length);
    expect(app.filteredGifts().length).toBeGreaterThan(techOnly);
    expect(app.filteredGifts().every(inEither)).toBeTrue();
    expect(element.querySelectorAll('[aria-label="סינון לפי קטגוריות"] button[aria-pressed="true"]').length).toBe(2);

    app.toggleCategory('טכנולוגיה');
    expect(app.filteredGifts().every(g => g.categories.includes('חוויות'))).toBeTrue();

    app.toggleCategory('הכל');
    expect(app.filteredGifts().length).toBe(DEFAULT_GIFTS.length);
  });

  it('should save a gift with several categories and only the chosen organizations', async () => {
    data.organizations.set([ACME, { id: 'globex', name: 'גלובקס', createdAt: 2 }]);
    const { app } = render();
    app.resetGiftForm();
    expect(app.formOrgIds()).toEqual(['acme', 'globex']);

    app.toggleFormCategory('קולינריה');
    app.toggleFormOrganization('globex');
    app.formTitle.set('סדנת בישול');
    app.formShortDesc.set('תיאור קצר');
    app.formFullDesc.set('תיאור מלא');
    await app.saveSingleGift(new Event('submit'));

    expect(data.gifts()[0].categories).toEqual(['טכנולוגיה', 'קולינריה']);
    expect(data.gifts()[0].orgIds).toEqual(['acme']);
  });

  it('should keep at least one category on a gift', () => {
    const { app } = render();
    app.resetGiftForm();
    app.toggleFormCategory('טכנולוגיה');
    expect(app.formCategories()).toEqual(['טכנולוגיה']);
  });

  it('should show the organization logo and name to its users, without admin controls', () => {
    data.profile.set({ uid: 'u1', email: 'dana@acme.example', displayName: 'דנה', role: 'user', orgId: ACME.id, createdAt: 2 });
    data.organization.set(ACME);
    data.gifts.set(DEFAULT_GIFTS.slice(0, 3));
    const { app, element } = render();

    const header = element.querySelector('header')!;
    expect(header.textContent).toContain(ACME.name);
    expect(header.querySelector('img')?.getAttribute('src')).toBe(ACME.logoUrl!);
    expect(element.querySelectorAll('article.gift-card').length).toBe(3);
    expect(app.isAdmin()).toBeFalse();
    expect(element.textContent).not.toContain('פאנל ניהול');
    expect(element.querySelector('article.gift-card button.bottom-3')).toBeNull();
  });

  it('should show only the login screen until the session is ready', () => {
    data.status.set('signed-out');
    data.profile.set(null);
    const { element } = render();

    expect(element.querySelector('app-login form')).not.toBeNull();
    expect(element.querySelector('article.gift-card')).toBeNull();
    expect(element.querySelector('header')).toBeNull();
  });

  it('lets organization managers open only user management, not catalog or organization management', () => {
    data.profile.set({ ...MANAGER, role: 'org-manager', orgId: ACME.id });
    data.organization.set(ACME);
    data.organizations.set([ACME]);
    const { app, fixture, element } = render();

    expect(app.isAdmin()).toBeFalse();
    expect(element.textContent).toContain('פאנל ניהול');
    expect(element.querySelector('article.gift-card button.bottom-3')).toBeNull();
    app.openAdminPanel('single');
    fixture.detectChanges();
    expect(app.adminTab()).toBe('users');
    expect(element.querySelector('app-org-admin')).not.toBeNull();
    expect(element.textContent).not.toContain('טעינה מרוכזת');
    expect(element.textContent).not.toContain('הוספת מתנה בודדת');
    app.setAdminTab('orgs');
    expect(app.adminTab()).toBe('users');
  });

  it('should return to the login screen on logout and clear the previous user\'s wishlist and filters', async () => {
    const { app, fixture, element } = render();
    app.toggleWishlist('anc-headphones');
    app.toggleCategory('חוויות');
    await app.logout();
    fixture.detectChanges();
    expect(element.querySelector('app-login')).not.toBeNull();
    expect(element.querySelector('article.gift-card')).toBeNull();
    expect(app.wishlistIds()).toEqual([]);
    expect(app.selectedCategories()).toEqual([]);
  });
});

describe('user access restoration', () => {
  let data: FakeDataService;

  beforeEach(async () => {
    data = new FakeDataService();
    await TestBed.configureTestingModule({
      declarations: [OrgAdminComponent],
      providers: [{ provide: DataService, useValue: data }]
    }).compileComponents();
  });

  it('restores an archived email without requiring or changing its password', async () => {
    data.organizations.set([ACME]);
    data.removedUsers.set([{ ...MANAGER, uid: 'removed', email: 'removed@example.com', role: 'user', orgId: ACME.id }]);
    const create = spyOn(data, 'createUser').and.callThrough();
    const fixture = TestBed.createComponent(OrgAdminComponent);
    const component = fixture.componentInstance;
    component.tab = 'users';
    component.userEmail.set(' REMOVED@example.com ');
    component.userName.set('Restored user');
    component.userOrgId.set(ACME.id);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('#userPassword')).toBeNull();
    await component.createUser(new Event('submit'));

    expect(create).toHaveBeenCalledOnceWith({
      displayName: 'Restored user', email: 'REMOVED@example.com', password: '', role: 'user', orgId: ACME.id
    });
    expect(component.error()).toBe('');
  });

  it('still requires a password for new accounts and an organization for restored users', async () => {
    const create = spyOn(data, 'createUser').and.callThrough();
    const component = TestBed.createComponent(OrgAdminComponent).componentInstance;
    component.userEmail.set('removed@example.com');
    component.userName.set('Restored user');
    await component.createUser(new Event('submit'));
    expect(create).not.toHaveBeenCalled();
    expect(component.error()).toContain('6');

    data.removedUsers.set([{ ...MANAGER, uid: 'removed', email: 'removed@example.com' }]);
    await component.createUser(new Event('submit'));
    expect(create).not.toHaveBeenCalled();
    expect(component.error()).toContain('ארגון');
  });

  it('requests a password reset for the entered email and explains emulator delivery', async () => {
    const reset = spyOn(data, 'sendPasswordReset').and.resolveTo();
    const component = TestBed.createComponent(OrgAdminComponent).componentInstance;
    const notify = spyOn(component.notify, 'emit');
    component.userEmail.set(' removed@example.com ');
    await component.resetUserPassword();
    expect(reset).toHaveBeenCalledOnceWith('removed@example.com');
    expect(notify).toHaveBeenCalledWith(jasmine.stringContaining('אמולטור'));
  });

  it('limits organization managers to organization roles and pins new users to their own organization', async () => {
    data.profile.set({ ...MANAGER, role: 'org-manager', orgId: ACME.id });
    data.organization.set(ACME);
    data.organizations.set([ACME]);
    const create = spyOn(data, 'createUser').and.callThrough();
    const fixture = TestBed.createComponent(OrgAdminComponent);
    const component = fixture.componentInstance;
    component.tab = 'users';
    component.userName.set('Organization manager');
    component.userEmail.set('org-manager@example.com');
    component.userPassword.set('password123');
    component.userRole.set('org-manager');
    component.userOrgId.set('another-organization');
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('#userRole option[value="manager"]')).toBeNull();
    expect(element.querySelector('#userRole option[value="org-manager"]')).not.toBeNull();
    expect((element.querySelector('#userOrg') as HTMLSelectElement).disabled).toBeTrue();
    await component.createUser(new Event('submit'));
    expect(create).toHaveBeenCalledOnceWith({
      displayName: 'Organization manager', email: 'org-manager@example.com', password: 'password123',
      role: 'org-manager', orgId: ACME.id
    });
  });

  it('lets system managers assign an existing user to an organization manager role and another organization', async () => {
    const user: AppUser = { ...MANAGER, uid: 'user1', role: 'user', orgId: ACME.id };
    const update = spyOn(data, 'updateUser').and.resolveTo();
    const component = TestBed.createComponent(OrgAdminComponent).componentInstance;
    component.editUser(user);
    component.userRole.set('org-manager');
    component.userOrgId.set('another-organization');
    await component.createUser(new Event('submit'));
    expect(update).toHaveBeenCalledOnceWith(user.uid, {
      displayName: user.displayName, role: 'org-manager', orgId: 'another-organization'
    });
    expect(component.editingUserId()).toBeNull();
  });
});

describe('gift model', () => {
  it('preserves existing system managers and recognizes organization managers', () => {
    expect(normalizeUser('m1', { role: 'manager' }).role).toBe('manager');
    expect(normalizeUser('m2', { role: 'org-manager', orgId: ACME.id }).role).toBe('org-manager');
    expect(normalizeUser('u1', { role: 'unknown' }).role).toBe('user');
  });
  it('should read a legacy single category and several separated categories', () => {
    expect(normalizeGift({ id: 'a', title: 'x', category: 'חוויות' }).categories).toEqual(['חוויות']);
    expect(parseCategories('טכנולוגיה | חוויות;טכנולוגיה|לא קיים')).toEqual(['טכנולוגיה', 'חוויות']);
    expect(normalizeGift({ id: 'b', title: 'y' }).categories).toEqual(['לייף סטייל']);
  });
});

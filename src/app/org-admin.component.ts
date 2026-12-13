import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';

import { DataService, describeError } from './data.service';
import { resizeImage } from './image-utils';
import { AppUser, Organization, UserRole } from './models';

@Component({
  selector: 'app-org-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (tab === 'orgs' && data.canManageOrganizations()) {
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">

        <!-- Organization form -->
        <form (submit)="saveOrganization($event)" class="space-y-4" novalidate>
          <h4 class="text-sm font-extrabold text-stone-900">{{ editingOrgId() ? 'עריכת ארגון' : 'ארגון חדש' }}</h4>

          <div>
            <label for="orgName" class="block text-xs font-bold text-stone-700 mb-1">שם החברה / הארגון *</label>
            <input id="orgName" type="text" [value]="orgName()" (input)="orgName.set($any($event.target).value)"
              class="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-theme-500/30" />
          </div>

          <div>
            <span class="block text-xs font-bold text-stone-700 mb-1.5">לוגו הארגון</span>
            <div class="flex items-center gap-3">
              <div class="w-16 h-16 rounded-xl overflow-hidden ring-1 ring-stone-200 bg-stone-50 shrink-0 flex items-center justify-center text-[10px] font-semibold text-stone-400">
                @if (orgLogoUrl()) {
                  <img [src]="orgLogoUrl()" alt="תצוגה מקדימה של הלוגו" class="w-full h-full object-contain" />
                } @else {
                  <span>ללא לוגו</span>
                }
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <label class="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-bold cursor-pointer transition-all focus-within:ring-2 focus-within:ring-amber-500 focus-within:ring-offset-2 shadow-sm">
                  <span>{{ orgLogoUrl() ? 'החלפת לוגו' : 'העלאת לוגו' }}</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" (change)="onLogoSelected($event)" class="sr-only" />
                </label>
                @if (orgLogoUrl()) {
                  <button type="button" (click)="orgLogoUrl.set('')" class="px-3 py-2 rounded-xl border border-stone-200 text-stone-600 text-xs font-semibold hover:bg-stone-50 cursor-pointer">
                    הסרת לוגו
                  </button>
                }
              </div>
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1.5">
              <span class="text-xs font-bold text-stone-700">מתנות שהארגון רואה ({{ orgGiftIds().length }} מתוך {{ data.gifts().length }})</span>
              <span class="flex items-center gap-3 text-xs font-semibold">
                <button type="button" (click)="selectAllGifts()" class="text-theme-700 hover:text-theme-900 cursor-pointer">בחירת הכל</button>
                <button type="button" (click)="orgGiftIds.set([])" class="text-stone-500 hover:text-stone-800 cursor-pointer">ניקוי</button>
              </span>
            </div>
            <div class="max-h-56 overflow-y-auto rounded-xl border border-stone-200 divide-y divide-stone-100">
              @for (gift of data.gifts(); track gift.id) {
                <label class="flex items-center gap-3 px-3.5 py-2 text-sm hover:bg-stone-50 cursor-pointer">
                  <input type="checkbox" [checked]="orgGiftIds().includes(gift.id)" (change)="toggleGift(gift.id)" class="w-4 h-4 accent-theme-600" />
                  <span class="truncate">{{ gift.title }}</span>
                  <span class="mr-auto text-xs text-stone-400 shrink-0">₪{{ gift.price }}</span>
                </label>
              } @empty {
                <p class="px-3.5 py-3 text-xs text-stone-500">אין עדיין מתנות בקטלוג.</p>
              }
            </div>
          </div>

          @if (error()) {
            <p class="text-xs font-semibold text-rose-600" role="alert">{{ error() }}</p>
          }

          <div class="flex items-center justify-end gap-3 pt-1">
            @if (editingOrgId()) {
              <button type="button" (click)="resetOrgForm()" class="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 text-sm font-semibold hover:bg-stone-50 cursor-pointer">
                ביטול עריכה
              </button>
            }
            <button type="submit" [disabled]="busy()" class="px-6 py-2.5 rounded-xl bg-theme-600 hover:bg-theme-700 disabled:opacity-60 text-white text-sm font-bold shadow-md transition-colors cursor-pointer">
              {{ editingOrgId() ? 'שמירת הארגון' : 'הוספת ארגון' }}
            </button>
          </div>
        </form>

        <!-- Organization list -->
        <div>
          <h4 class="text-sm font-extrabold text-stone-900 mb-3">ארגונים קיימים ({{ data.organizations().length }})</h4>
          <div class="space-y-2.5">
            @for (org of data.organizations(); track org.id) {
              <div class="flex items-center gap-3 p-3 rounded-2xl border border-stone-200 bg-white">
                <div class="w-12 h-12 rounded-xl overflow-hidden ring-1 ring-stone-200 bg-stone-50 shrink-0 flex items-center justify-center text-sm font-black text-stone-400">
                  @if (org.logoUrl) {
                    <img [src]="org.logoUrl" alt="" class="w-full h-full object-contain" />
                  } @else {
                    <span>{{ org.name.charAt(0) }}</span>
                  }
                </div>
                <div class="min-w-0 flex-1">
                  <div class="font-bold text-stone-900 truncate">{{ org.name }}</div>
                  <div class="text-xs text-stone-500">{{ userCount()[org.id] || 0 }} משתמשים · {{ giftCount()[org.id] || 0 }} מתנות</div>
                </div>
                <button type="button" (click)="editOrganization(org)" class="px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer">
                  עריכה
                </button>
                <button type="button" (click)="deleteOrganization(org)" [disabled]="busy()"
                  [class]="pendingDeleteId() === org.id
                    ? 'px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer'
                    : 'px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 cursor-pointer'">
                  {{ pendingDeleteId() === org.id ? 'לחצו לאישור' : 'מחיקה' }}
                </button>
              </div>
            } @empty {
              <p class="text-sm text-stone-500 rounded-2xl border border-dashed border-stone-300 p-5 text-center">
                עדיין לא הוגדרו ארגונים. הוסיפו ארגון ראשון כדי לשייך אליו משתמשים.
              </p>
            }
          </div>
        </div>
      </div>
    }

    @if (tab === 'users' && data.canManageUsers()) {
      <div class="space-y-6">

        <!-- New user form -->
        <form (submit)="createUser($event)" class="rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-4" novalidate>
          <h4 class="text-sm font-extrabold text-stone-900">{{ editingUserId() ? 'עריכת משתמש' : 'יצירת משתמש / שחזור גישה' }}</h4>
          <p class="text-xs text-stone-500">הסרת גישה שומרת את חשבון הכניסה והסיסמה. לשחזור, הזינו את האימייל ובחרו מחדש תפקיד וארגון.</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label for="userName" class="block text-xs font-bold text-stone-700 mb-1">שם מלא *</label>
              <input id="userName" type="text" [value]="userName()" (input)="userName.set($any($event.target).value)"
                class="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-theme-500/30" />
            </div>
            <div>
              <label for="userEmail" class="block text-xs font-bold text-stone-700 mb-1">אימייל *</label>
              <input id="userEmail" type="email" dir="ltr" autocomplete="off" [disabled]="!!editingUserId()" [value]="userEmail()" (input)="userEmail.set($any($event.target).value)"
                class="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm text-left focus:outline-none focus:ring-2 focus:ring-theme-500/30" />
            </div>
            @if (!restoringUser() && !editingUserId()) {
              <div>
                <label for="userPassword" class="block text-xs font-bold text-stone-700 mb-1">סיסמה ראשונית * (לפחות 6 תווים)</label>
                <input id="userPassword" type="password" dir="ltr" autocomplete="new-password" [value]="userPassword()" (input)="userPassword.set($any($event.target).value)"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm text-left focus:outline-none focus:ring-2 focus:ring-theme-500/30" />
              </div>
            }
            <div>
              <label for="userId" class="block text-xs font-bold text-stone-700 mb-1">תעודת זהות</label>
              <input id="userId" type="text" [value]="userId()" (input)="userId.set($any($event.target).value)"
                class="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-theme-500/30" />
            </div>
            <div>
              <label for="userBirthday" class="block text-xs font-bold text-stone-700 mb-1">תאריך לידה</label>
              <input id="userBirthday" type="date" [value]="userBirthday()" (input)="userBirthday.set($any($event.target).value)"
                class="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-theme-500/30" />
            </div>
            <div>
              <label for="userAmount" class="block text-xs font-bold text-stone-700 mb-1">תקציב (₪)</label>
              <input id="userAmount" type="number" min="0" step="1" [value]="userAmount()" (input)="userAmount.set($any($event.target).value)"
                class="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-theme-500/30" />
            </div>
            <div>
              <label for="userRole" class="block text-xs font-bold text-stone-700 mb-1">תפקיד</label>
              <select id="userRole" [value]="userRole()" (change)="userRole.set($any($event.target).value)"
                class="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-theme-500/30">
                <option value="user">משתמש ארגון</option>
                <option value="org-manager">מנהל ארגון</option>
                @if (data.isManager()) {
                  <option value="manager">מנהל מערכת (מלא)</option>
                }
              </select>
            </div>
            @if (userRole() !== 'manager') {
              <div>
                <label for="userOrg" class="block text-xs font-bold text-stone-700 mb-1">ארגון *</label>
                <select id="userOrg" [disabled]="!data.canManageOrganizations()" [value]="effectiveOrgId()" (change)="userOrgId.set($any($event.target).value)"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-theme-500/30">
                  <option value="">בחרו ארגון</option>
                  @for (org of data.organizations(); track org.id) {
                    <option [value]="org.id" [selected]="effectiveOrgId() === org.id">{{ org.name }}</option>
                  }
                </select>
              </div>
            }
          </div>

          @if (restoringUser() && !editingUserId()) {
            <p class="text-xs text-theme-700" role="status">נמצא חשבון שהוסרה גישתו. הגישה תשוחזר עם הסיסמה הקיימת, ללא שינוי סיסמה.</p>
          }
          @if (userRole() !== 'manager' && data.organizations().length === 0) {
            <p class="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">יש להוסיף ארגון בלשונית "ארגונים" לפני יצירת משתמשים.</p>
          }
          @if (error()) {
            <p class="text-xs font-semibold text-rose-600" role="alert">{{ error() }}</p>
          }

          <div class="flex flex-wrap items-center justify-end gap-3">
            @if (editingUserId()) {
              <button type="button" (click)="resetUserForm()" class="text-xs font-semibold text-stone-600 cursor-pointer">ביטול עריכה</button>
            }
            <button type="button" (click)="resetUserPassword()" [disabled]="busy()" class="text-xs font-semibold text-theme-700 cursor-pointer">
              איפוס סיסמה לחשבון קיים
            </button>
            <button type="submit" [disabled]="busy()" class="px-6 py-2.5 rounded-xl bg-theme-600 hover:bg-theme-700 disabled:opacity-60 text-white text-sm font-bold shadow-md transition-colors cursor-pointer">
              {{ busy() ? 'שומר...' : editingUserId() ? 'שמירת משתמש' : restoringUser() ? 'שחזור גישה' : 'יצירת משתמש' }}
            </button>
          </div>
        </form>

        <!-- Bulk user upload -->
        <div class="rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-4">
          <h4 class="text-sm font-extrabold text-stone-900">ייבוא משתמשים מקובץ Excel / CSV</h4>
          <p class="text-xs text-stone-500">העלו קובץ Excel (.xlsx) או CSV עם העמודות: displayName, email, password, userId, birthday, amount, role, orgId</p>

          <div class="flex flex-wrap items-center gap-3">
            <label class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-sm font-bold cursor-pointer transition-all shadow-sm">
              <span>בחירת קובץ לייבוא</span>
              <input type="file" accept=".xlsx,.csv" (change)="onUserFileSelected($event)" class="sr-only" />
            </label>
            <button type="button" (click)="downloadUserSampleFile('xlsx')" class="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 text-sm font-semibold hover:bg-stone-50 cursor-pointer">
              הורדת קובץ לדוגמה (Excel)
            </button>
            <button type="button" (click)="downloadUserSampleFile('csv')" class="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 text-sm font-semibold hover:bg-stone-50 cursor-pointer">
              הורדת קובץ לדוגמה (CSV)
            </button>
          </div>

          @if (bulkUserImportStatus()) {
            <p class="text-xs font-semibold" [class]="bulkUserImportStatus().startsWith('✓') ? 'text-emerald-600' : bulkUserImportStatus().startsWith('⚠️') ? 'text-amber-600' : 'text-rose-600'" role="status">
              {{ bulkUserImportStatus() }}
            </p>
          }
        </div>

        <!-- User list -->
        <div class="border border-stone-200 rounded-2xl overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-right text-sm">
              <thead class="bg-stone-50 border-b border-stone-200 text-xs font-bold text-stone-600">
                <tr>
                  <th class="py-3 px-4">משתמש</th>
                  <th class="py-3 px-4">ת.ז.</th>
                  <th class="py-3 px-4">תאריך לידה</th>
                  <th class="py-3 px-4">תקציב</th>
                  <th class="py-3 px-4">תפקיד</th>
                  <th class="py-3 px-4">ארגון</th>
                  <th class="py-3 px-4 text-left">פעולות</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-stone-100">
                @for (user of data.users(); track user.uid) {
                  <tr class="hover:bg-stone-50/70 transition-colors">
                    <td class="py-3 px-4">
                      <div class="font-bold text-stone-900">{{ user.displayName || '—' }}</div>
                      <div class="text-xs text-stone-500" dir="ltr">{{ user.email }}</div>
                    </td>
                    <td class="py-3 px-4">
                      <span class="text-xs text-stone-600">{{ user.userId || '—' }}</span>
                    </td>
                    <td class="py-3 px-4">
                      <span class="text-xs text-stone-600">{{ user.birthday || '—' }}</span>
                    </td>
                    <td class="py-3 px-4">
                      <span class="text-xs text-stone-600">{{ user.amount ? '₪' + user.amount : '—' }}</span>
                    </td>
                    <td class="py-3 px-4">
                      <span [class]="user.role !== 'user'
                        ? 'px-2.5 py-1 rounded-full bg-theme-100 text-theme-800 text-xs font-bold'
                        : 'px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 text-xs font-semibold'">
                        {{ user.role === 'manager' ? 'מנהל מערכת' : user.role === 'org-manager' ? 'מנהל ארגון' : 'משתמש ארגון' }}
                      </span>
                    </td>
                    <td class="py-3 px-4">
                      @if (canChangeUserOrg(user)) {
                        <select [attr.aria-label]="'ארגון עבור ' + user.email" (change)="assignOrganization(user, $any($event.target).value)"
                          class="px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-theme-500/30">
                          <option value="" disabled [selected]="!user.orgId">בחרו ארגון</option>
                          @for (org of data.organizations(); track org.id) {
                            <option [value]="org.id" [selected]="user.orgId === org.id">{{ org.name }}</option>
                          }
                        </select>
                      } @else if (user.role === 'manager') {
                        <span class="text-xs text-stone-400">כל הארגונים</span>
                      } @else {
                        <span class="text-xs text-stone-500">{{ getUserOrgName(user) }}</span>
                      }
                    </td>
                    <td class="py-3 px-4 text-left">
                      @if (canEditUser(user)) {
                        <button type="button" (click)="editUser(user)" [disabled]="busy()" class="px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold text-stone-700 cursor-pointer">עריכה</button>
                        <button type="button" (click)="removeUser(user)" [disabled]="busy()"
                          [class]="pendingDeleteId() === user.uid
                            ? 'px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer'
                            : 'px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 cursor-pointer'">
                          {{ pendingDeleteId() === user.uid ? 'לחצו לאישור' : 'הסרת גישה' }}
                        </button>
                      } @else if (isCurrentUser(user)) {
                        <span class="text-xs text-stone-400">אתם</span>
                      } @else {
                        <span class="text-xs text-stone-400">מוגן</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    }
  `
})
export class OrgAdminComponent {
  @Input({ required: true }) tab!: 'orgs' | 'users';
  @Output() readonly notify = new EventEmitter<string>();

  readonly data = inject(DataService);

  readonly busy = signal(false);
  readonly error = signal('');
  readonly pendingDeleteId = signal<string | null>(null);
  readonly bulkUserImportStatus = signal('');

  // Organization form
  readonly editingOrgId = signal<string | null>(null);
  readonly orgName = signal('');
  readonly orgLogoUrl = signal('');
  readonly orgGiftIds = signal<string[]>(this.data.gifts().map(g => g.id));

  // New user form
  readonly userName = signal('');
  readonly userEmail = signal('');
  readonly userPassword = signal('');
  readonly userId = signal('');
  readonly userBirthday = signal('');
  readonly userAmount = signal('');
  readonly userRole = signal<UserRole>('user');
  readonly userOrgId = signal('');
  readonly editingUserId = signal<string | null>(null);
  readonly effectiveOrgId = computed(() => this.data.canManageOrganizations() ? this.userOrgId() : this.data.profile()?.orgId ?? '');
  readonly restoringUser = computed(() =>
    this.data.removedUsers().find(user => user.email.toLowerCase() === this.userEmail().trim().toLowerCase())
  );

  readonly userCount = computed(() => this.countBy(this.data.users().flatMap(u => (u.orgId ? [u.orgId] : []))));
  readonly giftCount = computed(() => this.countBy(this.data.gifts().flatMap(g => g.orgIds)));

  // Helper methods for template
  canEditUser(user: AppUser): boolean {
    return user.uid !== this.data.profile()?.uid && (user.role !== 'manager' || this.data.isManager());
  }

  isCurrentUser(user: AppUser): boolean {
    return user.uid === this.data.profile()?.uid;
  }

  canChangeUserOrg(user: AppUser): boolean {
    return user.role !== 'manager' && this.data.isManager();
  }

  getUserOrgName(user: AppUser): string {
    if (!user.orgId) return 'לא שויך';
    const org = this.data.organizations().find(o => o.id === user.orgId);
    return org?.name || 'לא שויך';
  }

  private countBy(ids: string[]): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const id of ids) counts[id] = (counts[id] ?? 0) + 1;
    return counts;
  }

  // ---------------------------------------------------------------------------
  // Organizations
  // ---------------------------------------------------------------------------
  resetOrgForm(): void {
    this.editingOrgId.set(null);
    this.orgName.set('');
    this.orgLogoUrl.set('');
    this.selectAllGifts();
    this.error.set('');
  }

  editOrganization(org: Organization): void {
    this.editingOrgId.set(org.id);
    this.orgName.set(org.name);
    this.orgLogoUrl.set(org.logoUrl ?? '');
    this.orgGiftIds.set(this.data.gifts().filter(g => g.orgIds.includes(org.id)).map(g => g.id));
    this.error.set('');
    this.pendingDeleteId.set(null);
  }

  selectAllGifts(): void {
    this.orgGiftIds.set(this.data.gifts().map(g => g.id));
  }

  toggleGift(id: string): void {
    this.orgGiftIds.update(ids => (ids.includes(id) ? ids.filter(existing => existing !== id) : [...ids, id]));
  }

  async onLogoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.error.set('יש לבחור קובץ תמונה.');
      return;
    }
    try {
      this.orgLogoUrl.set(await resizeImage(file, { maxSide: 320, format: 'image/png' }));
      this.error.set('');
    } catch {
      this.error.set('לא ניתן לקרוא את התמונה. נסו קובץ אחר.');
    }
  }

  async saveOrganization(event: Event): Promise<void> {
    event.preventDefault();
    const name = this.orgName().trim();
    if (!name) {
      this.error.set('יש להזין שם ארגון.');
      return;
    }
    const saved = await this.run(() =>
      this.data.saveOrganization(
        { id: this.editingOrgId() ?? undefined, name, logoUrl: this.orgLogoUrl() || undefined },
        this.orgGiftIds()
      )
    );
    if (saved) {
      this.notify.emit(`הארגון "${name}" נשמר`);
      this.resetOrgForm();
    }
  }

  async deleteOrganization(org: Organization): Promise<void> {
    if (this.pendingDeleteId() !== org.id) {
      this.pendingDeleteId.set(org.id);
      return;
    }
    this.pendingDeleteId.set(null);
    if (await this.run(() => this.data.deleteOrganization(org.id))) {
      if (this.editingOrgId() === org.id) this.resetOrgForm();
      this.notify.emit(`הארגון "${org.name}" נמחק`);
    }
  }

  // ---------------------------------------------------------------------------
  // Users
  // ---------------------------------------------------------------------------
  editUser(user: AppUser): void {
    this.editingUserId.set(user.uid);
    this.userName.set(user.displayName);
    this.userEmail.set(user.email);
    this.userId.set(user.userId || '');
    this.userBirthday.set(user.birthday || '');
    this.userAmount.set(user.amount?.toString() || '');
    this.userRole.set(user.role);
    this.userOrgId.set(user.orgId ?? '');
    this.userPassword.set('');
    this.error.set('');
    this.pendingDeleteId.set(null);
  }

  resetUserForm(): void {
    this.editingUserId.set(null);
    this.userName.set('');
    this.userEmail.set('');
    this.userPassword.set('');
    this.userId.set('');
    this.userBirthday.set('');
    this.userAmount.set('');
    this.userRole.set('user');
    this.userOrgId.set('');
    this.error.set('');
  }

  async createUser(event: Event): Promise<void> {
    event.preventDefault();
    const displayName = this.userName().trim();
    const email = this.userEmail().trim();
    const role = this.userRole();
    const userId = this.userId().trim();
    const birthday = this.userBirthday().trim();
    const amount = this.userAmount().trim() ? Number(this.userAmount()) : undefined;
    if (!displayName || !email) {
      this.error.set('יש להזין שם מלא ואימייל.');
      return;
    }
    if (!this.editingUserId() && !this.restoringUser() && this.userPassword().length < 6) {
      this.error.set('הסיסמה חייבת להכיל לפחות 6 תווים.');
      return;
    }
    const orgId = role === 'manager' ? null : this.effectiveOrgId();
    if (role !== 'manager' && !orgId) {
      this.error.set('יש לבחור ארגון עבור המשתמש.');
      return;
    }
    const restoring = !!this.restoringUser();
    const editingUid = this.editingUserId();
    const created = await this.run(() =>
      editingUid
        ? this.data.updateUser(editingUid, { displayName, role, orgId, userId, birthday, amount })
        : this.data.createUser({ displayName, email, password: this.userPassword(), role, orgId, userId, birthday, amount })
    );
    if (created) {
      this.notify.emit(editingUid ? `המשתמש ${email} עודכן` : restoring ? `הגישה של ${email} שוחזרה. הסיסמה לא השתנתה` : `המשתמש ${email} נוצר`);
      this.resetUserForm();
    }
  }

  async resetUserPassword(): Promise<void> {
    const email = this.userEmail().trim();
    if (!email) {
      this.error.set('יש להזין אימייל לאיפוס הסיסמה.');
      return;
    }
    if (await this.run(() => this.data.sendPasswordReset(email))) {
      this.notify.emit(this.data.usingEmulators
        ? 'קישור איפוס הסיסמה מופיע בפלט של אמולטור Firebase, ולא נשלח במייל'
        : 'אם החשבון קיים, נשלח אליו מייל לאיפוס הסיסמה');
    }
  }

  async assignOrganization(user: AppUser, orgId: string): Promise<void> {
    if (await this.run(() => this.data.updateUser(user.uid, { orgId: orgId || null }))) {
      this.notify.emit(`השיוך של ${user.email} עודכן`);
    }
  }

  async removeUser(user: AppUser): Promise<void> {
    if (this.pendingDeleteId() !== user.uid) {
      this.pendingDeleteId.set(user.uid);
      return;
    }
    this.pendingDeleteId.set(null);
    if (await this.run(() => this.data.removeUser(user.uid))) {
      this.notify.emit(`הגישה של ${user.email} הוסרה`);
    }
  }

  // ---------------------------------------------------------------------------
  // Bulk user import
  // ---------------------------------------------------------------------------
  onUserFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.processUserUploadedFile(file);
      input.value = '';
    }
  }

  private async processUserUploadedFile(file: File): Promise<void> {
    this.bulkUserImportStatus.set('מעבד קובץ...');
    const fileName = file.name.toLowerCase();

    try {
      let users: Partial<import('./data.service').NewUserInput>[] = [];

      if (fileName.endsWith('.xlsx')) {
        users = await this.parseExcelUsers(file);
      } else if (fileName.endsWith('.csv')) {
        users = await this.parseCsvUsers(file);
      } else {
        this.bulkUserImportStatus.set('❌ פורמט קובץ לא נתמך. יש להעלות קובץ Excel (.xlsx) או CSV.');
        return;
      }

      if (users.length === 0) {
        this.bulkUserImportStatus.set('⚠️ לא נמצאו שורות משתמש תקינות בקובץ.');
        return;
      }

      // Create users one by one
      let successCount = 0;
      let errorCount = 0;

      for (const userInput of users) {
        try {
          if (!userInput.email || !userInput.password || !userInput.displayName) {
            errorCount++;
            continue;
          }
          await this.data.createUser(userInput as import('./data.service').NewUserInput);
          successCount++;
        } catch (error) {
          errorCount++;
          console.error(`Failed to create user ${userInput.email}:`, error);
        }
      }

      this.bulkUserImportStatus.set(
        `✓ ייבוא הושלם: ${successCount} משתמשים נוצרו בהצלחה${errorCount > 0 ? `, ${errorCount} נכשלו` : ''}!`
      );
    } catch (error) {
      this.bulkUserImportStatus.set('❌ שגיאה בקריאת הקובץ. ודאו שהמבנה תואם לקובץ הדוגמה.');
      console.error('Error processing user file:', error);
    }
  }

  private async parseExcelUsers(file: File): Promise<Partial<import('./data.service').NewUserInput>[]> {
    const XLSX = await import('xlsx');
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data, { type: 'array' });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);

    return rows.map(row => this.normalizeUserRecord(row));
  }

  private async parseCsvUsers(file: File): Promise<Partial<import('./data.service').NewUserInput>[]> {
    const content = await file.text();
    const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
    const results: Partial<import('./data.service').NewUserInput>[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map(c => c.trim().replace(/^"|"$/g, ''));
      const record: Record<string, string> = {};
      headers.forEach((h, index) => {
        record[h] = cols[index] || '';
      });
      if (record['email'] || record['אימייל']) {
        results.push(this.normalizeUserRecord(record));
      }
    }
    return results;
  }

  private normalizeUserRecord(row: Record<string, unknown>): Partial<import('./data.service').NewUserInput> {
    const displayName = String(row['displayName'] || row['name'] || row['שם'] || '').trim();
    const email = String(row['email'] || row['אימייל'] || '').trim();
    const password = String(row['password'] || row['סיסמה'] || '123456').trim();
    const userId = String(row['userId'] || row['id'] || row['תעודת_זהות'] || row['ת.ז.'] || '').trim();
    const birthday = String(row['birthday'] || row['תאריך_לידה'] || '').trim();
    const amountStr = String(row['amount'] || row['תקציב'] || '').trim();
    const amount = amountStr ? Number(amountStr) || undefined : undefined;
    const roleStr = String(row['role'] || row['תפקיד'] || 'user').trim().toLowerCase();
    const role: UserRole = roleStr === 'manager' || roleStr === 'org-manager' ? roleStr : 'user';
    const orgId = String(row['orgId'] || row['ארגון'] || '').trim() || null;

    return {
      displayName,
      email,
      password,
      userId: userId || undefined,
      birthday: birthday || undefined,
      amount,
      role,
      orgId
    };
  }

  downloadUserSampleFile(type: 'xlsx' | 'csv'): void {
    if (type === 'xlsx') {
      this.downloadUserSampleExcel();
    } else {
      this.downloadUserSampleCsv();
    }
  }

  private async downloadUserSampleExcel(): Promise<void> {
    const XLSX = await import('xlsx');
    const sampleData = [
      {
        displayName: 'אסף כהן',
        email: 'assaf@example.com',
        password: 'password123',
        userId: '123456789',
        birthday: '1990-01-15',
        amount: 500,
        role: 'user',
        orgId: this.data.organizations()[0]?.id || ''
      },
      {
        displayName: 'שרה לוי',
        email: 'sarah@example.com',
        password: 'password456',
        userId: '987654321',
        birthday: '1985-05-20',
        amount: 750,
        role: 'org-manager',
        orgId: this.data.organizations()[0]?.id || ''
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Users');
    XLSX.writeFile(workbook, 'giftwise-users-sample.xlsx');
  }

  private downloadUserSampleCsv(): void {
    const orgId = this.data.organizations()[0]?.id || '';
    const content = [
      'displayName,email,password,userId,birthday,amount,role,orgId',
      `"אסף כהן","assaf@example.com","password123","123456789","1990-01-15",500,"user","${orgId}"`,
      `"שרה לוי","sarah@example.com","password456","987654321","1985-05-20",750,"org-manager","${orgId}"`
    ].join('\n');

    const blob = new Blob(['﻿' + content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'giftwise-users-sample.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  private async run(action: () => Promise<unknown>): Promise<boolean> {
    this.error.set('');
    this.busy.set(true);
    try {
      await action();
      return true;
    } catch (error) {
      this.error.set(describeError(error));
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}

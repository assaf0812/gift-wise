import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { DEFAULT_GIFTS, loadLegacyCatalog } from './catalog-defaults';
import { DataService, describeError } from './data.service';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div dir="rtl" class="relative min-h-screen overflow-hidden bg-[#f4f7f1] text-stone-800 flex items-center justify-center px-4 py-10">
      <div class="pointer-events-none absolute -top-28 -right-24 w-[440px] h-[440px] rounded-full bg-accent-300/50 blur-3xl"></div>
      <div class="pointer-events-none absolute top-1/3 -left-36 w-[480px] h-[480px] rounded-full bg-theme-300/45 blur-3xl"></div>
      <div class="pointer-events-none absolute -bottom-32 right-1/4 w-[380px] h-[380px] rounded-full bg-teal-200/50 blur-3xl"></div>

      <div class="relative w-full max-w-md">
        <div class="flex items-center justify-center gap-2.5 mb-6">
          <div class="w-11 h-11 rounded-xl bg-gradient-to-br from-theme-500 to-theme-700 flex items-center justify-center text-white shadow-md shadow-theme-600/30">
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
            </svg>
          </div>
          <span class="text-2xl font-black tracking-tight text-stone-950">GIFT<span class="text-theme-600">WISE</span></span>
        </div>

        <div class="rounded-[28px] bg-white/85 backdrop-blur-xl border border-white shadow-2xl shadow-theme-950/10 ring-1 ring-stone-900/5 p-7 sm:p-8">
          @switch (data.status()) {
            @case ('loading') {
              <div class="flex flex-col items-center gap-4 py-8" role="status">
                <div class="w-9 h-9 rounded-full border-[3px] border-theme-200 border-t-theme-600 animate-spin"></div>
                <p class="text-sm font-medium text-stone-500">טוען...</p>
              </div>
            }

            @case ('unavailable') {
              <h1 class="text-2xl font-black text-stone-950 tracking-tight mb-2">אין חיבור לשרת</h1>
              <p class="text-sm text-stone-600 leading-relaxed mb-5">
                לא הצלחנו להתחבר לשרת הנתונים. בדקו את החיבור לרשת ונסו שוב.
              </p>
              @if (data.usingEmulators) {
                <p class="text-xs text-stone-600 leading-relaxed bg-amber-50 border border-amber-200 rounded-2xl p-3.5 mb-5">
                  האפליקציה מוגדרת למצב פיתוח מקומי. יש להפעיל את האמולטורים של Firebase בפקודה
                  <code class="font-mono font-bold" dir="ltr">npm run emulators</code>
                  או להדביק את הגדרות הפרויקט בקובץ <code class="font-mono font-bold" dir="ltr">firebase.config.ts</code>.
                </p>
              }
              <button type="button" (click)="data.retry()" class="w-full py-3 rounded-full bg-stone-950 hover:bg-theme-700 text-white text-sm font-bold transition-colors cursor-pointer">
                ניסיון נוסף
              </button>
            }

            @case ('needs-setup') {
              <span class="inline-flex px-2.5 py-1 rounded-full bg-theme-100 text-theme-800 text-[11px] font-bold mb-3">הקמה ראשונית</span>
              <h1 class="text-2xl font-black text-stone-950 tracking-tight mb-2">יצירת חשבון מנהל</h1>
              <p class="text-sm text-stone-600 leading-relaxed mb-6">
                המערכת עדיין לא הוגדרה. החשבון הראשון שנוצר כאן הוא מנהל המערכת, והוא שמקים ארגונים ומשייך אליהם משתמשים.
              </p>
              <form (submit)="submitSetup($event)" class="space-y-4" novalidate>
                <div>
                  <label for="setupName" class="block text-xs font-bold text-stone-700 mb-1.5">שם מלא</label>
                  <input id="setupName" type="text" autocomplete="name" [value]="displayName()" (input)="displayName.set($any($event.target).value)"
                    class="w-full px-4 py-3 rounded-2xl bg-stone-50 ring-1 ring-stone-200 focus:bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-theme-500/40" />
                </div>
                <div>
                  <label for="setupEmail" class="block text-xs font-bold text-stone-700 mb-1.5">אימייל</label>
                  <input id="setupEmail" type="email" dir="ltr" autocomplete="username" [value]="email()" (input)="email.set($any($event.target).value)"
                    class="w-full px-4 py-3 rounded-2xl bg-stone-50 ring-1 ring-stone-200 focus:bg-white text-sm text-stone-900 text-left focus:outline-none focus:ring-2 focus:ring-theme-500/40" />
                </div>
                <div>
                  <label for="setupPassword" class="block text-xs font-bold text-stone-700 mb-1.5">סיסמה (לפחות 6 תווים)</label>
                  <input id="setupPassword" type="password" dir="ltr" autocomplete="new-password" [value]="password()" (input)="password.set($any($event.target).value)"
                    class="w-full px-4 py-3 rounded-2xl bg-stone-50 ring-1 ring-stone-200 focus:bg-white text-sm text-stone-900 text-left focus:outline-none focus:ring-2 focus:ring-theme-500/40" />
                </div>
                @if (error()) {
                  <p class="text-xs font-semibold text-rose-600" role="alert">{{ error() }}</p>
                }
                <button type="submit" [disabled]="busy()" class="w-full py-3 rounded-full bg-theme-600 hover:bg-theme-700 disabled:opacity-60 text-white text-sm font-bold shadow-lg shadow-theme-600/25 transition-colors cursor-pointer">
                  {{ busy() ? 'מקים את המערכת...' : 'יצירת מנהל והקמת המערכת' }}
                </button>
              </form>
            }

            @case ('unassigned') {
              <h1 class="text-2xl font-black text-stone-950 tracking-tight mb-2">החשבון אינו משויך לארגון</h1>
              <p class="text-sm text-stone-600 leading-relaxed mb-1">
                החשבון <strong class="text-stone-900" dir="ltr">{{ data.signedInEmail() }}</strong> עדיין לא שויך לארגון.
              </p>
              <p class="text-sm text-stone-600 leading-relaxed mb-6">פנו למנהל המערכת כדי לקבל גישה לקטלוג המתנות של הארגון שלכם.</p>
              <button type="button" (click)="logout()" class="w-full py-3 rounded-full bg-stone-950 hover:bg-theme-700 text-white text-sm font-bold transition-colors cursor-pointer">
                התנתקות
              </button>
            }

            @default {
              <h1 class="text-2xl font-black text-stone-950 tracking-tight mb-2">כניסה לחשבון</h1>
              <p class="text-sm text-stone-600 leading-relaxed mb-6">התחברו כדי לראות את קטלוג המתנות של הארגון שלכם.</p>
              <form (submit)="submitLogin($event)" class="space-y-4" novalidate>
                <div>
                  <label for="loginEmail" class="block text-xs font-bold text-stone-700 mb-1.5">אימייל</label>
                  <input id="loginEmail" type="email" dir="ltr" autocomplete="username" [value]="email()" (input)="email.set($any($event.target).value)"
                    class="w-full px-4 py-3 rounded-2xl bg-stone-50 ring-1 ring-stone-200 focus:bg-white text-sm text-stone-900 text-left focus:outline-none focus:ring-2 focus:ring-theme-500/40" />
                </div>
                <div>
                  <label for="loginPassword" class="block text-xs font-bold text-stone-700 mb-1.5">סיסמה</label>
                  <input id="loginPassword" type="password" dir="ltr" autocomplete="current-password" [value]="password()" (input)="password.set($any($event.target).value)"
                    class="w-full px-4 py-3 rounded-2xl bg-stone-50 ring-1 ring-stone-200 focus:bg-white text-sm text-stone-900 text-left focus:outline-none focus:ring-2 focus:ring-theme-500/40" />
                </div>
                @if (error()) {
                  <p class="text-xs font-semibold text-rose-600" role="alert">{{ error() }}</p>
                }
                @if (info()) {
                  <p class="text-xs font-semibold text-theme-700" role="status">{{ info() }}</p>
                }
                <button type="submit" [disabled]="busy()" class="w-full py-3 rounded-full bg-theme-600 hover:bg-theme-700 disabled:opacity-60 text-white text-sm font-bold shadow-lg shadow-theme-600/25 transition-colors cursor-pointer">
                  {{ busy() ? 'מתחבר...' : 'כניסה' }}
                </button>
              </form>
              <button type="button" (click)="resetPassword()" class="mt-4 w-full text-center text-xs font-semibold text-stone-500 hover:text-theme-700 cursor-pointer">
                שכחתי סיסמה
              </button>
            }
          }
        </div>

        @if (data.usingEmulators) {
          <p class="text-center text-[11px] text-stone-500 mt-4">מצב פיתוח מקומי · הנתונים נשמרים באמולטור של Firebase במחשב זה</p>
        }
      </div>
    </div>
  `
})
export class LoginComponent {
  readonly data = inject(DataService);

  readonly displayName = signal('');
  readonly email = signal('');
  readonly password = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly info = signal('');

  async submitLogin(event: Event): Promise<void> {
    event.preventDefault();
    this.info.set('');
    if (!this.email().trim() || !this.password()) {
      this.error.set('יש להזין אימייל וסיסמה.');
      return;
    }
    await this.run(() => this.data.signIn(this.email(), this.password()));
  }

  async submitSetup(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.displayName().trim() || !this.email().trim()) {
      this.error.set('יש להזין שם מלא ואימייל.');
      return;
    }
    if (this.password().length < 6) {
      this.error.set('הסיסמה חייבת להכיל לפחות 6 תווים.');
      return;
    }
    await this.run(() =>
      this.data.setupFirstManager(this.displayName(), this.email(), this.password(), loadLegacyCatalog() ?? DEFAULT_GIFTS)
    );
  }

  async resetPassword(): Promise<void> {
    this.info.set('');
    if (!this.email().trim()) {
      this.error.set('הזינו את כתובת האימייל שלכם ולחצו שוב.');
      return;
    }
    const sent = await this.run(() => this.data.sendPasswordReset(this.email()));
    if (sent) this.info.set('אם הכתובת רשומה במערכת, נשלח אליה מייל לאיפוס הסיסמה.');
  }

  async logout(): Promise<void> {
    await this.run(() => this.data.signOutUser());
  }

  private async run(action: () => Promise<void>): Promise<boolean> {
    this.error.set('');
    this.busy.set(true);
    try {
      await action();
      this.password.set('');
      return true;
    } catch (error) {
      this.error.set(describeError(error));
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}

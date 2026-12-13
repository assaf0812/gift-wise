import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

import { DEFAULT_GIFTS, THEME_PRESETS } from './catalog-defaults';
import { DataService, describeError } from './data.service';
import { resizeImage } from './image-utils';
import { Category, Gift, normalizeGift, parseCategories } from './models';

type AdminTab = 'orgs' | 'gifts' | 'users';
type AdminSubTab =
  | 'orgs-list' | 'orgs-users' | 'orgs-gifts'  // Organizations & Users main tab
  | 'gifts-manage' | 'gifts-categories' | 'gifts-to-orgs';  // Gifts main tab

@Component({
  selector: 'app-root',
  host: { '[attr.data-theme]': 'theme()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: block;
      font-family: 'Rubik', system-ui, sans-serif;
      direction: rtl;
      background: rgb(var(--page));
      color: rgb(var(--stone-950, 12 10 9));
      min-height: 100vh;
    }

    h1, h2, h3 {
      letter-spacing: -0.015em;
    }

    .gift-card {
      border-radius: 28px;
      box-shadow: 0 1px 2px rgba(12, 10, 9, 0.04), 0 14px 34px -20px rgba(12, 10, 9, 0.22);
      transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .gift-card:hover {
      transform: translateY(-6px);
      box-shadow: 0 2px 4px rgba(12, 10, 9, 0.04), 0 30px 50px -22px rgb(var(--card-hover) / 0.4);
    }

    .card-visual-zoom {
      transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .gift-card:hover .card-visual-zoom {
      transform: scale(1.08) rotate(-4deg);
    }

    .card-photo {
      transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .gift-card:hover .card-photo {
      transform: scale(1.07);
    }

    /* "backwards" so the finished animation does not override the hover transform */
    .rise {
      animation: rise 0.55s cubic-bezier(0.22, 1, 0.36, 1) backwards;
    }

    @keyframes rise {
      from { opacity: 0; transform: translateY(18px) scale(0.98); }
      to { opacity: 1; transform: none; }
    }

    .float-slow {
      animation: float 7s ease-in-out infinite;
    }

    .float-slower {
      animation: float 9s ease-in-out infinite reverse;
    }

    @keyframes float {
      0%, 100% { translate: 0 0; }
      50% { translate: 0 -10px; }
    }

    @media (prefers-reduced-motion: reduce) {
      .rise, .float-slow, .float-slower, .fade-in {
        animation: none;
      }
    }

    .fade-in {
      animation: fadeIn 0.25s ease-out forwards;
    }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(6px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .no-scrollbar::-webkit-scrollbar {
      display: none;
    }
    .no-scrollbar {
      -ms-overflow-style: none;
      scrollbar-width: none;
    }
  `],
  template: `
    @if (data.status() !== 'ready') {
      <app-login />
    } @else {
      <div dir="rtl" class="min-h-screen flex flex-col bg-page text-stone-800 selection:bg-theme-100 selection:text-theme-900">

      <!-- Premium storefront promise strip -->
      <div class="bg-theme-950 text-theme-100">
        <div class="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-9 flex items-center justify-center gap-6 text-[11px] sm:text-xs font-medium">
          <span class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-accent-400 animate-pulse"></span> משלוח מהיר לכל הארץ</span>
          <span class="hidden sm:flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-accent-400"></span> אריזת מתנה יוקרתית</span>
          <span class="hidden md:flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-accent-400"></span> בחירה ללא התחייבות</span>
        </div>
      </div>
      
      <!-- ADMIN CONTROL BANNER (Visible ONLY when Admin is authenticated) -->
      @if (canManageUsers()) {
        <div class="bg-gradient-to-l from-red-600 to-red-700 text-white border-b border-red-500/40 px-4 py-2.5 shadow-md z-50">
          <div class="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold">
                <span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                מצב ניהול פעיל
              </span>
              <span class="text-xs sm:text-sm text-stone-300 hidden sm:inline">
                {{ isAdmin() ? 'מנהל מערכת • ניהול כל הארגונים והקטלוג' : 'מנהל ארגון • ניהול משתמשי הארגון שלכם בלבד' }}
              </span>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="toggleTheme()"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-theme-700 hover:bg-theme-600 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
                title="החלף צבע ערכה"
                aria-label="ערכת צבע אדום וזהב"
                [attr.aria-pressed]="theme() === 'red'"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                </svg>
                <span class="hidden sm:inline">{{ theme() === 'red' ? 'אדום וזהב' : 'ירוק' }}</span>
              </button>

              <button
                type="button"
                (click)="openAdminPanel('gifts')"
                class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-theme-600 hover:bg-theme-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                <span>פאנל ניהול</span>
              </button>

              <button
                type="button"
                (click)="logout()"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 text-xs font-semibold transition-all cursor-pointer"
              >
                <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span>התנתקות</span>
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Top Navigation Bar -->
      <header class="sticky top-0 z-40 px-3 sm:px-6 lg:px-8 pt-3">
        <div class="max-w-7xl mx-auto h-16 px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-4 rounded-2xl bg-white/75 backdrop-blur-xl border border-white/80 shadow-lg shadow-theme-950/[0.07] ring-1 ring-stone-900/5">

          <!-- Brand: the signed-in user's organization, or GIFTWISE for managers -->
          <button
            type="button"
            (click)="goHome()"
            class="flex items-center gap-2.5 text-right group focus:outline-none cursor-pointer min-w-0"
          >
            @if (data.organization(); as org) {
              <div class="w-10 h-10 shrink-0 rounded-xl overflow-hidden bg-white ring-1 ring-stone-200 shadow-sm flex items-center justify-center text-base font-black text-theme-700 group-hover:scale-105 transition-transform">
                @if (org.logoUrl) {
                  <img [src]="org.logoUrl" [alt]="'הלוגו של ' + org.name" class="w-full h-full object-contain" />
                } @else {
                  <span>{{ org.name.charAt(0) }}</span>
                }
              </div>
              <div class="leading-none min-w-0">
                <span class="block text-base sm:text-lg font-black tracking-tight text-stone-950 truncate max-w-[9rem] sm:max-w-[16rem]">{{ org.name }}</span>
                <span class="hidden sm:block mt-1 text-[11px] font-medium text-stone-500">מתנות עם <span class="font-bold text-stone-700">GIFT<span class="text-theme-600">WISE</span></span></span>
              </div>
            } @else {
              <div class="w-10 h-10 shrink-0 rounded-xl bg-gradient-to-br from-theme-500 to-theme-700 flex items-center justify-center text-white shadow-md shadow-theme-600/30 group-hover:rotate-6 group-hover:scale-105 transition-transform">
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                </svg>
              </div>
              <div class="leading-none">
                <span class="block text-lg sm:text-xl font-black tracking-tight text-stone-950">
                  GIFT<span class="text-theme-600">WISE</span>
                </span>
                <span class="hidden sm:block mt-1 text-[11px] font-medium text-stone-500">בחירת מתנות חכמה ומדויקת</span>
              </div>
            }
          </button>

          <!-- Center Quick Advisor Pill (Desktop) -->
          <button
            type="button"
            (click)="toggleAdvisorModal()"
            class="hidden md:flex items-center gap-2 px-4 py-2 rounded-full bg-stone-950 text-white text-sm font-semibold hover:bg-theme-700 transition-colors cursor-pointer"
          >
            <span class="w-2 h-2 rounded-full bg-accent-400 animate-pulse"></span>
            <span>יועץ המתנות החכם</span>
          </button>

          <!-- Actions: Wishlist, Signed-in User & Logout -->
          <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              (click)="toggleWishlistDrawer()"
              class="relative h-10 min-w-10 px-2.5 sm:px-3.5 flex items-center justify-center gap-2 rounded-xl bg-white ring-1 ring-stone-200 hover:ring-theme-300 text-stone-700 text-sm font-semibold transition-all cursor-pointer"
            >
              <svg class="w-4 h-4 text-rose-500" [attr.fill]="wishlistIds().length > 0 ? 'currentColor' : 'none'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
              <span class="hidden sm:inline">המועדפים שלי</span>
              @if (wishlistIds().length > 0) {
                <span class="inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-theme-600 rounded-full">
                  {{ wishlistIds().length }}
                </span>
              }
            </button>

            @if (data.profile(); as profile) {
              <div class="hidden lg:block text-left leading-tight max-w-[11rem]">
                <span class="block text-xs font-bold text-stone-900 truncate">{{ profile.displayName || profile.email }}</span>
                <span class="block text-[11px] text-stone-500 truncate" dir="ltr">{{ profile.email }}</span>
              </div>
            }
            <button
              type="button"
              (click)="logout()"
              title="התנתקות"
              aria-label="התנתקות"
              class="w-10 h-10 flex items-center justify-center rounded-xl text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer"
            >
              <svg class="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <!-- Toast Notification Banner -->
      @if (toastMessage()) {
        <div class="fixed top-20 left-1/2 -translate-x-1/2 z-[9999] fade-in">
          <div class="flex items-center gap-3 bg-emerald-600 text-white px-6 py-4 rounded-2xl shadow-2xl border-2 border-emerald-400">
            <span class="w-3 h-3 rounded-full bg-white animate-pulse"></span>
            <span class="text-base font-bold">{{ toastMessage() }}</span>
          </div>
        </div>
      }

      <!-- MAIN CONTENT AREA -->
      <main class="flex-1">
        
        <!-- VIEW 1: CATALOG GRID VIEW -->
        @if (!selectedGift()) {
          <div class="fade-in">
            
            <!-- Hero & Smart Search Header -->
            <section class="relative overflow-hidden -mt-[76px] pt-[112px] sm:pt-[132px] pb-12 sm:pb-16">
              <div class="pointer-events-none absolute -top-28 -right-24 w-[440px] h-[440px] rounded-full bg-accent-300/50 blur-3xl"></div>
              <div class="pointer-events-none absolute top-24 -left-36 w-[480px] h-[480px] rounded-full bg-theme-300/45 blur-3xl"></div>
              <div class="pointer-events-none absolute -bottom-24 right-1/3 w-[380px] h-[380px] rounded-full bg-teal-200/50 blur-3xl"></div>
              <div class="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-page to-transparent"></div>

              <div class="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div class="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] items-center gap-10 lg:gap-12">
                  <div class="text-right">
                    <div class="inline-flex items-center gap-2 max-w-full pl-3 pr-1.5 py-1.5 rounded-full bg-white/70 backdrop-blur border border-white text-stone-700 text-xs font-semibold mb-5 shadow-sm">
                      <span class="px-2 py-0.5 rounded-full bg-theme-600 text-white text-[10px] font-bold">חדש</span>
                      <span>{{ collectionLabel() }}</span>
                    </div>
                    <h1 class="text-[2.7rem] sm:text-6xl lg:text-[4.6rem] font-black text-stone-950 tracking-tight leading-[1.04] mb-5 max-w-2xl">
                      מתנה נבחרת,
                      <span class="block pb-2 bg-gradient-to-l from-theme-700 via-theme-500 to-teal-400 bg-clip-text text-transparent">רושם בלתי נשכח</span>
                    </h1>
                    <p class="text-base sm:text-lg text-stone-600 max-w-xl mb-7 leading-relaxed">
                      מצאו מתנות איכותיות ומדויקות לאירוע, לאדם ולתקציב — בקולקציה אחת, בצורה פשוטה וברורה.
                    </p>

                    <!-- Search & Budget Bar -->
                    <div class="bg-white/90 backdrop-blur p-2 rounded-3xl sm:rounded-full shadow-xl shadow-theme-950/10 ring-1 ring-stone-900/5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-2xl">
                      <div class="relative flex-1 flex items-center">
                        <svg class="w-5 h-5 text-theme-600 mr-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        <input
                          type="text"
                          [value]="searchQuery()"
                          (input)="onSearchInput($event)"
                          placeholder="חפשו מתנה, סגנון או אירוע (למשל: קפה, ספא, גאדג'ט)..."
                          class="w-full py-3 px-3 text-sm sm:text-base text-stone-900 placeholder-stone-400 bg-transparent focus:outline-none"
                        />
                        @if (searchQuery()) {
                          <button
                            type="button"
                            (click)="clearSearch()"
                            class="p-1.5 ml-1 text-stone-400 hover:text-stone-700 rounded-full cursor-pointer"
                            title="נקה חיפוש"
                          >
                            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        }
                      </div>

                      <!-- Budget Dropdown Selector -->
                      <div class="flex items-center gap-2 px-1">
                        <label for="budgetSelect" class="text-xs font-semibold text-stone-500 whitespace-nowrap pr-2 sm:pr-0">תקציב</label>
                        <select
                          id="budgetSelect"
                          [value]="selectedBudget()"
                          (change)="onBudgetChange($event)"
                          class="flex-1 sm:flex-none py-3 px-4 text-sm font-semibold text-stone-800 bg-stone-100 hover:bg-stone-200 rounded-full focus:outline-none focus:ring-2 focus:ring-theme-500/40 cursor-pointer"
                        >
                          <option value="all">כל התקציבים</option>
                          <option value="under250">עד 250 ₪</option>
                          <option value="250to500">250 ₪ – 500 ₪</option>
                          <option value="over500">מעל 500 ₪</option>
                        </select>
                      </div>
                    </div>

                    <!-- Live Catalog Stats -->
                    <div class="grid grid-cols-3 gap-2.5 sm:gap-3 mt-6 max-w-xl">
                      <div class="rounded-2xl bg-white/70 backdrop-blur border border-white p-3 sm:p-4 shadow-sm">
                        <div class="text-2xl sm:text-3xl font-black text-stone-950 tracking-tight">{{ gifts().length }}</div>
                        <div class="text-[11px] sm:text-xs text-stone-500 font-medium mt-0.5">מתנות נבחרות</div>
                      </div>
                      <div class="rounded-2xl bg-white/70 backdrop-blur border border-white p-3 sm:p-4 shadow-sm">
                        <div class="text-2xl sm:text-3xl font-black text-stone-950 tracking-tight"><span class="text-amber-400">★</span> {{ averageRating() }}</div>
                        <div class="text-[11px] sm:text-xs text-stone-500 font-medium mt-0.5">דירוג ממוצע</div>
                      </div>
                      <div class="rounded-2xl bg-white/70 backdrop-blur border border-white p-3 sm:p-4 shadow-sm">
                        <div class="text-2xl sm:text-3xl font-black text-stone-950 tracking-tight">{{ advisorCategories().length }}</div>
                        <div class="text-[11px] sm:text-xs text-stone-500 font-medium mt-0.5">קטגוריות</div>
                      </div>
                    </div>

                    <button type="button" (click)="toggleAdvisorModal()" class="mt-5 inline-flex items-center gap-2 text-sm font-bold text-theme-700 hover:text-theme-900 cursor-pointer">
                      <span>לא בטוחים? תנו ליועץ החכם לבחור</span>
                      <span aria-hidden="true">←</span>
                    </button>
                  </div>

                  @if (featuredGift(); as featured) {
                    <div class="relative hidden lg:block h-[470px]">
                      <button
                        type="button"
                        (click)="openGiftDetails(featured)"
                        [attr.aria-label]="'צפה בפרטים המלאים של ' + featured.title"
                        class="float-slow absolute top-4 right-10 w-[70%] h-[360px] rounded-[36px] p-7 text-white text-right shadow-2xl shadow-theme-950/25 overflow-hidden -rotate-2 hover:rotate-0 transition-transform duration-500 cursor-pointer"
                        [style.background]="giftBackground(featured)"
                      >
                        @if (featured.imageUrl) {
                          <img [src]="featured.imageUrl" alt="" class="absolute inset-0 w-full h-full object-cover" />
                        } @else {
                          <div class="absolute inset-0 opacity-20 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px]"></div>
                        }
                        <div class="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20"></div>
                        <div class="relative z-10 flex items-center justify-between">
                          <span class="px-3 py-1.5 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-xs font-bold">הבחירה של השבוע</span>
                          <span class="px-2.5 py-1 rounded-full bg-black/25 backdrop-blur-md text-xs font-bold">★ {{ featured.rating }}</span>
                        </div>
                        <div class="relative z-10 flex items-center justify-center h-40">
                          @if (!featured.imageUrl) {
                            <div class="w-28 h-28 rounded-[28px] bg-white/20 backdrop-blur-md border border-white/40 flex items-center justify-center shadow-2xl" [innerHTML]="iconFor(featured.iconSvg)"></div>
                          }
                        </div>
                        <div class="absolute z-10 bottom-6 inset-x-7">
                          <p class="text-lg font-extrabold leading-snug mb-1.5 line-clamp-2">{{ featured.title }}</p>
                          <div class="flex items-center justify-between">
                            <span class="text-sm text-white/80 truncate">{{ featured.categories.join(' · ') }}</span>
                            <span class="text-2xl font-black">₪{{ featured.price }}</span>
                          </div>
                        </div>
                      </button>

                      <div class="float-slower absolute top-24 -left-2 rounded-2xl bg-white/80 backdrop-blur-xl border border-white p-4 shadow-xl shadow-theme-950/10 rotate-3">
                        <p class="text-[11px] font-semibold text-stone-500 mb-1">חוות דעת מאומתות</p>
                        <p class="text-2xl font-black text-stone-950 tracking-tight">{{ featured.reviewsCount }}</p>
                      </div>

                      <div class="float-slower absolute bottom-0 left-6 w-56 rounded-2xl bg-stone-950 text-white p-4 shadow-xl -rotate-2">
                        <p class="text-[11px] font-semibold text-white/60 mb-2">קטגוריות פופולריות</p>
                        <div class="flex flex-wrap gap-1.5">
                          @for (cat of advisorCategories().slice(0, 3); track cat) {
                            <span class="px-2 py-1 rounded-full bg-white/10 text-[11px] font-semibold">{{ cat }}</span>
                          }
                        </div>
                      </div>

                      <div class="float-slow absolute bottom-16 right-0 rounded-2xl bg-accent-300 text-theme-950 px-4 py-3 shadow-xl rotate-2 text-sm font-extrabold">
                        🎁 אריזת מתנה כלולה
                      </div>
                    </div>
                  }
                </div>
              </div>
            </section>

            <!-- Filters & Sorting Controls -->
            <section class="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-2">
              <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
                <div>
                  <span class="inline-flex px-2.5 py-1 rounded-full bg-theme-100 text-theme-800 text-[11px] font-bold mb-2">הקולקציה המלאה</span>
                  <h2 class="text-2xl sm:text-4xl font-black text-stone-950 tracking-tight">מצאו את המתנה הנכונה</h2>
                </div>

                <!-- Results Count & Sort -->
                <div class="flex items-center justify-between sm:justify-end gap-3 text-sm">
                  <span class="text-stone-500 font-medium">
                    מציג <strong class="text-stone-900">{{ filteredGifts().length }}</strong> מתנות
                  </span>
                  <select
                    [value]="sortBy()"
                    (change)="onSortChange($event)"
                    aria-label="מיון"
                    class="bg-white ring-1 ring-stone-200 rounded-full px-4 py-2 text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-theme-500/40 cursor-pointer"
                  >
                    <option value="recommended">מומלץ ביותר</option>
                    <option value="priceAsc">מחיר: מהנמוך לגבוה</option>
                    <option value="priceDesc">מחיר: מהגבוה לנמוך</option>
                    <option value="rating">דירוג גולשים</option>
                  </select>
                </div>
              </div>

              <!-- Category Filter Pills (several categories can be active at once) -->
              <div class="flex items-center gap-2 overflow-x-auto py-2 no-scrollbar -mx-3 px-3 sm:mx-0 sm:px-1" role="group" aria-label="סינון לפי קטגוריות">
                @for (cat of categories(); track cat) {
                  <button
                    type="button"
                    (click)="toggleCategory(cat)"
                    [attr.aria-pressed]="isCategorySelected(cat)"
                    [class]="isCategorySelected(cat)
                      ? 'inline-flex items-center gap-2 bg-stone-950 text-white shadow-md shadow-stone-950/15 px-4 py-2.5 rounded-full text-sm font-bold whitespace-nowrap transition-all cursor-pointer'
                      : 'inline-flex items-center gap-2 bg-white text-stone-700 hover:bg-theme-50 hover:text-theme-800 ring-1 ring-stone-200 px-4 py-2.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all cursor-pointer'"
                  >
                    <span class="text-base leading-none" aria-hidden="true">{{ categoryIcons[cat] }}</span>
                    <span>{{ cat }}</span>
                  </button>
                }
              </div>
            </section>

            <!-- Gift Cards Grid -->
            <section class="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-12 sm:pb-16">
              @if (gifts().length === 0) {
                <div class="bg-white rounded-3xl border border-stone-200/80 p-12 text-center max-w-lg mx-auto my-8 shadow-xs">
                  <div class="text-4xl mb-3" aria-hidden="true">🎁</div>
                  <h3 class="text-lg font-bold text-stone-800 mb-1">
                    {{ isAdmin() ? 'הקטלוג ריק' : 'עדיין לא שויכו מתנות לארגון שלכם' }}
                  </h3>
                  <p class="text-sm text-stone-500">
                    {{ isAdmin() ? 'הוסיפו מתנות דרך פאנל הניהול.' : 'מנהל המערכת יוסיף בקרוב את קטלוג המתנות של הארגון.' }}
                  </p>
                </div>
              } @else if (filteredGifts().length === 0) {
                <div class="bg-white rounded-3xl border border-stone-200/80 p-12 text-center max-w-lg mx-auto my-8 shadow-xs">
                  <div class="w-16 h-16 rounded-2xl bg-stone-100 text-stone-400 flex items-center justify-center mx-auto mb-4">
                    <svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <h3 class="text-lg font-bold text-stone-800 mb-1">לא נמצאו מתנות התואמות לסינון</h3>
                  <p class="text-sm text-stone-500 mb-5">נסו לשנות את טווח התקציב, לבחור קטגוריה אחרת או לאפס את החיפוש.</p>
                  <button
                    type="button"
                    (click)="resetFilters()"
                    class="px-5 py-2.5 rounded-xl bg-theme-600 text-white text-sm font-semibold hover:bg-theme-700 transition-colors cursor-pointer"
                  >
                    איפוס כל המסננים
                  </button>
                </div>
              } @else {
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
                  @for (gift of filteredGifts(); track gift.id) {
                    <!-- GIFT CARD (Acts as a direct link to expanded content) -->
                    <article
                      (click)="openGiftDetails(gift)"
                      (keydown.enter)="openGiftDetails(gift)"
                      tabindex="0"
                      role="link"
                      [attr.aria-label]="'צפה בפרטים המלאים של ' + gift.title"
                      [style.animation-delay.ms]="$index * 45"
                      class="gift-card rise group bg-white p-2 flex flex-col cursor-pointer ring-1 ring-stone-900/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-theme-500 relative"
                    >
                      <!-- Card Visual Header -->
                      <div class="relative h-44 sm:h-48 rounded-[20px] overflow-hidden flex items-center justify-center" [style.background]="giftBackground(gift)">

                        @if (gift.imageUrl) {
                          <!-- Uploaded Product Image -->
                          <img [src]="gift.imageUrl" alt="" loading="lazy" class="card-photo absolute inset-0 w-full h-full object-cover" />
                        } @else {
                          <!-- Decorative Subtle Pattern -->
                          <div class="absolute inset-0 opacity-20 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px]"></div>
                          <div class="absolute -bottom-16 -left-16 w-40 h-40 rounded-full bg-white/20 blur-2xl"></div>
                        }
                        <div class="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15"></div>

                        <!-- Category & Optional Badge -->
                        <div class="absolute top-3 right-3 flex flex-wrap gap-1.5 z-10">
                          <span class="px-2.5 py-1 rounded-full bg-white/95 text-stone-900 text-[11px] font-bold shadow-sm">
                            {{ gift.categories[0] }}
                          </span>
                          @if (gift.categories.length > 1) {
                            <span class="px-2 py-1 rounded-full bg-white/95 text-stone-900 text-[11px] font-bold shadow-sm" [title]="gift.categories.slice(1).join(', ')">
                              +{{ gift.categories.length - 1 }}
                            </span>
                          }
                          @if (gift.badge) {
                            <span class="px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/20 text-white text-[11px] font-bold">
                              {{ gift.badge }}
                            </span>
                          }
                        </div>

                        <!-- Wishlist Heart Button (Stops propagation so card click isn't triggered) -->
                        <button
                          type="button"
                          (click)="toggleWishlist(gift.id, $event)"
                          class="absolute top-3 left-3 z-10 w-10 h-10 rounded-full bg-white/95 hover:bg-white flex items-center justify-center text-stone-600 hover:text-rose-500 shadow-md transition-all hover:scale-110 active:scale-90 cursor-pointer"
                          [title]="isWishlisted(gift.id) ? 'הסר מהמועדפים' : 'שמור למועדפים'"
                        >
                          <svg class="w-4.5 h-4.5" [class.text-rose-500]="isWishlisted(gift.id)" [attr.fill]="isWishlisted(gift.id) ? 'currentColor' : 'none'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                          </svg>
                        </button>

                        <!-- Quick Admin Edit Button on Card (Visible to Admin and Org-Manager) -->
                        @if (canManageGifts()) {
                          <button
                            type="button"
                            (click)="startEditGift(gift, $event)"
                            class="absolute bottom-3 left-3 z-10 px-3 py-1.5 rounded-full bg-black/50 hover:bg-theme-600 text-white text-[11px] font-bold backdrop-blur-md flex items-center gap-1 shadow-sm transition-colors cursor-pointer"
                            title="ערוך מתנה זו"
                          >
                            <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                              <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            <span>עריכה</span>
                          </button>
                        }

                        <!-- Central Visual Emblem (only when the product has no image) -->
                        @if (!gift.imageUrl) {
                          <div class="card-visual-zoom w-20 h-20 sm:w-24 sm:h-24 rounded-[24px] bg-white/25 backdrop-blur-md border border-white/40 flex items-center justify-center text-white shadow-2xl" [innerHTML]="iconFor(gift.iconSvg)">
                          </div>
                        }
                      </div>

                      <!-- Card Text Content -->
                      <div class="flex-1 flex flex-col px-3 pt-4 pb-2">
                        <div class="flex items-center justify-between gap-2 text-xs mb-2">
                          <span class="font-semibold text-theme-700 truncate">{{ gift.occasion }}</span>
                          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold shrink-0">
                            <span aria-hidden="true">★</span>
                            <span>{{ gift.rating }}</span>
                            <span class="font-medium opacity-70">({{ gift.reviewsCount }})</span>
                          </span>
                        </div>

                        <h2 class="text-[1.08rem] font-extrabold text-stone-950 group-hover:text-theme-700 transition-colors leading-snug line-clamp-2 sm:min-h-[2.9rem] mb-1.5">
                          {{ gift.title }}
                        </h2>

                        <p class="text-sm text-stone-500 leading-relaxed line-clamp-2 sm:min-h-[2.8rem]">
                          {{ gift.shortDescription }}
                        </p>

                        <!-- Card Footer: Price & CTA -->
                        <div class="mt-4 flex items-end justify-between gap-3">
                          <div class="leading-none">
                            <span class="block text-[10px] font-semibold text-stone-400 mb-1.5">שווי המתנה</span>
                            <span class="text-2xl font-black text-stone-950 tracking-tight">₪{{ gift.price }}</span>
                          </div>
                          <span class="inline-flex items-center gap-2 h-11 pr-4 pl-3 rounded-full bg-stone-950 text-white text-xs font-bold group-hover:bg-theme-600 transition-colors">
                            <span>לפרטים</span>
                            <svg class="w-4 h-4 group-hover:-translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                              <path stroke-linecap="round" stroke-linejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                            </svg>
                          </span>
                        </div>
                      </div>
                    </article>
                  }
                </div>
              }
            </section>
          </div>
        }

        <!-- VIEW 2: EXPANDED GIFT DETAIL PAGE (Triggered by clicking a gift card) -->
        @if (selectedGift(); as gift) {
          <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-20 fade-in">
            
            <!-- Breadcrumb & Back Navigation -->
            <div class="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  (click)="closeGiftDetails()"
                  class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-stone-200 text-stone-700 hover:text-theme-600 hover:border-theme-200 text-sm font-semibold shadow-xs transition-all cursor-pointer"
                >
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                  <span>חזרה לכל המתנות</span>
                </button>

                @if (canManageGifts()) {
                  <button
                    type="button"
                    (click)="startEditGift(gift)"
                    class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
                  >
                    <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    <span>ערוך פרטי מתנה</span>
                  </button>
                }
              </div>

              <nav aria-label="Breadcrumb" class="flex items-center gap-2 text-xs text-stone-500">
                <button type="button" (click)="closeGiftDetails()" class="hover:text-theme-600 cursor-pointer">קטלוג מתנות</button>
                <span>/</span>
                <span class="text-stone-700 font-medium">{{ gift.categories.join(' · ') }}</span>
                <span>/</span>
                <span class="text-theme-600 font-semibold truncate max-w-[160px] sm:max-w-xs">{{ gift.title }}</span>
              </nav>
            </div>

            <!-- Expanded Detail Main Container -->
            <div class="bg-white rounded-3xl border border-stone-200/80 shadow-xl shadow-stone-200/40 overflow-hidden">
              <div class="grid grid-cols-1 lg:grid-cols-12">
                
                <!-- Right Visual Showcase Column -->
                <div class="lg:col-span-5 relative min-h-[300px] lg:min-h-full flex flex-col justify-between p-8 text-white overflow-hidden" [style.background]="giftBackground(gift)">
                  @if (gift.imageUrl) {
                    <img [src]="gift.imageUrl" [alt]="gift.title" class="absolute inset-0 w-full h-full object-cover" />
                    <div class="absolute inset-0 bg-gradient-to-b from-black/45 via-black/10 to-black/60"></div>
                  } @else {
                    <div class="absolute inset-0 opacity-15 bg-[radial-gradient(#ffffff_1.5px,transparent_1.5px)] [background-size:18px_18px]"></div>
                  }
                  
                  <div class="relative z-10 flex items-center justify-between">
                    <span class="px-3.5 py-1.5 rounded-xl bg-white/20 backdrop-blur-md border border-white/30 text-xs font-bold tracking-wide">
                      {{ gift.categories.join(' · ') }}
                    </span>
                    @if (gift.badge) {
                      <span class="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-red-600/90 to-red-700/90 backdrop-blur-md text-white text-xs font-bold shadow-lg">
                        {{ gift.badge }}
                      </span>
                    }
                  </div>

                  <!-- Large Central Icon Showcase -->
                  <div class="relative z-10 my-10 flex flex-col items-center text-center">
                    @if (!gift.imageUrl) {
                      <div class="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-white/20 backdrop-blur-md border border-white/40 flex items-center justify-center shadow-2xl mb-5" [innerHTML]="iconFor(gift.iconSvg)">
                      </div>
                    }
                    <div class="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-black/20 backdrop-blur-xs text-xs font-medium">
                      <span>⭐ {{ gift.rating }} מתוך 5</span>
                      <span class="opacity-60">•</span>
                      <span>{{ gift.reviewsCount }} חוות דעת מאומתות</span>
                    </div>
                  </div>

                  <!-- Value Highlight Box -->
                  <div class="relative z-10 bg-white/15 backdrop-blur-md border border-white/30 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <span class="text-xs text-white/80 block">שווי המתנה המוערך</span>
                      <span class="text-3xl font-extrabold tracking-tight">₪{{ gift.price }}</span>
                    </div>
                    <div class="text-left text-xs text-white/90">
                      <span class="block font-semibold">כולל אריזת מתנה</span>
                      <span class="opacity-80">וברכה אישית מעוצבת</span>
                    </div>
                  </div>
                </div>

                <!-- Left Detailed Information Column -->
                <div class="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between">
                  <div>
                    <div class="flex flex-wrap items-center gap-2 mb-3">
                      <span class="px-3 py-1 rounded-lg bg-theme-50 text-theme-700 text-xs font-bold">
                        מתאים במיוחד ל: {{ gift.occasion }}
                      </span>
                      <span class="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold">
                        ✓ זמין למשלוח מיידי / שובר דיגיטלי
                      </span>
                    </div>

                    <h1 class="text-2xl sm:text-3xl font-extrabold text-stone-900 leading-tight mb-4">
                      {{ gift.title }}
                    </h1>

                    <p class="text-base text-stone-600 leading-relaxed mb-6">
                      {{ gift.fullDescription }}
                    </p>

                    <!-- Why It's a Great Gift Highlight -->
                    <div class="bg-amber-50/70 border border-amber-200/70 rounded-2xl p-4 sm:p-5 mb-7">
                      <div class="flex items-start gap-3">
                        <div class="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                          </svg>
                        </div>
                        <div>
                          <h3 class="text-sm font-bold text-stone-900 mb-1">למה זו מתנה מנצחת?</h3>
                          <p class="text-sm text-stone-700 leading-relaxed">{{ gift.whyItsGreat }}</p>
                        </div>
                      </div>
                    </div>

                    <!-- Two-Column Specs: What's Included & Suitable For -->
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
                      <!-- What's Included -->
                      <div class="bg-stone-50 rounded-2xl p-5 border border-stone-200/60">
                        <h3 class="text-sm font-bold text-stone-900 mb-3 flex items-center gap-2">
                          <svg class="w-4 h-4 text-theme-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                          </svg>
                          <span>מה כלול במארז / בחבילה?</span>
                        </h3>
                        <ul class="space-y-2">
                          @for (item of gift.whatsIncluded; track item) {
                            <li class="flex items-start gap-2 text-sm text-stone-700">
                              <span class="text-emerald-500 font-bold mt-0.5">✓</span>
                              <span>{{ item }}</span>
                            </li>
                          }
                        </ul>
                      </div>

                      <!-- Suitable For & Delivery -->
                      <div class="flex flex-col justify-between gap-4">
                        <div class="bg-stone-50 rounded-2xl p-5 border border-stone-200/60">
                          <h3 class="text-sm font-bold text-stone-900 mb-3 flex items-center gap-2">
                            <svg class="w-4 h-4 text-theme-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                              <path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            <span>למי זה מתאים במיוחד?</span>
                          </h3>
                          <div class="flex flex-wrap gap-1.5">
                            @for (persona of gift.suitableFor; track persona) {
                              <span class="px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-xs font-medium text-stone-700">
                                {{ persona }}
                              </span>
                            }
                          </div>
                        </div>

                        <div class="bg-theme-50/50 rounded-2xl p-4 border border-theme-100 flex items-center gap-3">
                          <svg class="w-5 h-5 text-theme-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <p class="text-xs text-stone-600 leading-relaxed">
                            <strong class="text-stone-800 block">אספקה ומימוש:</strong>
                            {{ gift.deliveryInfo }}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Action Buttons Footer -->
                  <div class="pt-6 border-t border-stone-200/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <button
                      type="button"
                      (click)="selectGiftForRecipient(gift)"
                      class="flex-1 py-3.5 px-6 rounded-2xl bg-theme-600 hover:bg-theme-700 text-white font-bold text-base shadow-lg shadow-theme-600/25 flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
                    >
                      <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      <span>בחירת מתנה זו</span>
                    </button>

                    <button
                      type="button"
                      (click)="toggleWishlist(gift.id)"
                      class="py-3.5 px-5 rounded-2xl border border-stone-200 hover:bg-stone-50 text-stone-700 font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <svg class="w-5 h-5" [class.text-rose-500]="isWishlisted(gift.id)" [attr.fill]="isWishlisted(gift.id) ? 'currentColor' : 'none'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                      </svg>
                      <span>{{ isWishlisted(gift.id) ? 'שמור במועדפים' : 'הוספה להשוואה' }}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- Related Gifts Section -->
            @if (relatedGifts().length > 0) {
              <div class="mt-14">
                <h2 class="text-xl font-extrabold text-stone-900 mb-5">מתנות נוספות שעשויות לעניין אתכם</h2>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  @for (rel of relatedGifts(); track rel.id) {
                    <div
                      (click)="openGiftDetails(rel)"
                      class="gift-card bg-white rounded-2xl border border-stone-200/80 overflow-hidden cursor-pointer flex flex-col justify-between"
                    >
                      <div class="h-32 flex items-center justify-center relative overflow-hidden" [style.background]="giftBackground(rel)">
                        @if (rel.imageUrl) {
                          <img [src]="rel.imageUrl" alt="" loading="lazy" class="card-photo absolute inset-0 w-full h-full object-cover" />
                        } @else {
                          <div class="w-14 h-14 rounded-2xl bg-white/25 backdrop-blur-md flex items-center justify-center text-white" [innerHTML]="iconFor(rel.iconSvg)"></div>
                        }
                        <span class="absolute bottom-2.5 right-3 bg-white/95 px-2.5 py-0.5 rounded-lg text-xs font-extrabold text-stone-900">
                          ₪{{ rel.price }}
                        </span>
                      </div>
                      <div class="p-4">
                        <span class="text-[11px] font-bold text-theme-600 block mb-1">{{ rel.categories.join(' · ') }}</span>
                        <h3 class="text-sm font-bold text-stone-900 line-clamp-1 mb-1">{{ rel.title }}</h3>
                        <p class="text-xs text-stone-500 line-clamp-2">{{ rel.shortDescription }}</p>
                      </div>
                    </div>
                  }
                </div>
              </div>
            }
          </div>
        }
      </main>

      <!-- WISHLIST DRAWER -->
      @if (isWishlistOpen()) {
        <div class="fixed inset-0 z-50 bg-gradient-to-br from-red-900/40 to-stone-900/40 backdrop-blur-xs flex justify-end fade-in" (click)="toggleWishlistDrawer()">
          <div class="bg-white w-full max-w-md h-full shadow-2xl flex flex-col justify-between p-6 overflow-y-auto" (click)="$event.stopPropagation()">
            <div>
              <div class="flex items-center justify-between pb-4 border-b border-stone-200 mb-5">
                <div>
                  <h3 class="text-lg font-extrabold text-stone-900">המועדפים להשוואה ({{ wishlistedGifts().length }})</h3>
                  @if (wishlistPriceRange()) {
                    <p class="text-xs text-stone-500">טווח מחירים: <strong class="text-theme-600">{{ wishlistPriceRange() }}</strong></p>
                  }
                </div>
                <button type="button" (click)="toggleWishlistDrawer()" class="p-2 text-stone-400 hover:text-stone-700 rounded-xl cursor-pointer">
                  <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              @if (wishlistedGifts().length === 0) {
                <div class="text-center py-12">
                  <p class="text-sm font-semibold text-stone-700 mb-1">עדיין לא שמרתם מתנות להשוואה</p>
                  <p class="text-xs text-stone-500">לחצו על אייקון הלב בכרטיסי המתנות כדי לשמור אותן כאן.</p>
                </div>
              } @else {
                <div class="space-y-3">
                  @for (item of wishlistedGifts(); track item.id) {
                    <div class="p-3.5 rounded-2xl border border-stone-200/80 bg-stone-50/70 flex items-center justify-between gap-3">
                      <div class="flex items-center gap-3 min-w-0 cursor-pointer" (click)="openGiftFromWishlist(item)">
                        <div class="w-12 h-12 rounded-xl overflow-hidden flex items-center justify-center text-white shrink-0" [style.background]="giftBackground(item)">
                          @if (item.imageUrl) {
                            <img [src]="item.imageUrl" alt="" class="w-full h-full object-cover" />
                          } @else {
                            <span class="contents" [innerHTML]="iconFor(item.iconSvg)"></span>
                          }
                        </div>
                        <div class="min-w-0">
                          <h4 class="text-sm font-bold text-stone-900 truncate hover:text-theme-600">{{ item.title }}</h4>
                          <span class="text-xs font-extrabold text-theme-600">₪{{ item.price }}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        (click)="toggleWishlist(item.id)"
                        class="p-2 text-stone-400 hover:text-rose-600 rounded-lg cursor-pointer"
                        title="הסר מהמועדפים"
                      >
                        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  }
                </div>
              }
            </div>

            <button
              type="button"
              (click)="toggleWishlistDrawer()"
              class="w-full py-3 rounded-xl bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white text-sm font-bold mt-6 cursor-pointer transition-all shadow-lg"
            >
              סגירה
            </button>
          </div>
        </div>
      }

      <!-- SMART GIFT ADVISOR MODAL -->
      @if (isAdvisorOpen()) {
        <div class="fixed inset-0 z-50 bg-gradient-to-br from-red-900/45 to-stone-900/45 backdrop-blur-xs flex items-center justify-center p-4 fade-in" (click)="toggleAdvisorModal()">
          <div class="bg-white rounded-3xl max-w-md w-full p-7 shadow-2xl border border-stone-200" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-lg font-extrabold text-stone-900">יועץ המתנות החכם ✨</h3>
              <button type="button" (click)="toggleAdvisorModal()" class="p-2 text-stone-400 hover:text-stone-700 rounded-xl cursor-pointer">
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <p class="text-xs text-stone-500 mb-5">בחרו תחום עניין ותקציב רצוי, ואנחנו נסנן עבורכם את ההמלצות המדויקות ביותר:</p>

            <div class="space-y-4">
              <div>
                <label class="block text-xs font-bold text-stone-700 mb-2">תחום עניין עיקרי</label>
                <div class="flex flex-wrap gap-2">
                  @for (cat of advisorCategories(); track cat) {
                    <button
                      type="button"
                      (click)="advisorCategory.set(cat)"
                      [class]="advisorCategory() === cat 
                        ? 'px-3.5 py-2 rounded-xl bg-theme-600 text-white text-xs font-bold cursor-pointer' 
                        : 'px-3.5 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-xs font-medium cursor-pointer'"
                    >
                      {{ cat }}
                    </button>
                  }
                </div>
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 mb-2">מסגרת תקציב</label>
                <select
                  [value]="advisorBudget()"
                  (change)="advisorBudget.set($any($event.target).value)"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm font-semibold bg-stone-50"
                >
                  <option value="all">כל התקציבים</option>
                  <option value="under250">עד 250 ₪</option>
                  <option value="250to500">250 ₪ – 500 ₪</option>
                  <option value="over500">מעל 500 ₪</option>
                </select>
              </div>

              <button
                type="button"
                (click)="applyAdvisorRecommendations()"
                class="w-full py-3 rounded-xl bg-theme-600 hover:bg-theme-700 text-white text-sm font-bold shadow-md mt-2 cursor-pointer"
              >
                הצג מתנות מומלצות עבורי
              </button>
            </div>
          </div>
        </div>
      }

      <!-- GIFT SELECTION CONFIRMATION MODAL -->
      @if (confirmedGift(); as chosen) {
        <div class="fixed inset-0 z-50 bg-gradient-to-br from-red-900/45 to-stone-900/45 backdrop-blur-xs flex items-center justify-center p-4 fade-in" (click)="confirmedGift.set(null)">
          <div class="bg-white rounded-3xl max-w-md w-full p-7 text-center shadow-2xl border border-stone-200" (click)="$event.stopPropagation()">
            <div class="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4">
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 class="text-xl font-extrabold text-stone-900 mb-2">בחירה מצוינת!</h3>
            <p class="text-sm text-stone-600 mb-1">בחרתם את המתנה:</p>
            <p class="text-base font-bold text-theme-600 mb-4">{{ chosen.title }} (₪{{ chosen.price }})</p>
            <p class="text-xs text-stone-500 mb-6">המתנה תיארז בקפידה ותישלח בהתאם לפרטי האספקה שצוינו.</p>
            <div class="flex gap-3">
              <button
                type="button"
                (click)="confirmedGift.set(null)"
                class="flex-1 py-2.5 rounded-xl border border-stone-200 text-stone-600 text-sm font-semibold hover:bg-stone-50 cursor-pointer"
              >
                חזרה
              </button>
              <button
                type="button"
                (click)="finalizeOrder()"
                class="flex-1 py-2.5 rounded-xl bg-theme-600 hover:bg-theme-700 text-white text-sm font-bold shadow-md cursor-pointer"
              >
                אישור וסיום
              </button>
            </div>
          </div>
        </div>
      }

      <!-- ADMIN DATA LOADING & MANAGEMENT MODAL -->
      @if (canManageUsers() && isAdminPanelOpen()) {
        <div class="fixed inset-0 z-50 bg-gradient-to-br from-red-900/50 to-stone-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 fade-in" (click)="closeAdminPanel()">
          <div class="bg-white rounded-3xl max-w-5xl w-full h-[90vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden" (click)="$event.stopPropagation()">
            
            <!-- Modal Header -->
            <div class="px-6 py-4 bg-gradient-to-r from-red-600 via-red-700 to-red-800 text-white flex items-center justify-between gap-4 shrink-0">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center text-white">
                  <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                  </svg>
                </div>
                <div>
                  <h2 class="text-lg font-extrabold">{{ isAdmin() ? 'פאנל ניהול וטעינת נתונים' : 'ניהול משתמשי הארגון' }}</h2>
                  <p class="text-xs text-stone-300">{{ isAdmin() ? 'ניהול הקטלוג, הארגונים והמשתמשים' : 'יצירה וניהול של מנהלי ארגון ומשתמשים בארגון שלכם' }}</p>
                </div>
              </div>
              <button type="button" (click)="closeAdminPanel()" class="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors cursor-pointer">
                <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <!-- Main Navigation Tabs -->
            <div class="px-6 pt-3 bg-stone-50 border-b border-stone-200 flex items-center gap-2 overflow-x-auto shrink-0">
              @if (canManageOrganizations()) {
              <button
                type="button"
                (click)="setAdminTab('orgs')"
                [class]="adminTab() === 'orgs'
                  ? 'px-4 py-2.5 rounded-t-xl bg-white border-t border-x border-stone-200 text-theme-600 font-bold text-sm -mb-px whitespace-nowrap cursor-pointer'
                  : 'px-4 py-2.5 text-stone-600 hover:text-stone-900 font-semibold text-sm whitespace-nowrap cursor-pointer'"
              >
                🏢 ארגונים ומשתמשים
              </button>
              }

              @if (canManageGifts()) {
              <button
                type="button"
                (click)="setAdminTab('gifts')"
                [class]="adminTab() === 'gifts'
                  ? 'px-4 py-2.5 rounded-t-xl bg-white border-t border-x border-stone-200 text-theme-600 font-bold text-sm -mb-px whitespace-nowrap cursor-pointer'
                  : 'px-4 py-2.5 text-stone-600 hover:text-stone-900 font-semibold text-sm whitespace-nowrap cursor-pointer'"
              >
                🎁 מתנות ({{ gifts().length }})
              </button>
              }

              <button
                type="button"
                (click)="setAdminTab('users')"
                [class]="adminTab() === 'users'
                  ? 'px-4 py-2.5 rounded-t-xl bg-white border-t border-x border-stone-200 text-theme-600 font-bold text-sm -mb-px whitespace-nowrap cursor-pointer'
                  : 'px-4 py-2.5 text-stone-600 hover:text-stone-900 font-semibold text-sm whitespace-nowrap cursor-pointer'"
              >
                👥 משתמשים ({{ data.users().length }})
              </button>
            </div>

            <!-- Sub-tabs for Gifts Tab -->
            @if (adminTab() === 'gifts' && canManageGifts()) {
              <div class="px-6 pt-2 bg-white border-b border-stone-200 flex items-center gap-2 overflow-x-auto">
                <button
                  type="button"
                  (click)="setAdminSubTab('gifts-manage')"
                  [class]="adminSubTab() === 'gifts-manage'
                    ? 'px-3 py-2 text-xs font-bold text-theme-600 border-b-2 border-theme-600 cursor-pointer'
                    : 'px-3 py-2 text-xs font-semibold text-stone-600 hover:text-stone-900 cursor-pointer'"
                >
                  📋 ניהול מתנות
                </button>
                <button
                  type="button"
                  (click)="setAdminSubTab('gifts-categories')"
                  [class]="adminSubTab() === 'gifts-categories'
                    ? 'px-3 py-2 text-xs font-bold text-theme-600 border-b-2 border-theme-600 cursor-pointer'
                    : 'px-3 py-2 text-xs font-semibold text-stone-600 hover:text-stone-900 cursor-pointer'"
                >
                  🏷️ שיוך לקטגוריות
                </button>
                <button
                  type="button"
                  (click)="setAdminSubTab('gifts-to-orgs')"
                  [class]="adminSubTab() === 'gifts-to-orgs'
                    ? 'px-3 py-2 text-xs font-bold text-theme-600 border-b-2 border-theme-600 cursor-pointer'
                    : 'px-3 py-2 text-xs font-semibold text-stone-600 hover:text-stone-900 cursor-pointer'"
                >
                  🏢 שיוך לארגונים
                </button>
              </div>
            }

            <!-- Tab Content Body -->
            <div class="p-6 overflow-y-auto flex-1">

              <!-- TAB: ORGANIZATIONS & USERS -->
              @if (canManageOrganizations() && adminTab() === 'orgs') {
                <app-org-admin tab="orgs" (notify)="notify($event)" />
              }

              <!-- TAB: USERS -->
              @if (adminTab() === 'users') {
                <app-org-admin tab="users" (notify)="notify($event)" />
              }

              <!-- TAB: GIFTS -->
              @if (canManageGifts() && adminTab() === 'gifts') {

                <!-- Sub-tab: Gift Management -->
                @if (adminSubTab() === 'gifts-manage') {
                  <div class="space-y-4">
                    <div class="flex items-center justify-between">
                      <div>
                        <h3 class="text-lg font-bold text-stone-900">ניהול מתנות</h3>
                        <p class="text-sm text-stone-500">סה״כ {{ gifts().length }} מתנות • גרור לשינוי סדר</p>
                      </div>
                      <button
                        type="button"
                        (click)="openNewGiftForm(); $event.stopPropagation()"
                        class="px-4 py-2 rounded-xl bg-theme-600 hover:bg-theme-700 text-white text-sm font-bold shadow-md transition-colors"
                      >
                        ➕ הוסף מתנה חדשה
                      </button>
                    </div>

                    <!-- Complete Gift Edit Form (appears when form is open) -->
                    @if (isGiftFormOpen()) {
                      <div class="bg-gradient-to-br from-theme-50 to-accent-50 border-2 border-theme-300 rounded-2xl p-6 shadow-lg max-h-[75vh] overflow-y-auto">
                        <div class="flex items-center justify-between mb-4 sticky top-0 bg-gradient-to-br from-theme-50 to-accent-50 pb-2">
                          <h4 class="text-lg font-bold text-stone-900">
                            {{ editingGiftId() ? 'עריכת מתנה' : 'מתנה חדשה' }}
                          </h4>
                          <button
                            type="button"
                            (click)="closeGiftForm()"
                            class="px-3 py-1 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-700 text-sm font-medium transition-colors"
                          >
                            ביטול ✕
                          </button>
                        </div>

                        <form (submit)="saveSingleGift($event)" class="space-y-4">
                          <!-- Basic Info -->
                          <div class="grid grid-cols-2 gap-4">
                            <div>
                              <label class="block text-sm font-bold text-stone-700 mb-2">שם המתנה *</label>
                              <input
                                type="text"
                                [value]="formTitle()"
                                (input)="formTitle.set($any($event.target).value)"
                                class="w-full px-3 py-2 rounded-lg border border-stone-300 focus:border-theme-500 focus:ring-2 focus:ring-theme-200"
                                placeholder="שם המתנה"
                                required
                              />
                            </div>
                            <div>
                              <label class="block text-sm font-bold text-stone-700 mb-2">מחיר (₪) *</label>
                              <input
                                type="number"
                                [value]="formPrice()"
                                (input)="formPrice.set(+$any($event.target).value)"
                                class="w-full px-3 py-2 rounded-lg border border-stone-300 focus:border-theme-500 focus:ring-2 focus:ring-theme-200"
                                placeholder="290"
                                required
                                min="1"
                              />
                            </div>
                          </div>

                          <div class="grid grid-cols-2 gap-4">
                            <div>
                              <label class="block text-sm font-bold text-stone-700 mb-2">אירוע</label>
                              <input
                                type="text"
                                [value]="formOccasion()"
                                (input)="formOccasion.set($any($event.target).value)"
                                class="w-full px-3 py-2 rounded-lg border border-stone-300 focus:border-theme-500 focus:ring-2 focus:ring-theme-200"
                                placeholder="יום הולדת / אירוע מיוחד"
                              />
                            </div>
                            <div>
                              <label class="block text-sm font-bold text-stone-700 mb-2">תווית (Badge)</label>
                              <input
                                type="text"
                                [value]="formBadge()"
                                (input)="formBadge.set($any($event.target).value)"
                                class="w-full px-3 py-2 rounded-lg border border-stone-300 focus:border-theme-500 focus:ring-2 focus:ring-theme-200"
                                placeholder="חדש בקטלוג / מבצע"
                              />
                            </div>
                          </div>

                          <!-- Descriptions -->
                          <div>
                            <label class="block text-sm font-bold text-stone-700 mb-2">תיאור קצר *</label>
                            <input
                              type="text"
                              [value]="formShortDesc()"
                              (input)="formShortDesc.set($any($event.target).value)"
                              class="w-full px-3 py-2 rounded-lg border border-stone-300 focus:border-theme-500 focus:ring-2 focus:ring-theme-200"
                              placeholder="תיאור קצר של המתנה (1-2 משפטים)"
                              required
                            />
                          </div>

                          <div>
                            <label class="block text-sm font-bold text-stone-700 mb-2">תיאור מלא *</label>
                            <textarea
                              [value]="formFullDesc()"
                              (input)="formFullDesc.set($any($event.target).value)"
                              class="w-full px-3 py-2 rounded-lg border border-stone-300 focus:border-theme-500 focus:ring-2 focus:ring-theme-200"
                              rows="3"
                              placeholder="תיאור מפורט של המתנה"
                              required
                            ></textarea>
                          </div>

                          <div>
                            <label class="block text-sm font-bold text-stone-700 mb-2">למה זו מתנה מנצחת?</label>
                            <textarea
                              [value]="formWhyItsGreat()"
                              (input)="formWhyItsGreat.set($any($event.target).value)"
                              class="w-full px-3 py-2 rounded-lg border border-stone-300 focus:border-theme-500 focus:ring-2 focus:ring-theme-200"
                              rows="2"
                              placeholder="הסבר קצר מדוע המתנה הזו מיוחדת"
                            ></textarea>
                          </div>

                          <!-- Lists -->
                          <div>
                            <label class="block text-sm font-bold text-stone-700 mb-2">מה כלול? (הפרד בפסיק)</label>
                            <input
                              type="text"
                              [value]="formWhatsIncluded()"
                              (input)="formWhatsIncluded.set($any($event.target).value)"
                              class="w-full px-3 py-2 rounded-lg border border-stone-300 focus:border-theme-500 focus:ring-2 focus:ring-theme-200"
                              placeholder="אריזת מתנה יוקרתית, כרטיס ברכה מעוצב, אחריות מלאה"
                            />
                          </div>

                          <div>
                            <label class="block text-sm font-bold text-stone-700 mb-2">מתאים ל... (הפרד בפסיק)</label>
                            <input
                              type="text"
                              [value]="formSuitableFor()"
                              (input)="formSuitableFor.set($any($event.target).value)"
                              class="w-full px-3 py-2 rounded-lg border border-stone-300 focus:border-theme-500 focus:ring-2 focus:ring-theme-200"
                              placeholder="חברים, משפחה, עובדים"
                            />
                          </div>

                          <!-- Image Upload -->
                          <div>
                            <label class="block text-sm font-bold text-stone-700 mb-2">תמונה</label>
                            <div class="flex items-center gap-3">
                              <input
                                type="file"
                                accept="image/*"
                                (change)="onGiftImageSelected($event)"
                                class="flex-1 text-sm"
                              />
                              @if (formImageUrl()) {
                                <img [src]="formImageUrl()" class="w-16 h-16 rounded-lg object-cover border border-stone-200" alt="תצוגה מקדימה" />
                              }
                            </div>
                            @if (imageUploadError()) {
                              <p class="text-xs text-red-600 mt-1">{{ imageUploadError() }}</p>
                            }
                          </div>

                          <!-- Categories Selection -->
                          <div>
                            <label class="block text-sm font-bold text-stone-700 mb-2">קטגוריות</label>
                            <div class="flex flex-wrap gap-2">
                              @for (cat of ['תווי קנייה', 'טכנולוגיה', 'קולינריה', 'חוויות', 'לבית ולמשרד', 'לייף סטייל']; track cat) {
                                <button
                                  type="button"
                                  (click)="toggleFormCategory(cat)"
                                  [class]="formCategories().includes(cat)
                                    ? 'px-3 py-1 rounded-lg bg-theme-600 text-white text-sm font-medium'
                                    : 'px-3 py-1 rounded-lg bg-stone-200 text-stone-700 text-sm font-medium hover:bg-stone-300'"
                                >
                                  {{ cat }}
                                </button>
                              }
                            </div>
                          </div>

                          <!-- Organizations Selection -->
                          <div>
                            <label class="block text-sm font-bold text-stone-700 mb-2">ארגונים רשאים לצפות</label>
                            <div class="flex flex-wrap gap-2">
                              @for (org of data.organizations(); track org.id) {
                                <button
                                  type="button"
                                  (click)="toggleFormOrganization(org.id)"
                                  [class]="formOrgIds().includes(org.id)
                                    ? 'px-3 py-1 rounded-lg bg-blue-600 text-white text-sm font-medium'
                                    : 'px-3 py-1 rounded-lg bg-stone-200 text-stone-700 text-sm font-medium hover:bg-stone-300'"
                                >
                                  {{ org.name }}
                                </button>
                              }
                            </div>
                          </div>

                          <!-- Action Buttons -->
                          <div class="flex items-center gap-4 pt-4 border-t border-stone-300">
                            <button
                              type="submit"
                              [disabled]="isSaving()"
                              class="px-6 py-2 rounded-xl bg-theme-600 hover:bg-theme-700 text-white font-bold shadow-md disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                              {{ isSaving() ? 'שומר...' : (editingGiftId() ? 'שמור שינויים' : 'צור מתנה') }}
                            </button>
                            <button
                              type="button"
                              (click)="closeGiftForm()"
                              class="px-6 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-700 font-bold transition-colors"
                            >
                              ביטול
                            </button>
                          </div>
                        </form>
                      </div>
                    }

                    <div class="bg-white border border-stone-200 rounded-2xl p-4 space-y-2">
                      @for (gift of gifts(); track gift.id) {
                        <div class="flex items-center gap-3 p-3 bg-stone-50 hover:bg-stone-100 rounded-xl transition-colors"
                             [class.opacity-50]="gift.suspended">
                          <div class="flex-1">
                            <div class="flex items-center gap-2">
                              <span class="font-semibold text-stone-900">{{ gift.title }}</span>
                              @if (gift.suspended) {
                                <span class="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 text-xs font-bold">מושעה</span>
                              }
                            </div>
                            <div class="text-xs text-stone-500 mt-0.5">
                              ₪{{ gift.price }} • {{ gift.categories.join(' | ') }}
                            </div>
                          </div>
                          <div class="flex items-center gap-2">
                            <button
                              type="button"
                              (click)="startEditGift(gift, $event)"
                              class="p-2 rounded-lg hover:bg-white text-stone-600 transition-colors"
                              title="עריכה"
                            >
                              ✏️
                            </button>
                            <button
                              type="button"
                              (click)="toggleGiftSuspension(gift); $event.stopPropagation()"
                              class="p-2 rounded-lg hover:bg-white text-stone-600 transition-colors"
                              [title]="gift.suspended ? 'הפעל מחדש' : 'השעה'"
                            >
                              {{ gift.suspended ? '▶️' : '⏸️' }}
                            </button>
                            <button
                              type="button"
                              (click)="confirmDeleteGift(gift); $event.stopPropagation()"
                              class="p-2 rounded-lg hover:bg-rose-50 text-rose-600 transition-colors"
                              title="מחק"
                            >
                              🗑️
                            </button>
                          </div>
                        </div>
                      }
                      @if (gifts().length === 0) {
                        <div class="text-center py-12 text-stone-500">
                          אין מתנות במערכת. לחצו על "הוסף מתנה חדשה" להתחלה.
                        </div>
                      }
                    </div>
                  </div>
                }

                <!-- Sub-tab: Assign to Categories -->
                @if (adminSubTab() === 'gifts-categories') {
                  <div class="space-y-5">
                    <h3 class="text-lg font-bold text-stone-900">שיוך מתנות לקטגוריות</h3>

                    <!-- Filters: Category Selector & Search -->
                    <div class="bg-gradient-to-l from-theme-50 to-accent-50 border border-theme-200/80 rounded-2xl p-4">
                      <div class="grid grid-cols-2 gap-4">
                        <!-- Category Selector -->
                        <div>
                          <label class="block text-sm font-bold text-stone-700 mb-2">קטגוריה:</label>
                          <select
                            [value]="selectedCategoryForGifts()"
                            (change)="selectedCategoryForGifts.set($any($event.target).value)"
                            class="w-full px-4 py-2.5 rounded-xl border border-stone-200 focus:border-theme-500 focus:ring-1 focus:ring-theme-500 text-sm"
                          >
                            <option value="ALL">כל הקטגוריות</option>
                            @for (cat of data.categories(); track cat) {
                              <option [value]="cat">{{ cat }}</option>
                            }
                          </select>
                        </div>

                        <!-- Search Field -->
                        <div>
                          <label class="block text-sm font-bold text-stone-700 mb-2">חיפוש:</label>
                          <input
                            type="text"
                            [value]="categoryAssignmentSearchTerm()"
                            (input)="categoryAssignmentSearchTerm.set($any($event.target).value)"
                            placeholder="חפש מתנה..."
                            class="w-full px-4 py-2.5 rounded-xl border border-stone-200 focus:border-theme-500 focus:ring-1 focus:ring-theme-500 text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    <!-- Dual Picklist -->
                    <div class="grid grid-cols-[1fr_auto_1fr] gap-4 items-start">
                      <!-- Unassigned Gifts -->
                      <div class="bg-white border border-stone-200 rounded-xl p-4">
                        <h4 class="text-sm font-bold text-stone-700 mb-3">
                          @if (selectedCategoryForGifts() === 'ALL') {
                            מתנות ללא קטגוריה ({{ giftsNotInSelectedCategory().length }})
                          } @else {
                            מתנות ללא קטגוריה "{{ selectedCategoryForGifts() }}" ({{ giftsNotInSelectedCategory().length }})
                          }
                        </h4>
                        <div class="space-y-1 max-h-96 overflow-y-auto">
                          @for (gift of giftsNotInSelectedCategory(); track gift.id) {
                            <div
                              class="px-3 py-2 rounded-lg bg-stone-50 hover:bg-theme-50 border border-transparent hover:border-theme-200 cursor-pointer transition-all text-sm"
                              (click)="addGiftToCategory(gift.id, selectedCategoryForGifts())"
                              [class.opacity-50]="selectedCategoryForGifts() === 'ALL'"
                              [class.pointer-events-none]="selectedCategoryForGifts() === 'ALL'"
                            >
                              <div class="font-medium flex items-center gap-2" dir="ltr">
                                <span class="text-theme-600">₪{{ gift.price }}</span>
                                <span class="flex-1 text-right">{{ gift.title }}</span>
                              </div>
                              <div class="text-xs text-stone-500">{{ gift.categories.join(' | ') || 'ללא קטגוריות' }}</div>
                            </div>
                          }
                          @if (giftsNotInSelectedCategory().length === 0) {
                            <div class="text-xs text-stone-400 italic text-center py-8">
                              @if (categoryAssignmentSearchTerm()) {
                                לא נמצאו תוצאות
                              } @else if (selectedCategoryForGifts() === 'ALL') {
                                כל המתנות משויכות לקטגוריות
                              } @else {
                                כל המתנות משויכות לקטגוריה זו
                              }
                            </div>
                          }
                        </div>
                      </div>

                      <!-- Arrow Buttons -->
                      <div class="flex flex-col gap-2 justify-center pt-12">
                        <button
                          type="button"
                          class="p-2 rounded-lg bg-theme-100 hover:bg-theme-200 text-theme-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          title="הוסף את כל המתנות"
                          (click)="addAllGiftsToCategory(selectedCategoryForGifts())"
                          [disabled]="giftsNotInSelectedCategory().length === 0 || selectedCategoryForGifts() === 'ALL'"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          class="p-2 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          title="הסר את כל המתנות"
                          (click)="removeAllGiftsFromCategory(selectedCategoryForGifts())"
                          [disabled]="giftsForSelectedCategory().length === 0 || selectedCategoryForGifts() === 'ALL'"
                        >
                          →
                        </button>
                      </div>

                      <!-- Assigned Gifts -->
                      <div class="bg-white border border-theme-200 rounded-xl p-4">
                        <h4 class="text-sm font-bold text-stone-700 mb-3">
                          @if (selectedCategoryForGifts() === 'ALL') {
                            מתנות משויכות ({{ giftsForSelectedCategory().length }})
                          } @else {
                            מתנות עם קטגוריה "{{ selectedCategoryForGifts() }}" ({{ giftsForSelectedCategory().length }})
                          }
                        </h4>
                        <div class="space-y-1 max-h-96 overflow-y-auto">
                          @for (gift of giftsForSelectedCategory(); track gift.id) {
                            <div
                              class="px-3 py-2 rounded-lg bg-theme-50 hover:bg-stone-50 border border-theme-200 hover:border-stone-200 cursor-pointer transition-all text-sm flex items-start justify-between group"
                              (click)="removeGiftFromCategory(gift.id, selectedCategoryForGifts())"
                              [class.opacity-50]="selectedCategoryForGifts() === 'ALL'"
                              [class.pointer-events-none]="selectedCategoryForGifts() === 'ALL'"
                            >
                              <div class="flex-1">
                                <div class="font-medium flex items-center gap-2" dir="ltr">
                                  <span class="text-theme-600">₪{{ gift.price }}</span>
                                  <span class="flex-1 text-right">{{ gift.title }}</span>
                                </div>
                                <div class="text-xs text-stone-500">{{ gift.categories.join(' | ') }}</div>
                              </div>
                              <span class="text-xs text-stone-400 group-hover:text-stone-600 mt-1">✕</span>
                            </div>
                          }
                          @if (giftsForSelectedCategory().length === 0) {
                            <div class="text-xs text-stone-400 italic text-center py-8">
                              @if (categoryAssignmentSearchTerm()) {
                                לא נמצאו תוצאות
                              } @else {
                                אין מתנות עם קטגוריה זו
                              }
                            </div>
                          }
                        </div>
                      </div>
                    </div>
                  </div>
                }

                <!-- Sub-tab: Assign to Organizations -->
                @if (adminSubTab() === 'gifts-to-orgs') {
                  <div class="space-y-5">
                    <h3 class="text-lg font-bold text-stone-900">שיוך מתנות לארגונים</h3>

                    <!-- Organization Selector -->
                    <div class="bg-gradient-to-l from-theme-50 to-accent-50 border border-theme-200/80 rounded-2xl p-4">
                      <label class="block text-sm font-bold text-stone-700 mb-2">ארגון:</label>
                      <select
                        [value]="selectedOrgForGifts()"
                        (change)="selectedOrgForGifts.set($any($event.target).value)"
                        class="w-full px-4 py-2.5 rounded-xl border border-stone-200 focus:border-theme-500 focus:ring-1 focus:ring-theme-500 text-sm"
                      >
                        <option value="ALL">כל הארגונים</option>
                        @for (org of data.organizations(); track org.id) {
                          <option [value]="org.id">{{ org.name }}</option>
                        }
                      </select>
                    </div>

                    <!-- Category Filter & Search -->
                    <div class="bg-white border border-stone-200 rounded-2xl p-4">
                      <div class="grid grid-cols-2 gap-4">
                        <!-- Category Filter -->
                        <div>
                          <label class="block text-sm font-bold text-stone-700 mb-2">קטגוריה:</label>
                          <select
                            [value]="orgAssignmentCategoryFilter()"
                            (change)="orgAssignmentCategoryFilter.set($any($event.target).value)"
                            class="w-full px-4 py-2.5 rounded-xl border border-stone-200 focus:border-theme-500 focus:ring-1 focus:ring-theme-500 text-sm"
                          >
                            <option value="ALL">כל הקטגוריות</option>
                            @for (cat of data.categories(); track cat) {
                              <option [value]="cat">{{ cat }}</option>
                            }
                          </select>
                        </div>

                        <!-- Search Field -->
                        <div>
                          <label class="block text-sm font-bold text-stone-700 mb-2">חיפוש:</label>
                          <input
                            type="text"
                            [value]="orgAssignmentSearchTerm()"
                            (input)="orgAssignmentSearchTerm.set($any($event.target).value)"
                            placeholder="חפש מתנה..."
                            class="w-full px-4 py-2.5 rounded-xl border border-stone-200 focus:border-theme-500 focus:ring-1 focus:ring-theme-500 text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    <!-- Dual Picklist -->
                    <div class="grid grid-cols-[1fr_auto_1fr] gap-4 items-start">
                      <!-- Unassigned Gifts -->
                      <div class="bg-white border border-stone-200 rounded-xl p-4">
                        <h4 class="text-sm font-bold text-stone-700 mb-3">
                          @if (selectedOrgForGifts() === 'ALL') {
                            מתנות ללא ארגון ({{ giftsNotInSelectedOrg().length }})
                          } @else {
                            מתנות ללא ארגון "{{ selectedOrgName() }}" ({{ giftsNotInSelectedOrg().length }})
                          }
                        </h4>
                        <div class="space-y-1 max-h-96 overflow-y-auto">
                          @for (gift of giftsNotInSelectedOrg(); track gift.id) {
                            <div
                              class="px-3 py-2 rounded-lg bg-stone-50 hover:bg-theme-50 border border-transparent hover:border-theme-200 cursor-pointer transition-all text-sm"
                              (click)="addGiftToOrg(gift.id, selectedOrgForGifts())"
                              [class.opacity-50]="selectedOrgForGifts() === 'ALL'"
                              [class.pointer-events-none]="selectedOrgForGifts() === 'ALL'"
                            >
                              <div class="font-medium flex items-center gap-2" dir="ltr">
                                <span class="text-theme-600">₪{{ gift.price }}</span>
                                <span class="flex-1 text-right">{{ gift.title }}</span>
                              </div>
                              <div class="text-xs text-stone-500">
                                {{ gift.categories.join(' | ') || 'ללא קטגוריות' }}
                              </div>
                              @if (gift.orgIds.length > 0) {
                                <div class="text-xs text-blue-600 mt-1">
                                  🏢 {{ getOrgNamesFromIds(gift.orgIds) }}
                                </div>
                              }
                            </div>
                          }
                          @if (giftsNotInSelectedOrg().length === 0) {
                            <div class="text-xs text-stone-400 italic text-center py-8">
                              @if (orgAssignmentSearchTerm() || orgAssignmentCategoryFilter() !== 'ALL') {
                                לא נמצאו תוצאות
                              } @else if (selectedOrgForGifts() === 'ALL') {
                                כל המתנות משויכות לארגונים
                              } @else {
                                כל המתנות משויכות לארגון זה
                              }
                            </div>
                          }
                        </div>
                      </div>

                      <!-- Arrow Buttons -->
                      <div class="flex flex-col gap-2 justify-center pt-12">
                        <button
                          type="button"
                          class="p-2 rounded-lg bg-theme-100 hover:bg-theme-200 text-theme-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          title="הוסף את כל המתנות"
                          (click)="addAllGiftsToOrg(selectedOrgForGifts())"
                          [disabled]="giftsNotInSelectedOrg().length === 0 || selectedOrgForGifts() === 'ALL'"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          class="p-2 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          title="הסר את כל המתנות"
                          (click)="removeAllGiftsFromOrg(selectedOrgForGifts())"
                          [disabled]="giftsForSelectedOrg().length === 0 || selectedOrgForGifts() === 'ALL'"
                        >
                          →
                        </button>
                      </div>

                      <!-- Assigned Gifts -->
                      <div class="bg-white border border-theme-200 rounded-xl p-4">
                        <h4 class="text-sm font-bold text-stone-700 mb-3">
                          @if (selectedOrgForGifts() === 'ALL') {
                            מתנות משויכות ({{ giftsForSelectedOrg().length }})
                          } @else {
                            מתנות עם ארגון "{{ selectedOrgName() }}" ({{ giftsForSelectedOrg().length }})
                          }
                        </h4>
                        <div class="space-y-1 max-h-96 overflow-y-auto">
                          @for (gift of giftsForSelectedOrg(); track gift.id) {
                            <div
                              class="px-3 py-2 rounded-lg bg-theme-50 hover:bg-stone-50 border border-theme-200 hover:border-stone-200 cursor-pointer transition-all text-sm flex items-start justify-between group"
                              (click)="removeGiftFromOrg(gift.id, selectedOrgForGifts())"
                              [class.opacity-50]="selectedOrgForGifts() === 'ALL'"
                              [class.pointer-events-none]="selectedOrgForGifts() === 'ALL'"
                            >
                              <div class="flex-1">
                                <div class="font-medium flex items-center gap-2" dir="ltr">
                                  <span class="text-theme-600">₪{{ gift.price }}</span>
                                  <span class="flex-1 text-right">{{ gift.title }}</span>
                                </div>
                                <div class="text-xs text-stone-500">
                                  {{ gift.categories.join(' | ') }}
                                </div>
                                <div class="text-xs text-blue-600 mt-1">
                                  🏢 {{ getOrgNamesFromIds(gift.orgIds) }}
                                </div>
                              </div>
                              <span class="text-xs text-stone-400 group-hover:text-stone-600 mt-1">✕</span>
                            </div>
                          }
                          @if (giftsForSelectedOrg().length === 0) {
                            <div class="text-xs text-stone-400 italic text-center py-8">
                              @if (orgAssignmentSearchTerm() || orgAssignmentCategoryFilter() !== 'ALL') {
                                לא נמצאו תוצאות
                              } @else {
                                אין מתנות עם ארגון זה
                              }
                            </div>
                          }
                        </div>
                      </div>
                    </div>
                  </div>
                }

              }

              <!-- OLD TABS - Hidden but kept for reference -->



            </div>
          </div>
        </div>
      }

      <!-- Mobile App Tab Bar -->
      <nav class="md:hidden fixed bottom-3 inset-x-3 z-40 h-16 px-2 grid grid-cols-3 items-center rounded-3xl bg-stone-950/90 backdrop-blur-xl text-white shadow-2xl shadow-stone-950/30 ring-1 ring-white/10" aria-label="ניווט ראשי">
        <button type="button" (click)="goHome()" class="flex flex-col items-center gap-1 text-[11px] font-semibold text-accent-300 cursor-pointer">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          <span>קטלוג</span>
        </button>
        <button type="button" (click)="toggleAdvisorModal()" class="flex flex-col items-center gap-1 text-[11px] font-semibold text-white/75 hover:text-white cursor-pointer">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
          </svg>
          <span>יועץ חכם</span>
        </button>
        <button type="button" (click)="toggleWishlistDrawer()" class="relative flex flex-col items-center gap-1 text-[11px] font-semibold text-white/75 hover:text-white cursor-pointer">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
          <span>מועדפים</span>
          @if (wishlistIds().length > 0) {
            <span class="absolute -top-1 right-1/2 -mr-5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-theme-950 bg-accent-300 rounded-full">
              {{ wishlistIds().length }}
            </span>
          }
        </button>
      </nav>

      <!-- Minimal Footer -->
      <footer class="mt-auto px-3 sm:px-6 lg:px-8 pb-24 md:pb-6">
        <div class="max-w-7xl mx-auto rounded-3xl bg-stone-950 text-stone-400 px-6 py-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div class="flex items-center gap-2.5">
            <span class="font-black text-white text-base tracking-tight">GIFT<span class="text-accent-300">WISE</span></span>
            <span class="text-stone-600">·</span>
            <span>פלטפורמה חכמה לבחירת מתנות</span>
          </div>
          <p class="text-center sm:text-right">כל המתנות כוללות אחריות החלפה גמישה ומשלוח מהיר לכל רחבי הארץ.</p>
        </div>
      </footer>
    </div>
    }
  `
})
export class App {
  readonly categories = computed(() => ['הכל', ...this.data.categories()]);
  readonly giftCategories = computed(() => this.data.categories());
  readonly advisorCategories = computed(() => this.data.categories());
  readonly themePresets = THEME_PRESETS;

  readonly data = inject(DataService);
  private readonly sanitizer = inject(DomSanitizer);

  // Angular strips <svg> from [innerHTML]; only icon markup defined in this file is trusted.
  private readonly trustedIcons = new Map<string, SafeHtml>(
    [...DEFAULT_GIFTS, ...THEME_PRESETS].map(
      (item): [string, SafeHtml] => [item.iconSvg, this.sanitizer.bypassSecurityTrustHtml(item.iconSvg)]
    )
  );

  // Managers get the whole catalog; organization users get only the gifts assigned to their organization
  readonly gifts = this.data.gifts;

  readonly featuredGift = computed(() => this.gifts()[0] ?? null);

  readonly averageRating = computed(() => {
    const list = this.gifts();
    return list.length ? (list.reduce((sum, gift) => sum + gift.rating, 0) / list.length).toFixed(1) : '–';
  });

  readonly categoryIcons: Record<string, string> = {
    'הכל': '🎁',
    'טכנולוגיה': '🎧',
    'קולינריה': '🍷',
    'חוויות': '✨',
    'לבית ולמשרד': '🏡',
    'לייף סטייל': '🌿'
  };

  readonly isAdmin = this.data.isManager;
  readonly canManageUsers = this.data.canManageUsers;
  readonly canManageGifts = this.data.canManageGifts;
  readonly isSuperOrgManager = this.data.isSuperOrgManager;
  readonly canManageOrganizations = this.data.canManageOrganizations;

  readonly collectionLabel = computed(() => {
    const organization = this.data.organization();
    return organization ? `הקולקציה של ${organization.name}` : 'הקולקציה הנבחרת של 2026';
  });

  // Admin Panel State Signals
  isAdminPanelOpen = signal<boolean>(false);
  adminTab = signal<AdminTab>('orgs');
  adminSubTab = signal<AdminSubTab>('orgs-list');
  editingGiftId = signal<string | null>(null);
  isDraggingFile = signal<boolean>(false);
  bulkImportStatus = signal<string>('');

  // Selected organization for filtering
  selectedOrgForFilter = signal<string>('');

  // Category Form Signals
  newCategoryName = signal<string>('');
  editingCategoryIndex = signal<number | null>(null);
  editingCategoryName = signal<string>('');

  // Gift dialog state
  isGiftDialogOpen = signal<boolean>(false);
  editingGift = signal<Gift | null>(null);
  isGiftFormOpen = signal<boolean>(false);

  // Category assignment state (category-centric)
  selectedCategoryForGifts = signal<string>('ALL'); // Default to ALL
  categoryAssignmentSearchTerm = signal<string>('');

  readonly giftsForSelectedCategory = computed(() => {
    const category = this.selectedCategoryForGifts();
    const searchTerm = this.categoryAssignmentSearchTerm().toLowerCase().trim();

    let gifts: Gift[];

    if (category === 'ALL') {
      // Show all gifts that have at least one category
      gifts = this.data.gifts().filter(g => g.categories.length > 0);
    } else {
      gifts = this.data.gifts().filter(g => g.categories.includes(category));
    }

    // Apply search filter
    if (searchTerm) {
      gifts = gifts.filter(g =>
        g.title.toLowerCase().includes(searchTerm) ||
        g.shortDescription.toLowerCase().includes(searchTerm)
      );
    }

    return gifts;
  });

  readonly giftsNotInSelectedCategory = computed(() => {
    const category = this.selectedCategoryForGifts();
    const searchTerm = this.categoryAssignmentSearchTerm().toLowerCase().trim();

    let gifts: Gift[];

    if (category === 'ALL') {
      // Show gifts with no categories at all
      gifts = this.data.gifts().filter(g => g.categories.length === 0);
    } else {
      gifts = this.data.gifts().filter(g => !g.categories.includes(category));
    }

    // Apply search filter
    if (searchTerm) {
      gifts = gifts.filter(g =>
        g.title.toLowerCase().includes(searchTerm) ||
        g.shortDescription.toLowerCase().includes(searchTerm)
      );
    }

    return gifts;
  });

  // Organization assignment state (organization-centric)
  selectedOrgForGifts = signal<string>('ALL'); // 'ALL' or organization ID
  orgAssignmentCategoryFilter = signal<string>('ALL');
  orgAssignmentSearchTerm = signal<string>('');

  readonly giftsForSelectedOrg = computed(() => {
    const orgId = this.selectedOrgForGifts();
    const categoryFilter = this.orgAssignmentCategoryFilter();
    const searchTerm = this.orgAssignmentSearchTerm().toLowerCase().trim();

    let gifts: Gift[];

    if (orgId === 'ALL') {
      // Show all gifts that are assigned to at least one organization
      gifts = this.data.gifts().filter(g => g.orgIds.length > 0);
    } else {
      gifts = this.data.gifts().filter(g => g.orgIds.includes(orgId));
    }

    // Apply category filter
    if (categoryFilter !== 'ALL') {
      gifts = gifts.filter(g => g.categories.includes(categoryFilter));
    }

    // Apply search filter
    if (searchTerm) {
      gifts = gifts.filter(g =>
        g.title.toLowerCase().includes(searchTerm) ||
        g.shortDescription.toLowerCase().includes(searchTerm)
      );
    }

    return gifts;
  });

  readonly giftsNotInSelectedOrg = computed(() => {
    const orgId = this.selectedOrgForGifts();
    const categoryFilter = this.orgAssignmentCategoryFilter();
    const searchTerm = this.orgAssignmentSearchTerm().toLowerCase().trim();

    let gifts: Gift[];

    if (orgId === 'ALL') {
      // Show gifts with no organizations at all
      gifts = this.data.gifts().filter(g => g.orgIds.length === 0);
    } else {
      gifts = this.data.gifts().filter(g => !g.orgIds.includes(orgId));
    }

    // Apply category filter
    if (categoryFilter !== 'ALL') {
      gifts = gifts.filter(g => g.categories.includes(categoryFilter));
    }

    // Apply search filter
    if (searchTerm) {
      gifts = gifts.filter(g =>
        g.title.toLowerCase().includes(searchTerm) ||
        g.shortDescription.toLowerCase().includes(searchTerm)
      );
    }

    return gifts;
  });

  // Helper computed signal for selected organization name
  readonly selectedOrgName = computed(() => {
    const orgId = this.selectedOrgForGifts();
    if (orgId === 'ALL') return '';
    const org = this.data.organizations().find(o => o.id === orgId);
    return org?.name || '';
  });

  // Helper method to get organization names from IDs
  getOrgNamesFromIds(orgIds: string[]): string {
    if (!orgIds || orgIds.length === 0) return '';
    const names = orgIds
      .map(id => this.data.organizations().find(o => o.id === id)?.name)
      .filter(name => name !== undefined);
    return names.join(' | ');
  }

  // Theme Management
  theme = signal<'green' | 'red'>(
    (typeof localStorage !== 'undefined' && localStorage.getItem('theme') === 'red') ? 'red' : 'green'
  );

  toggleTheme(): void {
    const newTheme = this.theme() === 'green' ? 'red' : 'green';
    this.theme.set(newTheme);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('theme', newTheme);
    }

  }

  giftBackground(gift: Gift): string {
    return this.theme() === 'red' ? 'var(--gift-gradient)' : gift.gradient;
  }
  isSaving = signal<boolean>(false);

  // Single Gift Form Signals
  formTitle = signal<string>('');
  formPrice = signal<number>(290);
  formCategories = signal<Category[]>(['תווי קנייה']);
  formOrgIds = signal<string[]>([]);
  formOccasion = signal<string>('יום הולדת / אירוע מיוחד');
  formBadge = signal<string>('');
  formShortDesc = signal<string>('');
  formFullDesc = signal<string>('');
  formWhyItsGreat = signal<string>('');
  formWhatsIncluded = signal<string>('אריזת מתנה יוקרתית, כרטיס ברכה מעוצב, אחריות מלאה');
  formSuitableFor = signal<string>('חברים, משפחה, עובדים');
  formThemeId = signal<string>('indigo-tech');
  formImageUrl = signal<string>('');
  imageUploadError = signal<string>('');

  // UI & Filter State Signals
  searchQuery = signal<string>('');
  // Empty selection means "all categories"
  selectedCategories = signal<string[]>([]);
  selectedBudget = signal<string>('all');
  sortBy = signal<string>('recommended');

  // Navigation / Expanded View State
  selectedGift = signal<Gift | null>(null);

  // Wishlist State
  wishlistIds = signal<string[]>([]);
  isWishlistOpen = signal<boolean>(false);

  // Smart Advisor Modal State
  isAdvisorOpen = signal<boolean>(false);
  advisorCategory = signal<string>('טכנולוגיה');
  advisorBudget = signal<string>('250to500');

  // Confirmation & Toast State
  confirmedGift = signal<Gift | null>(null);
  toastMessage = signal<string | null>(null);

  // Computed Filtered & Sorted Gifts
  filteredGifts = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const categories = this.selectedCategories();
    const budget = this.selectedBudget();
    const sort = this.sortBy();

    const list = this.gifts().filter(gift => {
      const matchesCategory = categories.length === 0 || gift.categories.some(c => categories.includes(c));

      let matchesBudget = true;
      if (budget === 'under250') matchesBudget = gift.price <= 250;
      else if (budget === '250to500') matchesBudget = gift.price > 250 && gift.price <= 500;
      else if (budget === 'over500') matchesBudget = gift.price > 500;

      const matchesQuery = !query ||
        gift.title.toLowerCase().includes(query) ||
        gift.shortDescription.toLowerCase().includes(query) ||
        gift.categories.some(c => c.toLowerCase().includes(query)) ||
        gift.occasion.toLowerCase().includes(query) ||
        gift.suitableFor.some(s => s.toLowerCase().includes(query));

      return matchesCategory && matchesBudget && matchesQuery;
    });

    // Priority vouchers in specific order
    const priorityVouchers = ['תו הזהב', 'בי פארם', 'יש חסד'];
    const featured: Gift[] = [];
    const remaining: Gift[] = [];

    list.forEach(gift => {
      const priorityIndex = priorityVouchers.findIndex(name => gift.title.includes(name));
      if (priorityIndex !== -1) {
        featured[priorityIndex] = gift;
      } else {
        remaining.push(gift);
      }
    });

    // Apply sorting to remaining gifts only
    let sortedRemaining = remaining;
    if (sort === 'priceAsc') {
      sortedRemaining = [...remaining].sort((a, b) => a.price - b.price);
    } else if (sort === 'priceDesc') {
      sortedRemaining = [...remaining].sort((a, b) => b.price - a.price);
    } else if (sort === 'rating') {
      sortedRemaining = [...remaining].sort((a, b) => b.rating - a.rating);
    }

    // Return featured vouchers first, then sorted remaining
    return [...featured.filter(Boolean), ...sortedRemaining];
  });

  // Computed Related Gifts for Detail View
  relatedGifts = computed(() => {
    const current = this.selectedGift();
    if (!current) return [];
    const sharesCategory = (g: Gift) => g.categories.some(c => current.categories.includes(c));
    const others = this.gifts().filter(g => g.id !== current.id);
    return [...others.filter(sharesCategory), ...others.filter(g => !sharesCategory(g))].slice(0, 3);
  });

  // Computed Wishlisted Gift Objects
  wishlistedGifts = computed(() => {
    const ids = this.wishlistIds();
    return this.gifts().filter(g => ids.includes(g.id));
  });

  wishlistPriceRange = computed(() => {
    const items = this.wishlistedGifts();
    if (items.length === 0) return '';
    const prices = items.map(i => i.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return min === max ? `₪${min}` : `₪${min} – ₪${max}`;
  });

  iconFor(iconSvg: string): SafeHtml {
    return this.trustedIcons.get(iconSvg) ?? this.trustedIcons.get(THEME_PRESETS[0].iconSvg)!;
  }

  // Event Handlers
  onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input.value);
  }

  clearSearch(): void {
    this.searchQuery.set('');
  }

  isCategorySelected(category: string): boolean {
    const selected = this.selectedCategories();
    return category === 'הכל' ? selected.length === 0 : selected.includes(category);
  }

  toggleCategory(category: string): void {
    if (category === 'הכל') {
      this.selectedCategories.set([]);
      return;
    }
    this.selectedCategories.update(selected =>
      selected.includes(category) ? selected.filter(c => c !== category) : [...selected, category]
    );
  }

  onBudgetChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.selectedBudget.set(select.value);
  }

  onSortChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.sortBy.set(select.value);
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.selectedCategories.set([]);
    this.selectedBudget.set('all');
    this.sortBy.set('recommended');
  }

  // Navigation between Card Grid & Expanded Content
  openGiftDetails(gift: Gift): void {
    this.selectedGift.set(gift);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  closeGiftDetails(): void {
    this.selectedGift.set(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  goHome(): void {
    this.selectedGift.set(null);
    this.resetFilters();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Wishlist Actions
  isWishlisted(id: string): boolean {
    return this.wishlistIds().includes(id);
  }

  toggleWishlist(id: string, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    const current = this.wishlistIds();
    if (current.includes(id)) {
      this.wishlistIds.set(current.filter(item => item !== id));
      this.showToast('המתנה הוסרה מרשימת המועדפים');
    } else {
      this.wishlistIds.set([...current, id]);
      this.showToast('המתנה נשמרה במועדפים להשוואה');
    }
  }

  toggleWishlistDrawer(): void {
    this.isWishlistOpen.update(v => !v);
  }

  openGiftFromWishlist(gift: Gift): void {
    this.isWishlistOpen.set(false);
    this.openGiftDetails(gift);
  }

  // Smart Advisor Actions
  toggleAdvisorModal(): void {
    this.isAdvisorOpen.update(v => !v);
  }

  applyAdvisorRecommendations(): void {
    this.selectedGift.set(null);
    this.selectedCategories.set([this.advisorCategory()]);
    this.selectedBudget.set(this.advisorBudget());
    this.searchQuery.set('');
    this.isAdvisorOpen.set(false);
    this.showToast(`הוצגו מתנות מומלצות בקטגוריית ${this.advisorCategory()}`);
  }

  // Gift Selection Confirmation
  selectGiftForRecipient(gift: Gift): void {
    this.confirmedGift.set(gift);
  }

  finalizeOrder(): void {
    const gift = this.confirmedGift();
    this.confirmedGift.set(null);
    if (gift) {
      this.showToast(`המתנה "${gift.title}" אושרה ונשמרה עבורך!`);
    }
  }

  private showToast(message: string): void {
    this.toastMessage.set(message);
    setTimeout(() => {
      if (this.toastMessage() === message) {
        this.toastMessage.set(null);
      }
    }, 3200);
  }

  // =========================================================================
  // SESSION & SERVER HELPERS
  // =========================================================================
  async logout(): Promise<void> {
    this.isAdminPanelOpen.set(false);
    this.isWishlistOpen.set(false);
    this.isAdvisorOpen.set(false);
    this.editingGiftId.set(null);
    this.selectedGift.set(null);
    this.confirmedGift.set(null);
    this.wishlistIds.set([]);
    this.resetFilters();
    try {
      await this.data.signOutUser();
    } catch (error) {
      this.showToast(describeError(error));
    }
  }

  notify(message: string): void {
    this.showToast(message);
  }

  private allOrganizationIds(): string[] {
    return this.data.organizations().map(org => org.id);
  }

  // Runs a catalog change against the server and tells the manager whether it was saved
  private async persist(action: () => Promise<void>, successMessage: string): Promise<boolean> {
    try {
      await action();
      this.showToast(successMessage);
      return true;
    } catch (error) {
      this.showToast(describeError(error));
      return false;
    }
  }

  // =========================================================================
  // ADMIN PANEL & DATA LOADING ACTIONS
  // =========================================================================
  openAdminPanel(tab: AdminTab = 'gifts'): void {
    if (!this.canManageUsers()) return;

    // Determine which tab to open based on permissions
    let targetTab = tab;
    if (!this.canManageOrganizations() && tab === 'orgs') {
      targetTab = 'users'; // regular org-managers can't access orgs tab
    }
    if (!this.canManageGifts() && tab === 'gifts') {
      targetTab = 'users'; // users without gift permissions default to users tab
    }

    // Set default sub-tabs
    if (targetTab === 'orgs') {
      this.adminSubTab.set('orgs-list');
    } else if (targetTab === 'gifts') {
      this.adminSubTab.set('gifts-manage');
    }

    this.adminTab.set(targetTab);
    this.bulkImportStatus.set('');
    this.isAdminPanelOpen.set(true);
  }

  closeAdminPanel(): void {
    this.isAdminPanelOpen.set(false);
  }

  setAdminTab(tab: AdminTab): void {
    // Check permissions for the requested tab
    if (tab === 'orgs' && !this.canManageOrganizations()) return; // System managers and super org-managers can access orgs
    if (tab === 'gifts' && !this.canManageGifts()) return; // Need gift permissions
    if (tab === 'users' && !this.canManageUsers()) return; // Need user permissions

    this.adminTab.set(tab);

    // Set default sub-tabs
    if (tab === 'orgs') {
      this.adminSubTab.set('orgs-list');
    } else if (tab === 'gifts') {
      this.adminSubTab.set('gifts-manage');
    }

    this.editingGiftId.set(null);
  }

  setAdminSubTab(subTab: AdminSubTab): void {
    this.adminSubTab.set(subTab);
  }

  openNewGiftForm(): void {
    this.editingGiftId.set(null);
    this.formTitle.set('');
    this.formPrice.set(290);
    this.formCategories.set(['תווי קנייה']);
    // A new gift is visible to every organization unless the manager unticks some
    this.formOrgIds.set(this.allOrganizationIds());
    this.formOccasion.set('יום הולדת / אירוע מיוחד');
    this.formBadge.set('');
    this.formShortDesc.set('');
    this.formFullDesc.set('');
    this.formWhyItsGreat.set('');
    this.formWhatsIncluded.set('אריזת מתנה יוקרתית, כרטיס ברכה מעוצב, אחריות מלאה');
    this.formSuitableFor.set('חברים, משפחה, עובדים');
    this.formThemeId.set('indigo-tech');
    this.formImageUrl.set('');
    this.imageUploadError.set('');
    this.isGiftFormOpen.set(true);
  }

  closeGiftForm(): void {
    this.isGiftFormOpen.set(false);
    this.editingGiftId.set(null);
  }

  resetGiftForm(): void {
    this.closeGiftForm();
  }

  async onGiftImageSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.imageUploadError.set('יש לבחור קובץ תמונה (JPG, PNG או WebP).');
      return;
    }

    try {
      // Small enough to be stored inside the gift's database document
      this.formImageUrl.set(await resizeImage(file, { maxSide: 960, format: 'image/jpeg', quality: 0.82 }));
      this.imageUploadError.set('');
    } catch {
      this.imageUploadError.set('לא ניתן לקרוא את התמונה. נסו קובץ אחר.');
    }
  }

  startEditGift(gift: Gift, event?: Event): void {
    if (event) event.stopPropagation();
    if (!this.canManageGifts()) return;

    this.editingGiftId.set(gift.id);
    this.formTitle.set(gift.title);
    this.formPrice.set(gift.price);
    this.formCategories.set([...gift.categories]);
    this.formOrgIds.set([...gift.orgIds]);
    this.formOccasion.set(gift.occasion);
    this.formBadge.set(gift.badge || '');
    this.formShortDesc.set(gift.shortDescription);
    this.formFullDesc.set(gift.fullDescription);
    this.formWhyItsGreat.set(gift.whyItsGreat);
    this.formWhatsIncluded.set(gift.whatsIncluded.join(', '));
    this.formSuitableFor.set(gift.suitableFor.join(', '));

    const matchedPreset = THEME_PRESETS.find(p => p.gradient === gift.gradient);
    this.formThemeId.set(matchedPreset ? matchedPreset.id : 'indigo-tech');
    this.formImageUrl.set(gift.imageUrl ?? '');
    this.imageUploadError.set('');

    this.adminTab.set('gifts');
    this.adminSubTab.set('gifts-manage');
    this.isAdminPanelOpen.set(true);
    this.isGiftFormOpen.set(true);
  }

  toggleFormCategory(category: Category): void {
    this.formCategories.update(selected => {
      if (!selected.includes(category)) return [...selected, category];
      // A gift always keeps at least one category
      return selected.length > 1 ? selected.filter(c => c !== category) : selected;
    });
  }

  toggleFormOrganization(orgId: string): void {
    this.formOrgIds.update(ids => (ids.includes(orgId) ? ids.filter(id => id !== orgId) : [...ids, orgId]));
  }

  async saveSingleGift(event: Event): Promise<void> {
    event.preventDefault();
    const title = this.formTitle().trim();
    const shortDescription = this.formShortDesc().trim();
    const fullDescription = this.formFullDesc().trim();
    if (!title || !shortDescription || !fullDescription || this.isSaving()) return;

    const preset = THEME_PRESETS.find(p => p.id === this.formThemeId()) || THEME_PRESETS[0];
    const includedList = this.formWhatsIncluded()
      .split(/[\n,]+/)
      .map(s => s.trim())
      .filter(Boolean);
    const suitableList = this.formSuitableFor()
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    const existing = this.gifts().find(g => g.id === this.editingGiftId());
    const shared = {
      title,
      price: Math.max(1, Number(this.formPrice()) || 100),
      categories: this.formCategories(),
      occasion: this.formOccasion().trim() || 'כל אירוע',
      shortDescription,
      fullDescription,
      gradient: preset.gradient,
      iconSvg: preset.iconSvg,
      imageUrl: this.formImageUrl() || undefined,
      orgIds: this.formOrgIds()
    };
    const gift: Gift = existing
      ? {
          ...existing,
          ...shared,
          badge: this.formBadge().trim() || undefined,
          whyItsGreat: this.formWhyItsGreat().trim() || 'מתנה איכותית שנבחרה בקפידה על ידי צוות האתר.',
          whatsIncluded: includedList.length > 0 ? includedList : ['אריזת מתנה מהודרת'],
          suitableFor: suitableList.length > 0 ? suitableList : ['כל אחד']
        }
      : {
          ...shared,
          id: 'gift-' + Date.now(),
          badge: this.formBadge().trim() || 'חדש בקטלוג',
          whyItsGreat: this.formWhyItsGreat().trim() || 'מתנה מיוחדת המשלבת איכות, מחשבה וסטייל.',
          whatsIncluded: includedList.length > 0 ? includedList : ['אריזת מתנה מהודרת', 'כרטיס ברכה אישי'],
          suitableFor: suitableList.length > 0 ? suitableList : ['חברים ומשפחה'],
          deliveryInfo: 'משלוח מהיר עד הבית תוך 1–2 ימי עסקים.',
          rating: 5.0,
          reviewsCount: 1,
          createdAt: Date.now()
        };

    this.isSaving.set(true);
    const saved = await this.persist(
      () => this.data.saveGift(gift),
      existing ? `המתנה "${title}" עודכנה בהצלחה!` : `המתנה "${title}" נוספה לקטלוג!`
    );
    this.isSaving.set(false);
    // On failure the form stays open so nothing typed is lost
    if (!saved) return;

    if (this.selectedGift()?.id === gift.id) {
      this.selectedGift.set(gift);
    }
    this.closeGiftForm();
  }

  async deleteGift(id: string): Promise<void> {
    if (!(await this.persist(() => this.data.deleteGift(id), 'המתנה הוסרה מהקטלוג'))) return;
    if (this.selectedGift()?.id === id) {
      this.selectedGift.set(null);
    }
  }

  async resetCatalogToDefault(): Promise<void> {
    const organizationIds = this.allOrganizationIds();
    const defaults = DEFAULT_GIFTS.map(gift => ({ ...gift, orgIds: organizationIds }));
    if (await this.persist(() => this.data.replaceCatalog(defaults), 'הקטלוג אופס לברירת המחדל בהצלחה')) {
      this.selectedGift.set(null);
    }
  }

  // =========================================================================
  // CATEGORY MANAGEMENT
  // =========================================================================
  async addNewCategory(event: Event): Promise<void> {
    event.preventDefault();
    const name = this.newCategoryName().trim();
    if (!name) return;

    if (await this.persist(() => this.data.addCategory(name), `הקטגוריה "${name}" נוספה בהצלחה!`)) {
      this.newCategoryName.set('');
    }
  }

  startEditCategory(index: number, category: string): void {
    this.editingCategoryIndex.set(index);
    this.editingCategoryName.set(category);
  }

  cancelEditCategory(): void {
    this.editingCategoryIndex.set(null);
    this.editingCategoryName.set('');
  }

  async saveEditedCategory(event: Event): Promise<void> {
    event.preventDefault();
    const index = this.editingCategoryIndex();
    if (index === null) return;

    const oldName = this.data.categories()[index];
    const newName = this.editingCategoryName().trim();
    if (!newName || oldName === newName) {
      this.cancelEditCategory();
      return;
    }

    if (await this.persist(() => this.data.updateCategory(oldName, newName), `הקטגוריה עודכנה ל"${newName}"!`)) {
      this.cancelEditCategory();
    }
  }

  async deleteExistingCategory(category: string): Promise<void> {
    if (!confirm(`האם אתם בטוחים שברצונכם למחוק את הקטגוריה "${category}"?`)) return;
    await this.persist(() => this.data.deleteCategory(category), `הקטגוריה "${category}" נמחקה בהצלחה!`);
  }

  async moveCategoryUp(index: number): Promise<void> {
    if (index === 0) return;
    const categories = [...this.data.categories()];
    [categories[index - 1], categories[index]] = [categories[index], categories[index - 1]];
    await this.persist(() => this.data.reorderCategories(categories), 'סדר הקטגוריות עודכן!');
  }

  async moveCategoryDown(index: number): Promise<void> {
    const categories = [...this.data.categories()];
    if (index === categories.length - 1) return;
    [categories[index], categories[index + 1]] = [categories[index + 1], categories[index]];
    await this.persist(() => this.data.reorderCategories(categories), 'סדר הקטגוריות עודכן!');
  }

  // =========================================================================
  // GIFT MANAGEMENT (NEW UI)
  // =========================================================================
  // Legacy method - kept for compatibility but not used anymore
  openGiftDialog(gift: Gift | null): void {
    if (gift) {
      this.startEditGift(gift);
    } else {
      this.resetGiftForm();
    }
  }

  async toggleGiftSuspension(gift: Gift): Promise<void> {
    const newState = !gift.suspended;
    const message = newState ? `המתנה "${gift.title}" הושעתה` : `המתנה "${gift.title}" הופעלה מחדש`;
    await this.persist(() => this.data.suspendGift(gift.id, newState), message);
  }

  async confirmDeleteGift(gift: Gift): Promise<void> {
    if (!confirm(`האם אתם בטוחים שברצונכם למחוק את המתנה "${gift.title}"?`)) return;
    await this.deleteGift(gift.id);
  }

  // Category Assignment Methods (Category-Centric)
  async addGiftToCategory(giftId: string, category: string): Promise<void> {
    const gift = this.data.gifts().find(g => g.id === giftId);
    if (!gift) return;

    const updatedCategories = [...gift.categories, category];
    await this.persist(
      () => this.data.updateGift(giftId, { categories: updatedCategories }),
      `המתנה "${gift.title}" נוספה לקטגוריה "${category}"`
    );
  }

  async removeGiftFromCategory(giftId: string, category: string): Promise<void> {
    const gift = this.data.gifts().find(g => g.id === giftId);
    if (!gift) return;

    const updatedCategories = gift.categories.filter(c => c !== category);
    await this.persist(
      () => this.data.updateGift(giftId, { categories: updatedCategories }),
      `המתנה "${gift.title}" הוסרה מהקטגוריה "${category}"`
    );
  }

  async addAllGiftsToCategory(category: string): Promise<void> {
    const giftsNotInCategory = this.giftsNotInSelectedCategory();
    if (giftsNotInCategory.length === 0) return;

    const promises = giftsNotInCategory.map(gift => {
      const updatedCategories = [...gift.categories, category];
      return this.data.updateGift(gift.id, { categories: updatedCategories });
    });

    try {
      await Promise.all(promises);
      this.showToast(`כל המתנות (${giftsNotInCategory.length}) נוספו לקטגוריה "${category}"`);
    } catch (error) {
      console.error('Error adding all gifts to category:', error);
      this.showToast('שגיאה בהוספת המתנות לקטגוריה');
    }
  }

  async removeAllGiftsFromCategory(category: string): Promise<void> {
    const giftsInCategory = this.giftsForSelectedCategory();
    if (giftsInCategory.length === 0) return;

    const promises = giftsInCategory.map(gift => {
      const updatedCategories = gift.categories.filter(c => c !== category);
      return this.data.updateGift(gift.id, { categories: updatedCategories });
    });

    try {
      await Promise.all(promises);
      this.showToast(`כל המתנות (${giftsInCategory.length}) הוסרו מהקטגוריה "${category}"`);
    } catch (error) {
      console.error('Error removing all gifts from category:', error);
      this.showToast('שגיאה בהסרת המתנות מהקטגוריה');
    }
  }

  // Organization Assignment Methods (Organization-Centric)
  async addGiftToOrg(giftId: string, orgId: string): Promise<void> {
    if (orgId === 'ALL') return; // Can't add to "all"

    const gift = this.data.gifts().find(g => g.id === giftId);
    if (!gift) return;

    const updatedOrgIds = [...gift.orgIds, orgId];
    const orgName = this.data.organizations().find(o => o.id === orgId)?.name || '';
    await this.persist(
      () => this.data.updateGift(giftId, { orgIds: updatedOrgIds }),
      `המתנה "${gift.title}" נוספה לארגון "${orgName}"`
    );
  }

  async removeGiftFromOrg(giftId: string, orgId: string): Promise<void> {
    if (orgId === 'ALL') return; // Can't remove from "all"

    const gift = this.data.gifts().find(g => g.id === giftId);
    if (!gift) return;

    const updatedOrgIds = gift.orgIds.filter(id => id !== orgId);
    const orgName = this.data.organizations().find(o => o.id === orgId)?.name || '';
    await this.persist(
      () => this.data.updateGift(giftId, { orgIds: updatedOrgIds }),
      `המתנה "${gift.title}" הוסרה מהארגון "${orgName}"`
    );
  }

  async addAllGiftsToOrg(orgId: string): Promise<void> {
    if (orgId === 'ALL') return;

    const giftsNotInOrg = this.giftsNotInSelectedOrg();
    if (giftsNotInOrg.length === 0) return;

    const orgName = this.data.organizations().find(o => o.id === orgId)?.name || '';
    const promises = giftsNotInOrg.map(gift => {
      const updatedOrgIds = [...gift.orgIds, orgId];
      return this.data.updateGift(gift.id, { orgIds: updatedOrgIds });
    });

    try {
      await Promise.all(promises);
      this.showToast(`כל המתנות (${giftsNotInOrg.length}) נוספו לארגון "${orgName}"`);
    } catch (error) {
      console.error('Error adding all gifts to org:', error);
      this.showToast('שגיאה בהוספת המתנות לארגון');
    }
  }

  async removeAllGiftsFromOrg(orgId: string): Promise<void> {
    if (orgId === 'ALL') return;

    const giftsInOrg = this.giftsForSelectedOrg();
    if (giftsInOrg.length === 0) return;

    const orgName = this.data.organizations().find(o => o.id === orgId)?.name || '';
    const promises = giftsInOrg.map(gift => {
      const updatedOrgIds = gift.orgIds.filter(id => id !== orgId);
      return this.data.updateGift(gift.id, { orgIds: updatedOrgIds });
    });

    try {
      await Promise.all(promises);
      this.showToast(`כל המתנות (${giftsInOrg.length}) הוסרו מהארגון "${orgName}"`);
    } catch (error) {
      console.error('Error removing all gifts from org:', error);
      this.showToast('שגיאה בהסרת המתנות מהארגון');
    }
  }

  // Helper method to get organization by ID
  getOrganizationById(id: string) {
    return this.data.organizations().find(o => o.id === id);
  }

  // =========================================================================
  // BULK IMPORT (SAMPLE PACK, CSV & JSON PARSING)
  // =========================================================================
  async loadSampleBulkPack(): Promise<void> {
    const now = Date.now();
    const samplePack: Gift[] = [
      {
        id: 'bulk-projector-' + Date.now(),
        title: 'מקרן קולנוע ביתי נייד MiniCinema HD',
        shortDescription: 'הופך כל קיר למסך קולנוע 100 אינץ׳ עם רמקול מובנה וחיבור אלחוטי לנייד.',
        fullDescription: 'מקרן כיס חכם בעל רזולוציה גבוהה, תיקון זווית אוטומטי וסוללה נטענת המאפשרת הקרנת סרטים בחצר, בסלון או בקמפינג ללא צורך בכבלים.',
        whyItsGreat: 'חוויית צפייה משותפת ומפתיעה שמשדרגת כל ערב ביתי או מפגש חברים.',
        price: 540,
        category: 'טכנולוגיה',
        occasion: 'יום הולדת / מתנה למשפחה',
        gradient: THEME_PRESETS[0].gradient,
        iconSvg: THEME_PRESETS[0].iconSvg,
        whatsIncluded: ['מקרן MiniCinema HD', 'חצובה שולחנית מתכווננת', 'שלט רחוק וכבל HDMI'],
        suitableFor: ['חובבי סרטים', 'משפחות', 'סטודנטים'],
        deliveryInfo: 'משלוח שליח עד הבית תוך 1–2 ימי עסקים.',
        rating: 4.9,
        reviewsCount: 24,
        badge: 'חדש מטעינת מנהל'
      },
      {
        id: 'bulk-cocktail-' + (Date.now() + 1),
        title: 'מארז מיקסולוגיה וקוקטיילים ביתי GoldBar',
        shortDescription: 'שייקר נירוסטה מוזהב, כוסות קריסטל, סירופים טבעיים וספר מתכונים.',
        fullDescription: 'ערכה שלמה להכנת קוקטיילים ברמת בר יוקרתי בבית. כוללת כלים מקצועיים מעוצבים ותמציות בוטניות טבעיות להכנת 12 קוקטיילים קלאסיים ומודרניים.',
        whyItsGreat: 'מתנה חגיגית, מרשימה וכיפית שמכניסה אווירת מסיבה ואירוח לכל בית.',
        price: 310,
        category: 'קולינריה',
        occasion: 'חנוכת בית / אירוח',
        gradient: THEME_PRESETS[1].gradient,
        iconSvg: THEME_PRESETS[1].iconSvg,
        whatsIncluded: ['שייקר, מסננת, כפית בר וג׳יגר מוזהב', '2 כוסות קריסטל מעוצבות', '3 סירופים טבעיים בעבודת יד'],
        suitableFor: ['מארחים', 'חברים טובים', 'זוגות'],
        deliveryInfo: 'משלוח עד הבית באריזת מתנה קשיחה.',
        rating: 4.8,
        reviewsCount: 19,
        badge: 'חדש מטעינת מנהל'
      },
      {
        id: 'bulk-balloon-' + (Date.now() + 2),
        title: 'טיסה בכדור פורח מעל עמק יזרעאל',
        shortDescription: 'ריחוף שקט בזריחה מעל נופי העמק כולל שמפניה וארוחת בוקר כפרית.',
        fullDescription: 'חוויה של פעם בחיים המתחילה עם זריחה, ניפוח הכדור הפורח והמראה רכה אל מול נופי הגליל והעמק, ומסתיימת בהרמת כוסית שמפניה וארוחת בוקר עשירה בשטח.',
        whyItsGreat: 'מתנת שיא בלתי נשכחת לאירועים מיוחדים באמת כמו יום הולדת עגול או יום נישואין.',
        price: 890,
        category: 'חוויות',
        occasion: 'יום הולדת עגול / יום נישואין',
        gradient: THEME_PRESETS[2].gradient,
        iconSvg: THEME_PRESETS[2].iconSvg,
        whatsIncluded: ['טיסת כדור פורח של כשעה', 'הרמת כוסית שמפניה בנחיתה', 'ארוחת בוקר כפרית מלאה ותעודת טיסה'],
        suitableFor: ['זוגות', 'הורים', 'חובבי ריגושים'],
        deliveryInfo: 'שובר מתנה דיגיטלי בתוקף לשנתיים.',
        rating: 5.0,
        reviewsCount: 41,
        badge: 'חוויית פרימיום'
      }
    ].map((seed, index) => normalizeGift({ ...seed, orgIds: this.allOrganizationIds(), createdAt: now - index }));

    const saved = await this.persist(() => this.data.addGifts(samplePack), '3 מתנות לדוגמה נטענו ומוצגות כעת באתר');
    this.bulkImportStatus.set(saved ? '✓ נטענו בהצלחה 3 מתנות חדשות לקטלוג!' : '❌ שמירת המתנות בשרת נכשלה. נסו שוב.');
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDraggingFile.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDraggingFile.set(false);
  }

  onFileDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDraggingFile.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.processUploadedFile(file);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.processUploadedFile(file);
      input.value = '';
    }
  }

  private async processUploadedFile(file: File): Promise<void> {
    this.bulkImportStatus.set('מעבד קובץ...');
    const fileName = file.name.toLowerCase();

    let imported: Gift[] = [];
    try {
      if (fileName.endsWith('.xlsx')) {
        imported = await this.parseExcelGifts(file);
      } else if (fileName.endsWith('.csv')) {
        imported = await this.parseCsvGiftsFromFile(file);
      } else {
        this.bulkImportStatus.set('❌ פורמט קובץ לא נתמך. יש להעלות קובץ Excel (.xlsx) או CSV.');
        return;
      }
    } catch {
      this.bulkImportStatus.set('❌ שגיאה בקריאת הקובץ. ודאו שהמבנה תואם לקובץ הדוגמה.');
      return;
    }

    if (imported.length === 0) {
      this.bulkImportStatus.set('⚠️ לא נמצאו שורות מתנה תקינות בקובץ.');
      return;
    }

    const saved = await this.persist(
      () => this.data.addGifts(imported),
      `נטענו בהצלחה ${imported.length} מתנות מהקובץ`
    );
    this.bulkImportStatus.set(
      saved ? `✓ ייבוא הושלם: נוספו ${imported.length} מתנות חדשות לקטלוג!` : '❌ שמירת המתנות בשרת נכשלה. נסו שוב.'
    );
  }

  private async parseExcelGifts(file: File): Promise<Gift[]> {
    const XLSX = await import('xlsx');
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data, { type: 'array' });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);

    return rows
      .filter(item => item && (item['title'] || item['name'] || item['שם']))
      .map((item, idx) => this.normalizeImportedRecord(item, idx));
  }

  private async parseCsvGiftsFromFile(file: File): Promise<Gift[]> {
    const content = await file.text();
    return this.parseCsvGifts(content);
  }

  private parseCsvGifts(raw: string): Gift[] {
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
    const results: Gift[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map(c => c.trim().replace(/^"|"$/g, ''));
      const record: Record<string, string> = {};
      headers.forEach((h, index) => {
        record[h] = cols[index] || '';
      });
      if (record['title'] || record['שם']) {
        results.push(this.normalizeImportedRecord(record, i));
      }
    }
    return results;
  }

  private normalizeImportedRecord(item: Record<string, unknown>, idx: number): Gift {
    // Several categories can be given as an array (JSON) or separated by | or ; (CSV)
    const categories = parseCategories(item['categories'] || item['category'] || item['קטגוריה'] || 'טכנולוגיה');

    const preset = THEME_PRESETS[idx % THEME_PRESETS.length];
    const title = String(item['title'] || item['name'] || item['שם'] || 'מתנה חדשה').trim();
    const price = Number(item['price'] || item['שווי'] || 250) || 250;
    const shortDescription = String(item['shortDescription'] || item['תיאור_קצר'] || 'מתנה איכותית שנבחרה בקפידה לקטלוג.').trim();
    const fullDescription = String(item['fullDescription'] || item['תיאור_מורחב'] || shortDescription).trim();

    return {
      id: `imported-${Date.now()}-${idx}`,
      title,
      shortDescription,
      fullDescription,
      whyItsGreat: String(item['whyItsGreat'] || 'מתנה מרשימה ושימושית שמתאימה למגוון אירועים.').trim(),
      price,
      categories: categories.length > 0 ? categories : ['לייף סטייל'],
      occasion: String(item['occasion'] || item['אירוע'] || 'יום הולדת / מתנה מיוחדת').trim(),
      gradient: preset.gradient,
      iconSvg: preset.iconSvg,
      whatsIncluded: Array.isArray(item['whatsIncluded'])
        ? (item['whatsIncluded'] as string[])
        : ['אריזת מתנה יוקרתית', 'כרטיס ברכה אישי מעוצב'],
      suitableFor: Array.isArray(item['suitableFor'])
        ? (item['suitableFor'] as string[])
        : ['חברים', 'משפחה', 'עובדים'],
      deliveryInfo: 'משלוח שליח עד הבית תוך 1–2 ימי עסקים.',
      rating: 4.9,
      reviewsCount: 12,
      badge: 'חדש בקטלוג',
      orgIds: this.allOrganizationIds(),
      createdAt: Date.now() - idx
    };
  }

  downloadSampleFile(type: 'csv' | 'xlsx'): void {
    if (type === 'xlsx') {
      this.downloadGiftSampleExcel();
      return;
    }
    let content = '';
    let mime = '';
    let filename = '';

    if (type === 'csv') {
      content = [
        'title,price,category,occasion,shortDescription,fullDescription',
        '"רמקול בלוטות׳ מעוצב RetroSound",320,"טכנולוגיה","יום הולדת","רמקול אלחוטי עוצמתי בעיצוב רטרו מעץ ואלומיניום","רמקול אלחוטי המשלב מראה וינטג׳ קלאסי עם טכנולוגיית שמע מתקדמת וסוללה ל-18 שעות."',
        '"מארז שוקולד בוטיק בעבודת יד",195,"קולינריה","תודה / חג","24 פרלינים משובחים במילויים מפתיעים באריזת מתנה","קולקציית פרלינים טריים משוקולד בלגי מריר וחלב עם אגוזי לוז, קרמל מלוח ונגיעות אספרסו."'
      ].join('\n');
      mime = 'text/csv;charset=utf-8;';
      filename = 'giftwise-sample.csv';
    }

    const blob = new Blob(['\uFEFF' + content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  private async downloadGiftSampleExcel(): Promise<void> {
    const XLSX = await import('xlsx');
    const sampleData = [
      {
        title: '\u05E8\u05DE\u05E7\u05D5\u05DC \u05D1\u05DC\u05D5\u05D8\u05D5\u05EA\u05F3 \u05DE\u05E2\u05D5\u05E6\u05D1 RetroSound',
        price: 320,
        category: '\u05D8\u05DB\u05E0\u05D5\u05DC\u05D5\u05D2\u05D9\u05D4',
        occasion: '\u05D9\u05D5\u05DD \u05D4\u05D5\u05DC\u05D3\u05EA',
        shortDescription: '\u05E8\u05DE\u05E7\u05D5\u05DC \u05D0\u05DC\u05D7\u05D5\u05D8\u05D9 \u05E2\u05D5\u05E6\u05DE\u05EA\u05D9 \u05D1\u05E2\u05D9\u05E6\u05D5\u05D1 \u05E8\u05D8\u05E8\u05D5 \u05DE\u05E2\u05E5 \u05D5\u05D0\u05DC\u05D5\u05DE\u05D9\u05E0\u05D9\u05D5\u05DD',
        fullDescription: '\u05E8\u05DE\u05E7\u05D5\u05DC \u05D0\u05DC\u05D7\u05D5\u05D8\u05D9 \u05D4\u05DE\u05E9\u05DC\u05D1 \u05DE\u05E8\u05D0\u05D4 \u05D5\u05D9\u05E0\u05D8\u05D2\u05F3 \u05E7\u05DC\u05D0\u05E1\u05D9 \u05E2\u05DD \u05D8\u05DB\u05E0\u05D5\u05DC\u05D5\u05D2\u05D9\u05D9\u05EA \u05E9\u05DE\u05E2 \u05DE\u05EA\u05E7\u05D3\u05DE\u05EA \u05D5\u05E1\u05D5\u05DC\u05DC\u05D4 \u05DC-18 \u05E9\u05E2\u05D5\u05EA'
      },
      {
        title: '\u05DE\u05D0\u05E8\u05D6 \u05E9\u05D5\u05E7\u05D5\u05DC\u05D3 \u05D1\u05D5\u05D8\u05D9\u05E7 \u05D1\u05E2\u05D1\u05D5\u05D3\u05EA \u05D9\u05D3',
        price: 195,
        category: '\u05E7\u05D5\u05DC\u05D9\u05E0\u05E8\u05D9\u05D4',
        occasion: '\u05EA\u05D5\u05D3\u05D4 / \u05D7\u05D2',
        shortDescription: '24 \u05E4\u05E8\u05DC\u05D9\u05E0\u05D9\u05DD \u05DE\u05E9\u05D5\u05D1\u05D7\u05D9\u05DD \u05D1\u05DE\u05D9\u05DC\u05D5\u05D9\u05D9\u05DD \u05DE\u05E4\u05EA\u05D9\u05E2\u05D9\u05DD \u05D1\u05D0\u05E8\u05D9\u05D6\u05EA \u05DE\u05EA\u05E0\u05D4',
        fullDescription: '\u05E7\u05D5\u05DC\u05E7\u05E6\u05D9\u05D9\u05EA \u05E4\u05E8\u05DC\u05D9\u05E0\u05D9\u05DD \u05D8\u05E8\u05D9\u05D9\u05DD \u05DE\u05E9\u05D5\u05E7\u05D5\u05DC\u05D3 \u05D1\u05DC\u05D2\u05D9 \u05DE\u05E8\u05D9\u05E8 \u05D5\u05D7\u05DC\u05D1 \u05E2\u05DD \u05D0\u05D2\u05D5\u05D6\u05D9 \u05DC\u05D5\u05D6, \u05E7\u05E8\u05DE\u05DC \u05DE\u05DC\u05D5\u05D7 \u05D5\u05E0\u05D2\u05D9\u05E2\u05D5\u05EA \u05D0\u05E1\u05E4\u05E8\u05E1\u05D5'
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Gifts');
    XLSX.writeFile(workbook, 'giftwise-gifts-sample.xlsx');
  }
}

# GiftwiseApp

This project uses Angular CLI 17 and Tailwind CSS 3.

## Color themes

The management banner's color toggle switches between the original green theme and a red-primary, gold-secondary theme. The choice is saved in this browser and applies to the storefront, login, product views and management dialogs, including hover/focus states. Product fallback backgrounds follow the theme; uploaded photos, company logos and the gift editor's saved color swatches remain unchanged.

Theme colors are CSS variables in `src/styles.css`, exposed through Tailwind palettes in `tailwind.config.js` so opacity and interaction variants work consistently.

## Accounts, organizations and data

Data lives in Firebase: Authentication (email and password) for sign-in, and Firestore for organizations, users and gifts.

- **System manager / מנהל מערכת** (`manager`) – manages the entire catalog and all organizations; creates, edits and assigns system managers, organization managers and organization users. Existing manager accounts keep this role.
- **Organization manager / מנהל ארגון** (`org-manager`) – sees only their own organization's branding and gifts. Can create, edit, revoke and restore access for organization managers and users in that same organization. Cannot create system managers, move users between organizations, edit the shared catalog or manage organizations.
- **Organization user** – signs in and sees only their own organization's logo, name and gifts. This is enforced on the server by `firestore.rules`, not only in the UI.
- A gift can belong to several categories, and the catalog can be filtered by several categories at once.
- Product images and logos are downscaled in the browser and stored inside their Firestore document, so no Firebase Storage bucket (paid plan) is needed.

### Run locally without a Firebase project

`src/app/firebase.config.ts` ships with a `demo-` project id, which makes the app use the local Firebase emulators (needs Java 11+):

```
npm run emulators   # Auth on 9099, Firestore on 8085, emulator UI on http://127.0.0.1:4000
npm start
```

Emulator data is kept in `.emulator-data` between runs, but it is only saved when you stop the emulators with Ctrl+C in that terminal. The first screen asks you to create the manager account.

Automated end-to-end tests use a second set of emulators (`firebase.e2e.json`, opened with `?e2e=1`), so they never touch this local data.

### Connect a real Firebase project

1. Create a project in the [Firebase console](https://console.firebase.google.com/).
2. Authentication → Sign-in method → enable **Email/Password**.
3. Firestore Database → create a database, then paste the contents of `firestore.rules` into the **Rules** tab and publish.
4. Project settings → Your apps → add a **Web app**, and copy its config values into `src/app/firebase.config.ts`.
5. Open the app and create the manager account straight away: the first account to complete that screen becomes the manager.

Things to know:

- Removing a user revokes access and archives their profile; it does not delete their Firebase sign-in account or password. To restore access, enter the same email in the user form and select the role and organization again. The form detects archived accounts and does not ask for a new password.
- For accounts removed before profile archiving was added, re-add them using their existing password. If necessary, use the user form's password-reset action first. Local emulators print reset links in their terminal output instead of sending email.
- Publish the updated Firestore rules when upgrading a real Firebase project. User and archived-profile queries are organization-scoped for organization managers; only system managers can access all organizations.
- The Firebase web config is not a secret. Access is controlled by the security rules.

This project was generated with [Angular CLI](https://github.com/angular/angular-cli) version 15.0.0.

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The application will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

## Running unit tests

Run `ng test` to execute the unit tests via [Karma](https://karma-runner.github.io).

Run `npm run test:roles` to verify the three-role permission matrix, tenant isolation and access restoration against isolated Firebase emulators. Requires Java 11+; uses ports 9199 and 8185 and never imports or exports your local development data.

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.io/cli) page.

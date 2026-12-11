import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';

import { App } from './app.component';
import { LoginComponent } from './login.component';
import { OrgAdminComponent } from './org-admin.component';

@NgModule({
  declarations: [
    App,
    LoginComponent,
    OrgAdminComponent
  ],
  imports: [
    BrowserModule
  ],
  providers: [],
  bootstrap: [App]
})
export class AppModule { }

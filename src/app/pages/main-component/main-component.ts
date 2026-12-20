import { Component, computed, inject, OnInit } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';

import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import {MatMenuModule} from "@angular/material/menu";
import {MatDividerModule} from "@angular/material/divider";
import {MatDialog} from '@angular/material/dialog';
import {MatTooltipModule} from '@angular/material/tooltip';
import pkg from '../../../../package.json';
import {GenerateEnrollmentTokenDialog} from './generate-enrollment-token-dialog/generate-enrollment-token-dialog';
import {ChangeOwnPasswordDialog} from './change-own-password-dialog/change-own-password-dialog';
import {LoginService} from '../../services/login-service';
import {ClientInfoService} from '../../services/client-info-service';

type MainNavItem = {
  label: string;
  icon: string;
  route: string; // relative to /main
  // Settings has child routes (/main/settings/users, ...), so it stays highlighted for all of them.
  exact: boolean;
};

@Component({
  selector: 'app-main',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
      MatMenuModule,
      MatDividerModule,
      MatTooltipModule,
  ],
  templateUrl: './main-component.html',
  styleUrls: ['./main-component.scss'],
})
export class MainComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly loginService = inject(LoginService);
  private readonly clientInfoService = inject(ClientInfoService);
  readonly appVersion: string = pkg.version;

  // Who is logged in, and for which client (from LoginService, restored from localStorage)
  readonly currentUser = this.loginService.currentUser;
  readonly clientName = this.loginService.clientName;
  // Shows the "Administrator" badge. The server enforces the role; this is only so the user knows which mode they are in.
  readonly isAdmin = this.loginService.isAdmin;

  readonly navItems: MainNavItem[] = [
    { label: 'Dashboard',   icon: 'dashboard',      route: '/main/dashboard',   exact: true },
    { label: 'Discoveries', icon: 'travel_explore', route: '/main/discoveries', exact: true },
    { label: 'Agents',      icon: 'smart_toy',      route: '/main/agents',      exact: true },
    { label: 'Settings',    icon: 'settings',       route: '/main/settings',    exact: false },
  ];

  ngOnInit(): void {
    // The role stored in local storage is only a hint for the first paint. Ask the server straight away, so a demotion
    // made by another admin is picked up without logging out. A 401 (deactivated, client disabled) is handled by the
    // HTTP interceptor, which signs the user out.
    this.loginService.refreshProfileQuietly();
  }

  // Optional: derive a title from the current URL
  readonly pageTitle = computed(() => {
    const url = this.router.url ?? '';
    if (url.includes('/discoveries')) return 'Discoveries';
    if (url.includes('/agents')) return 'Agents';
    if (url.includes('/settings') || url.includes('/subscriber-info')) return 'Settings';
    return 'Dashboard';
  });

  onLogout(): void {
    this.loginService.logout();
    this.clientInfoService.clear();
    this.router.navigateByUrl('/login').then();
  }
  onChangePassword(): void {
      this.dialog.open<ChangeOwnPasswordDialog>(ChangeOwnPasswordDialog, {
          width: '440px',
          maxWidth: '95vw',
          disableClose: false,
      });
  }

  onGenerateToken(){
      this.dialog.open<GenerateEnrollmentTokenDialog>(GenerateEnrollmentTokenDialog, {
          width: '640px',
          maxWidth: '95vw',
          disableClose: false,
      })

  }
}

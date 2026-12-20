import { Routes } from '@angular/router';
import {LoginComponent} from './login-component/login-component';
import {MainComponent} from './pages/main-component/main-component';
import {DashboardComponent} from './pages/dashboard-component/dashboard-component';
import {DiscoveriesComponent} from './pages/discoveries-component/discoveries-component';
import {AgentsComponent} from './pages/agents-component/agents-component';
import {SubscriberInfoComponent} from './pages/subscriber-info-component/subscriber-info-component';
import { ChangePassword} from './components/change-password/change-password';
import {ForgotPassword} from './components/forgot-password/forgot-password';
import {AgentDownloadPage} from './pages/agents-component/agent-download-page/agent-download-page';
import {SettingsComponent} from './pages/settings/settings-component';
import {UsersSection} from './pages/settings/users-section/users-section';
import {CertificateAccessSection} from './pages/settings/certificate-access-section/certificate-access-section';
import {DnsSection} from './pages/settings/dns-section/dns-section';
import {signedInGuard} from './services/auth.guard';

export const routes: Routes = [
  { path: '',  pathMatch: 'full', component:LoginComponent},
  { path: 'login', pathMatch: 'full', component:LoginComponent },
    { path: 'rq/:req_uuid/cpw', component: ChangePassword},
    { path: 'forgot-password', component: ForgotPassword},
  { path: 'main', component:MainComponent,
  canActivate: [signedInGuard],
  children: [
    {path: '', redirectTo: 'dashboard', pathMatch: 'full'},
    {path: 'dashboard', component: DashboardComponent},
    {path: 'discoveries', component: DiscoveriesComponent},
    {path: 'agents', component: AgentsComponent},
      {path: 'agents/download', component: AgentDownloadPage},
    // Settings is visible to every signed-in user; admins can change things, everyone else sees it read-only.
    {path: 'settings', component: SettingsComponent, children: [
        {path: '', redirectTo: 'account', pathMatch: 'full'},
        {path: 'account', component: SubscriberInfoComponent},
        {path: 'users', component: UsersSection},
        {path: 'certificate-access', component: CertificateAccessSection},
        {path: 'dns', component: DnsSection},
    ]},
    // Sub Info moved into Settings. The old address keeps working for bookmarks.
    {path: 'subscriber-info', redirectTo: 'settings/account', pathMatch: 'full'},

    ]}
];

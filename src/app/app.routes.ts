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

export const routes: Routes = [
  { path: '',  pathMatch: 'full', component:LoginComponent},
  { path: 'login', pathMatch: 'full', component:LoginComponent },
    { path: 'rq/:req_uuid/cpw', component: ChangePassword},
    { path: 'forgot-password', component: ForgotPassword},
  { path: 'main', component:MainComponent,
  children: [
    {path: '', redirectTo: 'dashboard', pathMatch: 'full'},
    {path: 'dashboard', component: DashboardComponent},
    {path: 'discoveries', component: DiscoveriesComponent},
    {path: 'agents', component: AgentsComponent},
      {path: 'agents/download', component: AgentDownloadPage},
    {path: 'subscriber-info', component: SubscriberInfoComponent},

    ]}
];

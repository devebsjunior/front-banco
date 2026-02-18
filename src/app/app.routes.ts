import { Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login.component';
import { AdminDashboardComponent } from './pages/admin/dashboard/admin-dashboard/admin-dashboard.component';
import { UserDashboardComponent } from './pages/user/dashboard/user-dashboard/user-dashboard.component';

export const routes: Routes = [
  { path: '', component: LoginComponent }, 
  { path: 'admin-dashboard', component: AdminDashboardComponent },  
  { path: 'user-dashboard', component: UserDashboardComponent },  
  { path: '**', redirectTo: '' }  
];
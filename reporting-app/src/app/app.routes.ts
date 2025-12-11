import { Routes } from '@angular/router';
import { UploadTableComponent } from './components/upload-table/upload-table.component';
import { DrPerformanceComponent } from './components/dr-performance/dr-performance.component';
import { AnomalyTableComponent } from './components/anomaly-table/anomaly-table.component';
import { TablesViewComponent } from './components/tables-view/tables-view.component';
import { ProvidersPageComponent } from './components/providers-page/providers-page.component';
import { LoginComponent } from './components/login/login.component';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent,
    title: 'Connexion'
  },
  {
    path: 'upload-table',
    component: UploadTableComponent,
    title: 'Upload et Visualisation de Données',
    canActivate: [authGuard]
  },
  {
    path: 'tables-view',
    component: TablesViewComponent,
    title: 'Visualisation des Tableaux',
    canActivate: [authGuard]
  },
  {
    path: 'dr-performance',
    component: DrPerformanceComponent,
    title: 'Periodique',
    canActivate: [authGuard]
  },
  {
    path: 'anomaly-table',
    component: AnomalyTableComponent,
    title: 'Tableau des Anomalies par Login',
    canActivate: [authGuard]
  },
  {
    path: 'providers',
    component: ProvidersPageComponent,
    title: 'Prestataires ITR, AFRICSECURIM & XPERIENZ',
    canActivate: [authGuard]
  },
  {
    path: '',
    redirectTo: '/upload-table',
    pathMatch: 'full'
  }
];
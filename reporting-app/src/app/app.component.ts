import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClientModule } from '@angular/common/http';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { FileUploadComponent } from './components/file-upload/file-upload.component';
import { SonatelDisplayComponent } from './components/sonatel-display/sonatel-display.component';
import { DemoComponent } from './components/demo/demo.component';
import { FileUploadService, UploadResponse } from './services/file-upload.service';
import { AuthService, User } from './services/auth.service';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { Subscription, filter } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule, 
    HttpClientModule, 
    RouterModule,
    FileUploadComponent, 
    SonatelDisplayComponent,
    DemoComponent,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'SONATEL - Rapport de Performance des Prestataires';
  results: UploadResponse | null = null;
  isLoading = false;
  sidebarCollapsed = false;
  isAuthenticated = false;
  currentUser: User | null = null;
  isLoginPage = false;
  private subscriptions: Subscription[] = [];

  constructor(
    private fileUploadService: FileUploadService,
    private snackBar: MatSnackBar,
    private router: Router,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    // Vérifier l'état d'authentification
    this.checkAuthStatus();
    
    // Écouter les changements d'authentification
    const authSub = this.authService.isAuthenticated$.subscribe((isAuth: boolean) => {
      this.isAuthenticated = isAuth;
      this.currentUser = this.authService.getCurrentUser();
      this.checkLoginPage();
    });
    this.subscriptions.push(authSub);

    // Écouter les changements de route
    const routeSub = this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => {
        this.checkLoginPage();
      });
    this.subscriptions.push(routeSub);
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  private checkAuthStatus(): void {
    this.isAuthenticated = this.authService.isLoggedIn();
    this.currentUser = this.authService.getCurrentUser();
    this.checkLoginPage();
  }

  private checkLoginPage(): void {
    this.isLoginPage = this.router.url === '/login';
  }
  
  toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  logout(): void {
    this.authService.logout();
    this.snackBar.open('Déconnexion réussie', 'Fermer', {
      duration: 3000,
      horizontalPosition: 'center',
      verticalPosition: 'top',
      panelClass: ['success-snackbar']
    });
  }

  onFilesSelected(files: {enr: File | null, ano: File | null}): void {
    if (files.enr && files.ano) {
      this.uploadFiles(files.enr, files.ano);
    }
  }

  private uploadFiles(enrFile: File, anoFile: File): void {
    this.isLoading = true;
    
    this.fileUploadService.uploadFiles(enrFile, anoFile).subscribe({
      next: (response: UploadResponse) => {
        this.results = response;
        this.isLoading = false;
        this.snackBar.open('Fichiers traités avec succès!', 'Fermer', {
          duration: 3000,
          horizontalPosition: 'center',
          verticalPosition: 'top'
        });
      },
      error: (error: any) => {
        console.error('Erreur lors de l\'upload:', error);
        this.isLoading = false;
        this.snackBar.open('Erreur lors du traitement des fichiers', 'Fermer', {
          duration: 5000,
          horizontalPosition: 'center',
          verticalPosition: 'top'
        });
      }
    });
  }

  isRouteActive(): boolean {
    return this.router.url !== '/';
  }
}

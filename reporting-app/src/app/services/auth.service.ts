import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable } from 'rxjs';

export interface User {
  username: string;
  email?: string;
  role?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly TOKEN_KEY = 'auth_token';
  private readonly USER_KEY = 'auth_user';
  private isAuthenticatedSubject = new BehaviorSubject<boolean>(this.isLoggedIn());
  public isAuthenticated$ = this.isAuthenticatedSubject.asObservable();

  constructor(private router: Router) {
    // Vérifier l'état d'authentification au démarrage
    this.checkAuthStatus();
  }

  /**
   * Connexion de l'utilisateur
   */
  login(username: string, password: string): Observable<boolean> {
    return new Observable(observer => {
      // Simulation d'une authentification
      // Dans un vrai projet, cela ferait un appel HTTP au backend
      setTimeout(() => {
        // Pour la démo, on accepte n'importe quel utilisateur avec un mot de passe non vide
        // TODO: Remplacer par un vrai appel API
        if (username && password) {
          const token = this.generateToken();
          const user: User = {
            username: username,
            email: `${username}@sonatel.sn`,
            role: 'user'
          };

          localStorage.setItem(this.TOKEN_KEY, token);
          localStorage.setItem(this.USER_KEY, JSON.stringify(user));
          
          this.isAuthenticatedSubject.next(true);
          observer.next(true);
          observer.complete();
        } else {
          observer.next(false);
          observer.error(new Error('Nom d\'utilisateur et mot de passe requis'));
          observer.complete();
        }
      }, 500); // Simulation d'un délai réseau
    });
  }

  /**
   * Déconnexion de l'utilisateur
   */
  logout(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    this.isAuthenticatedSubject.next(false);
    this.router.navigate(['/login']);
  }

  /**
   * Vérifie si l'utilisateur est connecté
   */
  isLoggedIn(): boolean {
    const token = localStorage.getItem(this.TOKEN_KEY);
    return !!token;
  }

  /**
   * Récupère le token d'authentification
   */
  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  /**
   * Récupère l'utilisateur actuel
   */
  getCurrentUser(): User | null {
    const userStr = localStorage.getItem(this.USER_KEY);
    if (userStr) {
      try {
        return JSON.parse(userStr);
      } catch {
        return null;
      }
    }
    return null;
  }

  /**
   * Vérifie le statut d'authentification
   */
  private checkAuthStatus(): void {
    const isAuth = this.isLoggedIn();
    this.isAuthenticatedSubject.next(isAuth);
  }

  /**
   * Génère un token (simulation)
   * Dans un vrai projet, le token viendrait du serveur
   */
  private generateToken(): string {
    return 'token_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }
}





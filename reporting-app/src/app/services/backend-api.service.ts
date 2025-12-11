import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

export interface BackendData {
  id?: number;
  fileName: string;
  fileType: 'ENR' | 'ANO';
  data: any[];
  uploadDate?: Date;
}

export interface Session {
  id?: number;
  name: string;
  enrDataId: number;
  anoDataId: number;
  description?: string;
  createdDate?: Date;
}

@Injectable({
  providedIn: 'root'
})
export class BackendApiService {
  private primaryApiUrl = '/api';
  private secondaryApiUrl = 'http://localhost:3001/api';
  private tertiaryApiUrl = 'http://localhost:8080/api';

  constructor(private http: HttpClient) {}

  // ========= Nouveau backend Node/Express =========

  /**
   * Upload des deux fichiers (DRV1 = ENR, DRV2 = ANO) vers le backend Node
   */
  uploadDrvFiles(drv1: File, drv2: File): Observable<any> {
    const form = new FormData();
    form.append('drv1', drv1);
    form.append('drv2', drv2);
    return this.postWithFallback('/upload', form);
  }

  /**
   * Récupère les taux (total + détails) pour une session
   */
  getRates(sessionId: number): Observable<any> {
    return this.getWithFallback(`/rates/${sessionId}`);
  }

  /**
   * Fichiers - CRUD
   */
  listFiles(): Observable<any[]> {
    return this.getWithFallback('/files');
  }

  getFile(id: number): Observable<any> {
    return this.getWithFallback(`/files/${id}`);
  }

  deleteFile(id: number): Observable<any> {
    return this.deleteWithFallback(`/files/${id}`);
  }

  /**
   * Sessions - CRUD
   */
  listSessions(): Observable<any[]> {
    return this.getWithFallback('/sessions');
  }

  getSession(id: number): Observable<any> {
    return this.getWithFallback(`/sessions/${id}`);
  }

  deleteSession(id: number): Observable<any> {
    return this.deleteWithFallback(`/sessions/${id}`);
  }

  /**
   * Upload ENR data to backend
   */
  uploadEnrData(data: any[], fileName: string): Observable<any> {
    const payload = {
      fileName,
      fileType: 'ENR',
      data
    };

    return this.http.post(`${this.primaryApiUrl}/data/enr`, payload).pipe(
      catchError(this.handleError)
    );
  }

  /**
   * Upload ANO data to backend
   */
  uploadAnoData(data: any[], fileName: string): Observable<any> {
    const payload = {
      fileName,
      fileType: 'ANO',
      data
    };

    return this.http.post(`${this.primaryApiUrl}/data/ano`, payload).pipe(
      catchError(this.handleError)
    );
  }

  /**
   * Create a session linking ENR and ANO data
   */
  createSession(name: string, enrDataId: number, anoDataId: number, description?: string): Observable<Session> {
    const payload = {
      name,
      enrDataId,
      anoDataId,
      description
    };

    return this.http.post<Session>(`${this.primaryApiUrl}/sessions`, payload).pipe(
      catchError(this.handleError)
    );
  }

  /**
   * Get all sessions
   */
  getAllSessions(): Observable<Session[]> {
    return this.http.get<Session[]>(`${this.primaryApiUrl}/sessions`).pipe(
      catchError(this.handleError)
    );
  }

  /**
   * Get session by ID
   */
  getSessionById(sessionId: number): Observable<Session> {
    return this.http.get<Session>(`${this.primaryApiUrl}/sessions/${sessionId}`).pipe(
      catchError(this.handleError)
    );
  }

  /**
   * Get ENR data by ID
   */
  getEnrDataById(id: number): Observable<any> {
    return this.http.get<any>(`${this.primaryApiUrl}/data/enr/${id}`).pipe(
      catchError(this.handleError)
    );
  }

  /**
   * Get ANO data by ID
   */
  getAnoDataById(id: number): Observable<any> {
    return this.http.get<any>(`${this.primaryApiUrl}/data/ano/${id}`).pipe(
      catchError(this.handleError)
    );
  }

  /**
   * Get latest ENR data
   */
  getLatestEnrData(): Observable<any> {
    return this.http.get<any>(`${this.primaryApiUrl}/data/enr/latest`).pipe(
      catchError(this.handleError)
    );
  }

  /**
   * Get latest ANO data
   */
  getLatestAnoData(): Observable<any> {
    return this.http.get<any>(`${this.primaryApiUrl}/data/ano/latest`).pipe(
      catchError(this.handleError)
    );
  }

  

  /**
   * Health check
   */
  healthCheck(): Observable<any> {
    return this.http.get(`${this.primaryApiUrl}/health`).pipe(
      catchError(this.handleError)
    );
  }

  // Fallback helpers: try primary '/api', then fallback to 'http://localhost:3000/api' on 404/0
  private getWithFallback(path: string): Observable<any> {
    const primary = `${this.primaryApiUrl}${path}`;
    const secondary = `${this.secondaryApiUrl}${path}`;
    const tertiarySpring = `${this.tertiaryApiUrl}${path}`;
    return this.http.get(primary).pipe(
      catchError(err => {
        if (!this.shouldFallback(err)) return this.handleError(err);
        return this.http.get(secondary).pipe(
          catchError(err2 => {
            if (!this.shouldFallback(err2)) return this.handleError(err2);
            return this.http.get(tertiarySpring).pipe(catchError(this.handleError));
          })
        );
      })
    );
  }

  private postWithFallback(path: string, body: any): Observable<any> {
    const primaryUrl = `${this.primaryApiUrl}${path}`;
    const secondaryUrl = `${this.secondaryApiUrl}${path}`;
    const tertiaryUrlNodeAlias = `${this.secondaryApiUrl}${path.replace('/api', '')}`;
    const tertiaryUrlSpring = `${this.tertiaryApiUrl}${path}`;

    return this.http.post(primaryUrl, body).pipe(
      catchError(err => {
        if (!this.shouldFallback(err)) return this.handleError(err);
        return this.http.post(secondaryUrl, body).pipe(
          catchError(err2 => {
            if (!this.shouldFallback(err2)) return this.handleError(err2);
            return this.http.post(tertiaryUrlNodeAlias, body).pipe(
              catchError(err3 => {
                if (!this.shouldFallback(err3)) return this.handleError(err3);
                return this.http.post(tertiaryUrlSpring, body).pipe(catchError(this.handleError));
              })
            );
          })
        );
      })
    );
  }

  private deleteWithFallback(path: string): Observable<any> {
    const primary = `${this.primaryApiUrl}${path}`;
    const secondary = `${this.secondaryApiUrl}${path}`;
    const tertiarySpring = `${this.tertiaryApiUrl}${path}`;
    return this.http.delete(primary).pipe(
      catchError(err => {
        if (!this.shouldFallback(err)) return this.handleError(err);
        return this.http.delete(secondary).pipe(
          catchError(err2 => {
            if (!this.shouldFallback(err2)) return this.handleError(err2);
            return this.http.delete(tertiarySpring).pipe(catchError(this.handleError));
          })
        );
      })
    );
  }

  private shouldFallback(error: any): boolean {
    // 404 from Angular dev server or 0 (network) → try direct backend
    return error?.status === 404 || error?.status === 0;
  }

  private handleError(error: any): Observable<never> {
    let errorMessage = 'Une erreur est survenue';
    if (error.error instanceof ErrorEvent) {
      // Client-side error
      errorMessage = `Erreur: ${error.error.message}`;
    } else {
      // Server-side error
      errorMessage = `Erreur ${error.status}: ${error.message}`;
    }
    console.error('Backend API Error:', errorMessage);
    return throwError(() => new Error(errorMessage));
  }
}





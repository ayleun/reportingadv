import { Injectable } from '@angular/core';
import { HttpClient, HttpEvent, HttpEventType, HttpProgressEvent } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { map, catchError, filter } from 'rxjs/operators';
import * as XLSX from 'xlsx';

// Interface pour la réponse d'upload
export interface UploadResponse {
  enrData: any[];
  anoData: any[];
  summary: {
    prestataires: string[];
    totalEnr: number;
    totalAno: number;
  };
  anomalyRates: any[];
}

@Injectable({
  providedIn: 'root'
})
export class FileUploadService {
  private primaryBaseUrl = '/api';
  private secondaryBaseUrl = 'http://localhost:3001/api';

  constructor(private http: HttpClient) {}

  /**
   * Upload un fichier et retourne les données traitées
   * @param file Le fichier à uploader
   * @returns Observable contenant les données du fichier
   */
  uploadFile(file: File): Observable<any[]> {
    const formData = new FormData();
    formData.append('file', file);

    return this.postWithFallback(`${this.primaryBaseUrl}/upload/single`, formData, true).pipe(
      map((event: HttpEvent<any>) => {
        if (event.type === HttpEventType.Response) {
          return event.body?.data || [];
        }
        return [];
      }),
      catchError(this.handleError)
    );
  }

  /**
   * Upload un fichier avec suivi de progression
   * @param file Le fichier à uploader
   * @returns Observable avec les événements de progression
   */
  uploadFileWithProgress(file: File): Observable<HttpProgressEvent> {
    const formData = new FormData();
    formData.append('file', file);

    return this.postWithFallback(`${this.primaryBaseUrl}/upload/single`, formData, true).pipe(
      filter((event: HttpEvent<any>) => event.type === HttpEventType.UploadProgress),
      map((event: HttpEvent<any>) => event as HttpProgressEvent),
      catchError(this.handleError)
    );
  }

  /**
   * Upload des deux fichiers attendus par le backend (drv1 = ENR, drv2 = ANO)
   */
  uploadTwoFiles(drv1: File, drv2: File): Observable<any> {
    const form = new FormData();
    form.append('drv1', drv1);
    form.append('drv2', drv2);
    return this.postWithFallback(`${this.primaryBaseUrl}/upload`, form).pipe(catchError(this.handleError));
  }

  private postWithFallback(url: string, body: any, withProgress: boolean = false): Observable<any> {
    const options: any = withProgress ? { reportProgress: true, observe: 'events' as const } : {};
    const primary = url;
    const secondary = url.replace(this.primaryBaseUrl, this.secondaryBaseUrl);
    const tertiary = secondary.replace('/api/upload', '/upload');

    return this.http.post(primary, body, options).pipe(
      catchError(err => {
        if (!(err?.status === 404 || err?.status === 0)) return throwError(err);
        return this.http.post(secondary, body, options).pipe(
          catchError(err2 => {
            if (!(err2?.status === 404 || err2?.status === 0)) return throwError(err2);
            return this.http.post(tertiary, body, options);
          })
        );
      })
    );
  }

  /**
   * Upload de deux fichiers (ENR et ANO) - méthode pour compatibilité
   * @param enrFile Fichier ENR
   * @param anoFile Fichier ANO
   * @returns Observable avec la réponse d'upload
   */
  uploadFiles(enrFile: File, anoFile: File): Observable<UploadResponse> {
    // Simulation de données pour compatibilité avec l'ancien code
    return new Observable(observer => {
      setTimeout(() => {
        const mockResponse: UploadResponse = {
          enrData: [
            { prestataire: 'Prestataire A', agent: 'Agent 1', enr: 100 },
            { prestataire: 'Prestataire B', agent: 'Agent 2', enr: 150 }
          ],
          anoData: [
            { prestataire: 'Prestataire A', agent: 'Agent 1', ano: 5 },
            { prestataire: 'Prestataire B', agent: 'Agent 2', ano: 8 }
          ],
          summary: {
            prestataires: ['Prestataire A', 'Prestataire B'],
            totalEnr: 250,
            totalAno: 13
          },
          anomalyRates: [
            { prestataire: 'Prestataire A', rate: 5.0 },
            { prestataire: 'Prestataire B', rate: 5.33 }
          ]
        };
        observer.next(mockResponse);
        observer.complete();
      }, 1000);
    });
  }

  /**
   * Traite un fichier Excel localement (sans upload) - VERSION OPTIMISÉE
   * @param file Le fichier Excel à traiter
   * @returns Observable contenant les données du fichier
   */
  processExcelFile(file: File): Observable<any[]> {
    return new Observable(observer => {
      const reader = new FileReader();
      
      reader.onload = (e: any) => {
        try {
          const data = e.target.result;
          
          // Options ULTRA-OPTIMISÉES pour la lecture (MAXIMUM SPEED)
          const workbook = XLSX.read(data, { 
            type: 'array',
            cellDates: false,
            cellNF: false,
            cellText: false,
            raw: true,
            dense: false, // Pas de formatage dense
            codepage: 65001 // UTF-8
          });
          
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          
          // Utiliser sheet_to_json avec options ULTRA-OPTIMISÉES
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
            header: 1,
            defval: '',
            raw: true, // Mode raw pour vitesse maximale
            dateNF: 'yyyy-mm-dd',
            blankrows: false, // Ignorer les lignes vides
            range: undefined // Traiter toute la feuille
          });
          
          if (jsonData.length < 2) {
            observer.next([]);
            observer.complete();
            return;
          }
          
          // Convertir en format objet avec en-têtes - VERSION OPTIMISÉE
          const headers = (jsonData[0] as string[]).map(h => h?.toString().trim() || '');
          const rows = jsonData.slice(1) as any[][];
          
          // TRAITEMENT ULTRA-RAPIDE avec requestAnimationFrame
          const result: any[] = [];
          
          // Traitement direct pour fichiers < 50k lignes
          if (rows.length < 50000) {
            for (let i = 0; i < rows.length; i++) {
              const row = rows[i];
              if (!row || row.length === 0) continue;
              
              const obj: any = {};
              headers.forEach((header, index) => {
                const value = row[index] || '';
                // Convertir les dates Excel si c'est une colonne DATE
                if (this.isDateColumn(header) && typeof value === 'number' && value > 1 && value < 100000) {
                  obj[header] = this.convertExcelDateToJSDate(value);
                } else {
                  obj[header] = value;
                }
              });
              result.push(obj);
            }
            
            console.log('Fichier Excel traité (mode rapide):', result.length, 'lignes');
            observer.next(result);
            observer.complete();
            return;
          }
          
          // Traitement par chunks pour gros fichiers avec requestAnimationFrame
          const CHUNK_SIZE = 5000; // Chunks plus gros
          let currentIndex = 0;
          
          const processChunk = () => {
            const endIndex = Math.min(currentIndex + CHUNK_SIZE, rows.length);
            
            // Traitement du chunk actuel
            for (let i = currentIndex; i < endIndex; i++) {
              const row = rows[i];
              if (!row || row.length === 0) continue;
              
              const obj: any = {};
              headers.forEach((header, index) => {
                const value = row[index] || '';
                // Convertir les dates Excel si c'est une colonne DATE
                if (this.isDateColumn(header) && typeof value === 'number' && value > 1 && value < 100000) {
                  obj[header] = this.convertExcelDateToJSDate(value);
                } else {
                  obj[header] = value;
                }
              });
              result.push(obj);
            }
            
            currentIndex = endIndex;
            
            if (currentIndex < rows.length) {
              // Utiliser requestAnimationFrame au lieu de setTimeout
              requestAnimationFrame(processChunk);
            } else {
              console.log('Fichier Excel traité (mode chunks):', result.length, 'lignes');
              observer.next(result);
              observer.complete();
            }
          };
          
          processChunk();
          
        } catch (error) {
          console.error('Erreur lors du traitement Excel:', error);
          observer.error(error);
        }
      };
      
      reader.onerror = () => {
        observer.error('Erreur lors de la lecture du fichier Excel');
      };
      
      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Traite un fichier CSV localement
   * @param file Le fichier CSV à traiter
   * @returns Observable contenant les données du fichier
   */
  processCsvFile(file: File): Observable<any[]> {
    return new Observable(observer => {
      const reader = new FileReader();
      
      reader.onload = (e: any) => {
        try {
          const csvData = e.target.result;
          const jsonData = this.csvToJson(csvData);
          
          console.log('Fichier CSV traité:', jsonData);
          observer.next(jsonData);
          observer.complete();
        } catch (error) {
          console.error('Erreur lors du traitement CSV:', error);
          observer.error(error);
        }
      };
      
      reader.onerror = () => {
        observer.error('Erreur lors de la lecture du fichier CSV');
      };
      
      reader.readAsText(file, 'UTF-8');
    });
  }

  /**
   * Traite automatiquement un fichier selon son type - VERSION ULTRA-OPTIMISÉE
   * @param file Le fichier à traiter
   * @returns Observable contenant les données du fichier
   */
  processFile(file: File): Observable<any[]> {
    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    
    // Vérification de la taille du fichier
    const fileSizeMB = file.size / (1024 * 1024);
    console.log(`Traitement du fichier: ${file.name} (${fileSizeMB.toFixed(2)} MB)`);
    
    switch (fileExtension) {
      case 'xlsx':
      case 'xls':
        // Pour fichiers > 50MB, utiliser le traitement optimisé
        if (fileSizeMB > 50) {
          console.warn('Fichier volumineux détecté, traitement optimisé activé');
        }
        return this.processExcelFile(file);
      case 'csv':
        return this.processCsvFile(file);
      default:
        return throwError('Format de fichier non supporté');
    }
  }


  /**
   * Convertit un CSV en JSON
   * @param csvData Les données CSV
   * @returns Tableau d'objets JSON
   */
  private csvToJson(csvData: string): any[] {
    const lines = csvData.split('\n');
    const result: any[] = [];
    
    if (lines.length < 2) return result;
    
    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      const values = this.parseCsvLine(line);
      const obj: any = {};
      
      headers.forEach((header, index) => {
        obj[header] = values[index] || '';
      });
      
      result.push(obj);
    }
    
    return result;
  }

  /**
   * Parse une ligne CSV en tenant compte des guillemets
   * @param line La ligne CSV
   * @returns Tableau des valeurs
   */
  private parseCsvLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    
    result.push(current.trim());
    return result;
  }


  /**
   * Gère les erreurs HTTP
   * @param error L'erreur HTTP
   * @returns Observable d'erreur
   */
  private handleError(error: any): Observable<never> {
    console.error('Erreur dans FileUploadService:', error);
    
    let errorMessage = 'Une erreur est survenue lors du traitement du fichier';
    
    if (error.error?.message) {
      errorMessage = error.error.message;
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    return throwError(errorMessage);
  }

  /**
   * Valide le type de fichier
   * @param file Le fichier à valider
   * @returns true si le fichier est valide
   */
  validateFile(file: File): boolean {
    const allowedTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
      'application/vnd.ms-excel', // .xls
      'text/csv' // .csv
    ];
    
    const allowedExtensions = ['.xlsx', '.xls', '.csv'];
    const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
    
    return allowedTypes.includes(file.type) || allowedExtensions.includes(fileExtension);
  }

  /**
   * Valide la taille du fichier
   * @param file Le fichier à valider
   * @param maxSize Taille maximale en MB (défaut: 10MB)
   * @returns true si la taille est valide
   */
  validateFileSize(file: File, maxSize: number = 10): boolean {
    const maxSizeBytes = maxSize * 1024 * 1024;
    return file.size <= maxSizeBytes;
  }

  /**
   * Vérifie si une colonne est une colonne de date
   */
  private isDateColumn(column: string): boolean {
    const lowerColumn = column.toLowerCase();
    return lowerColumn.includes('date') || lowerColumn === 'date';
  }

  /**
   * Convertit une date Excel (nombre de jours depuis 1900-01-01) en Date JavaScript
   */
  private convertExcelDateToJSDate(excelDate: number): Date {
    // Excel compte le 1er janvier 1900 comme jour 1
    const excelEpoch = new Date(1899, 11, 30); // 30 décembre 1899
    const jsDate = new Date(excelEpoch);
    jsDate.setDate(jsDate.getDate() + excelDate);
    return jsDate;
  }
}
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface UploadedData {
  enrData: any[];
  anoData: any[];
  summary: {
    totalEnr: number;
    totalAno: number;
    tauxGlobal: number;
    prestataires: string[];
    agents: string[];
  };
  lastUpdate: Date;
}

export interface DRPerformanceMetrics {
  dr: string;
  totalEnr: number;
  totalAno: number;
  taux: number;
  loginCount: number;
  lastUpdate: Date;
  status: 'excellent' | 'good' | 'warning' | 'critical';
  data: any[];
}

@Injectable({
  providedIn: 'root'
})
export class DataSharingService {
  private uploadedDataSubject = new BehaviorSubject<UploadedData | null>(null);
  private drPerformanceSubject = new BehaviorSubject<DRPerformanceMetrics[]>([]);

  uploadedData$ = this.uploadedDataSubject.asObservable();
  drPerformance$ = this.drPerformanceSubject.asObservable();

  constructor() {}

  // Méthodes pour gérer les données uploadées
  setUploadedData(data: UploadedData): void {
    this.uploadedDataSubject.next(data);
    this.calculateDRPerformance(data);
  }

  getUploadedData(): UploadedData | null {
    return this.uploadedDataSubject.value;
  }

  clearData(): void {
    this.uploadedDataSubject.next(null);
    this.drPerformanceSubject.next([]);
  }

  // Calculer les métriques de performance par DR
  private calculateDRPerformance(data: UploadedData): void {
    const drMetrics: DRPerformanceMetrics[] = [];
    
    // Grouper les données par DR
    const drGroups = this.groupDataByDR(data);
    
    // Calculer les métriques pour chaque DR
    Object.keys(drGroups).forEach(dr => {
      const drData = drGroups[dr];
      const metrics = this.calculateDRMetrics(dr, drData);
      drMetrics.push(metrics);
    });

    this.drPerformanceSubject.next(drMetrics);
  }

  private groupDataByDR(data: UploadedData): { [key: string]: any } {
    const drGroups: { [key: string]: any } = {};

    // Grouper les données ENR par DR
    data.enrData.forEach(item => {
      const dr = this.extractDRFromData(item);
      if (!drGroups[dr]) {
        drGroups[dr] = { enrData: [], anoData: [] };
      }
      drGroups[dr].enrData.push(item);
    });

    // Grouper les données ANO par DR
    data.anoData.forEach(item => {
      const dr = this.extractDRFromData(item);
      if (!drGroups[dr]) {
        drGroups[dr] = { enrData: [], anoData: [] };
      }
      drGroups[dr].anoData.push(item);
    });

    return drGroups;
  }

  private extractDRFromData(item: any): string {
    // Essayer différentes clés possibles pour le DR
    const possibleKeys = ['dr', 'DR', 'drv', 'DRV', 'direction', 'Direction'];
    
    for (const key of possibleKeys) {
      if (item[key]) {
        return item[key].toString();
      }
    }

    // Si aucune clé DR n'est trouvée, essayer de l'extraire d'autres champs
    if (item.agence) {
      return this.mapAgenceToDR(item.agence);
    }

    return 'DR_INCONNUE';
  }

  private mapAgenceToDR(agence: string): string {
    // Mapping des agences vers les DR (à adapter selon vos données)
    const agenceToDR: { [key: string]: string } = {
      'ACAD': 'DRV1',
      'DKR': 'DRV2',
      'THIES': 'DRVC',
      'SAINT-LOUIS': 'DRVE',
      'ZIGUINCHOR': 'DRVN',
      'TAMBACOUNDA': 'DRVS',
      'KOLDA': 'DRVSE',
      'KEDOUGOU': 'DRVI',
      'FATICK': 'DRVTF'
    };

    return agenceToDR[agence] || 'DR_INCONNUE';
  }

  private calculateDRMetrics(dr: string, drData: any): DRPerformanceMetrics {
    const totalEnr = drData.enrData.reduce((sum: number, item: any) => {
      return sum + (this.extractNumericValue(item, 'enr') || 0);
    }, 0);

    const totalAno = drData.anoData.reduce((sum: number, item: any) => {
      return sum + (this.extractNumericValue(item, 'ano') || 0);
    }, 0);

    const taux = totalEnr > 0 ? (totalAno / totalEnr) * 100 : 0;
    
    // Compter les logins uniques
    const logins = new Set();
    [...drData.enrData, ...drData.anoData].forEach(item => {
      const login = this.extractLoginFromData(item);
      if (login) logins.add(login);
    });

    const status = this.getPerformanceStatus(taux);
    
    return {
      dr,
      totalEnr,
      totalAno,
      taux,
      loginCount: logins.size,
      lastUpdate: new Date(),
      status,
      data: [...drData.enrData, ...drData.anoData]
    };
  }

  private extractNumericValue(item: any, type: 'enr' | 'ano'): number {
    const possibleKeys = [
      type === 'enr' ? 'enr' : 'ano',
      type === 'enr' ? 'ENR' : 'ANO',
      type === 'enr' ? 'nombre_enregistrements' : 'nombre_anomalies',
      type === 'enr' ? 'enregistrements' : 'anomalies'
    ];

    for (const key of possibleKeys) {
      if (item[key] !== undefined && item[key] !== null) {
        const value = parseFloat(item[key]);
        if (!isNaN(value)) {
          return value;
        }
      }
    }

    return 0;
  }

  private extractLoginFromData(item: any): string | null {
    const possibleKeys = ['login', 'Login', 'LOGIN', 'user', 'User', 'agent', 'Agent'];
    
    for (const key of possibleKeys) {
      if (item[key]) {
        return item[key].toString();
      }
    }

    return null;
  }

  private getPerformanceStatus(taux: number): 'excellent' | 'good' | 'warning' | 'critical' {
    if (taux < 5) return 'excellent';
    if (taux < 15) return 'good';
    if (taux < 25) return 'warning';
    return 'critical';
  }

  // Méthodes pour obtenir les métriques de performance
  getDRPerformanceMetrics(): DRPerformanceMetrics[] {
    return this.drPerformanceSubject.value;
  }

  getDRPerformanceMetrics$(dr: string): Observable<DRPerformanceMetrics | null> {
    return new Observable(observer => {
      const metrics = this.drPerformanceSubject.value.find(m => m.dr === dr);
      observer.next(metrics || null);
    });
  }

  // Méthode pour recalculer les métriques
  recalculateDRPerformance(): void {
    const currentData = this.uploadedDataSubject.value;
    if (currentData) {
      this.calculateDRPerformance(currentData);
    }
  }
}

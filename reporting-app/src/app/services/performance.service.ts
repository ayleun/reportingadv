import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { PERFORMANCE_CONFIG, LARGE_DATA_CONFIG } from '../performance.config';

@Injectable({
  providedIn: 'root'
})
export class PerformanceService {
  private loadingSubject = new BehaviorSubject<boolean>(false);
  private memoryUsageSubject = new BehaviorSubject<number>(0);
  private processingTimeSubject = new BehaviorSubject<number>(0);

  loading$ = this.loadingSubject.asObservable();
  memoryUsage$ = this.memoryUsageSubject.asObservable();
  processingTime$ = this.processingTimeSubject.asObservable();

  constructor() {
    this.startMemoryMonitoring();
  }

  // Gestion du chargement
  setLoading(loading: boolean): void {
    this.loadingSubject.next(loading);
  }

  // Gestion de la mémoire
  private startMemoryMonitoring(): void {
    if (LARGE_DATA_CONFIG.ENABLE_DATA_CACHING) {
      setInterval(() => {
        this.updateMemoryUsage();
      }, 5000);
    }
  }

  private updateMemoryUsage(): void {
    if ('memory' in performance) {
      const memory = (performance as any).memory;
      const usedMemory = memory.usedJSHeapSize;
      this.memoryUsageSubject.next(usedMemory);
      
      // Nettoyer le cache si la mémoire est trop élevée
      if (usedMemory > LARGE_DATA_CONFIG.MAX_MEMORY_USAGE) {
        this.cleanupCache();
      }
    }
  }

  private cleanupCache(): void {
    // Implémentation du nettoyage du cache
    console.log('Nettoyage du cache de données...');
  }

  // Mesure du temps de traitement
  startTimer(): number {
    return performance.now();
  }

  endTimer(startTime: number): number {
    const endTime = performance.now();
    const processingTime = endTime - startTime;
    this.processingTimeSubject.next(processingTime);
    return processingTime;
  }

  // Optimisation des données
  optimizeDataForDisplay(data: any[]): any[] {
    if (data.length <= PERFORMANCE_CONFIG.MAX_DISPLAY_ITEMS) {
      return data;
    }
    
    // Pour de grandes quantités, retourner seulement les premiers éléments
    return data.slice(0, PERFORMANCE_CONFIG.MAX_DISPLAY_ITEMS);
  }

  // Pagination optimisée
  getPaginatedData(data: any[], page: number, pageSize: number): any[] {
    const startIndex = page * pageSize;
    const endIndex = startIndex + pageSize;
    return data.slice(startIndex, endIndex);
  }

  // Estimation du temps de traitement
  estimateProcessingTime(itemCount: number): number {
    // Estimation basée sur 1000 éléments par seconde
    return Math.ceil(itemCount / 1000) * 1000;
  }

  // Vérification des limites de performance
  checkPerformanceLimits(itemCount: number): boolean {
    return itemCount <= LARGE_DATA_CONFIG.MAX_PROCESSING_TIME;
  }

  // Gestion des erreurs de performance
  handlePerformanceError(error: any): void {
    console.error('Erreur de performance:', error);
    this.setLoading(false);
  }

  // Méthodes spécifiques pour les DR
  getDRPerformanceData(dr: string): any {
    // Simuler des données de performance pour une DR spécifique
    const baseEnr = Math.floor(Math.random() * 1000) + 100;
    const baseAno = Math.floor(baseEnr * (Math.random() * 0.4 + 0.1));
    
    return {
      dr,
      totalEnr: baseEnr,
      totalAno: baseAno,
      taux: baseEnr > 0 ? (baseAno / baseEnr) * 100 : 0,
      loginCount: Math.floor(Math.random() * 20) + 5,
      memoryUsage: Math.random() * 10000000,
      processingTime: Math.random() * 1000,
      lastUpdate: new Date()
    };
  }

  getAllDRPerformanceData(): any[] {
    const drList = ['DRV1', 'DRV2', 'DRVC', 'DRVE', 'DRVN', 'DRVS', 'DRVSE', 'DRVI', 'DRVTF'];
    return drList.map(dr => this.getDRPerformanceData(dr));
  }

  // Calcul des métriques agrégées par DR
  calculateDRMetrics(data: any[]): any {
    const drMetrics = data.reduce((acc, item) => {
      const dr = item.dr;
      if (!acc[dr]) {
        acc[dr] = {
          totalEnr: 0,
          totalAno: 0,
          loginCount: 0,
          dr
        };
      }
      acc[dr].totalEnr += item.enr || 0;
      acc[dr].totalAno += item.ano || 0;
      acc[dr].loginCount += 1;
      return acc;
    }, {});

    // Calculer les taux pour chaque DR
    Object.keys(drMetrics).forEach(dr => {
      const metrics = drMetrics[dr];
      metrics.taux = metrics.totalEnr > 0 ? (metrics.totalAno / metrics.totalEnr) * 100 : 0;
      metrics.status = this.getPerformanceStatus(metrics.taux);
    });

    return drMetrics;
  }

  private getPerformanceStatus(taux: number): string {
    if (taux < 10) return 'excellent';
    if (taux < 20) return 'good';
    if (taux < 30) return 'warning';
    return 'critical';
  }

  // Export des données de performance par DR
  exportDRPerformanceReport(data: any[]): void {
    const drMetrics = this.calculateDRMetrics(data);
    console.log('Rapport de performance par DR:', drMetrics);
    
    // Ici, vous pouvez implémenter l'export vers Excel ou PDF
    // en utilisant les services d'export existants
  }
}

















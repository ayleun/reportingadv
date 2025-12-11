import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { PerformanceService } from '../../services/performance.service';
import { DataSharingService, DRPerformanceMetrics, UploadedData } from '../../services/data-sharing.service';
import { BackendApiService } from '../../services/backend-api.service';
import { DatabaseService } from '../../services/database.service';
import { BehaviorSubject, Observable, Subscription } from 'rxjs';

interface DRPerformanceData {
  dr: string;
  totalEnr: number;
  totalAno: number;
  taux: number;
  loginCount: number;
  memoryUsage: number;
  processingTime: number;
  lastUpdate: Date;
  status: 'excellent' | 'good' | 'warning' | 'critical';
}

@Component({
  selector: 'app-dr-performance',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './dr-performance.component.html',
  styleUrls: ['./dr-performance.component.css']
})
export class DrPerformanceComponent implements OnInit, OnDestroy {
  private subscriptions: Subscription[] = [];
  
  // Données de performance par DR
  drPerformanceData: DRPerformanceMetrics[] = [];
  
  // Observables du service de performance
  loading$: Observable<boolean>;
  memoryUsage$: Observable<number>;
  processingTime$: Observable<number>;
  
  // État du composant
  isLoading = false;
  selectedDR: string | null = null;
  hasUploadedData = false;
  
  // Filtre de période
  selectedPeriod: 'MENSUEL' | 'TRIMESTRIEL' | 'SEMESTRIEL' | 'ANNUEL' = 'MENSUEL';
  
  // Mois sélectionné pour le filtre MENSUEL
  selectedMonth: { year: number, month: number } | null = null;
  
  // Liste des mois disponibles dans les données
  availableMonths: Array<{ year: number, month: number, label: string }> = [];
  
  // Trimestre sélectionné pour le filtre TRIMESTRIEL
  selectedQuarter: { year: number, quarter: number } | null = null;
  
  // Liste des trimestres disponibles dans les données
  availableQuarters: Array<{ year: number, quarter: number, label: string }> = [];
  
  // Données brutes pour le filtrage par date (public pour le template)
  rawEnrData: any[] = [];
  rawAnoData: any[] = [];
  
  // Statistiques de filtrage
  filteredStats = {
    totalEnr: 0,
    totalAno: 0,
    filteredEnrCount: 0,
    filteredAnoCount: 0
  };
  
  // Statistiques globales (comme anomaly-table)
  globalAnomalyStats = {
    totalAnomalies: 0,
    totalEnregistrements: 0,
    tauxGlobal: 0
  };
  
  // Top 5 des types d'anomalies
  top5Anomalies: Array<{type: string, volume: number}> = [];
  
  // Top 5 par agences et franchises
  top5Agencies: Array<{agence: string, enr: number, ano: number, taux: number}> = [];
  
  // Anomalies par Direction Régionale (format simplifié pour l'affichage)
  anomaliesByDR: Array<{dr: string, enr: number, ano: number, taux: number}> = [];
  
  // Configuration des DR
  private readonly DR_LIST = [
    'DRV1', 'DRV2', 'DRVC', 'DRVE', 'DRVN', 
    'DRVS', 'DRVSE', 'DRVI', 'DRVTF'
  ];
  
  // Graphique d'évolution par période
  monthlyEvolutionChart: any = null;
  monthlyEvolutionData: Map<string, Array<{period: string, taux: number}>> = new Map();

  constructor(
    private performanceService: PerformanceService,
    private dataSharingService: DataSharingService,
    private backendApiService: BackendApiService,
    private databaseService: DatabaseService
  ) {
    this.loading$ = this.performanceService.loading$;
    this.memoryUsage$ = this.performanceService.memoryUsage$;
    this.processingTime$ = this.performanceService.processingTime$;
  }

  ngOnInit(): void {
    console.log('🚀 Initialisation du composant DR Performance');
    this.subscribeToDataSharing();
    this.subscribeToPerformanceMetrics();
    // Charger les données existantes avec un petit délai pour s'assurer que le service est prêt
    setTimeout(async () => {
      await this.loadExistingData();
    }, 100);
  }

  /**
   * Calcule l'évolution par période (mensuel, trimestriel, semestriel) et par DR
   */
  private calculateMonthlyEvolution(): void {
    if (this.rawEnrData.length === 0 && this.rawAnoData.length === 0) {
      this.monthlyEvolutionData.clear();
      return;
    }
    
    // Filtrer uniquement les agents
    const agentEnrData = this.rawEnrData.filter(record => this.isAgent(record));
    const agentAnoData = this.rawAnoData.filter(record => this.isAgent(record));
    
    // Grouper par période et par DR
    const periodMap = new Map<string, Map<string, { enr: number, ano: number }>>();
    
    // Fonction pour obtenir la clé de période selon le type sélectionné
    const getPeriodKey = (date: Date): string => {
      switch (this.selectedPeriod) {
        case 'MENSUEL':
          return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        case 'TRIMESTRIEL':
          const quarter = Math.floor(date.getMonth() / 3) + 1;
          return `${date.getFullYear()}-T${quarter}`;
        case 'SEMESTRIEL':
          const semester = Math.floor(date.getMonth() / 6) + 1;
          return `${date.getFullYear()}-S${semester}`;
        case 'ANNUEL':
          return `${date.getFullYear()}`;
        default:
          return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      }
    };
    
    // Fonction pour obtenir le label de période
    const getPeriodLabel = (periodKey: string): string => {
      if (this.selectedPeriod === 'MENSUEL') {
        const [year, month] = periodKey.split('-');
        const date = new Date(parseInt(year), parseInt(month) - 1, 1);
        return date.toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
      } else if (this.selectedPeriod === 'TRIMESTRIEL') {
        return periodKey.replace('-', ' ');
      } else if (this.selectedPeriod === 'SEMESTRIEL') {
        return periodKey.replace('-', ' ');
      } else {
        return periodKey;
      }
    };
    
    // Compter les ENR par période et par DR
    agentEnrData.forEach(record => {
      const date = this.extractDate(record);
      const dr = this.extractDR(record);
      if (date && dr) {
        const periodKey = getPeriodKey(date);
        if (!periodMap.has(periodKey)) {
          periodMap.set(periodKey, new Map());
        }
        const drMap = periodMap.get(periodKey)!;
        if (!drMap.has(dr)) {
          drMap.set(dr, { enr: 0, ano: 0 });
        }
        drMap.get(dr)!.enr += 1;
      }
    });
    
    // Compter les ANO par période et par DR
    agentAnoData.forEach(record => {
      const date = this.extractDate(record);
      const dr = this.extractDR(record);
      if (date && dr) {
        const periodKey = getPeriodKey(date);
        if (!periodMap.has(periodKey)) {
          periodMap.set(periodKey, new Map());
        }
        const drMap = periodMap.get(periodKey)!;
        if (!drMap.has(dr)) {
          drMap.set(dr, { enr: 0, ano: 0 });
        }
        drMap.get(dr)!.ano += 1;
      }
    });
    
    // Convertir en structure Map<DR, Array<{period, taux}>>
    this.monthlyEvolutionData.clear();
    
    // Obtenir toutes les périodes et les trier
    const allPeriods = Array.from(periodMap.keys()).sort();
    
    // Pour chaque DR, créer un tableau d'évolution
    const allDRs = new Set<string>();
    periodMap.forEach(drMap => {
      drMap.forEach((_, dr) => allDRs.add(dr));
    });
    
    allDRs.forEach(dr => {
      const evolution: Array<{period: string, taux: number}> = [];
      allPeriods.forEach(periodKey => {
        const drMap = periodMap.get(periodKey);
        if (drMap && drMap.has(dr)) {
          const data = drMap.get(dr)!;
          const taux = data.enr > 0 ? (data.ano / data.enr) * 100 : 0;
          evolution.push({
            period: getPeriodLabel(periodKey),
            taux: taux
          });
        } else {
          evolution.push({
            period: getPeriodLabel(periodKey),
            taux: 0
          });
        }
      });
      this.monthlyEvolutionData.set(dr, evolution);
    });
    
    // Créer ou mettre à jour le graphique
    setTimeout(() => {
      this.createMonthlyEvolutionChart();
    }, 100);
  }
  
  /**
   * Crée le graphique d'évolution par période avec Chart.js (taux par DR uniquement)
   */
  createMonthlyEvolutionChart(): void {
    if (this.monthlyEvolutionData.size === 0) {
      return;
    }
    
    const canvas = document.getElementById('monthlyEvolutionChart') as HTMLCanvasElement;
    if (!canvas) {
      return;
    }
    
    // Détruire le graphique existant
    if (this.monthlyEvolutionChart) {
      this.monthlyEvolutionChart.destroy();
    }
    
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }
    
    // Obtenir les labels de période (toutes les DR ont les mêmes périodes)
    const firstDR = Array.from(this.monthlyEvolutionData.keys())[0];
    const labels = this.monthlyEvolutionData.get(firstDR)?.map(d => d.period) || [];
    
    // Créer un dataset pour chaque DR
    const datasets = Array.from(this.monthlyEvolutionData.entries()).map(([dr, evolution]) => {
      const tauxData = evolution.map(d => d.taux);
      return {
        label: dr,
        data: tauxData,
        backgroundColor: this.getDRBarColor(dr),
        borderColor: this.getDRBarColor(dr),
        borderWidth: 2,
        borderRadius: 4,
        borderSkipped: false
      };
    });
    
    // Vérifier que Chart.js est disponible
    if (typeof (window as any).Chart === 'undefined') {
      console.error('Chart.js n\'est pas disponible');
      return;
    }
    
    const periodLabel = this.selectedPeriod === 'MENSUEL' ? 'Mensuelle' : 
                       this.selectedPeriod === 'TRIMESTRIEL' ? 'Trimestrielle' :
                       this.selectedPeriod === 'SEMESTRIEL' ? 'Semestrielle' : 'Annuelle';
    
    // Utiliser un diagramme en barres groupées pour mieux voir les différences
    this.monthlyEvolutionChart = new (window as any).Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          title: {
            display: true,
            text: `Évolution ${periodLabel} du Taux d'Anomalies par DR`,
            font: {
              size: 16,
              weight: 'bold'
            },
            color: '#333'
          },
          legend: {
            display: true,
            position: 'top',
            labels: {
              usePointStyle: true,
              padding: 15,
              font: {
                size: 12
              }
            }
          },
          tooltip: {
            enabled: true,
            mode: 'index',
            intersect: false,
            callbacks: {
              label: (context: any) => {
                return `${context.dataset.label}: ${context.parsed.y.toFixed(2)}%`;
              }
            }
          }
        },
        scales: {
          x: {
            title: {
              display: true,
              text: this.selectedPeriod === 'MENSUEL' ? 'Mois' : 
                    this.selectedPeriod === 'TRIMESTRIEL' ? 'Trimestre' :
                    this.selectedPeriod === 'SEMESTRIEL' ? 'Semestre' : 'Année',
              font: {
                size: 12,
                weight: 'bold'
              }
            },
            grid: {
              display: true,
              color: 'rgba(0, 0, 0, 0.05)'
            }
          },
          y: {
            type: 'linear',
            display: true,
            position: 'left',
            title: {
              display: true,
              text: 'Taux d\'anomalies (%)',
              font: {
                size: 12,
                weight: 'bold'
              }
            },
            beginAtZero: true,
            grid: {
              display: true,
              color: 'rgba(0, 0, 0, 0.05)'
            },
            ticks: {
              callback: (value: any) => value.toFixed(1) + '%',
              stepSize: 0.5 // Afficher des graduations tous les 0.5% pour mieux voir les différences
            }
          }
        },
        // Options spécifiques pour les barres groupées
        barPercentage: 0.8,
        categoryPercentage: 0.8
      }
    });
  }

  ngOnDestroy(): void {
    // Détruire le graphique lors de la destruction du composant
    if (this.monthlyEvolutionChart) {
      this.monthlyEvolutionChart.destroy();
    }
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  private subscribeToDataSharing(): void {
    console.log('📡 Souscription aux données du service...');
    // Souscrire aux données uploadées
    const dataSub = this.dataSharingService.uploadedData$.subscribe(data => {
      console.log('📨 Données reçues via subscription:', {
        hasData: !!data,
        enr: data?.enrData?.length || 0,
        ano: data?.anoData?.length || 0
      });
      this.hasUploadedData = !!data;
      if (data) {
        console.log('✅ Données uploadées reçues dans DR Performance:', {
          enr: data.enrData?.length || 0,
          ano: data.anoData?.length || 0
        });
        // Stocker les données brutes pour le filtrage
        this.rawEnrData = data.enrData || [];
        this.rawAnoData = data.anoData || [];
        // Toujours détecter les mois et trimestres disponibles
        this.detectAvailableMonths();
        this.detectAvailableQuarters();
        
        // Si on est en mode MENSUEL, sélectionner le mois le plus récent par défaut
        if (this.selectedPeriod === 'MENSUEL') {
          if (this.availableMonths.length > 0 && !this.selectedMonth) {
            this.selectedMonth = {
              year: this.availableMonths[0].year,
              month: this.availableMonths[0].month
            };
          }
        } else if (this.selectedPeriod === 'TRIMESTRIEL') {
          // Si on est en mode TRIMESTRIEL, sélectionner le trimestre le plus récent par défaut
          if (this.availableQuarters.length > 0 && !this.selectedQuarter) {
            this.selectedQuarter = {
              year: this.availableQuarters[0].year,
              quarter: this.availableQuarters[0].quarter
            };
          }
        }
        // Recalculer les métriques avec filtrage par période
        this.recalculateWithPeriodFilter();
      } else {
        console.log('⚠️ Aucune donnée dans la subscription');
        // Réinitialiser si pas de données
        this.rawEnrData = [];
        this.rawAnoData = [];
        this.drPerformanceData = [];
        this.hasUploadedData = false;
      }
    });

    // Souscrire aux métriques de performance par DR
    const drPerfSub = this.dataSharingService.drPerformance$.subscribe(metrics => {
      if (metrics && metrics.length > 0) {
        // Ne pas écraser si on a des données brutes à filtrer
        if (this.rawEnrData.length === 0 && this.rawAnoData.length === 0) {
          this.drPerformanceData = metrics;
          this.hasUploadedData = true;
          console.log('Métriques DR mises à jour:', metrics);
        }
      } else {
        // Si pas de métriques, initialiser avec des données vides
        if (this.rawEnrData.length === 0 && this.rawAnoData.length === 0) {
          this.initializeEmptyDRData();
          this.hasUploadedData = true;
        }
      }
    });

    this.subscriptions.push(dataSub, drPerfSub);
  }

  private async loadExistingData(): Promise<void> {
    console.log('📥 Chargement des données existantes...');
    this.isLoading = true;
    
    // 1. Essayer de charger depuis le service de partage de données (session courante)
    const existingData = this.dataSharingService.getUploadedData();
    console.log('📊 Données trouvées dans le service:', {
      hasData: !!existingData,
      enrCount: existingData?.enrData?.length || 0,
      anoCount: existingData?.anoData?.length || 0
    });
    
    if (existingData && (existingData.enrData || existingData.anoData)) {
      this.hasUploadedData = true;
      this.rawEnrData = existingData.enrData || [];
      this.rawAnoData = existingData.anoData || [];
      console.log('✅ Données existantes chargées depuis DataSharingService:', {
        enr: this.rawEnrData.length,
        ano: this.rawAnoData.length,
        period: this.selectedPeriod
      });
      this.isLoading = false;
      // Toujours détecter les mois et trimestres disponibles (pour afficher seulement ceux disponibles)
      this.detectAvailableMonths();
      this.detectAvailableQuarters();
      
      // Si on est en mode MENSUEL, sélectionner le mois le plus récent par défaut
      if (this.selectedPeriod === 'MENSUEL') {
        if (this.availableMonths.length > 0 && !this.selectedMonth) {
          this.selectedMonth = {
            year: this.availableMonths[0].year,
            month: this.availableMonths[0].month
          };
        }
      } else if (this.selectedPeriod === 'TRIMESTRIEL') {
        // Si on est en mode TRIMESTRIEL, sélectionner le trimestre le plus récent par défaut
        if (this.availableQuarters.length > 0 && !this.selectedQuarter) {
          this.selectedQuarter = {
            year: this.availableQuarters[0].year,
            quarter: this.availableQuarters[0].quarter
          };
        }
      }
      // Recalculer avec filtrage par période
      this.recalculateWithPeriodFilter();
      return;
    }
    
    // 2. Essayer de charger depuis le backend Spring
    try {
      console.log('🔄 Tentative de chargement depuis le backend Spring...');
      const enrResponse = await this.backendApiService.getLatestEnrData().toPromise();
      const anoResponse = await this.backendApiService.getLatestAnoData().toPromise();
      
      if (enrResponse && anoResponse && enrResponse.data && anoResponse.data) {
        console.log(`✅ Données chargées depuis le backend: ${enrResponse.data.length} ENR + ${anoResponse.data.length} ANO`);
        
        // Créer les données structurées
        const structuredData: UploadedData = {
          enrData: enrResponse.data,
          anoData: anoResponse.data,
          summary: {
            totalEnr: enrResponse.data.length,
            totalAno: anoResponse.data.length,
            tauxGlobal: 0,
            prestataires: [],
            agents: []
          },
          lastUpdate: new Date()
        };
        
        // Mettre à jour le service
        this.dataSharingService.setUploadedData(structuredData);
        
        // Stocker les données brutes
        this.rawEnrData = enrResponse.data || [];
        this.rawAnoData = anoResponse.data || [];
        this.hasUploadedData = true;
        this.isLoading = false;
        
        // Toujours détecter les mois et trimestres disponibles (pour afficher seulement ceux disponibles)
        this.detectAvailableMonths();
        this.detectAvailableQuarters();
        
        // Si on est en mode MENSUEL, sélectionner le mois le plus récent par défaut
        if (this.selectedPeriod === 'MENSUEL') {
          if (this.availableMonths.length > 0 && !this.selectedMonth) {
            this.selectedMonth = {
              year: this.availableMonths[0].year,
              month: this.availableMonths[0].month
            };
          }
        } else if (this.selectedPeriod === 'TRIMESTRIEL') {
          // Si on est en mode TRIMESTRIEL, sélectionner le trimestre le plus récent par défaut
          if (this.availableQuarters.length > 0 && !this.selectedQuarter) {
            this.selectedQuarter = {
              year: this.availableQuarters[0].year,
              quarter: this.availableQuarters[0].quarter
            };
          }
        }
        
        // Recalculer avec filtrage par période
        this.recalculateWithPeriodFilter();
        return;
      }
    } catch (error) {
      console.log('⚠️ Backend Spring non disponible, bascule vers IndexedDB...', error);
    }
    
    // 3. Fallback: charger depuis IndexedDB
    try {
      console.log('🔄 Tentative de chargement depuis IndexedDB...');
      const enrData = await this.databaseService.getAllEnrData();
      const anoData = await this.databaseService.getAllAnoData();
      
      if (enrData.length > 0 || anoData.length > 0) {
        console.log(`✅ Données chargées depuis IndexedDB: ${enrData.length} ENR + ${anoData.length} ANO`);
        
        // Créer les données structurées
        const structuredData: UploadedData = {
          enrData: enrData,
          anoData: anoData,
          summary: {
            totalEnr: enrData.length,
            totalAno: anoData.length,
            tauxGlobal: 0,
            prestataires: [],
            agents: []
          },
          lastUpdate: new Date()
        };
        
        // Mettre à jour le service
        this.dataSharingService.setUploadedData(structuredData);
        
        // Stocker les données brutes
        this.rawEnrData = enrData || [];
        this.rawAnoData = anoData || [];
        this.hasUploadedData = true;
        this.isLoading = false;
        
        // Toujours détecter les mois et trimestres disponibles (pour afficher seulement ceux disponibles)
        this.detectAvailableMonths();
        this.detectAvailableQuarters();
        
        // Si on est en mode MENSUEL, sélectionner le mois le plus récent par défaut
        if (this.selectedPeriod === 'MENSUEL') {
          if (this.availableMonths.length > 0 && !this.selectedMonth) {
            this.selectedMonth = {
              year: this.availableMonths[0].year,
              month: this.availableMonths[0].month
            };
          }
        } else if (this.selectedPeriod === 'TRIMESTRIEL') {
          // Si on est en mode TRIMESTRIEL, sélectionner le trimestre le plus récent par défaut
          if (this.availableQuarters.length > 0 && !this.selectedQuarter) {
            this.selectedQuarter = {
              year: this.availableQuarters[0].year,
              quarter: this.availableQuarters[0].quarter
            };
          }
        }
        
        // Recalculer avec filtrage par période
        this.recalculateWithPeriodFilter();
        return;
      }
    } catch (error) {
      console.log('⚠️ Erreur lors du chargement depuis IndexedDB:', error);
    }
    
    // 4. Vérifier les métriques existantes
    console.log('⚠️ Aucune donnée trouvée. Vérification des métriques...');
    const existingMetrics = this.dataSharingService.getDRPerformanceMetrics();
    console.log('📊 Métriques trouvées:', existingMetrics.length);
    if (existingMetrics.length > 0) {
      this.drPerformanceData = existingMetrics;
      this.hasUploadedData = true;
      console.log('✅ Métriques chargées:', this.drPerformanceData.length);
    } else {
      console.log('⚠️ Aucune métrique. Initialisation avec données vides.');
      // Initialiser avec des données vides si aucune donnée n'est disponible
      this.initializeEmptyDRData();
      // Afficher les données même si elles sont vides
      this.hasUploadedData = true;
    }
    
    this.isLoading = false;
  }

  private initializeEmptyDRData(): void {
    this.drPerformanceData = this.DR_LIST.map(dr => ({
      dr,
      totalEnr: 0,
      totalAno: 0,
      taux: 0,
      loginCount: 0,
      lastUpdate: new Date(),
      status: 'excellent' as const,
      data: []
    }));
  }

  private subscribeToPerformanceMetrics(): void {
    // Souscrire aux métriques de performance globales
    const loadingSub = this.loading$.subscribe(loading => {
      this.isLoading = loading;
    });

    this.subscriptions.push(loadingSub);
  }


  selectDR(dr: string): void {
    this.selectedDR = this.selectedDR === dr ? null : dr;
  }

  getStatusIcon(status: string): string {
    switch (status) {
      case 'excellent': return '✅';
      case 'good': return '🟢';
      case 'warning': return '🟡';
      case 'critical': return '🔴';
      default: return '❓';
    }
  }

  getStatusClass(status: string): string {
    return `status-${status}`;
  }


  refreshData(): void {
    this.performanceService.setLoading(true);
    setTimeout(() => {
      // Recalculer les métriques avec filtrage par période
      if (this.rawEnrData.length > 0 || this.rawAnoData.length > 0) {
        this.recalculateWithPeriodFilter();
      } else {
        // Sinon, utiliser le service standard
        this.dataSharingService.recalculateDRPerformance();
      }
      this.performanceService.setLoading(false);
    }, 1000);
  }

  exportPerformanceReport(): void {
    // Implémentation de l'export des données de performance
    console.log('Export des données de performance par DR:', this.drPerformanceData);
  }

  // Méthodes utilitaires pour le template
  getTotalEnr(): number {
    return this.drPerformanceData.reduce((total, dr) => total + dr.totalEnr, 0);
  }

  getTotalAno(): number {
    return this.drPerformanceData.reduce((total, dr) => total + dr.totalAno, 0);
  }

  getAverageTaux(): number {
    const totalTaux = this.drPerformanceData.reduce((total, dr) => total + dr.taux, 0);
    return this.drPerformanceData.length > 0 ? totalTaux / this.drPerformanceData.length : 0;
  }

  getTauxClass(taux: number): string {
    if (taux < 10) return 'taux-excellent';
    if (taux < 20) return 'taux-good';
    if (taux < 30) return 'taux-warning';
    return 'taux-critical';
  }

  getSelectedDRData(): DRPerformanceMetrics | null {
    if (!this.selectedDR) return null;
    return this.drPerformanceData.find(dr => dr.dr === this.selectedDR) || null;
  }

  selectPeriod(period: 'MENSUEL' | 'TRIMESTRIEL' | 'SEMESTRIEL' | 'ANNUEL'): void {
    this.selectedPeriod = period;
    
    // Si on passe en mode MENSUEL, détecter les mois disponibles
    if (period === 'MENSUEL') {
      this.detectAvailableMonths();
      // Sélectionner le mois le plus récent par défaut
      if (this.availableMonths.length > 0 && !this.selectedMonth) {
        this.selectedMonth = {
          year: this.availableMonths[0].year,
          month: this.availableMonths[0].month
        };
      }
      this.selectedQuarter = null;
    } else if (period === 'TRIMESTRIEL') {
      // Si on passe en mode TRIMESTRIEL, détecter les trimestres disponibles
      this.detectAvailableQuarters();
      // Sélectionner le trimestre le plus récent par défaut
      if (this.availableQuarters.length > 0 && !this.selectedQuarter) {
        this.selectedQuarter = {
          year: this.availableQuarters[0].year,
          quarter: this.availableQuarters[0].quarter
        };
      }
      this.selectedMonth = null;
    } else {
      this.selectedMonth = null;
      this.selectedQuarter = null;
    }
    
    this.applyPeriodFilter();
    
    // Recalculer l'évolution quand la période change
    this.calculateMonthlyEvolution();
  }
  
  /**
   * Détecte tous les mois disponibles dans les données
   */
  private detectAvailableMonths(): void {
    const monthsSet = new Set<string>();
    
    // Parcourir toutes les données pour trouver les mois
    [...this.rawEnrData, ...this.rawAnoData].forEach(record => {
      const date = this.extractDate(record);
      if (date) {
        const monthKey = `${date.getFullYear()}-${date.getMonth()}`;
        monthsSet.add(monthKey);
      }
    });
    
    // Convertir en tableau et trier par date décroissante (plus récent en premier)
    this.availableMonths = Array.from(monthsSet)
      .map(key => {
        const [year, month] = key.split('-').map(Number);
        return {
          year,
          month,
          label: new Date(year, month, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
        };
      })
      .sort((a, b) => {
        if (b.year !== a.year) return b.year - a.year;
        return b.month - a.month;
      });
    
    console.log(`📅 Mois disponibles détectés:`, this.availableMonths);
  }
  
  /**
   * Détecte tous les trimestres disponibles dans les données
   */
  private detectAvailableQuarters(): void {
    const quartersSet = new Set<string>();
    
    // Parcourir toutes les données pour trouver les trimestres
    [...this.rawEnrData, ...this.rawAnoData].forEach(record => {
      const date = this.extractDate(record);
      if (date) {
        const quarter = Math.floor(date.getMonth() / 3) + 1; // 1-4
        const year = date.getFullYear();
        const quarterKey = `${year}-T${quarter}`;
        quartersSet.add(quarterKey);
      }
    });
    
    // Convertir en tableau et trier par date décroissante (plus récent en premier)
    this.availableQuarters = Array.from(quartersSet)
      .map(key => {
        const [year, quarterStr] = key.split('-T');
        const quarter = parseInt(quarterStr, 10);
        const quarterLabels = ['', 'T1', 'T2', 'T3', 'T4'];
        return {
          year: parseInt(year, 10),
          quarter,
          label: `${quarterLabels[quarter]} ${year}`
        };
      })
      .sort((a, b) => {
        if (b.year !== a.year) return b.year - a.year;
        return b.quarter - a.quarter;
      });
    
    console.log(`📅 Trimestres disponibles détectés:`, this.availableQuarters);
  }
  
  /**
   * Sélectionne un mois spécifique
   */
  selectMonth(year: number, month: number): void {
    this.selectedMonth = { year, month };
    this.applyPeriodFilter();
  }
  
  /**
   * Sélectionne un trimestre spécifique
   */
  selectQuarter(year: number, quarter: number): void {
    this.selectedQuarter = { year, quarter };
    this.applyPeriodFilter();
  }

  applyPeriodFilter(): void {
    // Recalculer les métriques avec le filtre de période
    this.recalculateWithPeriodFilter();
  }

  /**
   * Convertit une date Excel (nombre de jours depuis 1900-01-01) en Date JavaScript
   */
  private convertExcelDateToJSDate(excelDate: any): Date | null {
    if (!excelDate) return null;
    
    try {
      // Si c'est déjà une date
      if (excelDate instanceof Date) {
        // Vérifier que la date est valide
        if (isNaN(excelDate.getTime())) {
          return null;
        }
        return excelDate;
      }
      
      // Si c'est une chaîne de caractères, essayer de la parser
      if (typeof excelDate === 'string') {
        const trimmed = excelDate.trim();
        if (!trimmed) return null;
        
        // Essayer de parser comme date ISO ou format français
        let parsed = new Date(trimmed);
        if (!isNaN(parsed.getTime()) && parsed.getFullYear() > 1900 && parsed.getFullYear() < 2100) {
          return parsed;
        }
        
        // Essayer les formats français courants (DD/MM/YYYY, DD-MM-YYYY)
        const frDateMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
        if (frDateMatch) {
          const [, day, month, year] = frDateMatch;
          parsed = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
          if (!isNaN(parsed.getTime())) {
            return parsed;
          }
        }
        
        // Essayer de parser comme nombre dans une chaîne
        const numValue = parseFloat(trimmed);
        if (!isNaN(numValue) && numValue > 0) {
          excelDate = numValue;
        } else {
          return null;
        }
      }
      
      // Si c'est un nombre, traiter comme date Excel
      if (typeof excelDate === 'number') {
        // Convertir date Excel (nombre de jours depuis 1900-01-01)
        // Excel compte le 1er janvier 1900 comme jour 1 (bug Excel: 1900 est considéré bissextile)
        const excelEpoch = new Date(1899, 11, 30); // 30 décembre 1899
        const days = excelDate;
        
        if (isNaN(days) || days < 0 || days > 100000) {
          return null;
        }
        
        // Ajouter les jours
        const jsDate = new Date(excelEpoch);
        jsDate.setDate(jsDate.getDate() + days);
        
        // Vérifier que la date résultante est valide
        if (isNaN(jsDate.getTime()) || jsDate.getFullYear() < 1900 || jsDate.getFullYear() > 2100) {
          return null;
        }
        
        return jsDate;
      }
      
      return null;
    } catch (error) {
      console.error('Erreur lors de la conversion de date Excel:', excelDate, error);
      return null;
    }
  }

  /**
   * Extrait la date d'un enregistrement
   */
  private extractDate(record: any): Date | null {
    if (!record) return null;

    // Chercher dans toutes les clés possibles pour les dates
    const dateKeys = [
      'date', 'DATE', 'Date', 
      'date_enr', 'DATE_ENR', 'Date ENR', 'Date_ENR',
      'date_ano', 'DATE_ANO', 'Date ANO', 'Date_ANO',
      'date_creation', 'dateCreation', 'Date_Creation',
      'date_enregistrement', 'dateEnregistrement', 'Date_Enregistrement',
      'date_saisie', 'Date_Saisie', 'dateSaisie',
      'date_import', 'Date_Import', 'dateImport',
      'uploadDate', 'upload_date', 'Upload_Date'
    ];
    
    // Si c'est déjà une Date
    for (const key of dateKeys) {
      if (record[key] !== undefined && record[key] !== null && record[key] !== '') {
        // Si c'est déjà une Date
        if (record[key] instanceof Date) {
          return record[key];
        }
        
        // Convertir depuis Excel ou string
        const date = this.convertExcelDateToJSDate(record[key]);
        if (date) {
          return date;
        }
      }
    }
    
    // Si aucune date trouvée, chercher dans toutes les clés qui contiennent "date"
    for (const key in record) {
      if (key && key.toLowerCase().includes('date') && record[key] !== undefined && record[key] !== null && record[key] !== '') {
        if (record[key] instanceof Date) {
          return record[key];
        }
        const date = this.convertExcelDateToJSDate(record[key]);
        if (date) {
          return date;
        }
      }
    }
    
    // Essayer aussi les clés qui pourraient contenir des timestamps
    const timestampKeys = ['timestamp', 'created_at', 'updated_at', 'createdAt', 'updatedAt'];
    for (const key of timestampKeys) {
      if (record[key] !== undefined && record[key] !== null) {
        const date = this.convertExcelDateToJSDate(record[key]);
        if (date) {
          return date;
        }
      }
    }
    
    return null;
  }

  /**
   * Recalcule les métriques avec filtrage par période
   */
  private recalculateWithPeriodFilter(): void {
    if (this.rawEnrData.length === 0 && this.rawAnoData.length === 0) {
      console.log('⚠️ Aucune donnée brute disponible pour le filtrage');
      // Initialiser avec des données vides
      this.drPerformanceData = [];
      this.filteredStats = {
        totalEnr: 0,
        totalAno: 0,
        filteredEnrCount: 0,
        filteredAnoCount: 0
      };
      return;
    }

    console.log(`🔄 Recalcul avec filtre ${this.selectedPeriod}...`);
    console.log(`📊 Données brutes: ${this.rawEnrData.length} ENR, ${this.rawAnoData.length} ANO`);
    
    // Afficher un exemple de données pour debug
    if (this.rawEnrData.length > 0) {
      console.log('🔍 Exemple ENR (premier enregistrement):', {
        keys: Object.keys(this.rawEnrData[0]),
        sample: this.rawEnrData[0]
      });
    }
    if (this.rawAnoData.length > 0) {
      console.log('🔍 Exemple ANO (premier enregistrement):', {
        keys: Object.keys(this.rawAnoData[0]),
        sample: this.rawAnoData[0]
      });
    }

    // Obtenir les dates de la période
    const { startDate, endDate } = this.getPeriodDates();
    
    // Filtrer les données selon la période
    const filteredEnrData = this.filterDataByPeriod(this.rawEnrData, startDate, endDate);
    const filteredAnoData = this.filterDataByPeriod(this.rawAnoData, startDate, endDate);

    // Mettre à jour les statistiques de filtrage
    this.filteredStats = {
      totalEnr: this.rawEnrData.length,
      totalAno: this.rawAnoData.length,
      filteredEnrCount: filteredEnrData.length,
      filteredAnoCount: filteredAnoData.length
    };

    console.log(`✅ Filtre ${this.selectedPeriod} appliqué:`, {
      startDate: startDate.toLocaleDateString('fr-FR'),
      endDate: endDate.toLocaleDateString('fr-FR'),
      selectedQuarter: this.selectedQuarter ? `T${this.selectedQuarter.quarter} ${this.selectedQuarter.year}` : 'aucun',
      selectedMonth: this.selectedMonth ? `${this.selectedMonth.month + 1}/${this.selectedMonth.year}` : 'aucun',
      enrTotal: this.rawEnrData.length,
      enrFiltered: filteredEnrData.length,
      anoTotal: this.rawAnoData.length,
      anoFiltered: filteredAnoData.length
    });

    // Si le filtrage a exclu toutes les données mais qu'on a des données brutes, utiliser les données brutes
    // (cela peut arriver si les dates ne sont pas détectées ou si la période ne correspond à aucune donnée)
    let finalEnrData = filteredEnrData;
    let finalAnoData = filteredAnoData;
    
    if (filteredEnrData.length === 0 && filteredAnoData.length === 0 && (this.rawEnrData.length > 0 || this.rawAnoData.length > 0)) {
      console.warn('⚠️ Aucune donnée ne correspond à la période sélectionnée. Affichage de toutes les données disponibles.');
      finalEnrData = this.rawEnrData;
      finalAnoData = this.rawAnoData;
      // Mettre à jour les stats pour refléter qu'on affiche toutes les données
      this.filteredStats = {
        totalEnr: this.rawEnrData.length,
        totalAno: this.rawAnoData.length,
        filteredEnrCount: this.rawEnrData.length,
        filteredAnoCount: this.rawAnoData.length
      };
    }
    
    // Toujours calculer avec les données finales (filtrées ou brutes)
    this.calculateDRMetricsFromData(finalEnrData, finalAnoData);
  }

  /**
   * Obtient les dates de début et fin pour la période sélectionnée
   */
  private getPeriodDates(): { startDate: Date; endDate: Date } {
    const now = new Date();
    let startDate: Date;
    let endDate: Date;

    switch (this.selectedPeriod) {
      case 'MENSUEL':
        // Utiliser le mois sélectionné si disponible, sinon le mois actuel
        if (this.selectedMonth) {
          // Du 1er au dernier jour du mois sélectionné
          const year = this.selectedMonth.year;
          const month = this.selectedMonth.month;
          startDate = new Date(year, month, 1, 0, 0, 0);
          // Dernier jour du mois
          endDate = new Date(year, month + 1, 0, 23, 59, 59);
        } else {
          // Du 1er du mois actuel jusqu'à aujourd'hui
          startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
          endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
        }
        break;
      case 'TRIMESTRIEL':
        // Utiliser le trimestre sélectionné si disponible, sinon le trimestre actuel
        if (this.selectedQuarter) {
          const year = this.selectedQuarter.year;
          const quarter = this.selectedQuarter.quarter; // 1-4
          // Mois de début du trimestre : (quarter - 1) * 3
          // T1 (quarter=1) -> mois 0 (janvier)
          // T2 (quarter=2) -> mois 3 (avril)
          // T3 (quarter=3) -> mois 6 (juillet)
          // T4 (quarter=4) -> mois 9 (octobre)
          const startMonth = (quarter - 1) * 3;
          startDate = new Date(year, startMonth, 1, 0, 0, 0);
          // Dernier jour du trimestre : dernier jour du dernier mois du trimestre
          // T1 -> dernier jour de mars (mois 2)
          // T2 -> dernier jour de juin (mois 5)
          // T3 -> dernier jour de septembre (mois 8)
          // T4 -> dernier jour de décembre (mois 11)
          const endMonth = startMonth + 2; // Dernier mois du trimestre
          endDate = new Date(year, endMonth + 1, 0, 23, 59, 59); // Dernier jour du mois
        } else {
          // Du 1er jour du trimestre actuel jusqu'à aujourd'hui
          const quarter = Math.floor(now.getMonth() / 3);
          startDate = new Date(now.getFullYear(), quarter * 3, 1, 0, 0, 0);
          endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
        }
        break;
      case 'SEMESTRIEL':
        // Du 1er jour du semestre actuel jusqu'à aujourd'hui
        const semester = Math.floor(now.getMonth() / 6);
        startDate = new Date(now.getFullYear(), semester * 6, 1, 0, 0, 0);
        endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
        break;
      case 'ANNUEL':
        // Du 1er janvier de l'année actuelle jusqu'à aujourd'hui
        startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0);
        endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
        break;
      default:
        startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
        endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
    }

    return { startDate, endDate };
  }

  /**
   * Filtre les données selon la période
   */
  private filterDataByPeriod(data: any[], startDate: Date, endDate: Date): any[] {
    if (!data || data.length === 0) {
      return [];
    }

    let recordsWithDate = 0;
    let recordsWithoutDate = 0;
    let recordsInRange = 0;

    // D'abord, vérifier combien d'enregistrements ont des dates
    data.forEach(record => {
      const recordDate = this.extractDate(record);
      if (recordDate) {
        recordsWithDate++;
      } else {
        recordsWithoutDate++;
      }
    });

    console.log(`📊 Analyse des dates: ${recordsWithDate} avec date, ${recordsWithoutDate} sans date sur ${data.length} total`);

    // Si aucune date n'est trouvée, retourner toutes les données
    if (recordsWithDate === 0) {
      console.warn(`⚠️ Aucune date trouvée dans les données. Affichage de toutes les données.`);
      return data;
    }
    
    // Si moins de 10% des enregistrements ont des dates, ne pas filtrer
    // (probablement que les dates ne sont pas dans les colonnes attendues)
    if (recordsWithDate < data.length * 0.1) {
      console.warn(`⚠️ Moins de 10% des enregistrements ont des dates (${recordsWithDate}/${data.length}). Affichage de toutes les données sans filtrage.`);
      if (data[0]) {
        console.log(`🔍 Exemple de premier enregistrement - Clés disponibles:`, Object.keys(data[0]));
        console.log(`🔍 Valeurs du premier enregistrement:`, data[0]);
        // Afficher toutes les valeurs pour voir s'il y a des dates
        Object.keys(data[0]).forEach(key => {
          const value = data[0][key];
          if (value && (typeof value === 'string' || typeof value === 'number')) {
            console.log(`   ${key}: ${value} (type: ${typeof value})`);
          }
        });
      }
      // Retourner toutes les données sans filtrage
      return data;
    }

    const filtered = data.filter(record => {
      const recordDate = this.extractDate(record);
      if (!recordDate) {
        // Si la plupart des enregistrements ont des dates, exclure ceux sans date
        // Sinon, les inclure (si moins de 50% ont des dates, inclure ceux sans date)
        if (recordsWithDate > data.length * 0.5) {
          return false; // Exclure ceux sans date
        } else {
          return true; // Inclure ceux sans date
        }
      }
      
      // Comparer uniquement les dates (sans l'heure)
      const recordDateOnly = new Date(recordDate.getFullYear(), recordDate.getMonth(), recordDate.getDate());
      const startDateOnly = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
      const endDateOnly = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
      
      const isInRange = recordDateOnly >= startDateOnly && recordDateOnly <= endDateOnly;
      
      if (isInRange) {
        recordsInRange++;
      }
      
      return isInRange;
    });

    console.log(`✅ Filtrage ${this.selectedPeriod}: ${filtered.length} enregistrements sur ${data.length} (${((filtered.length / data.length) * 100).toFixed(1)}%)`);
    console.log(`📅 Période: ${startDate.toLocaleDateString('fr-FR')} - ${endDate.toLocaleDateString('fr-FR')}`);
    console.log(`📊 ${recordsInRange} enregistrements dans la plage de dates`);
    
    // Si on filtre par trimestre, vérifier la cohérence
    if (this.selectedPeriod === 'TRIMESTRIEL' && this.selectedQuarter) {
      const quarter = this.selectedQuarter.quarter;
      const year = this.selectedQuarter.year;
      const expectedStartMonth = (quarter - 1) * 3;
      const expectedEndMonth = expectedStartMonth + 2;
      
      console.log(`🔍 Vérification cohérence trimestre T${quarter} ${year}:`, {
        expectedStartMonth,
        expectedEndMonth,
        actualStartDate: startDate.toLocaleDateString('fr-FR'),
        actualEndDate: endDate.toLocaleDateString('fr-FR'),
        startDateMonth: startDate.getMonth(),
        endDateMonth: endDate.getMonth(),
        startDateYear: startDate.getFullYear(),
        endDateYear: endDate.getFullYear()
      });
      
      // Vérifier que les dates correspondent bien au trimestre
      if (startDate.getMonth() !== expectedStartMonth || startDate.getFullYear() !== year ||
          endDate.getMonth() !== expectedEndMonth || endDate.getFullYear() !== year) {
        console.error(`❌ Incohérence détectée dans le calcul des dates du trimestre T${quarter} ${year}`);
      }
    }
    
    // Si le filtrage a exclu toutes les données mais qu'il y a des dates, afficher un exemple de date
    if (filtered.length === 0 && recordsWithDate > 0 && data.length > 0) {
      console.warn(`⚠️ Toutes les données exclues par le filtre. Afficher quelques exemples de dates trouvées...`);
      let sampleDates: Date[] = [];
      for (let i = 0; i < Math.min(10, data.length) && sampleDates.length < 5; i++) {
        const date = this.extractDate(data[i]);
        if (date) {
          sampleDates.push(date);
        }
      }
      if (sampleDates.length > 0) {
        console.log(`📅 Exemples de dates trouvées dans les données:`, 
          sampleDates.map(d => d.toLocaleDateString('fr-FR')));
        console.log(`📅 Période recherchée: ${startDate.toLocaleDateString('fr-FR')} - ${endDate.toLocaleDateString('fr-FR')}`);
        
        // Afficher aussi les trimestres de ces dates
        if (this.selectedPeriod === 'TRIMESTRIEL') {
          const sampleQuarters = sampleDates.map(d => {
            const q = Math.floor(d.getMonth() / 3) + 1;
            return `T${q} ${d.getFullYear()}`;
          });
          console.log(`📅 Trimestres des dates trouvées:`, sampleQuarters);
          if (this.selectedQuarter) {
            console.log(`📅 Trimestre recherché: T${this.selectedQuarter.quarter} ${this.selectedQuarter.year}`);
          }
        }
      }
    }

    return filtered;
  }

  /**
   * Calcule les métriques par DR à partir des données filtrées
   * Utilise le nombre de lignes plutôt que la somme des valeurs ENR/ANO
   */
  private calculateDRMetricsFromData(enrData: any[], anoData: any[]): void {
    const drMap = new Map<string, {
      enr: number;
      ano: number;
      logins: Set<string>;
    }>();

    // Filtrer uniquement les agents (exclure les FP)
    const agentEnrData = enrData.filter(record => this.isAgent(record));
    const agentAnoData = anoData.filter(record => this.isAgent(record));

    // Traiter les données ENR - compter le nombre de lignes par DR
    agentEnrData.forEach(record => {
      const dr = this.extractDR(record);
      const login = this.extractLogin(record);
      
      if (dr) {
        if (!drMap.has(dr)) {
          drMap.set(dr, { enr: 0, ano: 0, logins: new Set() });
        }
        const drData = drMap.get(dr)!;
        // Compter chaque ligne comme 1 enregistrement (pas la somme des valeurs ENR)
        drData.enr += 1;
        if (login) {
          drData.logins.add(login);
        }
      }
    });

    // Traiter les données ANO - compter le nombre de lignes par DR
    agentAnoData.forEach(record => {
      const dr = this.extractDR(record);
      const login = this.extractLogin(record);
      
      if (dr) {
        if (!drMap.has(dr)) {
          drMap.set(dr, { enr: 0, ano: 0, logins: new Set() });
        }
        const drData = drMap.get(dr)!;
        // Compter chaque ligne comme 1 anomalie (pas la somme des valeurs ANO)
        drData.ano += 1;
        if (login) {
          drData.logins.add(login);
        }
      }
    });

    console.log(`📊 Traitement: ${enrData.length} ENR et ${anoData.length} ANO`);
    const enrWithDR = enrData.filter(r => this.extractDR(r));
    const anoWithDR = anoData.filter(r => this.extractDR(r));
    console.log(`✅ ENR avec DR valide: ${enrWithDR.length}`);
    console.log(`✅ ANO avec DR valide: ${anoWithDR.length}`);
    
    // Si aucune DR n'est trouvée, logger des exemples pour debug
    if (enrWithDR.length === 0 && enrData.length > 0) {
      console.warn('⚠️ Aucune ENR avec DR valide. Exemple:', enrData[0]);
      console.warn('   DR extraite:', this.extractDR(enrData[0]));
    }
    if (anoWithDR.length === 0 && anoData.length > 0) {
      console.warn('⚠️ Aucune ANO avec DR valide. Exemple:', anoData[0]);
      console.warn('   DR extraite:', this.extractDR(anoData[0]));
    }

    // Convertir en format DRPerformanceMetrics
    this.drPerformanceData = Array.from(drMap.entries()).map(([dr, data]) => {
      const taux = data.enr > 0 ? (data.ano / data.enr) * 100 : 0;
      return {
        dr,
        totalEnr: data.enr,
        totalAno: data.ano,
        taux,
        loginCount: data.logins.size,
        lastUpdate: new Date(),
        status: this.getStatusFromTaux(taux),
        data: []
      };
    });

    // Trier par DR
    this.drPerformanceData.sort((a, b) => a.dr.localeCompare(b.dr));
    
    // Calculer les statistiques globales (comme anomaly-table)
    this.calculateGlobalStats(enrData, anoData);
    
    // Calculer TOP 5 agences
    this.calculateTop5Agencies(enrData, anoData);
    
    // Calculer TOP 5 types d'anomalies
    this.calculateTop5Anomalies(anoData);
    
    // Calculer l'évolution mensuelle
    this.calculateMonthlyEvolution();
    
    // Convertir drPerformanceData en format anomaliesByDR pour l'affichage
    this.anomaliesByDR = this.drPerformanceData.map(dr => ({
      dr: dr.dr,
      enr: dr.totalEnr,
      ano: dr.totalAno,
      taux: dr.taux
    }));
    
    console.log(`✅ Métriques calculées pour ${this.drPerformanceData.length} DR:`, 
      this.drPerformanceData.map(d => `${d.dr}: ${d.totalEnr} ENR, ${d.totalAno} ANO`));
    
    this.hasUploadedData = true;
  }
  
  /**
   * Calcule les statistiques globales (comme anomaly-table)
   * Filtre uniquement les agents (exclut les FP)
   * Utilise le nombre de lignes plutôt que la somme des valeurs ENR/ANO
   */
  private calculateGlobalStats(enrData: any[], anoData: any[]): void {
    console.log(`📊 Calcul des statistiques globales: ${enrData.length} ENR, ${anoData.length} ANO`);
    
    // Filtrer uniquement les agents (exclure les FP)
    const agentEnrData = enrData.filter(record => this.isAgent(record));
    const agentAnoData = anoData.filter(record => this.isAgent(record));
    
    console.log(`👤 Après filtrage agents: ${agentEnrData.length} ENR, ${agentAnoData.length} ANO`);
    
    // Afficher un exemple de données pour debug
    if (agentEnrData.length > 0) {
      const sample = agentEnrData[0];
      const enrValue = this.extractNumericValue(sample, 'enr');
      console.log(`🔍 Exemple ENR (premier enregistrement):`, {
        keys: Object.keys(sample),
        enrValue: enrValue,
        sample: sample
      });
    }
    
    // Pour les statistiques globales, utiliser le nombre de lignes (comme dans les badges)
    // plutôt que la somme des valeurs ENR/ANO qui peut donner des nombres énormes
    this.globalAnomalyStats.totalEnregistrements = agentEnrData.length;
    this.globalAnomalyStats.totalAnomalies = agentAnoData.length;
    
    // Calculer le taux global basé sur le nombre de lignes
    this.globalAnomalyStats.tauxGlobal = this.globalAnomalyStats.totalEnregistrements > 0
      ? (this.globalAnomalyStats.totalAnomalies / this.globalAnomalyStats.totalEnregistrements) * 100
      : 0;
    
    console.log(`✅ Statistiques globales calculées (agents uniquement, basées sur le nombre de lignes):`, {
      totalEnregistrements: this.globalAnomalyStats.totalEnregistrements,
      totalAnomalies: this.globalAnomalyStats.totalAnomalies,
      tauxGlobal: this.globalAnomalyStats.tauxGlobal,
      nbLignesEnr: agentEnrData.length,
      nbLignesAno: agentAnoData.length
    });
  }
  
  /**
   * Vérifie si un enregistrement correspond à un agent (et non un FP)
   */
  private isAgent(record: any): boolean {
    // Chercher une colonne qui indique le type (agent vs FP)
    const possibleTypeKeys = [
      'type', 'Type', 'TYPE',
      'categorie', 'Categorie', 'CATEGORIE',
      'type_agent', 'Type_Agent', 'TYPE_AGENT',
      'statut', 'Statut', 'STATUT'
    ];
    
    for (const key of possibleTypeKeys) {
      if (record[key]) {
        const value = record[key].toString().trim().toUpperCase();
        // Si c'est explicitement un FP/franchise, exclure
        if (value.includes('FP') || value.includes('FRANCHISE') || value.includes('POINT') || value.includes('VENTE')) {
          return false;
        }
        // Si c'est explicitement un agent, inclure
        if (value.includes('AGENT')) {
          return true;
        }
      }
    }
    
    // Vérifier le login/agent pour détecter des patterns FP
    const login = this.extractLogin(record);
    if (login) {
      const loginUpper = login.toUpperCase();
      // Exclure si le login contient des indicateurs de FP
      if (loginUpper.includes('FP') || loginUpper.includes('FRANCHISE') || 
          loginUpper.includes('PDV') || loginUpper.includes('POINT')) {
        return false;
      }
    }
    
    // Par défaut, inclure (considérer comme agent)
    return true;
  }
  
  /**
   * Calcule le TOP 5 des agences et franchises
   * Filtre uniquement les agents (exclut les FP)
   */
  private calculateTop5Agencies(enrData: any[], anoData: any[]): void {
    const agencyMap = new Map<string, { enr: number, ano: number }>();
    
    // Filtrer uniquement les agents
    const agentEnrData = enrData.filter(record => this.isAgent(record));
    const agentAnoData = anoData.filter(record => this.isAgent(record));
    
    // Compter les ENR par agence (seulement les agents)
    agentEnrData.forEach(record => {
      const agency = this.extractAgency(record);
      if (agency) {
        const enr = this.extractNumericValue(record, 'enr') || 1;
        if (!agencyMap.has(agency)) {
          agencyMap.set(agency, { enr: 0, ano: 0 });
        }
        agencyMap.get(agency)!.enr += enr;
      }
    });
    
    // Compter les ANO par agence (seulement les agents)
    agentAnoData.forEach(record => {
      const agency = this.extractAgency(record);
      if (agency) {
        const ano = this.extractNumericValue(record, 'ano') || 1;
        if (!agencyMap.has(agency)) {
          agencyMap.set(agency, { enr: 0, ano: 0 });
        }
        agencyMap.get(agency)!.ano += ano;
      }
    });
    
    // Calculer les taux et trier par taux décroissant, prendre TOP 5
    this.top5Agencies = Array.from(agencyMap.entries())
      .map(([agence, data]) => ({
        agence,
        enr: data.enr,
        ano: data.ano,
        taux: data.enr > 0 ? (data.ano / data.enr) * 100 : 0
      }))
      .sort((a, b) => {
        if (Math.abs(b.taux - a.taux) > 0.01) {
          return b.taux - a.taux;
        }
        return b.enr - a.enr;
      })
      .slice(0, 5);
  }
  
  /**
   * Calcule le TOP 5 des types d'anomalies
   * Filtre uniquement les agents (exclut les FP)
   */
  private calculateTop5Anomalies(anoData: any[]): void {
    const anomalyTypesMap = new Map<string, number>();
    
    // Filtrer uniquement les agents
    const agentAnoData = anoData.filter(record => this.isAgent(record));
    
    agentAnoData.forEach(record => {
      const anomalyType = this.extractAnomalyType(record);
      if (anomalyType) {
        const count = this.extractNumericValue(record, 'ano') || 1;
        anomalyTypesMap.set(anomalyType, (anomalyTypesMap.get(anomalyType) || 0) + count);
      }
    });
    
    // Trier par volume décroissant et prendre TOP 5
    this.top5Anomalies = Array.from(anomalyTypesMap.entries())
      .map(([type, volume]) => ({ type, volume }))
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 5);
  }
  
  /**
   * Extrait l'agence d'un enregistrement
   */
  private extractAgency(record: any): string | null {
    const possibleKeys = ['agence', 'AGENCE', 'Agence', 'agence_cc', 'AGENCE_CC', 'franchise', 'Franchise'];
    for (const key of possibleKeys) {
      if (record[key] !== undefined && record[key] !== null && record[key] !== '') {
        return String(record[key]).trim();
      }
    }
    return null;
  }
  
  /**
   * Extrait le type d'anomalie d'un enregistrement
   */
  private extractAnomalyType(record: any): string | null {
    const possibleKeys = ['type', 'TYPE', 'Type', 'type_anomalie', 'TYPE_ANOMALIE', 'anomalie', 'Anomalie'];
    for (const key of possibleKeys) {
      if (record[key] !== undefined && record[key] !== null && record[key] !== '') {
        return String(record[key]).trim();
      }
    }
    return null;
  }
  
  /**
   * Calcule le taux pour un type d'anomalie (pourcentage du total des anomalies)
   */
  getAnomalyTypeTaux(volume: number): number {
    const totalAno = this.top5Anomalies.reduce((sum, a) => sum + a.volume, 0);
    return totalAno > 0 ? (volume / totalAno) * 100 : 0;
  }
  
  /**
   * Obtient la largeur de la barre pour un type d'anomalie
   */
  getAnomalyBarWidth(volume: number): number {
    const maxVolume = Math.max(...this.top5Anomalies.map(a => a.volume), 1);
    return maxVolume > 0 ? (volume / maxVolume) * 100 : 0;
  }
  
  /**
   * Obtient la couleur de la barre pour un type d'anomalie
   */
  getAnomalyBarColor(type: string): string {
    const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#f9ca24', '#6c5ce7'];
    const index = this.top5Anomalies.findIndex(a => a.type === type);
    return colors[index % colors.length] || '#ff9800';
  }
  
  /**
   * Obtient la couleur pour le taux d'un type d'anomalie
   */
  getTauxColorForAnomalyType(type: string): string {
    const taux = this.getAnomalyTypeTaux(this.top5Anomalies.find(a => a.type === type)?.volume || 0);
    if (taux < 5) return '#4caf50';
    if (taux < 15) return '#8bc34a';
    if (taux < 25) return '#ffc107';
    return '#f44336';
  }

  /**
   * Extrait la DR d'un enregistrement
   */
  private extractDR(record: any): string | null {
    const drKeys = [
      'dr', 'DR', 'Dr', 
      'drv', 'DRV', 'DRV',
      'direction_regionale', 'directionRegionale',
      'direction_régionale', 'Direction Régionale'
    ];
    
    // Chercher dans les clés exactes
    for (const key of drKeys) {
      if (record[key] !== undefined && record[key] !== null && record[key] !== '') {
        const drValue = String(record[key]).trim();
        // Normaliser les valeurs DR (DRV1 -> DRV1, etc.)
        if (drValue) {
          return drValue.toUpperCase();
        }
      }
    }
    
    // Chercher dans toutes les clés qui contiennent "dr" ou "direction"
    for (const key in record) {
      const lowerKey = key.toLowerCase();
      if ((lowerKey.includes('dr') || lowerKey.includes('direction')) && 
          record[key] !== undefined && record[key] !== null && record[key] !== '') {
        const drValue = String(record[key]).trim();
        if (drValue) {
          return drValue.toUpperCase();
        }
      }
    }
    
    return null;
  }

  /**
   * Extrait le login d'un enregistrement
   */
  private extractLogin(record: any): string | null {
    const loginKeys = ['login', 'Login', 'LOGIN', 'login_ano', 'LOGIN_ANO', 'user', 'User', 'agent', 'Agent'];
    
    for (const key of loginKeys) {
      if (record[key] !== undefined && record[key] !== null && record[key] !== '') {
        return String(record[key]).trim();
      }
    }
    
    return null;
  }

  /**
   * Extrait une valeur numérique (ENR ou ANO)
   */
  private extractNumericValue(record: any, type: 'enr' | 'ano'): number {
    const possibleKeys = [
      type === 'enr' ? 'enr' : 'ano',
      type === 'enr' ? 'ENR' : 'ANO',
      type === 'enr' ? 'nombre_enregistrements' : 'nombre_anomalies',
      type === 'enr' ? 'enregistrements' : 'anomalies',
      type === 'enr' ? 'NOMBRE_ENREGISTREMENTS' : 'NOMBRE_ANOMALIES',
      type === 'enr' ? 'nb_enr' : 'nb_ano',
      type === 'enr' ? 'NB_ENR' : 'NB_ANO',
      type === 'enr' ? 'total_enr' : 'total_ano',
      type === 'enr' ? 'TOTAL_ENR' : 'TOTAL_ANO',
      type === 'enr' ? 'volume_enr' : 'volume_ano',
      type === 'enr' ? 'VOLUME_ENR' : 'VOLUME_ANO'
    ];

    // Chercher dans les clés exactes
    for (const key of possibleKeys) {
      if (record[key] !== undefined && record[key] !== null && record[key] !== '') {
        const value = parseFloat(String(record[key]).replace(/\s/g, '').replace(',', '.'));
        if (!isNaN(value) && value >= 0) {
          return value;
        }
      }
    }

    // Si pas trouvé, chercher dans toutes les clés qui contiennent "enr" ou "ano"
    const searchTerm = type === 'enr' ? 'enr' : 'ano';
    for (const key in record) {
      const lowerKey = key.toLowerCase();
      if (lowerKey.includes(searchTerm) && 
          !lowerKey.includes('date') && 
          !lowerKey.includes('login') && 
          !lowerKey.includes('agent') &&
          !lowerKey.includes('agence') &&
          !lowerKey.includes('dr') &&
          record[key] !== undefined && record[key] !== null && record[key] !== '') {
        const value = parseFloat(String(record[key]).replace(/\s/g, '').replace(',', '.'));
        if (!isNaN(value) && value >= 0) {
          return value;
        }
      }
    }

    // Par défaut, compter 1 si c'est un enregistrement valide (pour les données qui n'ont pas de colonne ENR/ANO)
    return type === 'enr' ? 1 : 0;
  }

  /**
   * Détermine le statut selon le taux
   */
  private getStatusFromTaux(taux: number): 'excellent' | 'good' | 'warning' | 'critical' {
    if (taux < 5) return 'excellent';
    if (taux < 15) return 'good';
    if (taux < 25) return 'warning';
    return 'critical';
  }

  getPeriodLabel(): string {
    const now = new Date();
    switch (this.selectedPeriod) {
      case 'MENSUEL':
        if (this.selectedMonth) {
          return new Date(this.selectedMonth.year, this.selectedMonth.month, 1)
            .toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
        }
        return `Mois de ${now.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`;
      case 'TRIMESTRIEL':
        const quarter = Math.floor(now.getMonth() / 3) + 1;
        return `Trimestre ${quarter} ${now.getFullYear()}`;
      case 'SEMESTRIEL':
        const semester = Math.floor(now.getMonth() / 6) + 1;
        return `Semestre ${semester} ${now.getFullYear()}`;
      case 'ANNUEL':
        return `Année ${now.getFullYear()}`;
      default:
        return '';
    }
  }
  
  /**
   * Retourne un label détaillé de la période pour l'affichage dans les tableaux
   */
  getDetailedPeriodLabel(): string {
    switch (this.selectedPeriod) {
      case 'MENSUEL':
        if (this.selectedMonth) {
          const monthDate = new Date(this.selectedMonth.year, this.selectedMonth.month, 1);
          return monthDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
        }
        const now = new Date();
        return now.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
      case 'TRIMESTRIEL':
        if (this.selectedQuarter) {
          return `Trimestre ${this.selectedQuarter.quarter} ${this.selectedQuarter.year}`;
        }
        const currentQuarter = Math.floor(new Date().getMonth() / 3) + 1;
        return `Trimestre ${currentQuarter} ${new Date().getFullYear()}`;
      case 'SEMESTRIEL':
        const currentSemester = Math.floor(new Date().getMonth() / 6) + 1;
        return `Semestre ${currentSemester} ${new Date().getFullYear()}`;
      case 'ANNUEL':
        return `Année ${new Date().getFullYear()}`;
      default:
        return 'Période non spécifiée';
    }
  }

  /**
   * Imprime la section "ANOMALIES PAR DIRECTION REGIONALE (DR)"
   */
  printDRSection(): void {
    const elementToPrint = document.querySelector('.anomalies-by-dr-section') as HTMLElement;
    
    if (!elementToPrint) {
      console.error('Section DR non trouvée');
      alert('Section non trouvée');
      return;
    }

    // Cloner l'élément à imprimer
    const clonedElement = elementToPrint.cloneNode(true) as HTMLElement;
    
    // Supprimer le bouton d'impression du clone
    const printButton = clonedElement.querySelector('.btn-print-dr-section');
    if (printButton) {
      printButton.remove();
    }

    // Obtenir le HTML du clone
    const printContent = clonedElement.outerHTML;

    // Créer le HTML complet pour l'impression
    const fullHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Impression - ANOMALIES PAR DR</title>
        <link href="https://fonts.googleapis.com/icon?family=Material+Icons" rel="stylesheet">
        <style>
          body { 
            font-family: 'Roboto', sans-serif; 
            margin: 0; 
            padding: 20px; 
            color: #333; 
            background: white; 
          }
          h1, h2, h3, h4, h5, h6 { color: #333; }
          table { 
            width: 100%; 
            border-collapse: collapse; 
            margin-bottom: 20px; 
            table-layout: auto; 
          }
          th, td { 
            border: 1px solid #e0e0e0; 
            padding: 12px 15px; 
            text-align: left; 
            word-wrap: break-word; 
            overflow-wrap: break-word; 
            white-space: normal; 
          }
          th { 
            background-color: #ff9800; 
            color: white; 
            font-weight: bold; 
            text-transform: uppercase; 
            font-size: 0.85em; 
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .text-center { text-align: center; }
          .dr-anomalies-card { 
            background: #fafafa; 
            border-radius: 12px; 
            padding: 0; 
            position: relative; 
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1); 
            overflow: visible; 
            page-break-inside: avoid; 
          }
          .dr-anomalies-header { 
            padding: 25px 30px; 
            background: linear-gradient(135deg, #00695c 0%, #00897b 100%); 
            color: white; 
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .dr-header-text h2 { 
            margin: 0; 
            font-size: 1.5rem; 
            font-weight: 700; 
            text-transform: uppercase; 
            letter-spacing: 1px; 
          }
          .dr-subtitle { 
            margin: 5px 0 0 0; 
            font-size: 0.95rem; 
            opacity: 0.9; 
          }
          .period-indicator-badge { 
            margin-top: 15px; 
            padding: 10px 18px; 
            background: rgba(255, 255, 255, 0.95); 
            border: 2px solid #ff9800; 
            border-radius: 8px; 
            display: inline-flex; 
            align-items: center; 
            gap: 8px; 
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15); 
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .period-indicator-text { 
            color: #333; 
            font-size: 0.95rem; 
            font-weight: 600; 
          }
          .period-indicator-text strong { 
            color: #ff9800; 
            font-weight: 700; 
          }
          .dr-anomalies-content { 
            padding: 30px; 
          }
          .dr-anomalies-table { 
            width: 100%; 
            border-collapse: collapse; 
            font-size: 0.95rem; 
            table-layout: auto; 
          }
          .dr-anomalies-table thead { 
            background: #ff9800 !important; 
            color: white; 
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .dr-anomalies-table thead th { 
            padding: 12px 15px; 
            text-align: left; 
            font-weight: 700; 
            font-size: 0.85rem; 
            text-transform: uppercase; 
            letter-spacing: 0.5px; 
            word-wrap: break-word; 
            overflow-wrap: break-word; 
            white-space: normal; 
          }
          .dr-anomalies-table tbody td { 
            padding: 10px 15px; 
            border-bottom: 1px solid #e0e0e0; 
            color: #333; 
            word-wrap: break-word; 
            overflow-wrap: break-word; 
            white-space: normal; 
          }
          .taux-badge { 
            display: inline-block; 
            padding: 6px 12px; 
            border-radius: 12px; 
            font-weight: 700; 
            font-size: 0.9rem; 
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2); 
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            color: white;
          }
          .dr-chart-container { 
            margin-top: 30px; 
            padding: 20px; 
            background: white; 
            border-radius: 12px; 
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08); 
          }
          .dr-chart-header h4 { 
            margin: 0 0 20px 0; 
            font-size: 1.2rem; 
            font-weight: 700; 
            text-transform: uppercase; 
            color: #333; 
          }
          .dr-chart-bars-horizontal { 
            display: flex; 
            flex-direction: column; 
            gap: 15px; 
          }
          .dr-bar-item-horizontal { 
            display: flex; 
            align-items: center; 
            gap: 15px; 
          }
          .dr-bar-label-horizontal { 
            min-width: 50px; 
            font-weight: 700; 
            color: #333; 
            font-size: 0.9rem; 
          }
          .dr-bar-wrapper-horizontal { 
            flex: 1; 
            height: 40px; 
            background: linear-gradient(90deg, #f5f5f5 0%, #e8e8e8 100%); 
            border-radius: 6px; 
            position: relative; 
            overflow: visible; 
            display: flex; 
            align-items: center; 
            border: 1px solid #d0d0d0; 
            box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.1); 
          }
          .dr-bar-horizontal { 
            height: 90%; 
            min-width: 50px; 
            border-radius: 6px; 
            display: flex; 
            align-items: center; 
            justify-content: flex-end; 
            padding-right: 12px; 
            padding-left: 12px; 
            border: 2px solid rgba(255, 255, 255, 0.3); 
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15), inset 0 1px 2px rgba(255, 255, 255, 0.2); 
            font-weight: 700; 
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .dr-bar-value-horizontal { 
            color: white; 
            font-weight: 700; 
            font-size: 0.9rem; 
            text-shadow: 0 2px 4px rgba(0, 0, 0, 0.5), 0 0 2px rgba(0, 0, 0, 0.3); 
            white-space: nowrap; 
            letter-spacing: 0.5px; 
          }
          @media print {
            @page { 
              margin: 1.5cm; 
              size: A4; 
            }
            body { 
              padding: 0; 
            }
            .dr-anomalies-card { 
              page-break-inside: avoid; 
            }
            .btn-print-dr-section { 
              display: none !important; 
            }
          }
        </style>
      </head>
      <body>
        ${printContent}
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');

    if (!printWindow) {
      this.printDRSectionWithContainer(elementToPrint, clonedElement);
      return;
    }

    printWindow.document.open();
    printWindow.document.write(fullHtml);
    printWindow.document.close();

    printWindow.onload = () => {
      setTimeout(() => {
        printWindow.print();
      }, 250);
    };
  }

  private printDRSectionWithContainer(originalElement: HTMLElement, clonedElement: HTMLElement): void {
    const printContainer = document.createElement('div');
    printContainer.id = 'print-container-temp';
    printContainer.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: white;
      z-index: 99999;
      overflow: auto;
      padding: 20px;
    `;

    const printButton = clonedElement.querySelector('.btn-print-dr-section');
    if (printButton) {
      printButton.remove();
    }

    printContainer.appendChild(clonedElement);
    document.body.appendChild(printContainer);

    const printStyle = document.createElement('style');
    printStyle.id = 'print-style-temp';
    printStyle.textContent = `
      @media print {
        @page {
          margin: 1.5cm;
          size: A4;
        }

        body * {
          visibility: hidden;
        }

        #print-container-temp,
        #print-container-temp * {
          visibility: visible;
        }

        #print-container-temp {
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
          height: auto;
          padding: 0;
        }

        .dr-anomalies-card {
          page-break-inside: avoid;
          box-shadow: none;
          border: 1px solid #ddd;
        }

        .dr-anomalies-header {
          background: linear-gradient(135deg, #00695c 0%, #00897b 100%) !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        .period-indicator-badge {
          background: rgba(255, 255, 255, 0.95) !important;
          border: 2px solid #ff9800 !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        .dr-anomalies-table thead {
          background: #ff9800 !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        .taux-badge,
        .dr-bar-horizontal {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        .btn-print-dr-section,
        .sidebar,
        .app-main > *:not(#print-container-temp) {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(printStyle);

    window.print();

    setTimeout(() => {
      printContainer.remove();
      printStyle.remove();
    }, 500);
  }

  getDRBarColor(dr: string): string {
    // Couleurs plus distinctes et visibles avec meilleures nuances
    const colors: { [key: string]: string } = {
      'DRV1': '#e74c3c',      // Rouge vif
      'DRV2': '#3498db',       // Bleu vif
      'DRVC': '#2ecc71',       // Vert vif
      'DRVE': '#f39c12',       // Orange vif
      'DRVN': '#9b59b6',       // Violet vif
      'DRVS': '#1abc9c',       // Turquoise vif
      'DRVSE': '#e67e22',      // Orange foncé
      'DRVI': '#34495e',       // Gris foncé
      'DRVTF': '#c0392b',      // Rouge foncé
      'DR1': '#e74c3c',
      'DR2': '#3498db',
      'DRC': '#2ecc71',
      'DRE': '#f39c12',
      'DRN': '#9b59b6',
      'DRS': '#1abc9c',
      'DRSE': '#e67e22',
      'DRI': '#34495e',
      'DRTF': '#c0392b'
    };
    return colors[dr] || colors[dr.toUpperCase()] || '#ff9800';
  }

  getDRBarWidth(taux: number): number {
    // Normaliser le taux pour l'affichage avec une échelle amplifiée pour mieux voir les différences
    const maxTaux = Math.max(...this.anomaliesByDR.map(d => d.taux), 1);
    const minTaux = Math.min(...this.anomaliesByDR.map(d => d.taux).filter(t => t > 0), 0);
    
    // Si les taux sont très petits (< 5%), utiliser une échelle amplifiée
    if (maxTaux < 5) {
      // Utiliser une échelle qui amplifie les différences
      // Calculer la plage (max - min) pour mieux répartir
      const range = maxTaux - minTaux;
      if (range > 0) {
        // Normaliser par rapport à la plage, puis amplifier
        const normalized = (taux - minTaux) / range;
        // Amplifier pour avoir des barres visibles (minimum 10%, maximum 95%)
        return 10 + (normalized * 85);
      } else {
        // Si tous les taux sont identiques, utiliser une largeur fixe
        return 50;
      }
    }
    
    // Pour les taux plus élevés, utiliser une échelle normale mais avec un minimum
    const normalizedWidth = maxTaux > 0 ? (taux / maxTaux) * 90 : 0;
    return Math.max(normalizedWidth, 8); // Minimum 8% pour visibilité
  }
  
  /**
   * Obtient un dégradé de couleur pour la barre selon le taux
   */
  getDRBarGradient(dr: string, taux: number): string {
    const baseColor = this.getDRBarColor(dr);
    
    // Créer un dégradé basé sur le taux pour plus de visibilité
    if (taux < 1) {
      // Vert clair pour taux très bas
      return `linear-gradient(90deg, ${baseColor} 0%, ${baseColor}dd 100%)`;
    } else if (taux < 2) {
      // Jaune-vert pour taux bas
      return `linear-gradient(90deg, ${baseColor} 0%, ${baseColor}ee 100%)`;
    } else if (taux < 5) {
      // Orange pour taux moyen
      return `linear-gradient(90deg, ${baseColor} 0%, ${baseColor}ff 100%)`;
    } else {
      // Rouge pour taux élevé
      return `linear-gradient(90deg, ${baseColor} 0%, ${baseColor}aa 100%)`;
    }
  }
  
  /**
   * Obtient la couleur pour le taux d'une agence
   */
  getTauxColor(taux: number): string {
    if (taux < 5) return '#4caf50';
    if (taux < 15) return '#8bc34a';
    if (taux < 25) return '#ffc107';
    return '#f44336';
  }
}

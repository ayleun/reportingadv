import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { DataSharingService } from '../../services/data-sharing.service';
import { DatabaseService } from '../../services/database.service';
import { BackendApiService } from '../../services/backend-api.service';
import { Subject, takeUntil } from 'rxjs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface AnomalyData {
  login: string;
  dr: string;
  totalEnr: number;
  totalAno: number;
  taux: number;
  status: 'excellent' | 'good' | 'warning' | 'critical';
  lastUpdate: Date;
}

@Component({
  selector: 'app-anomaly-table',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './anomaly-table.component.html',
  styleUrls: ['./anomaly-table.component.css']
})
export class AnomalyTableComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  // Données des anomalies
  anomalyData: AnomalyData[] = [];
  filteredData: AnomalyData[] = [];
  
  // État du composant
  isLoading = false;
  hasData = false;
  
  // Filtres
  searchTerm = '';
  selectedDR = '';
  selectedStatus = '';
  
  // Pagination
  currentPage = 1;
  itemsPerPage = 25;
  totalItems = 0;
  
  // Liste des DR disponibles
  availableDRs: string[] = [];
  
  // Statistiques
  totalLogins = 0;
  totalEnr = 0;
  totalAno = 0;
  averageTaux = 0;
  
  // Récapitulatif global des anomalies
  globalAnomalyStats = {
    totalAnomalies: 0,
    totalEnregistrements: 0,
    tauxGlobal: 0
  };
  
  // Top 5 des types d'anomalies
  top5Anomalies: Array<{type: string, volume: number}> = [];
  
  // Top 5 par agences et franchises
  top5Agencies: Array<{agence: string, enr: number, ano: number, taux: number}> = [];
  
  // Anomalies par Direction Régionale
  anomaliesByDR: Array<{dr: string, enr: number, ano: number, taux: number}> = [];
  
  // Détails des anomalies par agences pour chaque DR
  anomaliesDetailByDR: Map<string, Array<{
    agence: string,
    anomalies: Array<{type: string, count: number, taux: number}>,
    totalAno: number
  }>> = new Map();
  
  // TOP 5 agences par DR
  top5AgenciesByDR: Map<string, Array<{agence: string, enr: number, ano: number, taux: number}>> = new Map();
  
  // TOP 5 types d'anomalies par DR
  top5AnomaliesByDR: Map<string, Array<{type: string, volume: number}>> = new Map();
  
  // Données brutes pour calculer les types d'anomalies
  rawAnoData: any[] = [];
  rawEnrData: any[] = [];
  
  // Pour l'affichage des détails par DR
  expandedDR: string | null = null;
  
  // Pour le menu d'export
  showExportMenu = false;

  constructor(
    private dataSharingService: DataSharingService,
    private databaseService: DatabaseService,
    private backendApiService: BackendApiService
  ) {}

  private clickOutsideListener?: (event: MouseEvent) => void;

  ngOnInit(): void {
    // Vérifier d'abord si des données existent déjà
    this.loadExistingData();
    // S'abonner aux nouvelles données
    this.subscribeToData();
    
    // Fermer le menu d'export quand on clique en dehors
    this.clickOutsideListener = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.export-menu-container')) {
        this.showExportMenu = false;
      }
    };
    document.addEventListener('click', this.clickOutsideListener);
  }
  
  private loadExistingData(): void {
    // Vérifier si des données existent déjà dans le service
    const existingData = this.dataSharingService.getUploadedData();
    if (existingData && existingData.enrData && existingData.anoData) {
      console.log('📊 Données existantes trouvées:', {
        enr: existingData.enrData.length,
        ano: existingData.anoData.length
      });
      this.hasData = true;
      this.rawAnoData = existingData.anoData || [];
      this.rawEnrData = existingData.enrData || [];
      this.processAnomalyData(existingData);
      this.calculateAnomalySummary();
    } else {
      console.log('⚠️ Aucune donnée existante trouvée');
      // Essayer de charger depuis IndexedDB ou Backend
      this.tryLoadFromStorage();
    }
  }
  
  private async tryLoadFromStorage(): Promise<void> {
    this.isLoading = true;
    console.log('🔄 Tentative de chargement depuis le stockage...');
    
    // 1. Essayer de charger depuis le backend Spring
    try {
      console.log('🔄 Chargement des données depuis le backend Spring...');
      const enrResponse = await this.backendApiService.getLatestEnrData().toPromise();
      const anoResponse = await this.backendApiService.getLatestAnoData().toPromise();
      
      if (enrResponse && anoResponse && enrResponse.data && anoResponse.data) {
        console.log(`✅ Données chargées depuis le backend: ${enrResponse.data.length} ENR + ${anoResponse.data.length} ANO`);
        
        // Créer les données structurées
        const structuredData = {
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
        
        // Traiter les données
        this.hasData = true;
        this.rawAnoData = anoResponse.data || [];
        this.rawEnrData = enrResponse.data || [];
        this.processAnomalyData(structuredData);
        this.calculateAnomalySummary();
        this.isLoading = false;
        return;
      }
    } catch (error) {
      console.log('⚠️ Backend Spring non disponible, bascule vers IndexedDB...', error);
    }
    
    // 2. Fallback: charger depuis IndexedDB
    try {
      console.log('🔄 Chargement des données depuis IndexedDB...');
      const enrData = await this.databaseService.getAllEnrData();
      const anoData = await this.databaseService.getAllAnoData();
      
      if (enrData.length > 0 || anoData.length > 0) {
        console.log(`✅ Données chargées depuis IndexedDB: ${enrData.length} ENR + ${anoData.length} ANO`);
        
        // Créer les données structurées
        const structuredData = {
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
        
        // Traiter les données
        this.hasData = true;
        this.rawAnoData = anoData || [];
        this.rawEnrData = enrData || [];
        this.processAnomalyData(structuredData);
        this.calculateAnomalySummary();
        this.isLoading = false;
        return;
      }
    } catch (error) {
      console.error('❌ Erreur lors du chargement depuis IndexedDB:', error);
    }
    
    // Si aucune donnée n'est trouvée
    console.log('⚠️ Aucune donnée trouvée dans le stockage');
    this.isLoading = false;
    this.hasData = false;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    
    // Nettoyer le listener de clic
    if (this.clickOutsideListener) {
      document.removeEventListener('click', this.clickOutsideListener);
    }
  }

  private subscribeToData(): void {
    this.dataSharingService.uploadedData$
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => {
        if (data) {
          this.hasData = true;
          this.rawAnoData = data.anoData || [];
          this.rawEnrData = data.enrData || [];
          this.processAnomalyData(data);
          this.calculateAnomalySummary();
        } else {
          this.hasData = false;
          this.anomalyData = [];
          this.filteredData = [];
          this.rawAnoData = [];
          this.rawEnrData = [];
          this.globalAnomalyStats = { totalAnomalies: 0, totalEnregistrements: 0, tauxGlobal: 0 };
          this.top5Anomalies = [];
          this.top5Agencies = [];
          this.anomaliesByDR = [];
          this.top5AgenciesByDR.clear();
          this.top5AnomaliesByDR.clear();
        }
      });
  }

  private processAnomalyData(data: any): void {
    this.isLoading = true;
    
    // Traitement par lots pour éviter de bloquer l'UI
    setTimeout(() => {
      const anomalyMap = new Map<string, AnomalyData>();
      
      // Traiter les données ENR
      data.enrData.forEach((item: any) => {
        const login = this.extractLogin(item);
        const dr = this.extractDR(item);
        const enr = this.extractNumericValue(item, 'enr');
        
        if (login && dr) {
          const key = `${login}-${dr}`;
          if (!anomalyMap.has(key)) {
            anomalyMap.set(key, {
              login,
              dr,
              totalEnr: 0,
              totalAno: 0,
              taux: 0,
              status: 'excellent',
              lastUpdate: new Date()
            });
          }
          anomalyMap.get(key)!.totalEnr += enr;
        }
      });
      
      // Traiter les données ANO
      data.anoData.forEach((item: any) => {
        const login = this.extractLogin(item);
        const dr = this.extractDR(item);
        const ano = this.extractNumericValue(item, 'ano');
        
        if (login && dr) {
          const key = `${login}-${dr}`;
          if (anomalyMap.has(key)) {
            anomalyMap.get(key)!.totalAno += ano;
          }
        }
      });
      
      // Calculer les taux et statuts
      this.anomalyData = Array.from(anomalyMap.values()).map(item => {
        item.taux = item.totalEnr > 0 ? (item.totalAno / item.totalEnr) * 100 : 0;
        item.status = this.getStatusFromTaux(item.taux);
        return item;
      });
      
      // Trier par taux décroissant
      this.anomalyData.sort((a, b) => b.taux - a.taux);
      
      // Mettre à jour les listes de filtres
      this.availableDRs = [...new Set(this.anomalyData.map(item => item.dr))].sort();
      
      // Calculer les statistiques
      this.calculateStatistics();
      
      // Appliquer les filtres
      this.applyFilters();
      
      this.isLoading = false;
    }, 100);
  }

  private extractLogin(item: any): string | null {
    const possibleKeys = ['login', 'Login', 'LOGIN', 'user', 'User', 'agent', 'Agent'];
    for (const key of possibleKeys) {
      if (item[key]) {
        return item[key].toString().trim();
      }
    }
    return null;
  }

  private extractDR(item: any): string | null {
    const possibleKeys = ['dr', 'DR', 'drv', 'DRV', 'direction', 'Direction'];
    for (const key of possibleKeys) {
      if (item[key]) {
        return item[key].toString().trim();
      }
    }
    
    // Essayer de mapper l'agence vers DR
    if (item.agence) {
      return this.mapAgenceToDR(item.agence);
    }
    
    return null;
  }

  private mapAgenceToDR(agence: string): string {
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

  private getStatusFromTaux(taux: number): 'excellent' | 'good' | 'warning' | 'critical' {
    if (taux < 5) return 'excellent';
    if (taux < 15) return 'good';
    if (taux < 25) return 'warning';
    return 'critical';
  }

  private calculateStatistics(): void {
    this.totalLogins = this.anomalyData.length;
    this.totalEnr = this.anomalyData.reduce((sum, item) => sum + item.totalEnr, 0);
    this.totalAno = this.anomalyData.reduce((sum, item) => sum + item.totalAno, 0);
    this.averageTaux = this.totalEnr > 0 ? (this.totalAno / this.totalEnr) * 100 : 0;
  }
  
  private calculateAnomalySummary(): void {
    const uploadedData = this.dataSharingService.getUploadedData();
    if (!uploadedData) return;
    
    // Calculer le total des enregistrements depuis les données ENR
    // Essayer d'abord de sommer les valeurs numériques
    this.globalAnomalyStats.totalEnregistrements = (uploadedData.enrData || []).reduce((sum, record) => {
      const enrValue = this.extractNumericValue(record, 'enr');
      return sum + (enrValue > 0 ? enrValue : 1); // Si pas de valeur, compter 1
    }, 0);
    
    // Si le total est 0, compter simplement le nombre de lignes
    if (this.globalAnomalyStats.totalEnregistrements === 0) {
      this.globalAnomalyStats.totalEnregistrements = uploadedData.enrData?.length || 0;
    }
    
    // Calculer le total des anomalies depuis les données ANO
    // Essayer d'abord de sommer les valeurs numériques
    this.globalAnomalyStats.totalAnomalies = (uploadedData.anoData || []).reduce((sum, record) => {
      const anoValue = this.extractNumericValue(record, 'ano');
      return sum + (anoValue > 0 ? anoValue : 1); // Si pas de valeur, compter 1
    }, 0);
    
    // Si le total est 0, compter simplement le nombre de lignes
    if (this.globalAnomalyStats.totalAnomalies === 0) {
      this.globalAnomalyStats.totalAnomalies = uploadedData.anoData?.length || 0;
    }
    
    // Calculer le taux global
    this.globalAnomalyStats.tauxGlobal = this.globalAnomalyStats.totalEnregistrements > 0
      ? (this.globalAnomalyStats.totalAnomalies / this.globalAnomalyStats.totalEnregistrements) * 100
      : 0;
    
    // Calculer le top 5 des types d'anomalies
    this.calculateTop5Anomalies();
    
    // Calculer le top 5 par agences et franchises
    this.calculateTop5Agencies();
    
    // Calculer les anomalies par DR
    this.calculateAnomaliesByDR();
    
    // Calculer les détails par agences pour chaque DR
    this.calculateAnomaliesDetailByDR();
    
    // Calculer les TOP 5 par DR
    this.calculateTop5ByDR();
    
    console.log('📊 Récapitulatif calculé:', {
      totalEnregistrements: this.globalAnomalyStats.totalEnregistrements,
      totalAnomalies: this.globalAnomalyStats.totalAnomalies,
      tauxGlobal: this.globalAnomalyStats.tauxGlobal,
      top5: this.top5Anomalies,
      top5Agencies: this.top5Agencies,
      anomaliesByDR: this.anomaliesByDR,
      detailsByDR: this.anomaliesDetailByDR,
      top5ByDR: this.top5AgenciesByDR
    });
  }
  
  private calculateAnomaliesDetailByDR(): void {
    this.anomaliesDetailByDR.clear();
    
    // Grouper les anomalies par DR et par agence
    const drAgencyMap = new Map<string, Map<string, Map<string, number>>>();
    
    this.rawAnoData.forEach(record => {
      const dr = this.extractDR(record);
      const agency = this.extractAgency(record);
      const anomalyType = this.extractAnomalyType(record);
      
      if (dr && agency && anomalyType) {
        if (!drAgencyMap.has(dr)) {
          drAgencyMap.set(dr, new Map());
        }
        
        const agencyMap = drAgencyMap.get(dr)!;
        if (!agencyMap.has(agency)) {
          agencyMap.set(agency, new Map());
        }
        
        const anomalyMap = agencyMap.get(agency)!;
        const count = this.extractNumericValue(record, 'ano') || 1;
        anomalyMap.set(anomalyType, (anomalyMap.get(anomalyType) || 0) + count);
      }
    });
    
    // Structurer les données pour l'affichage
    drAgencyMap.forEach((agencyMap, dr) => {
      const agenciesData: Array<{
        agence: string,
        anomalies: Array<{type: string, count: number, taux: number}>,
        totalAno: number
      }> = [];
      
      agencyMap.forEach((anomalyMap, agence) => {
        const anomaliesList: Array<{type: string, count: number, taux: number}> = [];
        let totalAno = 0;
        
        anomalyMap.forEach((count, type) => {
          totalAno += count;
          anomaliesList.push({ type, count, taux: 0 });
        });
        
        // Calculer les taux (pourcentage du total de l'agence)
        anomaliesList.forEach(anomaly => {
          anomaly.taux = totalAno > 0 ? (anomaly.count / totalAno) * 100 : 0;
        });
        
        // Trier par nombre d'anomalies décroissant
        anomaliesList.sort((a, b) => b.count - a.count);
        
        if (totalAno > 0) {
          agenciesData.push({
            agence,
            anomalies: anomaliesList,
            totalAno
          });
        }
      });
      
      // Trier les agences par total d'anomalies décroissant
      agenciesData.sort((a, b) => b.totalAno - a.totalAno);
      
      if (agenciesData.length > 0) {
        this.anomaliesDetailByDR.set(dr, agenciesData);
      }
    });
  }
  
  private calculateTop5ByDR(): void {
    this.top5AgenciesByDR.clear();
    this.top5AnomaliesByDR.clear();
    
    // Calculer TOP 5 agences et TOP 5 anomalies pour chaque DR
    this.anomaliesByDR.forEach(drData => {
      const dr = drData.dr;
      
      // TOP 5 Agences pour cette DR
      const agencyMap = new Map<string, { enr: number, ano: number }>();
      
      // Compter les ENR par agence pour cette DR
      this.rawEnrData.forEach(record => {
        const recordDR = this.extractDR(record);
        const agency = this.extractAgency(record);
        if (recordDR === dr && agency) {
          const enr = this.extractNumericValue(record, 'enr') || 1;
          if (!agencyMap.has(agency)) {
            agencyMap.set(agency, { enr: 0, ano: 0 });
          }
          agencyMap.get(agency)!.enr += enr;
        }
      });
      
      // Compter les ANO par agence pour cette DR
      this.rawAnoData.forEach(record => {
        const recordDR = this.extractDR(record);
        const agency = this.extractAgency(record);
        if (recordDR === dr && agency) {
          const ano = this.extractNumericValue(record, 'ano') || 1;
          if (!agencyMap.has(agency)) {
            agencyMap.set(agency, { enr: 0, ano: 0 });
          }
          agencyMap.get(agency)!.ano += ano;
        }
      });
      
      // Calculer les taux et trier par taux décroissant, prendre TOP 5
      const allAgencies = Array.from(agencyMap.entries())
        .map(([agence, data]) => ({
          agence,
          enr: data.enr,
          ano: data.ano,
          taux: data.enr > 0 ? (data.ano / data.enr) * 100 : 0
        }));
      
      // Trier par taux décroissant et prendre TOP 5
      const top5Agencies = allAgencies
        .sort((a, b) => {
          // Trier d'abord par taux décroissant
          if (Math.abs(b.taux - a.taux) > 0.01) {
            return b.taux - a.taux;
          }
          // En cas d'égalité de taux, trier par ENR décroissant
          return b.enr - a.enr;
        })
        .slice(0, 5);
      
      this.top5AgenciesByDR.set(dr, top5Agencies);
      
      // TOP 5 Types d'anomalies pour cette DR
      const anomalyTypesMap = new Map<string, number>();
      
      this.rawAnoData.forEach(record => {
        const recordDR = this.extractDR(record);
        const anomalyType = this.extractAnomalyType(record);
        if (recordDR === dr && anomalyType) {
          const volume = this.extractNumericValue(record, 'ano') || 1;
          const current = anomalyTypesMap.get(anomalyType) || 0;
          anomalyTypesMap.set(anomalyType, current + volume);
        }
      });
      
      // Compter le total des anomalies pour cette DR
      const totalAnoForDR = Array.from(anomalyTypesMap.values())
        .reduce((sum, volume) => sum + volume, 0);
      
      // Calculer les taux (pourcentage par rapport au total des anomalies de la DR) et trier par taux décroissant
      const allAnomalies = Array.from(anomalyTypesMap.entries())
        .map(([type, volume]) => ({
          type,
          volume,
          taux: totalAnoForDR > 0 ? (volume / totalAnoForDR) * 100 : 0
        }));
      
      // Trier par taux décroissant et prendre TOP 5
      const top5Anomalies = allAnomalies
        .sort((a, b) => {
          // Trier d'abord par taux décroissant
          if (Math.abs(b.taux - a.taux) > 0.01) {
            return b.taux - a.taux;
          }
          // En cas d'égalité de taux, trier par volume décroissant
          return b.volume - a.volume;
        })
        .slice(0, 5)
        .map(({ type, volume }) => ({ type, volume })); // Ne garder que type et volume pour la compatibilité
      
      this.top5AnomaliesByDR.set(dr, top5Anomalies);
    });
  }
  
  toggleDRDetails(dr: string): void {
    if (this.expandedDR === dr) {
      this.expandedDR = null;
    } else {
      this.expandedDR = dr;
    }
  }
  
  isDRExpanded(dr: string): boolean {
    return this.expandedDR === dr;
  }
  
  getDRDetails(dr: string): Array<{
    agence: string,
    anomalies: Array<{type: string, count: number, taux: number}>,
    totalAno: number
  }> {
    return this.anomaliesDetailByDR.get(dr) || [];
  }
  
  // Récupérer le TOP 5 agences pour une DR
  getTop5AgenciesForDR(dr: string): Array<{agence: string, enr: number, ano: number, taux: number}> {
    return this.top5AgenciesByDR.get(dr) || [];
  }
  
  // Récupérer le TOP 5 types d'anomalies pour une DR
  getTop5AnomaliesForDR(dr: string): Array<{type: string, volume: number}> {
    return this.top5AnomaliesByDR.get(dr) || [];
  }
  
  // Calculer le taux pour un type d'anomalie dans une DR spécifique
  getAnomalyTypeTauxForDR(dr: string, volume: number): number {
    const top5Anomalies = this.getTop5AnomaliesForDR(dr);
    const totalAno = top5Anomalies.reduce((sum, a) => sum + a.volume, 0);
    if (totalAno === 0) return 0;
    return (volume / totalAno) * 100;
  }
  
  private calculateAnomaliesByDR(): void {
    const drMap = new Map<string, { enr: number, ano: number }>();
    
    // Compter les ENR par DR
    this.rawEnrData.forEach(record => {
      const dr = this.extractDR(record);
      if (dr) {
        const enr = this.extractNumericValue(record, 'enr') || 1;
        if (!drMap.has(dr)) {
          drMap.set(dr, { enr: 0, ano: 0 });
        }
        drMap.get(dr)!.enr += enr;
      }
    });
    
    // Compter les ANO par DR
    this.rawAnoData.forEach(record => {
      const dr = this.extractDR(record);
      if (dr) {
        const ano = this.extractNumericValue(record, 'ano') || 1;
        if (!drMap.has(dr)) {
          drMap.set(dr, { enr: 0, ano: 0 });
        }
        drMap.get(dr)!.ano += ano;
      }
    });
    
    // Calculer les taux et trier
    this.anomaliesByDR = Array.from(drMap.entries())
      .map(([dr, data]) => ({
        dr,
        enr: data.enr,
        ano: data.ano,
        taux: data.enr > 0 ? (data.ano / data.enr) * 100 : 0
      }))
      .sort((a, b) => {
        // Trier par DR (ordre alphabétique)
        return a.dr.localeCompare(b.dr);
      });
  }
  
  getMaxDRTaux(): number {
    if (this.anomaliesByDR.length === 0) return 1;
    return Math.max(...this.anomaliesByDR.map(d => d.taux));
  }
  
  getDRBarHeight(taux: number): number {
    const max = this.getMaxDRTaux();
    if (max === 0) return 0;
    return (taux / max) * 100;
  }
  
  getDRBarWidth(taux: number): number {
    const max = this.getMaxDRTaux();
    if (max === 0) return 0;
    return (taux / max) * 100;
  }
  
  // Couleur fixe pour chaque DR - palette variée
  getDRBarColor(drName: string): string {
    // Palette de couleurs variées pour chaque DR
    const drColors: { [key: string]: string } = {
      'DRV1': '#4caf50',      // Vert
      'DRV2': '#2196f3',      // Bleu
      'DRVC': '#ff9800',      // Orange
      'DRVE': '#9c27b0',      // Violet
      'DRVN': '#f44336',      // Rouge
      'DRVS': '#00bcd4',      // Cyan
      'DRVSE': '#ffeb3b',     // Jaune
      'DRVI': '#ff5722',      // Orange foncé
      'DRVTF': '#3f51b5',     // Indigo
      'DR_INCONNUE': '#795548' // Marron
    };
    
    // Retourner la couleur de la DR ou une couleur par défaut
    return drColors[drName] || this.getColorByIndex(drName);
  }
  
  // Fonction helper pour générer une couleur basée sur l'index/nom
  private getColorByIndex(drName: string): string {
    const colors = [
      '#4caf50', // Vert
      '#2196f3', // Bleu
      '#ff9800', // Orange
      '#9c27b0', // Violet
      '#f44336', // Rouge
      '#00bcd4', // Cyan
      '#ffeb3b', // Jaune
      '#ff5722', // Orange foncé
      '#3f51b5', // Indigo
      '#e91e63', // Rose
      '#795548', // Marron
      '#607d8b'  // Bleu gris
    ];
    
    // Générer un index basé sur le nom de la DR
    let hash = 0;
    for (let i = 0; i < drName.length; i++) {
      hash = drName.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  }
  
  // Couleur pour les badges de taux dans le tableau DR (basée sur le taux)
  getDRTauxColor(taux: number): string {
    if (taux < 0.5) return '#4caf50'; // Vert - excellent
    if (taux < 1) return '#8bc34a'; // Vert clair
    if (taux < 1.5) return '#cddc39'; // Vert jaunâtre
    if (taux < 2) return '#ffc107'; // Ambre
    if (taux < 2.5) return '#ff9800'; // Orange
    if (taux < 3) return '#ff5722'; // Orange rouge
    if (taux < 4) return '#e91e63'; // Rose
    if (taux < 5) return '#9c27b0'; // Violet
    return '#212121'; // Gris très foncé - élevé
  }
  
  // Couleur pour les badges de taux - palette variée
  getTauxColor(taux: number): string {
    if (taux < 0.5) return '#4caf50'; // Vert - excellent
    if (taux < 1) return '#8bc34a'; // Vert clair
    if (taux < 1.5) return '#cddc39'; // Vert jaunâtre
    if (taux < 2) return '#ffc107'; // Ambre
    if (taux < 2.5) return '#ff9800'; // Orange
    if (taux < 3) return '#ff5722'; // Orange rouge
    if (taux < 4) return '#e91e63'; // Rose
    if (taux < 5) return '#9c27b0'; // Violet
    return '#212121'; // Gris très foncé - élevé
  }
  
  private calculateTop5Agencies(): void {
    const agencyMap = new Map<string, { enr: number, ano: number }>();
    
    // Compter les ENR par agence
    this.rawEnrData.forEach(record => {
      const agency = this.extractAgency(record);
      if (agency) {
        const enr = this.extractNumericValue(record, 'enr') || 1;
        if (!agencyMap.has(agency)) {
          agencyMap.set(agency, { enr: 0, ano: 0 });
        }
        agencyMap.get(agency)!.enr += enr;
      }
    });
    
    // Compter les ANO par agence
    this.rawAnoData.forEach(record => {
      const agency = this.extractAgency(record);
      if (agency) {
        const ano = this.extractNumericValue(record, 'ano') || 1;
        if (!agencyMap.has(agency)) {
          agencyMap.set(agency, { enr: 0, ano: 0 });
        }
        agencyMap.get(agency)!.ano += ano;
      }
    });
    
    // Calculer les taux et trier
    this.top5Agencies = Array.from(agencyMap.entries())
      .map(([agence, data]) => ({
        agence,
        enr: data.enr,
        ano: data.ano,
        taux: data.enr > 0 ? (data.ano / data.enr) * 100 : 0
      }))
      .sort((a, b) => b.enr - a.enr) // Trier par ENR décroissant
      .slice(0, 5);
  }
  
  private extractAgency(record: any): string | null {
    const possibleKeys = [
      'agence', 'Agence', 'AGENCE',
      'agence_enr', 'agence_ano', 'Agence_ENR', 'Agence_ANO',
      'AGENCE_ENR', 'AGENCE_ANO',
      'cc', 'CC', 'franchise', 'Franchise', 'FRANCHISE',
      'agence_cc', 'Agence_CC', 'AGENCE_CC'
    ];
    
    for (const key of possibleKeys) {
      if (record[key]) {
        return record[key].toString().trim();
      }
    }
    
    // Chercher dans toutes les colonnes
    for (const key of Object.keys(record)) {
      const lowerKey = key.toLowerCase();
      if ((lowerKey.includes('agence') || lowerKey.includes('cc') || lowerKey.includes('franchise'))
          && record[key] && !lowerKey.includes('enr') && !lowerKey.includes('ano') && !lowerKey.includes('login')) {
        return record[key].toString().trim();
      }
    }
    
    return null;
  }
  
  private calculateTop5Anomalies(): void {
    const anomalyTypes = new Map<string, number>();
    
    // Parcourir les données d'anomalies pour compter par type
    this.rawAnoData.forEach(record => {
      const typeAnomalie = this.extractAnomalyType(record);
      if (typeAnomalie) {
        const volume = this.extractNumericValue(record, 'ano') || 1;
        const current = anomalyTypes.get(typeAnomalie) || 0;
        anomalyTypes.set(typeAnomalie, current + volume);
      }
    });
    
    // Trier par volume décroissant et prendre le top 5
    this.top5Anomalies = Array.from(anomalyTypes.entries())
      .map(([type, volume]) => ({ type, volume }))
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 5);
  }
  
  private extractAnomalyType(record: any): string | null {
    const possibleKeys = [
      'type_anomalie', 'Type_Anomalie', 'TYPE_ANOMALIE',
      'type_ano', 'Type_Ano', 'TYPE_ANO',
      'type', 'Type', 'TYPE',
      'anomalie_type', 'anomaly_type',
      'libelle', 'Libelle', 'LIBELLE',
      'description', 'Description', 'DESCRIPTION',
      'motif', 'Motif', 'MOTIF',
      'raison', 'Raison', 'RAISON'
    ];
    
    for (const key of possibleKeys) {
      if (record[key]) {
        return record[key].toString().trim();
      }
    }
    
    // Si aucune colonne type n'est trouvée, chercher dans toutes les colonnes
    for (const key of Object.keys(record)) {
      const lowerKey = key.toLowerCase();
      if ((lowerKey.includes('type') || lowerKey.includes('libelle') || lowerKey.includes('description') || 
           lowerKey.includes('motif') || lowerKey.includes('raison')) 
          && record[key] && !lowerKey.includes('enr') && !lowerKey.includes('ano') && !lowerKey.includes('login')) {
        return record[key].toString().trim();
      }
    }
    
    return 'AUTRE';
  }
  
  getMaxAnomalyVolume(): number {
    if (this.top5Anomalies.length === 0) return 1;
    return Math.max(...this.top5Anomalies.map(a => a.volume));
  }
  
  getAnomalyBarHeight(volume: number): number {
    const max = this.getMaxAnomalyVolume();
    if (max === 0) return 0;
    return (volume / max) * 100;
  }
  
  getAnomalyBarWidth(volume: number): number {
    const max = this.getMaxAnomalyVolume();
    if (max === 0) return 0;
    return (volume / max) * 100;
  }
  
  // Couleur fixe pour chaque type d'anomalie - palette variée
  getAnomalyBarColor(anomalyType: string): string {
    // Normaliser le nom du type d'anomalie pour la cohérence
    const normalizedType = anomalyType?.trim().toUpperCase() || 'AUTRE';
    
    // Palette de couleurs variées
    const colors = [
      '#4caf50', // Vert
      '#2196f3', // Bleu
      '#ff9800', // Orange
      '#9c27b0', // Violet
      '#f44336', // Rouge
      '#00bcd4', // Cyan
      '#ffeb3b', // Jaune
      '#ff5722', // Orange foncé
      '#3f51b5', // Indigo
      '#e91e63'  // Rose
    ];
    
    // Générer un index déterministe basé sur le nom du type d'anomalie
    // Cela garantit que le même type aura toujours la même couleur
    let hash = 0;
    for (let i = 0; i < normalizedType.length; i++) {
      hash = normalizedType.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  }
  
  // Couleur pour les badges de taux - utilise la même couleur que la barre
  getTauxColorForAnomalyType(anomalyType: string, taux?: number): string {
    // Si un taux est fourni, utiliser l'échelle de rouge
    if (taux !== undefined) {
      return this.getTauxColorForAnomalyTypeByTaux(taux);
    }
    // Sinon, utiliser la couleur fixe pour les graphiques
    return this.getAnomalyBarColor(anomalyType);
  }
  
  // Échelle de rouge décroissante pour les taux des types d'anomalies dans les récapitulatifs DR
  getTauxColorForAnomalyTypeByTaux(taux: number): string {
    // Échelle de rouge du plus foncé au plus clair
    if (taux >= 40) return '#c62828'; // Rouge très foncé
    if (taux >= 35) return '#d32f2f'; // Rouge foncé
    if (taux >= 30) return '#e53935'; // Rouge foncé clair
    if (taux >= 25) return '#f44336'; // Rouge
    if (taux >= 20) return '#ef5350'; // Rouge moyen foncé
    if (taux >= 15) return '#e57373'; // Rouge moyen
    if (taux >= 10) return '#ef9a9a'; // Rouge clair
    if (taux >= 5) return '#ffcdd2'; // Rouge très clair
    if (taux >= 2) return '#ffebee'; // Rouge très pâle
    return '#fff5f5'; // Rouge extrêmement pâle pour taux très faible
  }
  
  getTauxColorForDetail(taux: number): string {
    // Échelle de rouge décroissante selon le taux (du rouge foncé au rouge clair)
    // Plus le taux est élevé, plus la couleur est rouge foncée
    if (taux >= 50) return '#d32f2f'; // Rouge foncé - taux très élevé
    if (taux >= 40) return '#e53935'; // Rouge foncé clair
    if (taux >= 35) return '#f44336'; // Rouge
    if (taux >= 30) return '#ef5350'; // Rouge moyen foncé
    if (taux >= 25) return '#e57373'; // Rouge moyen
    if (taux >= 20) return '#ef9a9a'; // Rouge clair
    if (taux >= 15) return '#ffcdd2'; // Rouge très clair
    if (taux >= 10) return '#ffebee'; // Rouge très pâle
    if (taux >= 5) return '#fff5f5'; // Rouge extrêmement pâle
    return '#fff'; // Blanc/très pâle pour taux très faible
  }
  
  // Couleur du texte pour les badges de taux des types d'anomalies
  getTauxTextColorForAnomalyType(taux: number): string {
    // Texte blanc pour les rouges foncés, texte noir pour les rouges clairs
    if (taux >= 10) return '#ffffff'; // Blanc pour rouges foncés/moyens
    if (taux >= 5) return '#333333'; // Gris foncé pour rouges clairs
    return '#333333'; // Gris foncé pour rouges très clairs
  }
  
  // Couleur du texte pour les badges de taux (blanc pour fond foncé, noir pour fond clair)
  getTauxTextColor(taux: number): string {
    // Pour les taux élevés (rouge foncé), utiliser du texte blanc
    if (taux >= 30) return '#ffffff';
    // Pour les taux moyens, utiliser du texte noir/gris foncé
    if (taux >= 15) return '#333333';
    // Pour les taux faibles (rouge très clair), utiliser du texte noir
    return '#333333';
  }
  
  getAnomalyTypeTaux(volume: number): number {
    const totalAno = this.top5Anomalies.reduce((sum, a) => sum + a.volume, 0);
    if (totalAno === 0) return 0;
    return (volume / totalAno) * 100;
  }

  applyFilters(): void {
    let filtered = [...this.anomalyData];
    
    // Filtre par recherche
    if (this.searchTerm) {
      const term = this.searchTerm.toLowerCase();
      filtered = filtered.filter(item => 
        item.login.toLowerCase().includes(term) ||
        item.dr.toLowerCase().includes(term)
      );
    }
    
    // Filtre par DR
    if (this.selectedDR) {
      filtered = filtered.filter(item => item.dr === this.selectedDR);
    }
    
    // Filtre par statut
    if (this.selectedStatus) {
      filtered = filtered.filter(item => item.status === this.selectedStatus);
    }
    
    this.filteredData = filtered;
    this.totalItems = filtered.length;
    this.currentPage = 1;
  }

  onSearchChange(): void {
    this.applyFilters();
  }

  onDRChange(): void {
    this.applyFilters();
  }

  onStatusChange(): void {
    this.applyFilters();
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.selectedDR = '';
    this.selectedStatus = '';
    this.applyFilters();
  }

  // Pagination
  getPaginatedData(): AnomalyData[] {
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = startIndex + this.itemsPerPage;
    return this.filteredData.slice(startIndex, endIndex);
  }

  getTotalPages(): number {
    return Math.ceil(this.totalItems / this.itemsPerPage);
  }

  onPageChange(page: number): void {
    this.currentPage = page;
  }

  onItemsPerPageChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.itemsPerPage = +target.value;
    this.currentPage = 1;
  }

  getPageNumbers(): number[] {
    const totalPages = this.getTotalPages();
    const pages: number[] = [];
    const maxVisiblePages = 5;
    
    let startPage = Math.max(1, this.currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }
    
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    
    return pages;
  }

  getStartIndex(): number {
    return (this.currentPage - 1) * this.itemsPerPage + 1;
  }

  getEndIndex(): number {
    return Math.min(this.currentPage * this.itemsPerPage, this.totalItems);
  }

  // Méthodes d'affichage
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

  getTauxClass(taux: number): string {
    if (taux < 5) return 'taux-excellent';
    if (taux < 15) return 'taux-good';
    if (taux < 25) return 'taux-warning';
    return 'taux-critical';
  }

  exportData(): void {
    console.log('Export des données d\'anomalies:', this.filteredData);
    // Implémentation de l'export à ajouter
  }

  toggleExportMenu(): void {
    this.showExportMenu = !this.showExportMenu;
  }

  exportToPDF(): void {
    if (!this.hasData) return;

    const doc = new jsPDF('l', 'mm', 'a4'); // Landscape orientation
    
    // Couleurs (tuples pour TypeScript)
    const primaryColor: [number, number, number] = [255, 152, 0]; // Orange
    const headerColor: [number, number, number] = [239, 108, 0]; // Dark orange
    
    // Titre principal
    doc.setFontSize(18);
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text('Récapitulatif Global des Anomalies', 14, 15);
    
    doc.setFontSize(12);
    doc.setTextColor(100, 100, 100);
    doc.text(`Date: ${new Date().toLocaleDateString('fr-FR')}`, 14, 22);
    
    let yPosition = 30;
    
    // Statistiques principales
    doc.setFontSize(14);
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text('Statistiques Globales', 14, yPosition);
    yPosition += 8;
    
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text(`ANOMALIES: ${this.globalAnomalyStats.totalAnomalies.toLocaleString()}`, 14, yPosition);
    yPosition += 6;
    doc.text(`ENREGISTREMENTS: ${this.globalAnomalyStats.totalEnregistrements.toLocaleString()}`, 14, yPosition);
    yPosition += 6;
    doc.text(`TAUX: ${this.globalAnomalyStats.tauxGlobal.toFixed(2)}%`, 14, yPosition);
    yPosition += 10;
    
    // TOP 5 PAR AGENCES ET FRANCHISES
    if (this.top5Agencies.length > 0) {
      doc.setFontSize(14);
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.text('TOP 5 PAR AGENCES ET FRANCHISES', 14, yPosition);
      yPosition += 8;
      
      const agenciesData = this.top5Agencies.map(agency => [
        agency.agence,
        agency.enr.toLocaleString(),
        agency.ano.toLocaleString(),
        `${agency.taux.toFixed(2)}%`
      ]);
      
      autoTable(doc, {
        head: [['AGENCES/CC', 'ENR', 'ANO', 'TAUX']],
        body: agenciesData,
        startY: yPosition,
        theme: 'striped',
        headStyles: { fillColor: headerColor, textColor: [255, 255, 255] },
        styles: { fontSize: 9 },
        margin: { left: 14, right: 14 }
      });
      
      yPosition = (doc as any).lastAutoTable.finalY + 10;
    }
    
    // TOP 5 PAR TYPES D'ANOMALIES
    if (this.top5Anomalies.length > 0) {
      // Vérifier si on a besoin d'une nouvelle page
      if (yPosition > 180) {
        doc.addPage();
        yPosition = 20;
      }
      
      doc.setFontSize(14);
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.text('TOP 5 PAR TYPES D\'ANOMALIES', 14, yPosition);
      yPosition += 8;
      
      const anomaliesData = this.top5Anomalies.map(anomaly => [
        anomaly.type.length > 50 ? anomaly.type.substring(0, 47) + '...' : anomaly.type,
        anomaly.volume.toLocaleString(),
        `${this.getAnomalyTypeTaux(anomaly.volume).toFixed(2)}%`
      ]);
      
      autoTable(doc, {
        head: [['TYPES D\'ANOMALIES', 'ANO', 'TAUX']],
        body: anomaliesData,
        startY: yPosition,
        theme: 'striped',
        headStyles: { fillColor: headerColor, textColor: [255, 255, 255] },
        styles: { fontSize: 9 },
        columnStyles: {
          0: { cellWidth: 120 }
        },
        margin: { left: 14, right: 14 }
      });
      
      yPosition = (doc as any).lastAutoTable.finalY + 10;
    }
    
    // ANOMALIES PAR DIRECTION REGIONALE
    if (this.anomaliesByDR.length > 0) {
      if (yPosition > 180) {
        doc.addPage();
        yPosition = 20;
      }
      
      doc.setFontSize(14);
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.text('ANOMALIES PAR DIRECTION REGIONALE (DR)', 14, yPosition);
      yPosition += 8;
      
      const drData = this.anomaliesByDR.map(dr => [
        dr.dr,
        dr.enr.toLocaleString(),
        dr.ano.toLocaleString(),
        `${dr.taux.toFixed(2)}%`
      ]);
      
      autoTable(doc, {
        head: [['DR', 'ENR', 'ANO', 'TAUX']],
        body: drData,
        startY: yPosition,
        theme: 'striped',
        headStyles: { fillColor: headerColor, textColor: [255, 255, 255] },
        styles: { fontSize: 9 },
        margin: { left: 14, right: 14 }
      });
    }
    
    // Nom du fichier
    const fileName = `Rapport_Anomalies_${new Date().toISOString().split('T')[0]}.pdf`;
    
    // Sauvegarder le PDF
    doc.save(fileName);
    this.showExportMenu = false;
  }

  exportToExcel(): void {
    // Implémentation Excel existante ou à ajouter
    console.log('Export Excel à implémenter');
    this.showExportMenu = false;
  }

  /**
   * Imprime uniquement le bloc d'un DR spécifique
   */
  printDRBlock(drName: string): void {
    // Trouver l'élément à imprimer
    const elementToPrint = document.querySelector(`[data-dr="${drName}"]`) as HTMLElement;
    
    if (!elementToPrint) {
      console.error('Bloc DR non trouvé:', drName);
      alert('Bloc DR non trouvé');
      return;
    }

    // Cloner l'élément à imprimer
    const clonedElement = elementToPrint.cloneNode(true) as HTMLElement;
    
    // Supprimer les boutons d'impression et d'expansion du clone
    const printButton = clonedElement.querySelector('.btn-print-dr');
    if (printButton) {
      printButton.remove();
    }
    const expandButton = clonedElement.querySelector('.expand-btn');
    if (expandButton) {
      expandButton.remove();
    }
    
    // S'assurer que le contenu est déplié dans le clone
    const cardBody = clonedElement.querySelector('.dr-detail-card-body');
    if (cardBody) {
      (cardBody as HTMLElement).style.display = 'block';
    }

    // Obtenir le HTML du clone
    const printContent = clonedElement.outerHTML;

    // Créer le HTML complet pour l'impression
    const fullHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Détail Anomalies ${drName}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      font-family: 'Roboto', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      padding: 20px;
      background: white;
      color: #333;
      font-size: 12pt;
    }
    .dr-detail-item {
      width: 100%;
      margin: 0;
      padding: 0;
    }
    .dr-detail-card {
      background: white;
      border-radius: 12px;
      padding: 0;
      box-shadow: none;
      border: 1px solid #ddd;
      page-break-inside: avoid;
      margin-bottom: 20px;
    }
    .dr-detail-card-header {
      background: linear-gradient(135deg, #00695c 0%, #00897b 100%) !important;
      color: white;
      padding: 20px 30px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      position: relative;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .dr-badge {
      background: rgba(255, 255, 255, 0.2);
      padding: 8px 16px;
      border-radius: 20px;
      font-weight: 600;
    }
    .dr-badge-text {
      font-size: 1.2rem;
      font-weight: 700;
    }
    .dr-detail-stats {
      display: flex;
      gap: 20px;
      align-items: center;
    }
    .stat-item {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 0.9rem;
    }
    .dr-detail-card-body {
      padding: 30px;
      display: block !important;
    }
    .dr-top5-section {
      margin-bottom: 30px;
    }
    .dr-top5-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 20px;
    }
    .dr-top5-card {
      background: white;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
      page-break-inside: avoid;
    }
    .dr-top5-header {
      background: #ff9800 !important;
      color: white;
      padding: 15px 20px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .dr-top5-header h4 {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .dr-top5-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.9rem;
      table-layout: auto;
    }
    .dr-top5-table thead {
      background: #ff9800 !important;
      color: white;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .dr-top5-table thead th {
      padding: 12px 15px;
      text-align: left;
      font-weight: 700;
      font-size: 0.85rem;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 2px solid rgba(255, 255, 255, 0.2);
      word-wrap: break-word;
      overflow-wrap: break-word;
      white-space: normal;
    }
    .dr-top5-table thead th.text-center {
      text-align: center;
    }
    .dr-top5-table tbody td {
      padding: 10px 15px;
      border-bottom: 1px solid #e0e0e0;
      color: #333;
      word-wrap: break-word;
      overflow-wrap: break-word;
      white-space: normal;
      max-width: 300px;
    }
    .dr-top5-table tbody td:first-child {
      min-width: 150px;
      max-width: 400px;
    }
    .agencies-detail-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 20px;
      margin-top: 20px;
    }
    .agency-detail-item {
      background: #f9f9f9;
      border-radius: 8px;
      padding: 15px;
      page-break-inside: avoid;
    }
    .agency-detail-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 15px;
      padding-bottom: 10px;
      border-bottom: 2px solid #ff9800;
    }
    .agency-name-detail {
      margin: 0;
      font-size: 1.1rem;
      font-weight: 700;
      color: #333;
    }
    .agency-total-badge {
      background: #ff9800;
      color: white;
      padding: 6px 12px;
      border-radius: 12px;
      font-weight: 600;
      font-size: 0.85rem;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .agency-anomalies-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.9rem;
      table-layout: auto;
    }
    .agency-anomalies-table thead {
      background: #ff9800 !important;
      color: white;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .agency-anomalies-table thead th {
      padding: 10px 15px;
      text-align: left;
      font-weight: 700;
      font-size: 0.85rem;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      word-wrap: break-word;
      overflow-wrap: break-word;
      white-space: normal;
    }
    .agency-anomalies-table thead th.text-center {
      text-align: center;
    }
    .agency-anomalies-table tbody td {
      padding: 10px 15px;
      border-bottom: 1px solid #e0e0e0;
      color: #333;
      word-wrap: break-word;
      overflow-wrap: break-word;
      white-space: normal;
      max-width: 300px;
    }
    .agency-anomalies-table tbody td:first-child {
      min-width: 150px;
      max-width: 400px;
    }
    .anomaly-type-cell {
      word-wrap: break-word;
      overflow-wrap: break-word;
      white-space: normal;
    }
    .taux-badge-small {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 12px;
      font-weight: 700;
      font-size: 0.85rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .text-center {
      text-align: center;
    }
    @media print {
      @page {
        margin: 1.5cm;
        size: A4;
      }
      body {
        padding: 0;
      }
      .dr-detail-card {
        page-break-inside: avoid;
      }
      .dr-top5-card {
        page-break-inside: avoid;
      }
      .agency-detail-item {
        page-break-inside: avoid;
      }
      .dr-top5-grid {
        grid-template-columns: 1fr !important;
      }
      .agencies-detail-grid {
        grid-template-columns: 1fr !important;
      }
    }
  </style>
</head>
<body>
  ${printContent}
</body>
</html>
    `;

    // Créer une nouvelle fenêtre pour l'impression
    const printWindow = window.open('', '_blank');
    
    if (!printWindow) {
      // Si les popups sont bloquées, utiliser l'approche avec conteneur temporaire
      this.printDRWithContainer(elementToPrint, clonedElement);
      return;
    }

    // Écrire le contenu dans la nouvelle fenêtre
    printWindow.document.open();
    printWindow.document.write(fullHtml);
    printWindow.document.close();

    // Attendre que le contenu soit chargé puis imprimer
    printWindow.onload = () => {
      setTimeout(() => {
        printWindow.print();
      }, 250);
    };
  }

  /**
   * Méthode alternative si les popups sont bloquées
   */
  private printDRWithContainer(originalElement: HTMLElement, clonedElement: HTMLElement): void {
    // Créer un conteneur visible pour l'impression
    const printContainer = document.createElement('div');
    printContainer.id = 'print-dr-container-temp';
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
    
    // S'assurer que le contenu est déplié
    const cardBody = clonedElement.querySelector('.dr-detail-card-body');
    if (cardBody) {
      (cardBody as HTMLElement).style.display = 'block';
    }

    // Ajouter le clone au conteneur
    printContainer.appendChild(clonedElement);
    document.body.appendChild(printContainer);

    // Créer et ajouter les styles d'impression
    const printStyle = document.createElement('style');
    printStyle.id = 'print-dr-style-temp';
    printStyle.textContent = `
      @media print {
        @page {
          margin: 1.5cm;
          size: A4;
        }
        
        body * {
          visibility: hidden;
        }
        
        #print-dr-container-temp,
        #print-dr-container-temp * {
          visibility: visible;
        }
        
        #print-dr-container-temp {
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
          height: auto;
          padding: 0;
          background: white;
        }
        
        .dr-detail-card {
          page-break-inside: avoid;
          box-shadow: none;
          border: 1px solid #ddd;
        }
        
        .dr-detail-card-header {
          background: linear-gradient(135deg, #00695c 0%, #00897b 100%) !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        
        .dr-top5-header {
          background: #ff9800 !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        
        .dr-top5-table thead {
          background: #ff9800 !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        
        .agency-anomalies-table thead {
          background: #ff9800 !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        
        .agency-total-badge {
          background: #ff9800 !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        
        .taux-badge,
        .taux-badge-small {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        
        .dr-top5-grid {
          grid-template-columns: 1fr !important;
        }
        
        .agencies-detail-grid {
          grid-template-columns: 1fr !important;
        }
      }
      
      @media screen {
        #print-dr-container-temp {
          display: block;
        }
      }
    `;
    
    document.head.appendChild(printStyle);

    // Lancer l'impression
    setTimeout(() => {
      window.print();
      
      // Nettoyer après l'impression
      setTimeout(() => {
        if (printContainer.parentNode) {
          printContainer.parentNode.removeChild(printContainer);
        }
        const styleToRemove = document.getElementById('print-dr-style-temp');
        if (styleToRemove) {
          styleToRemove.remove();
        }
      }, 500);
    }, 100);
  }
}

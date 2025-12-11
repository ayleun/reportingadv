import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DataSharingService, UploadedData } from '../../services/data-sharing.service';
import { DatabaseService } from '../../services/database.service';
import { BackendApiService } from '../../services/backend-api.service';
import { NotificationService } from '../../shared/services/notifications';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-providers-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './providers-page.component.html',
  styleUrls: ['./providers-page.component.css']
})
export class ProvidersPageComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  // Liste des prestataires ciblés
  // Note: Utiliser "Afric Securium" comme nom standard
  readonly TARGET_PROVIDERS = ['ITR', 'Afric Securium', 'XPERIENZ'];
  
  // Normaliser un nom de prestataire pour la comparaison
  // Cette fonction supprime tous les espaces, tirets, underscores pour permettre la correspondance
  // "Afric Securium" devient "AFRICSECURIUM" pour la comparaison
  private normalizeProviderName(name: string): string {
    if (!name) return '';
    // Supprimer tous les espaces (simples, multiples, tabulations), tirets, underscores et mettre en majuscules
    return name.toUpperCase()
      .replace(/\s+/g, '')      // Supprimer tous les espaces (simples et multiples)
      .replace(/[\-_\t]+/g, '') // Supprimer tirets, underscores, tabulations
      .trim();
  }
  
  // Vérifier si un prestataire correspond à un des prestataires ciblés
  private matchesTargetProvider(providerName: string): boolean {
    if (!providerName) return false;
    
    const normalized = this.normalizeProviderName(providerName);
    
    // Vérifier contre chaque prestataire ciblé
    return this.TARGET_PROVIDERS.some(target => {
      const normalizedTarget = this.normalizeProviderName(target);
      
      // Correspondance exacte après normalisation
      if (normalized === normalizedTarget) {
        return true;
      }
      
      // Correspondance partielle (contient ou est contenu)
      // Exemple: "AFRICSECURIUM" contient "AFRIC" et "SECURIUM"
      if (normalized.includes(normalizedTarget) || normalizedTarget.includes(normalized)) {
        return true;
      }
      
      // Cas spécial pour Afric Securium
      if (normalizedTarget === 'AFRICSECURIUM' || normalizedTarget.includes('AFRIC') && normalizedTarget.includes('SECURIUM')) {
        // Vérifier si le nom normalisé contient "AFRIC" et "SECURIUM"
        if (normalized.includes('AFRIC') && normalized.includes('SECURIUM')) {
          return true;
        }
      }
      
      return false;
    });
  }
  
  // Données filtrées par prestataire
  cachedEnrData: any[] = [];
  cachedAnoData: any[] = [];
  filteredEnrData: any[] = [];
  filteredAnoData: any[] = [];
  
  // Pagination pour ENR
  enrCurrentPage = 1;
  enrItemsPerPage = 50;
  enrSortColumn: string | null = null;
  enrSortDirection: 'asc' | 'desc' = 'asc';
  
  // Pagination pour ANO
  anoCurrentPage = 1;
  anoItemsPerPage = 50;
  anoSortColumn: string | null = null;
  anoSortDirection: 'asc' | 'desc' = 'asc';
  
  // Filtres
  searchTerm = '';
  selectedProvider = 'all';
  
  // État de chargement
  isLoading = false;
  hasData = false;
  
  // Données brutes pour calculer les récapitulatifs
  rawEnrData: any[] = [];
  rawAnoData: any[] = [];
  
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
  
  // Anomalies par Prestataire
  anomaliesByProvider: Array<{provider: string, enr: number, ano: number, taux: number}> = [];
  
  // TOP 5 agences par Prestataire
  top5AgenciesByProvider: Map<string, Array<{agence: string, enr: number, ano: number, taux: number}>> = new Map();
  
  // TOP 5 types d'anomalies par Prestataire
  top5AnomaliesByProvider: Map<string, Array<{type: string, volume: number}>> = new Map();
  
  // Pour l'affichage des détails par prestataire
  expandedProvider: string | null = null;
  
  // Détails par prestataire : Agence, Agent, ENR, ANO, Taux
  detailsByProvider: Map<string, Array<{agence: string, agent: string, enr: number, ano: number, taux: number}>> = new Map();
  
  // Détails groupés par prestataire et agence (pour l'affichage accordéon)
  detailsByProviderAndAgency: Map<string, Map<string, {
    total: {enr: number, ano: number, taux: number},
    agents: Array<{agent: string, enr: number, ano: number, taux: number}>
  }>> = new Map();
  
  // Agences dépliées par prestataire (Set de clés "prestataire|agence")
  expandedAgencies: Set<string> = new Set();

  constructor(
    private dataSharingService: DataSharingService,
    private databaseService: DatabaseService,
    private backendApiService: BackendApiService,
    private notificationService: NotificationService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
  
  // === MÉTHODES DE CALCUL SIMILAIRES À ANOMALY-TABLE ===
  
  private calculateAnomalySummary(): void {
    // Calculer le total des enregistrements depuis les données ENR (seulement les agents, pas les FP)
    this.globalAnomalyStats.totalEnregistrements = (this.rawEnrData || [])
      .filter(record => this.isAgent(record))
      .reduce((sum, record) => {
        const enrValue = this.extractNumericValue(record, 'enr');
        return sum + (enrValue > 0 ? enrValue : 1);
      }, 0);
    
    if (this.globalAnomalyStats.totalEnregistrements === 0) {
      this.globalAnomalyStats.totalEnregistrements = (this.rawEnrData || []).filter(record => this.isAgent(record)).length || 0;
    }
    
    // Calculer le total des anomalies depuis les données ANO (seulement les agents, pas les FP)
    this.globalAnomalyStats.totalAnomalies = (this.rawAnoData || [])
      .filter(record => this.isAgent(record))
      .reduce((sum, record) => {
        const anoValue = this.extractNumericValue(record, 'ano');
        return sum + (anoValue > 0 ? anoValue : 1);
      }, 0);
    
    if (this.globalAnomalyStats.totalAnomalies === 0) {
      this.globalAnomalyStats.totalAnomalies = (this.rawAnoData || []).filter(record => this.isAgent(record)).length || 0;
    }
    
    // Calculer le taux global
    this.globalAnomalyStats.tauxGlobal = this.globalAnomalyStats.totalEnregistrements > 0
      ? (this.globalAnomalyStats.totalAnomalies / this.globalAnomalyStats.totalEnregistrements) * 100
      : 0;
    
    // Calculer le top 5 des types d'anomalies
    this.calculateTop5Anomalies();
    
    // Calculer le top 5 par agences et franchises
    this.calculateTop5Agencies();
    
    // Calculer les anomalies par prestataire
    this.calculateAnomaliesByProvider();
    
    // Calculer les TOP 5 par prestataire
    this.calculateTop5ByProvider();
    
    // Calculer les détails par prestataire (Agence, Agent, ENR, ANO, Taux)
    this.calculateDetailsByProvider();
    
    // Calculer les détails groupés par prestataire et agence (pour accordéon)
    this.calculateDetailsByProviderAndAgency();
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
  
  private calculateTop5Anomalies(): void {
    const anomalyTypes = new Map<string, number>();
    
    // Filtrer seulement les agents (pas les FP)
    this.rawAnoData.filter(record => this.isAgent(record)).forEach(record => {
      const typeAnomalie = this.extractAnomalyType(record);
      if (typeAnomalie) {
        const volume = this.extractNumericValue(record, 'ano') || 1;
        const current = anomalyTypes.get(typeAnomalie) || 0;
        anomalyTypes.set(typeAnomalie, current + volume);
      }
    });
    
    this.top5Anomalies = Array.from(anomalyTypes.entries())
      .map(([type, volume]) => ({ type, volume }))
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 5);
  }
  
  private calculateTop5Agencies(): void {
    const agencyMap = new Map<string, { enr: number, ano: number }>();
    
    // Compter les ENR par agence (seulement les agents, pas les FP)
    this.rawEnrData.filter(record => this.isAgent(record)).forEach(record => {
      const agency = this.extractAgency(record);
      if (agency) {
        const enr = this.extractNumericValue(record, 'enr') || 1;
        if (!agencyMap.has(agency)) {
          agencyMap.set(agency, { enr: 0, ano: 0 });
        }
        agencyMap.get(agency)!.enr += enr;
      }
    });
    
    // Compter les ANO par agence (seulement les agents, pas les FP)
    this.rawAnoData.filter(record => this.isAgent(record)).forEach(record => {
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
      .sort((a, b) => b.enr - a.enr)
      .slice(0, 5);
  }
  
  private calculateAnomaliesByProvider(): void {
    const providerMap = new Map<string, { enr: number, ano: number }>();
    
    // Compter les ENR par prestataire
    this.rawEnrData.forEach(record => {
      const provider = this.extractProviderFromData(record);
      if (provider && this.matchesTargetProvider(provider)) {
        // Normaliser le nom du prestataire
        const normalizedProvider = this.normalizeProviderNameToTarget(provider);
        if (normalizedProvider) {
          const enr = this.extractNumericValue(record, 'enr') || 1;
          if (!providerMap.has(normalizedProvider)) {
            providerMap.set(normalizedProvider, { enr: 0, ano: 0 });
          }
          providerMap.get(normalizedProvider)!.enr += enr;
        }
      }
    });
    
    // Compter les ANO par prestataire
    this.rawAnoData.forEach(record => {
      const provider = this.extractProviderFromData(record);
      if (provider && this.matchesTargetProvider(provider)) {
        const normalizedProvider = this.normalizeProviderNameToTarget(provider);
        if (normalizedProvider) {
          const ano = this.extractNumericValue(record, 'ano') || 1;
          if (!providerMap.has(normalizedProvider)) {
            providerMap.set(normalizedProvider, { enr: 0, ano: 0 });
          }
          providerMap.get(normalizedProvider)!.ano += ano;
        }
      }
    });
    
    // Calculer les taux et trier
    this.anomaliesByProvider = Array.from(providerMap.entries())
      .map(([provider, data]) => ({
        provider,
        enr: data.enr,
        ano: data.ano,
        taux: data.enr > 0 ? (data.ano / data.enr) * 100 : 0
      }))
      .sort((a, b) => {
        // Trier par nom de prestataire (ordre alphabétique)
        return a.provider.localeCompare(b.provider);
      });
  }
  
  // Normaliser le nom du prestataire vers le nom cible correspondant
  private normalizeProviderNameToTarget(providerName: string): string | null {
    if (!providerName) return null;
    const normalized = this.normalizeProviderName(providerName);
    
    for (const target of this.TARGET_PROVIDERS) {
      const normalizedTarget = this.normalizeProviderName(target);
      if (normalized === normalizedTarget || 
          normalized.includes(normalizedTarget) || 
          normalizedTarget.includes(normalized) ||
          (normalizedTarget.includes('AFRIC') && normalizedTarget.includes('SECURIUM') && normalized.includes('AFRIC') && normalized.includes('SECURIUM'))) {
        return target; // Retourner le nom cible standardisé
      }
    }
    
    return null;
  }
  
  private calculateTop5ByProvider(): void {
    this.top5AgenciesByProvider.clear();
    this.top5AnomaliesByProvider.clear();
    
    // Calculer TOP 5 agences et TOP 5 anomalies pour chaque prestataire
    this.anomaliesByProvider.forEach(providerData => {
      const provider = providerData.provider;
      
      // TOP 5 Agences pour ce prestataire
      const agencyMap = new Map<string, { enr: number, ano: number }>();
      
      // Compter les ENR par agence pour ce prestataire (seulement les agents, pas les FP)
      this.rawEnrData.filter(record => this.isAgent(record)).forEach(record => {
        const recordProvider = this.extractProviderFromData(record);
        if (recordProvider && this.normalizeProviderNameToTarget(recordProvider) === provider) {
          const agency = this.extractAgency(record);
          if (agency) {
            const enr = this.extractNumericValue(record, 'enr') || 1;
            if (!agencyMap.has(agency)) {
              agencyMap.set(agency, { enr: 0, ano: 0 });
            }
            agencyMap.get(agency)!.enr += enr;
          }
        }
      });
      
      // Compter les ANO par agence pour ce prestataire (seulement les agents, pas les FP)
      this.rawAnoData.filter(record => this.isAgent(record)).forEach(record => {
        const recordProvider = this.extractProviderFromData(record);
        if (recordProvider && this.normalizeProviderNameToTarget(recordProvider) === provider) {
          const agency = this.extractAgency(record);
          if (agency) {
            const ano = this.extractNumericValue(record, 'ano') || 1;
            if (!agencyMap.has(agency)) {
              agencyMap.set(agency, { enr: 0, ano: 0 });
            }
            agencyMap.get(agency)!.ano += ano;
          }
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
          if (Math.abs(b.taux - a.taux) > 0.01) {
            return b.taux - a.taux;
          }
          return b.enr - a.enr;
        })
        .slice(0, 5);
      
      this.top5AgenciesByProvider.set(provider, top5Agencies);
      
      // TOP 5 Types d'anomalies pour ce prestataire (seulement les agents, pas les FP)
      const anomalyTypesMap = new Map<string, number>();
      
      this.rawAnoData.filter(record => this.isAgent(record)).forEach(record => {
        const recordProvider = this.extractProviderFromData(record);
        if (recordProvider && this.normalizeProviderNameToTarget(recordProvider) === provider) {
          const anomalyType = this.extractAnomalyType(record);
          if (anomalyType) {
            const volume = this.extractNumericValue(record, 'ano') || 1;
            const current = anomalyTypesMap.get(anomalyType) || 0;
            anomalyTypesMap.set(anomalyType, current + volume);
          }
        }
      });
      
      // Compter le total des anomalies pour ce prestataire
      const totalAnoForProvider = Array.from(anomalyTypesMap.values())
        .reduce((sum, volume) => sum + volume, 0);
      
      // Calculer les taux et trier par taux décroissant, prendre TOP 5
      const allAnomalies = Array.from(anomalyTypesMap.entries())
        .map(([type, volume]) => ({
          type,
          volume,
          taux: totalAnoForProvider > 0 ? (volume / totalAnoForProvider) * 100 : 0
        }));
      
      // Trier par taux décroissant et prendre TOP 5
      const top5Anomalies = allAnomalies
        .sort((a, b) => {
          if (Math.abs(b.taux - a.taux) > 0.01) {
            return b.taux - a.taux;
          }
          return b.volume - a.volume;
        })
        .slice(0, 5)
        .map(({ type, volume }) => ({ type, volume }));
      
      this.top5AnomaliesByProvider.set(provider, top5Anomalies);
    });
  }
  
  private calculateDetailsByProvider(): void {
    this.detailsByProvider.clear();
    
    // Grouper les données par prestataire, agence et agent
    this.anomaliesByProvider.forEach(providerData => {
      const provider = providerData.provider;
      const detailsMap = new Map<string, {agence: string, agent: string, enr: number, ano: number}>();
      
      // Compter ENR par prestataire/agence/agent (seulement les agents, pas les FP)
      this.rawEnrData.filter(record => this.isAgent(record)).forEach(record => {
        const recordProvider = this.extractProviderFromData(record);
        if (recordProvider && this.normalizeProviderNameToTarget(recordProvider) === provider) {
          const agency = this.extractAgency(record);
          const agent = this.extractLogin(record);
          if (agency && agent) {
            const key = `${agency}|${agent}`;
            const enr = this.extractNumericValue(record, 'enr') || 1;
            if (!detailsMap.has(key)) {
              detailsMap.set(key, {agence: agency, agent: agent, enr: 0, ano: 0});
            }
            detailsMap.get(key)!.enr += enr;
          }
        }
      });
      
      // Compter ANO par prestataire/agence/agent (seulement les agents, pas les FP)
      this.rawAnoData.filter(record => this.isAgent(record)).forEach(record => {
        const recordProvider = this.extractProviderFromData(record);
        if (recordProvider && this.normalizeProviderNameToTarget(recordProvider) === provider) {
          const agency = this.extractAgency(record);
          const agent = this.extractLogin(record);
          if (agency && agent) {
            const key = `${agency}|${agent}`;
            const ano = this.extractNumericValue(record, 'ano') || 1;
            if (!detailsMap.has(key)) {
              detailsMap.set(key, {agence: agency, agent: agent, enr: 0, ano: 0});
            }
            detailsMap.get(key)!.ano += ano;
          }
        }
      });
      
      // Calculer les taux et créer le tableau final
      const details = Array.from(detailsMap.values())
        .map(item => ({
          agence: item.agence,
          agent: item.agent,
          enr: item.enr,
          ano: item.ano,
          taux: item.enr > 0 ? (item.ano / item.enr) * 100 : 0
        }))
        .sort((a, b) => {
          // Trier par agence, puis par taux décroissant
          if (a.agence !== b.agence) {
            return a.agence.localeCompare(b.agence);
          }
          return b.taux - a.taux;
        });
      
      this.detailsByProvider.set(provider, details);
    });
  }
  
  // Méthode pour obtenir les détails d'un prestataire
  getDetailsForProvider(provider: string): Array<{agence: string, agent: string, enr: number, ano: number, taux: number}> {
    return this.detailsByProvider.get(provider) || [];
  }
  
  // Calculer les détails groupés par prestataire et agence
  private calculateDetailsByProviderAndAgency(): void {
    this.detailsByProviderAndAgency.clear();
    
    this.anomaliesByProvider.forEach(providerData => {
      const provider = providerData.provider;
      const agencyMap = new Map<string, {
        total: {enr: number, ano: number, taux: number},
        agents: Map<string, {agent: string, enr: number, ano: number}>
      }>();
      
      // Compter ENR par prestataire/agence/agent
      this.rawEnrData.filter(record => this.isAgent(record)).forEach(record => {
        const recordProvider = this.extractProviderFromData(record);
        if (recordProvider && this.normalizeProviderNameToTarget(recordProvider) === provider) {
          const agency = this.extractAgency(record);
          const agent = this.extractLogin(record);
          if (agency && agent) {
            if (!agencyMap.has(agency)) {
              agencyMap.set(agency, {
                total: {enr: 0, ano: 0, taux: 0},
                agents: new Map()
              });
            }
            const agencyData = agencyMap.get(agency)!;
            if (!agencyData.agents.has(agent)) {
              agencyData.agents.set(agent, {agent: agent, enr: 0, ano: 0});
            }
            const enr = this.extractNumericValue(record, 'enr') || 1;
            agencyData.agents.get(agent)!.enr += enr;
            agencyData.total.enr += enr;
          }
        }
      });
      
      // Compter ANO par prestataire/agence/agent
      this.rawAnoData.filter(record => this.isAgent(record)).forEach(record => {
        const recordProvider = this.extractProviderFromData(record);
        if (recordProvider && this.normalizeProviderNameToTarget(recordProvider) === provider) {
          const agency = this.extractAgency(record);
          const agent = this.extractLogin(record);
          if (agency && agent) {
            if (!agencyMap.has(agency)) {
              agencyMap.set(agency, {
                total: {enr: 0, ano: 0, taux: 0},
                agents: new Map()
              });
            }
            const agencyData = agencyMap.get(agency)!;
            if (!agencyData.agents.has(agent)) {
              agencyData.agents.set(agent, {agent: agent, enr: 0, ano: 0});
            }
            const ano = this.extractNumericValue(record, 'ano') || 1;
            agencyData.agents.get(agent)!.ano += ano;
            agencyData.total.ano += ano;
          }
        }
      });
      
      // Calculer les taux et formater les données
      const formattedAgencyMap = new Map<string, {
        total: {enr: number, ano: number, taux: number},
        agents: Array<{agent: string, enr: number, ano: number, taux: number}>
      }>();
      
      agencyMap.forEach((data, agency) => {
        const agents = Array.from(data.agents.values())
          .map(item => ({
            agent: item.agent,
            enr: item.enr,
            ano: item.ano,
            taux: item.enr > 0 ? (item.ano / item.enr) * 100 : 0
          }))
          .sort((a, b) => b.taux - a.taux);
        
        formattedAgencyMap.set(agency, {
          total: {
            enr: data.total.enr,
            ano: data.total.ano,
            taux: data.total.enr > 0 ? (data.total.ano / data.total.enr) * 100 : 0
          },
          agents: agents
        });
      });
      
      this.detailsByProviderAndAgency.set(provider, formattedAgencyMap);
    });
  }
  
  // Obtenir les agences d'un prestataire
  getAgenciesForProvider(provider: string): string[] {
    const agencyMap = this.detailsByProviderAndAgency.get(provider);
    if (!agencyMap) return [];
    return Array.from(agencyMap.keys()).sort();
  }
  
  // Obtenir les détails d'une agence pour un prestataire
  getAgencyDetails(provider: string, agency: string): {
    total: {enr: number, ano: number, taux: number},
    agents: Array<{agent: string, enr: number, ano: number, taux: number}>
  } | null {
    const agencyMap = this.detailsByProviderAndAgency.get(provider);
    if (!agencyMap) return null;
    return agencyMap.get(agency) || null;
  }
  
  // Méthodes helper pour éviter les erreurs TypeScript
  getAgencyTotalEnr(provider: string, agency: string): number {
    const details = this.getAgencyDetails(provider, agency);
    return details?.total?.enr || 0;
  }
  
  getAgencyTotalAno(provider: string, agency: string): number {
    const details = this.getAgencyDetails(provider, agency);
    return details?.total?.ano || 0;
  }
  
  getAgencyTotalTaux(provider: string, agency: string): number {
    const details = this.getAgencyDetails(provider, agency);
    return details?.total?.taux || 0;
  }
  
  getAgencyAgents(provider: string, agency: string): Array<{agent: string, enr: number, ano: number, taux: number}> {
    const details = this.getAgencyDetails(provider, agency);
    return details?.agents || [];
  }
  
  // Basculer l'état d'une agence (plié/déplié)
  toggleAgency(provider: string, agency: string): void {
    const key = `${provider}|${agency}`;
    if (this.expandedAgencies.has(key)) {
      this.expandedAgencies.delete(key);
    } else {
      this.expandedAgencies.add(key);
    }
    this.cdr.markForCheck();
  }
  
  // Vérifier si une agence est dépliée
  isAgencyExpanded(provider: string, agency: string): boolean {
    const key = `${provider}|${agency}`;
    return this.expandedAgencies.has(key);
  }
  
  // Méthodes d'accès pour les données par prestataire
  getTop5AgenciesForProvider(provider: string): Array<{agence: string, enr: number, ano: number, taux: number}> {
    return this.top5AgenciesByProvider.get(provider) || [];
  }
  
  getTop5AnomaliesForProvider(provider: string): Array<{type: string, volume: number}> {
    return this.top5AnomaliesByProvider.get(provider) || [];
  }
  
  getAnomalyTypeTauxForProvider(provider: string, volume: number): number {
    const top5Anomalies = this.getTop5AnomaliesForProvider(provider);
    const totalAno = top5Anomalies.reduce((sum, a) => sum + a.volume, 0);
    if (totalAno === 0) return 0;
    return (volume / totalAno) * 100;
  }
  
  getAnomalyTypeTaux(volume: number): number {
    const totalAno = this.top5Anomalies.reduce((sum, a) => sum + a.volume, 0);
    if (totalAno === 0) return 0;
    return (volume / totalAno) * 100;
  }
  
  // Méthodes pour les graphiques et couleurs
  getMaxProviderTaux(): number {
    if (this.anomaliesByProvider.length === 0) return 1;
    return Math.max(...this.anomaliesByProvider.map(p => p.taux));
  }
  
  getProviderBarWidth(taux: number): number {
    const max = this.getMaxProviderTaux();
    if (max === 0) return 0;
    return (taux / max) * 100;
  }
  
  // Couleur fixe pour chaque prestataire
  getProviderBarColor(providerName: string): string {
    const providerColors: { [key: string]: string } = {
      'ITR': '#2196f3',        // Bleu
      'Afric Securium': '#4caf50', // Vert
      'XPERIENZ': '#ff9800'     // Orange
    };
    
    return providerColors[providerName] || this.getColorByIndex(providerName);
  }
  
  private getColorByIndex(name: string): string {
    const colors = [
      '#4caf50', '#2196f3', '#ff9800', '#9c27b0', '#f44336',
      '#00bcd4', '#ffeb3b', '#ff5722', '#3f51b5', '#e91e63'
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  }
  
  // Couleur pour les badges de taux
  getTauxColor(taux: number): string {
    if (taux < 0.5) return '#d4edda';
    if (taux < 1) return '#dcedc8';
    if (taux < 2) return '#fff3cd';
    if (taux < 3) return '#ffe0b2';
    return '#f8d7da';
  }
  
  // Couleur pour les taux des types d'anomalies dans les récapitulatifs par prestataire
  getTauxColorForAnomalyType(anomalyType: string, taux?: number): string {
    if (taux !== undefined) {
      return this.getTauxColorForAnomalyTypeByTaux(taux);
    }
    return this.getAnomalyBarColor(anomalyType);
  }
  
  getTauxColorForAnomalyTypeByTaux(taux: number): string {
    if (taux >= 40) return '#c62828';
    if (taux >= 35) return '#d32f2f';
    if (taux >= 30) return '#e53935';
    if (taux >= 25) return '#f44336';
    if (taux >= 20) return '#ef5350';
    if (taux >= 15) return '#e57373';
    if (taux >= 10) return '#ef9a9a';
    if (taux >= 5) return '#ffcdd2';
    if (taux >= 2) return '#ffebee';
    return '#fff5f5';
  }
  
  getTauxTextColorForAnomalyType(taux: number): string {
    if (taux >= 10) return '#ffffff';
    if (taux >= 5) return '#333333';
    return '#333333';
  }
  
  // Couleur pour les taux des agences (échelle de rouge)
  getTauxColorForDetail(taux: number): string {
    if (taux >= 50) return '#d32f2f';
    if (taux >= 40) return '#e53935';
    if (taux >= 35) return '#f44336';
    if (taux >= 30) return '#ef5350';
    if (taux >= 25) return '#e57373';
    if (taux >= 20) return '#ef9a9a';
    if (taux >= 15) return '#ffcdd2';
    if (taux >= 10) return '#ffebee';
    if (taux >= 5) return '#fff5f5';
    return '#fff';
  }
  
  getTauxTextColor(taux: number): string {
    if (taux >= 30) return '#ffffff';
    if (taux >= 15) return '#333333';
    return '#333333';
  }
  
  // Couleur pour les barres des types d'anomalies
  getAnomalyBarColor(anomalyType: string): string {
    const normalizedType = anomalyType?.trim().toUpperCase() || 'AUTRE';
    const colors = [
      '#4caf50', '#2196f3', '#ff9800', '#9c27b0', '#f44336',
      '#00bcd4', '#ffeb3b', '#ff5722', '#3f51b5', '#e91e63'
    ];
    let hash = 0;
    for (let i = 0; i < normalizedType.length; i++) {
      hash = normalizedType.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  }
  
  getMaxAnomalyVolume(): number {
    if (this.top5Anomalies.length === 0) return 1;
    return Math.max(...this.top5Anomalies.map(a => a.volume));
  }
  
  getAnomalyBarWidth(volume: number): number {
    const max = this.getMaxAnomalyVolume();
    if (max === 0) return 0;
    return (volume / max) * 100;
  }
  
  // Méthodes pour l'affichage des détails par prestataire
  toggleProviderDetails(provider: string): void {
    if (this.expandedProvider === provider) {
      this.expandedProvider = null;
    } else {
      this.expandedProvider = provider;
    }
  }
  
  isProviderExpanded(provider: string): boolean {
    return this.expandedProvider === provider;
  }
  
  // Méthode d'export
  exportData(): void {
    // TODO: Implémenter l'export
    console.log('Export des données des prestataires');
  }

  /**
   * Imprime uniquement le bloc d'un prestataire spécifique
   */
  printProviderBlock(providerName: string): void {
    // Trouver l'élément à imprimer
    const elementToPrint = document.querySelector(`[data-provider="${providerName}"]`) as HTMLElement;
    
    if (!elementToPrint) {
      console.error('Bloc prestataire non trouvé:', providerName);
      alert('Bloc prestataire non trouvé');
      return;
    }

    // Cloner l'élément à imprimer
    const clonedElement = elementToPrint.cloneNode(true) as HTMLElement;
    
    // Supprimer le bouton d'impression du clone
    const printButton = clonedElement.querySelector('.btn-print-provider');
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
  <meta charset="UTF-8">
  <title>Récapitulatif ${providerName}</title>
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
    .provider-recap-container {
      width: 100%;
      margin: 0;
      padding: 0;
    }
    .provider-recap-card {
      background: white;
      border-radius: 12px;
      padding: 0;
      box-shadow: none;
      border: 1px solid #ddd;
      page-break-inside: avoid;
    }
    .provider-recap-header-banner {
      background: #00695c !important;
      color: white;
      padding: 20px 30px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      position: relative;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .provider-recap-title {
      margin: 0;
      font-size: 1.8rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    .provider-recap-badge-diamond {
      position: absolute;
      top: 0;
      right: 0;
      width: 100px;
      height: 100px;
      background: linear-gradient(135deg, #ff9800 0%, #f57c00 100%) !important;
      color: white;
      font-weight: 700;
      font-size: 0.75rem;
      display: flex;
      align-items: center;
      justify-content: center;
      clip-path: polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%);
      transform: translateX(25%) translateY(-25%) rotate(45deg);
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      z-index: 10;
    }
    .provider-recap-badge-diamond span {
      transform: rotate(-45deg);
      white-space: normal;
      font-size: 0.75rem;
      font-weight: 700;
      text-align: center;
      line-height: 1.1;
      padding: 5px;
      word-wrap: break-word;
      overflow-wrap: break-word;
      max-width: 70px;
    }
    .provider-recap-content {
      padding: 30px;
      overflow: visible;
    }
    .provider-recap-table-card {
      overflow: visible;
    }
    .provider-recap-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 25px;
    }
    @media print {
      .provider-recap-grid {
        grid-template-columns: 1fr;
        gap: 20px;
      }
    }
    .provider-recap-table-card {
      background: white;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
      page-break-inside: avoid;
    }
    .provider-recap-table-header {
      background: #ff9800 !important;
      color: white;
      padding: 15px 20px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .provider-recap-table-header h3 {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .provider-recap-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.9rem;
    }
    .provider-recap-table thead {
      background: #ff9800 !important;
      color: white;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .provider-recap-table thead th {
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
    .provider-recap-table thead th.text-center {
      text-align: center;
    }
    .provider-recap-table tbody td {
      padding: 10px 15px;
      border-bottom: 1px solid #e0e0e0;
      color: #333;
      word-wrap: break-word;
      overflow-wrap: break-word;
      white-space: normal;
      max-width: 200px;
    }
    .provider-recap-table tbody tr:last-child td {
      border-bottom: none;
    }
    .provider-recap-table {
      table-layout: auto;
      width: 100%;
    }
    .provider-recap-table td:first-child,
    .provider-recap-table th:first-child {
      min-width: 150px;
      max-width: 300px;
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
      .provider-recap-card {
        page-break-inside: avoid;
      }
      .provider-recap-table-card {
        page-break-inside: avoid;
      }
      .provider-recap-table {
        width: 100%;
        table-layout: auto;
      }
      .provider-recap-table td,
      .provider-recap-table th {
        word-wrap: break-word;
        overflow-wrap: break-word;
        white-space: normal;
      }
      .provider-recap-table td:first-child,
      .provider-recap-table th:first-child {
        min-width: 120px;
        max-width: 250px;
      }
      .provider-recap-grid {
        grid-template-columns: 1fr !important;
      }
    }
    @media screen {
      .provider-recap-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }
    @media (max-width: 768px) {
      .provider-recap-grid {
        grid-template-columns: 1fr;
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
      this.printWithContainer(elementToPrint, clonedElement);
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
        // Optionnel : fermer la fenêtre après impression
        // printWindow.close();
      }, 250);
    };
  }

  /**
   * Méthode alternative si les popups sont bloquées
   */
  private printWithContainer(originalElement: HTMLElement, clonedElement: HTMLElement): void {
    // Créer un conteneur visible pour l'impression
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
    
    // Supprimer le bouton d'impression du clone
    const printButton = clonedElement.querySelector('.btn-print-provider');
    if (printButton) {
      printButton.remove();
    }

    // Ajouter le clone au conteneur
    printContainer.appendChild(clonedElement);
    document.body.appendChild(printContainer);

    // Créer et ajouter les styles d'impression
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
          background: white;
        }
        
        .provider-recap-card {
          page-break-inside: avoid;
          box-shadow: none;
          border: 1px solid #ddd;
        }
        
        .provider-recap-header-banner {
          background: #00695c !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        
        .provider-recap-table-header {
          background: #ff9800 !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        
        .provider-recap-table thead {
          background: #ff9800 !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        
        .provider-recap-table td,
        .provider-recap-table th {
          word-wrap: break-word;
          overflow-wrap: break-word;
          white-space: normal;
        }
        
        .provider-recap-table td:first-child,
        .provider-recap-table th:first-child {
          min-width: 120px;
          max-width: 250px;
        }
        
        .provider-recap-badge-diamond {
          background: linear-gradient(135deg, #ff9800 0%, #f57c00 100%) !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        
        .provider-recap-badge-diamond span {
          white-space: normal;
          word-wrap: break-word;
          overflow-wrap: break-word;
        }
        
        .provider-recap-grid {
          grid-template-columns: 1fr !important;
        }
        
        .taux-badge,
        .taux-badge-small {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
      }
      
      @media screen {
        #print-container-temp {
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
        const styleToRemove = document.getElementById('print-style-temp');
        if (styleToRemove) {
          styleToRemove.remove();
        }
      }, 500);
    }, 100);
  }

  async loadData(): Promise<void> {
    this.isLoading = true;
    
    // 1. Essayer de charger depuis le service de partage de données (session courante)
    const uploadedData = this.dataSharingService.getUploadedData();
    
    if (uploadedData && uploadedData.enrData && uploadedData.anoData) {
      console.log('📊 Données trouvées dans DataSharingService:', {
        enrCount: uploadedData.enrData.length,
        anoCount: uploadedData.anoData.length
      });
      
      // Afficher les prestataires trouvés dans les données
      const allProviders = new Set<string>();
      [...uploadedData.enrData, ...uploadedData.anoData].forEach(item => {
        const provider = this.extractProviderFromData(item);
        if (provider) {
          allProviders.add(provider.toUpperCase());
        }
      });
      console.log('📋 Prestataires trouvés dans les données:', Array.from(allProviders));
      console.log('🎯 Prestataires ciblés:', this.TARGET_PROVIDERS);
      
      this.cachedEnrData = this.filterByProviders(uploadedData.enrData);
      this.cachedAnoData = this.filterByProviders(uploadedData.anoData);
      
      console.log('✅ Données filtrées:', {
        enrFiltered: this.cachedEnrData.length,
        anoFiltered: this.cachedAnoData.length
      });
      
      // Stocker les données brutes pour les calculs
      this.rawEnrData = [...this.cachedEnrData];
      this.rawAnoData = [...this.cachedAnoData];
      this.hasData = this.cachedEnrData.length > 0 || this.cachedAnoData.length > 0;
      
      // Calculer les récapitulatifs
      if (this.hasData) {
        this.calculateAnomalySummary();
      }
      
      this.applyFilters();
      this.isLoading = false;
      this.cdr.markForCheck();
      return;
    }
    
    // 2. Essayer de charger depuis le backend Spring (données persistées)
    try {
      console.log('🔄 Chargement des données depuis le backend Spring...');
      const enrResponse = await this.backendApiService.getLatestEnrData().toPromise();
      const anoResponse = await this.backendApiService.getLatestAnoData().toPromise();
      
      if (enrResponse && anoResponse && enrResponse.data && anoResponse.data) {
        console.log('📊 Données chargées depuis Backend:', {
          enrCount: enrResponse.data.length,
          anoCount: anoResponse.data.length
        });
        
        this.cachedEnrData = this.filterByProviders(enrResponse.data);
        this.cachedAnoData = this.filterByProviders(anoResponse.data);
        
        // Stocker les données brutes pour les calculs
        this.rawEnrData = [...this.cachedEnrData];
        this.rawAnoData = [...this.cachedAnoData];
        this.hasData = this.cachedEnrData.length > 0 || this.cachedAnoData.length > 0;
        
        // Calculer les récapitulatifs
        if (this.hasData) {
          this.calculateAnomalySummary();
        }
        
        this.applyFilters();
        
        if (this.cachedEnrData.length === 0 && this.cachedAnoData.length === 0) {
          this.notificationService.showNotification(
            'top', 'right', 'warning', 'Aucune donnée pour les prestataires', 
            'Aucune donnée trouvée pour ITR, Afric Securium ou XPERIENZ. Vérifiez les noms des prestataires dans vos fichiers.'
          );
        } else {
          this.notificationService.showNotification(
            'top', 'right', 'success', 'Données chargées (Backend)', 
            `${this.cachedEnrData.length} ENR + ${this.cachedAnoData.length} ANO chargés pour les prestataires`
          );
        }
        this.isLoading = false;
        this.cdr.markForCheck();
        return;
      }
    } catch (error) {
      console.log('⚠️ Backend Spring non disponible, bascule vers IndexedDB...');
    }
    
    // 3. Fallback: charger depuis IndexedDB
    try {
      const enrData = await this.databaseService.getAllEnrData();
      const anoData = await this.databaseService.getAllAnoData();
      
      if (enrData.length > 0 || anoData.length > 0) {
        this.cachedEnrData = this.filterByProviders(enrData);
        this.cachedAnoData = this.filterByProviders(anoData);
        
        // Stocker les données brutes pour les calculs
        this.rawEnrData = [...this.cachedEnrData];
        this.rawAnoData = [...this.cachedAnoData];
        this.hasData = this.cachedEnrData.length > 0 || this.cachedAnoData.length > 0;
        
        // Calculer les récapitulatifs
        if (this.hasData) {
          this.calculateAnomalySummary();
        }
        
        this.applyFilters();
        
        this.notificationService.showNotification(
          'top', 'right', 'success', 'Données chargées (Local)', 
          `${this.cachedEnrData.length} ENR + ${this.cachedAnoData.length} ANO chargés pour les prestataires`
        );
      } else {
        this.notificationService.showNotification(
          'top', 'right', 'warning', 'Aucune donnée', 
          'Veuillez d\'abord charger des fichiers dans la page d\'upload'
        );
      }
    } catch (error) {
      console.error('Erreur lors du chargement des données:', error);
      this.notificationService.showNotification(
        'top', 'right', 'error', 'Erreur', 
        'Erreur lors du chargement des données'
      );
    }
    
    this.isLoading = false;
    this.cdr.markForCheck();
  }

  // Vérifier si un enregistrement correspond à un agent (et non un FP)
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
    
    // Par défaut, considérer comme agent si aucune indication contraire
    // On peut aussi vérifier le login/agent pour détecter des patterns FP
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
  
  private filterByProviders(data: any[]): any[] {
    const filtered = data.filter(item => {
      // D'abord vérifier si c'est un agent (pas un FP)
      if (!this.isAgent(item)) {
        return false;
      }
      
      const prestataire = this.extractProviderFromData(item);
      if (!prestataire) {
        return false;
      }
      
      // Utiliser la méthode de correspondance améliorée
      const matches = this.matchesTargetProvider(prestataire);
      
      if (matches) {
        // Trouver quel prestataire ciblé correspond
        const normalizedPrestataire = this.normalizeProviderName(prestataire);
        const matchedTarget = this.TARGET_PROVIDERS.find(target => {
          const normalizedTarget = this.normalizeProviderName(target);
          return normalizedPrestataire === normalizedTarget || 
                 normalizedPrestataire.includes(normalizedTarget) ||
                 normalizedTarget.includes(normalizedPrestataire) ||
                 (normalizedTarget.includes('AFRIC') && normalizedTarget.includes('SECURIUM') && normalizedPrestataire.includes('AFRIC') && normalizedPrestataire.includes('SECURIUM'));
        });
        
        if (matchedTarget) {
          console.log(`✅ Match trouvé: "${prestataire}" → "${matchedTarget}" (normalisé: "${normalizedPrestataire}")`);
        }
      } else {
        // Log pour debug si pas de match
        const normalized = this.normalizeProviderName(prestataire);
        console.log(`❌ Pas de match: "${prestataire}" (normalisé: "${normalized}")`);
      }
      
      return matches;
    });
    
    console.log(`🔍 Filtrage: ${data.length} -> ${filtered.length} enregistrements pour les prestataires ciblés`);
    
      // Afficher les prestataires trouvés dans les données filtrées
      const foundProviders = new Map<string, number>();
      filtered.forEach(item => {
        const provider = this.extractProviderFromData(item);
        if (provider) {
          const count = foundProviders.get(provider) || 0;
          foundProviders.set(provider, count + 1);
        }
      });
      console.log('✅ Prestataires trouvés dans les données filtrées:', 
        Array.from(foundProviders.entries()).map(([name, count]) => `${name} (${count})`));
      
      // Afficher aussi les prestataires non filtrés pour debug
      const allProviders = new Map<string, number>();
      const allProviderRaw = new Map<string, Set<string>>(); // Pour stocker les variations exactes
      data.forEach(item => {
        const provider = this.extractProviderFromData(item);
        if (provider) {
          const count = allProviders.get(provider.toUpperCase()) || 0;
          allProviders.set(provider.toUpperCase(), count + 1);
          
          // Stocker la variation exacte
          if (!allProviderRaw.has(provider.toUpperCase())) {
            allProviderRaw.set(provider.toUpperCase(), new Set());
          }
          allProviderRaw.get(provider.toUpperCase())!.add(provider);
        } else {
          // Si aucun prestataire n'est trouvé, afficher les clés disponibles
          console.warn('⚠️ Aucun prestataire trouvé dans cet enregistrement. Clés disponibles:', Object.keys(item));
        }
      });
      
      const providersList = Array.from(allProviders.entries()).map(([name, count]) => {
        const variations = Array.from(allProviderRaw.get(name) || []);
        const variationsStr = variations.length > 1 ? ` [variations: ${variations.join(', ')}]` : '';
        return `${name} (${count})${variationsStr}`;
      });
      
      console.log('📋 Tous les prestataires dans les données (avant filtrage):', providersList);
      
      // Afficher un résumé des correspondances
      if (allProviders.size > 0 && filtered.length === 0) {
        console.warn('⚠️ ATTENTION: Des prestataires ont été trouvés mais aucun ne correspond aux cibles!');
        console.warn('Prestataires trouvés:', Array.from(allProviders.keys()));
        console.warn('Prestataires ciblés:', this.TARGET_PROVIDERS);
        
        // Tester chaque prestataire trouvé
        allProviders.forEach((count, providerUpper) => {
          const normalized = this.normalizeProviderName(providerUpper);
          const matches = this.TARGET_PROVIDERS.filter(target => {
            const normalizedTarget = this.normalizeProviderName(target);
            return normalized === normalizedTarget || 
                   normalized.includes(normalizedTarget) ||
                   normalizedTarget.includes(normalized) ||
                   (normalizedTarget.includes('AFRIC') && normalizedTarget.includes('SECURIUM') && normalized.includes('AFRIC') && normalized.includes('SECURIUM'));
          });
          if (matches.length === 0) {
            console.warn(`   ❌ "${providerUpper}" (normalisé: "${normalized}") ne correspond à aucun prestataire ciblé`);
          } else {
            console.warn(`   ✅ "${providerUpper}" devrait correspondre à: ${matches.join(', ')}`);
          }
        });
      }
    
    return filtered;
  }

  private extractProviderFromData(item: any): string | null {
    // Essayer différentes clés possibles pour le prestataire
    const possibleKeys = [
      'prestataire', 'Prestataire', 'PRESTATAIRE', 
      'prest', 'Prest', 'PREST',
      'fournisseur', 'Fournisseur', 'FOURNISSEUR',
      'provider', 'Provider', 'PROVIDER',
      'prestataire_enr', 'prestataire_ano',
      'PRESTATAIRE_ENR', 'PRESTATAIRE_ANO'
    ];
    
    for (const key of possibleKeys) {
      if (item[key]) {
        const value = item[key].toString().trim();
        if (value) {
          return value;
        }
      }
    }
    
    // Si aucune clé directe n'est trouvée, chercher dans toutes les clés
    for (const key of Object.keys(item)) {
      const lowerKey = key.toLowerCase();
      if ((lowerKey.includes('prest') || lowerKey.includes('fourn') || lowerKey.includes('provider')) && item[key]) {
        const value = item[key].toString().trim();
        if (value) {
          return value;
        }
      }
    }
    
    return null;
  }

  applyFilters(): void {
    const term = this.searchTerm.trim().toLowerCase();

    let filteredEnr = [...this.cachedEnrData];
    let filteredAno = [...this.cachedAnoData];

    // Filtrer par prestataire
    if (this.selectedProvider !== 'all') {
      filteredEnr = filteredEnr.filter(record => {
        const prestataire = this.extractProviderFromData(record);
        return prestataire && prestataire.toUpperCase() === this.selectedProvider.toUpperCase();
      });
      filteredAno = filteredAno.filter(record => {
        const prestataire = this.extractProviderFromData(record);
        return prestataire && prestataire.toUpperCase() === this.selectedProvider.toUpperCase();
      });
    }

    // Filtrer par terme de recherche
    if (term) {
      filteredEnr = filteredEnr.filter(record => {
        const values = Object.values(record);
        return values.some(value =>
          value?.toString().toLowerCase().includes(term)
        );
      });
      filteredAno = filteredAno.filter(record => {
        const values = Object.values(record);
        return values.some(value =>
          value?.toString().toLowerCase().includes(term)
        );
      });
    }

    this.filteredEnrData = filteredEnr;
    this.filteredAnoData = filteredAno;

    this.enrCurrentPage = 1;
    this.anoCurrentPage = 1;
    this.cdr.markForCheck();
  }

  // === MÉTHODES DE PERFORMANCE PAR PRESTATAIRE ===
  
  getProviderList(): string[] {
    const performanceByProvider = this.getPerformanceByProvider();
    return Array.from(performanceByProvider.keys()).sort();
  }

  getPerformanceForProvider(provider: string): any[] {
    const performanceByProvider = this.getPerformanceByProvider();
    return performanceByProvider.get(provider) || [];
  }

  getPerformanceByProvider(): Map<string, any[]> {
    if (!this.filteredEnrData || !this.filteredAnoData) {
      return new Map();
    }

    const dataByLoginAndProvider = new Map<string, { login: string, provider: string, enr: number, ano: number }>();

    // Compter les enregistrements ENR par login et prestataire
    this.filteredEnrData.forEach(record => {
      const login = this.extractLogin(record);
      const provider = this.extractProviderFromData(record);
      if (login && provider) {
        const key = `${provider.toUpperCase()}|${login}`;
        const existing = dataByLoginAndProvider.get(key);
        if (existing) {
          existing.enr++;
        } else {
          dataByLoginAndProvider.set(key, { login, provider: provider.toUpperCase(), enr: 1, ano: 0 });
        }
      }
    });

    // Compter les anomalies par login et prestataire
    this.filteredAnoData.forEach(record => {
      const login = this.extractLogin(record);
      const provider = this.extractProviderFromData(record);
      if (login && provider) {
        const key = `${provider.toUpperCase()}|${login}`;
        const existing = dataByLoginAndProvider.get(key);
        if (existing) {
          existing.ano++;
        } else {
          dataByLoginAndProvider.set(key, { login, provider: provider.toUpperCase(), enr: 0, ano: 1 });
        }
      }
    });

    // Grouper par prestataire
    const performanceByProvider = new Map<string, any[]>();

    dataByLoginAndProvider.forEach((data) => {
      const { login, provider, enr, ano } = data;
      const tauxAnomalies = enr > 0 ? (ano / enr) * 100 : 0;
      
      let performance = 'Excellent';
      if (tauxAnomalies > 2) {
        performance = 'À améliorer';
      } else if (tauxAnomalies > 0.5) {
        performance = 'Bon';
      }

      const loginPerf = {
        login: login,
        enregistrements: enr,
        anomalies: ano,
        tauxAnomalies: tauxAnomalies,
        performance: performance
      };

      if (!performanceByProvider.has(provider)) {
        performanceByProvider.set(provider, []);
      }
      performanceByProvider.get(provider)!.push(loginPerf);
    });

    // Trier les logins dans chaque prestataire par taux d'anomalies (ordre décroissant)
    performanceByProvider.forEach((logins, provider) => {
      logins.sort((a, b) => b.tauxAnomalies - a.tauxAnomalies);
    });

    return performanceByProvider;
  }

  private extractLogin(record: any): string | null {
    const possibleFields = [
      'LOGIN_ENR', 'login_enr', 'LOGIN_ANO', 'login_ano',
      'LOGIN', 'login', 'Login', 'LOGIN_AGENT', 'login_agent',
      'Agent', 'agent', 'USER', 'user', 'User', 'USERNAME', 'username'
    ];
    
    for (const field of possibleFields) {
      if (record[field]) {
        return record[field].toString();
      }
    }
    
    return null;
  }

  formatTaux(taux: number): string {
    return taux.toFixed(1).replace('.', ',') + '%';
  }

  // === MÉTHODES DE PAGINATION POUR ENR ===
  
  getPaginatedEnrData(): any[] {
    if (!this.filteredEnrData) return [];
    const start = (this.enrCurrentPage - 1) * this.enrItemsPerPage;
    const end = start + this.enrItemsPerPage;
    return this.filteredEnrData.slice(start, end);
  }

  getEnrTotalPages(): number {
    if (!this.filteredEnrData) return 0;
    return Math.max(1, Math.ceil(this.filteredEnrData.length / this.enrItemsPerPage));
  }

  getEnrStartIndex(): number {
    if (this.filteredEnrData.length === 0) return 0;
    const start = (this.enrCurrentPage - 1) * this.enrItemsPerPage;
    return Math.min(start, Math.max(this.filteredEnrData.length - 1, 0));
  }

  getEnrEndIndex(): number {
    if (!this.filteredEnrData) return 0;
    const end = this.enrCurrentPage * this.enrItemsPerPage;
    return Math.min(end, this.filteredEnrData.length);
  }

  getEnrPageNumbers(): number[] {
    const total = this.getEnrTotalPages();
    const pages: number[] = [];
    const start = Math.max(1, this.enrCurrentPage - 2);
    const end = Math.min(total, this.enrCurrentPage + 2);
    
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }

  onEnrPageChange(page: number): void {
    this.enrCurrentPage = page;
    this.cdr.markForCheck();
  }

  onEnrItemsPerPageChange(value: number): void {
    this.enrItemsPerPage = Number(value);
    this.enrCurrentPage = 1;
    this.cdr.markForCheck();
  }

  // === MÉTHODES DE PAGINATION POUR ANO ===
  
  getPaginatedAnoData(): any[] {
    if (!this.filteredAnoData) return [];
    const start = (this.anoCurrentPage - 1) * this.anoItemsPerPage;
    const end = start + this.anoItemsPerPage;
    return this.filteredAnoData.slice(start, end);
  }

  getAnoTotalPages(): number {
    if (!this.filteredAnoData) return 0;
    return Math.max(1, Math.ceil(this.filteredAnoData.length / this.anoItemsPerPage));
  }

  getAnoStartIndex(): number {
    if (this.filteredAnoData.length === 0) return 0;
    const start = (this.anoCurrentPage - 1) * this.anoItemsPerPage;
    return Math.min(start, Math.max(this.filteredAnoData.length - 1, 0));
  }

  getAnoEndIndex(): number {
    if (!this.filteredAnoData) return 0;
    const end = this.anoCurrentPage * this.anoItemsPerPage;
    return Math.min(end, this.filteredAnoData.length);
  }

  getAnoPageNumbers(): number[] {
    const total = this.getAnoTotalPages();
    const pages: number[] = [];
    const start = Math.max(1, this.anoCurrentPage - 2);
    const end = Math.min(total, this.anoCurrentPage + 2);
    
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }

  onAnoPageChange(page: number): void {
    this.anoCurrentPage = page;
    this.cdr.markForCheck();
  }

  onAnoItemsPerPageChange(value: number): void {
    this.anoItemsPerPage = Number(value);
    this.anoCurrentPage = 1;
    this.cdr.markForCheck();
  }

  // === MÉTHODES UTILITAIRES ===
  
  getEnrColumns(): string[] {
    if (this.filteredEnrData.length > 0) {
      return Object.keys(this.filteredEnrData[0]);
    }
    return [];
  }

  getAnoColumns(): string[] {
    if (this.filteredAnoData.length > 0) {
      return Object.keys(this.filteredAnoData[0]);
    }
    return [];
  }

  sortEnrData(column: string): void {
    if (this.enrSortColumn === column) {
      this.enrSortDirection = this.enrSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.enrSortColumn = column;
      this.enrSortDirection = 'asc';
    }

    this.filteredEnrData.sort((a, b) => {
      const aValue = a[column];
      const bValue = b[column];
      
      if (aValue < bValue) return this.enrSortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return this.enrSortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }

  sortAnoData(column: string): void {
    if (this.anoSortColumn === column) {
      this.anoSortDirection = this.anoSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.anoSortColumn = column;
      this.anoSortDirection = 'asc';
    }

    this.filteredAnoData.sort((a, b) => {
      const aValue = a[column];
      const bValue = b[column];
      
      if (aValue < bValue) return this.anoSortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return this.anoSortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }

  changeEnrPage(page: number): void {
    if (page >= 1 && page <= this.getEnrTotalPages()) {
      this.enrCurrentPage = page;
    }
  }

  changeAnoPage(page: number): void {
    if (page >= 1 && page <= this.getAnoTotalPages()) {
      this.anoCurrentPage = page;
    }
  }

  goBack(): void {
    this.router.navigate(['/upload-table']);
  }

  // Méthode pour obtenir le résumé des taux par prestataire
  getProviderSummary(): any[] {
    const performanceByProvider = this.getPerformanceByProvider();
    const providerList = this.getProviderList();
    
    return providerList.map(provider => {
      const logins = performanceByProvider.get(provider) || [];
      const totalEnr = logins.reduce((sum, login) => sum + login.enregistrements, 0);
      const totalAno = logins.reduce((sum, login) => sum + login.anomalies, 0);
      const tauxMoyen = totalEnr > 0 ? (totalAno / totalEnr) * 100 : 0;
      const nombreAgents = logins.length;
      
      return {
        provider,
        totalEnr,
        totalAno,
        tauxMoyen,
        nombreAgents,
        performance: this.getPerformanceStatus(tauxMoyen)
      };
    }).sort((a, b) => b.tauxMoyen - a.tauxMoyen); // Trier par taux décroissant
  }

  private getPerformanceStatus(taux: number): string {
    if (taux <= 0.5) return 'Excellent';
    if (taux <= 2) return 'Bon';
    if (taux <= 5) return 'À améliorer';
    return 'Critique';
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'Excellent': return '#d4edda'; // Vert clair
      case 'Bon': return '#fff3cd'; // Jaune clair
      case 'À améliorer': return '#f8d7da'; // Rouge clair
      case 'Critique': return '#f5c6cb'; // Rouge plus foncé
      default: return '#e2e3e5'; // Gris clair
    }
  }

  getStatusTextColor(status: string): string {
    switch (status) {
      case 'Excellent': return '#155724'; // Vert foncé
      case 'Bon': return '#856404'; // Jaune foncé
      case 'À améliorer': return '#721c24'; // Rouge foncé
      case 'Critique': return '#721c24'; // Rouge foncé
      default: return '#383d41'; // Gris foncé
    }
  }

  // Méthode de diagnostic pour voir les prestataires dans les données
  diagnoseProviders(): void {
    const uploadedData = this.dataSharingService.getUploadedData();
    
    if (!uploadedData) {
      alert('Aucune donnée trouvée dans DataSharingService');
      return;
    }

    const allProviders = new Map<string, number>();
    const allColumns = new Set<string>();
    const providerVariations = new Map<string, Set<string>>();
    
    [...uploadedData.enrData, ...uploadedData.anoData].forEach(item => {
      // Collecter toutes les colonnes
      Object.keys(item).forEach(key => allColumns.add(key));
      
      // Chercher le prestataire
      const provider = this.extractProviderFromData(item);
      if (provider) {
        const providerUpper = provider.toUpperCase();
        const count = allProviders.get(providerUpper) || 0;
        allProviders.set(providerUpper, count + 1);
        
        // Stocker la variation exacte
        if (!providerVariations.has(providerUpper)) {
          providerVariations.set(providerUpper, new Set());
        }
        providerVariations.get(providerUpper)!.add(provider);
      }
    });

    // Vérifier quels prestataires correspondent aux cibles
    const matchingInfo: string[] = [];
    allProviders.forEach((count, providerUpper) => {
      const normalized = this.normalizeProviderName(providerUpper);
      const matches = this.TARGET_PROVIDERS.filter(target => {
        const targetNormalized = this.normalizeProviderName(target);
        return normalized === targetNormalized || 
               normalized.includes(targetNormalized) || 
               targetNormalized.includes(normalized);
      });
      
      if (matches.length > 0) {
        matchingInfo.push(`✅ ${providerUpper} (${count} enr.) → Correspond à: ${matches.join(', ')}`);
      } else {
        matchingInfo.push(`❌ ${providerUpper} (${count} enr.) → Ne correspond à aucun prestataire ciblé`);
        // Afficher la normalisation pour debug
        matchingInfo.push(`   (normalisé: "${normalized}")`);
      }
    });

    const providerList = Array.from(allProviders.entries())
      .map(([name, count]) => {
        const variations = Array.from(providerVariations.get(name) || []);
        const variationsStr = variations.length > 1 ? ` (variations: ${variations.join(', ')})` : '';
        return `${name}: ${count} enregistrements${variationsStr}`;
      })
      .join('\n');

    const message = `DIAGNOSTIC DES PRESTATAIRES\n\n` +
      `═══════════════════════════════════════\n` +
      `PRESTATAIRES TROUVÉS DANS LES DONNÉES:\n` +
      `═══════════════════════════════════════\n${providerList || 'Aucun'}\n\n` +
      `CORRESPONDANCES:\n${matchingInfo.join('\n')}\n\n` +
      `PRESTATAIRES CIBLÉS: ${this.TARGET_PROVIDERS.join(', ')}\n\n` +
      `COLONNES DISPONIBLES:\n${Array.from(allColumns).join(', ')}\n\n` +
      `STATISTIQUES:\n` +
      `- Total ENR: ${uploadedData.enrData.length}\n` +
      `- Total ANO: ${uploadedData.anoData.length}\n` +
      `- Données filtrées ENR: ${this.cachedEnrData.length}\n` +
      `- Données filtrées ANO: ${this.cachedAnoData.length}\n\n` +
      `NOTE: Le filtrage ignore les espaces, tirets et la casse.`;

    console.log('🔍 DIAGNOSTIC COMPLET:', {
      providers: Array.from(allProviders.entries()),
      providerVariations: Array.from(providerVariations.entries()).map(([k, v]) => [k, Array.from(v)]),
      targetProviders: this.TARGET_PROVIDERS,
      columns: Array.from(allColumns),
      enrTotal: uploadedData.enrData.length,
      anoTotal: uploadedData.anoData.length,
      enrFiltered: this.cachedEnrData.length,
      anoFiltered: this.cachedAnoData.length,
      matchingInfo
    });

    alert(message);
  }
}

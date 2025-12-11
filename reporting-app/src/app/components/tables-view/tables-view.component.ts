import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DataSharingService } from '../../services/data-sharing.service';
import { DatabaseService } from '../../services/database.service';
import { BackendApiService } from '../../services/backend-api.service';
import { NotificationService } from '../../shared/services/notifications';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-tables-view',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tables-view.component.html',
  styleUrl: './tables-view.component.css'
})
export class TablesViewComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  // Données
  cachedEnrData: any[] = [];
  cachedAnoData: any[] = [];
  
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
  drOptions: string[] = [];
  agencyOptions: string[] = [];
  providerOptions: string[] = [];
  agentOptions: string[] = [];
  selectedDr = 'all';
  selectedAgency = 'all';
  selectedProvider = 'all';
  selectedAgent = 'all';
  
  // Filtres par colonne pour ENR et ANO
  enrColumnFilters: Map<string, string> = new Map();
  anoColumnFilters: Map<string, string> = new Map();
  
  // Pagination pour chaque DR (Map<DR, {currentPage: number, itemsPerPage: number}>)
  drPagination: Map<string, {currentPage: number, itemsPerPage: number}> = new Map();
  defaultDrItemsPerPage = 10; // Nombre d'éléments par page par défaut pour les DR
  
  // Données filtrées
  filteredEnrData: any[] = [];
  filteredAnoData: any[] = [];
  
  // État de chargement
  isLoading = false;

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

  async loadData(): Promise<void> {
    this.isLoading = true;
    
    // 1. Essayer de charger depuis le service de partage de données (session courante)
    const uploadedData = this.dataSharingService.getUploadedData();
    
    if (uploadedData && uploadedData.enrData && uploadedData.anoData) {
      this.cachedEnrData = uploadedData.enrData;
      this.cachedAnoData = uploadedData.anoData;
      this.populateFilterOptions();
      this.applyFilters();
      this.diagnoseDataStructure();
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
        this.cachedEnrData = enrResponse.data;
        this.cachedAnoData = anoResponse.data;
        this.populateFilterOptions();
        this.applyFilters();
        this.diagnoseDataStructure();
        
        this.notificationService.showNotification(
          'top', 'right', 'success', 'Données chargées (Backend)', 
          `${enrResponse.data.length} ENR + ${anoResponse.data.length} ANO chargés depuis le backend`
        );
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
        this.cachedEnrData = enrData;
        this.cachedAnoData = anoData;
        this.populateFilterOptions();
        this.applyFilters();
        this.diagnoseDataStructure();
        
        this.notificationService.showNotification(
          'top', 'right', 'success', 'Données chargées (Local)', 
          `${enrData.length} ENR + ${anoData.length} ANO chargés depuis la base locale`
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

  // Méthode de diagnostic pour voir la structure des données
  diagnoseDataStructure(): void {
    console.log('=== DIAGNOSTIC STRUCTURE DES DONNÉES ===');
    
    if (this.cachedEnrData.length > 0) {
      console.log('📊 ENR Data Structure:');
      console.log('- Nombre d\'enregistrements:', this.cachedEnrData.length);
      console.log('- Colonnes disponibles:', Object.keys(this.cachedEnrData[0]));
      console.log('- Premier enregistrement:', this.cachedEnrData[0]);
      
      // Vérifier les colonnes DRV possibles
      const enrColumns = Object.keys(this.cachedEnrData[0]);
      const drvColumns = enrColumns.filter(col => 
        col.toLowerCase().includes('drv') || 
        col.toLowerCase().includes('dr') || 
        col.toLowerCase().includes('direction')
      );
      console.log('- Colonnes DRV détectées:', drvColumns);
      
      // Vérifier les colonnes Login possibles
      const loginColumns = enrColumns.filter(col => 
        col.toLowerCase().includes('login') || 
        col.toLowerCase().includes('agent') || 
        col.toLowerCase().includes('user')
      );
      console.log('- Colonnes Login détectées:', loginColumns);
      
      // Vérifier les colonnes Prestataire possibles
      const providerColumns = enrColumns.filter(col => 
        col.toLowerCase().includes('prest') || 
        col.toLowerCase().includes('fourn') || 
        col.toLowerCase().includes('provider')
      );
      console.log('- Colonnes Prestataire détectées:', providerColumns);
      
      // Afficher les prestataires uniques trouvés
      const providers = new Set<string>();
      this.cachedEnrData.forEach(item => {
        const provider = this.extractProvider(item);
        if (provider) {
          providers.add(provider);
        }
      });
      console.log('- Prestataires trouvés dans ENR:', Array.from(providers).sort());
    }
    
    if (this.cachedAnoData.length > 0) {
      console.log('📊 ANO Data Structure:');
      console.log('- Nombre d\'enregistrements:', this.cachedAnoData.length);
      console.log('- Colonnes disponibles:', Object.keys(this.cachedAnoData[0]));
      console.log('- Premier enregistrement:', this.cachedAnoData[0]);
      
      // Vérifier les colonnes DRV possibles
      const anoColumns = Object.keys(this.cachedAnoData[0]);
      const drvColumns = anoColumns.filter(col => 
        col.toLowerCase().includes('drv') || 
        col.toLowerCase().includes('dr') || 
        col.toLowerCase().includes('direction')
      );
      console.log('- Colonnes DRV détectées:', drvColumns);
      
      // Vérifier les colonnes Login possibles
      const loginColumns = anoColumns.filter(col => 
        col.toLowerCase().includes('login') || 
        col.toLowerCase().includes('agent') || 
        col.toLowerCase().includes('user')
      );
      console.log('- Colonnes Login détectées:', loginColumns);
      
      // Vérifier les colonnes Prestataire possibles
      const providerColumns = anoColumns.filter(col => 
        col.toLowerCase().includes('prest') || 
        col.toLowerCase().includes('fourn') || 
        col.toLowerCase().includes('provider')
      );
      console.log('- Colonnes Prestataire détectées:', providerColumns);
      
      // Afficher les prestataires uniques trouvés
      const providers = new Set<string>();
      this.cachedAnoData.forEach(item => {
        const provider = this.extractProvider(item);
        if (provider) {
          providers.add(provider);
        }
      });
      console.log('- Prestataires trouvés dans ANO:', Array.from(providers).sort());
    }
    
    // Tester le calcul des performances
    const drvList = this.getDrvList();
    console.log('🎯 DRV trouvés:', drvList);
    
    if (drvList.length > 0) {
      drvList.forEach(drv => {
        const performances = this.getPerformanceForDrv(drv);
        console.log(`📈 ${drv}: ${performances.length} logins`);
      });
    }
  }

  // === MÉTHODES DE PERFORMANCE PAR DRV ===
  
  getDrvList(): string[] {
    const performanceByDrv = this.getPerformanceByDrv();
    return Array.from(performanceByDrv.keys()).sort();
  }

  getPerformanceForDrv(drv: string): any[] {
    const performanceByDrv = this.getPerformanceByDrv();
    return performanceByDrv.get(drv) || [];
  }
  
  // Obtenir les données paginées pour un DR spécifique
  getPaginatedPerformanceForDrv(drv: string): any[] {
    const allData = this.getPerformanceForDrv(drv);
    const pagination = this.drPagination.get(drv) || { currentPage: 1, itemsPerPage: this.defaultDrItemsPerPage };
    const start = (pagination.currentPage - 1) * pagination.itemsPerPage;
    const end = start + pagination.itemsPerPage;
    return allData.slice(start, end);
  }
  
  // Obtenir le nombre total de pages pour un DR
  getDrTotalPages(drv: string): number {
    const allData = this.getPerformanceForDrv(drv);
    const pagination = this.drPagination.get(drv) || { currentPage: 1, itemsPerPage: this.defaultDrItemsPerPage };
    return Math.max(1, Math.ceil(allData.length / pagination.itemsPerPage));
  }
  
  // Obtenir la page courante pour un DR
  getDrCurrentPage(drv: string): number {
    const pagination = this.drPagination.get(drv) || { currentPage: 1, itemsPerPage: this.defaultDrItemsPerPage };
    return pagination.currentPage;
  }
  
  // Obtenir itemsPerPage pour un DR
  getDrItemsPerPage(drv: string): number {
    const pagination = this.drPagination.get(drv) || { currentPage: 1, itemsPerPage: this.defaultDrItemsPerPage };
    return pagination.itemsPerPage;
  }
  
  // Changer la page pour un DR spécifique
  changeDrPage(drv: string, page: number): void {
    const totalPages = this.getDrTotalPages(drv);
    if (page >= 1 && page <= totalPages) {
      const pagination = this.drPagination.get(drv) || { currentPage: 1, itemsPerPage: this.defaultDrItemsPerPage };
      pagination.currentPage = page;
      this.drPagination.set(drv, pagination);
      this.cdr.markForCheck();
    }
  }
  
  // Changer itemsPerPage pour un DR spécifique
  changeDrItemsPerPage(drv: string, itemsPerPage: number): void {
    const pagination = this.drPagination.get(drv) || { currentPage: 1, itemsPerPage: this.defaultDrItemsPerPage };
    pagination.itemsPerPage = Number(itemsPerPage);
    pagination.currentPage = 1; // Réinitialiser à la première page
    this.drPagination.set(drv, pagination);
    this.cdr.markForCheck();
  }
  
  // Obtenir les numéros de page pour un DR
  getDrPageNumbers(drv: string): number[] {
    const total = this.getDrTotalPages(drv);
    const current = this.getDrCurrentPage(drv);
    const pages: number[] = [];
    
    if (total <= 7) {
      // Afficher toutes les pages si 7 ou moins
      for (let i = 1; i <= total; i++) {
        pages.push(i);
      }
    } else {
      // Afficher avec ellipsis
      pages.push(1);
      
      if (current <= 4) {
        // Près du début
        for (let i = 2; i <= 5; i++) {
          pages.push(i);
        }
        pages.push(-1); // Ellipsis
        pages.push(total);
      } else if (current >= total - 3) {
        // Près de la fin
        pages.push(-1); // Ellipsis
        for (let i = total - 4; i <= total; i++) {
          pages.push(i);
        }
      } else {
        // Au milieu
        pages.push(-1); // Ellipsis
        for (let i = current - 1; i <= current + 1; i++) {
          pages.push(i);
        }
        pages.push(-1); // Ellipsis
        pages.push(total);
      }
    }
    
    return pages;
  }
  
  // Obtenir l'index de début pour un DR
  getDrStartIndex(drv: string): number {
    const allData = this.getPerformanceForDrv(drv);
    if (allData.length === 0) return 0;
    const pagination = this.drPagination.get(drv) || { currentPage: 1, itemsPerPage: this.defaultDrItemsPerPage };
    const start = (pagination.currentPage - 1) * pagination.itemsPerPage;
    return Math.min(start, Math.max(allData.length - 1, 0));
  }
  
  // Obtenir l'index de fin pour un DR
  getDrEndIndex(drv: string): number {
    const allData = this.getPerformanceForDrv(drv);
    if (!allData) return 0;
    const pagination = this.drPagination.get(drv) || { currentPage: 1, itemsPerPage: this.defaultDrItemsPerPage };
    const end = pagination.currentPage * pagination.itemsPerPage;
    return Math.min(end, allData.length);
  }

  getPerformanceByDrv(): Map<string, any[]> {
    if (!this.filteredEnrData || !this.filteredAnoData) {
      return new Map();
    }

    const dataByLoginAndDrv = new Map<string, { login: string, drv: string, enr: number, ano: number }>();

    // Compter les enregistrements ENR par login et DRV
    this.filteredEnrData.forEach(record => {
      const login = this.extractLoginFromEnr(record);
      const drv = this.extractDrv(record);
      if (login && drv) {
        const key = `${drv}|${login}`;
        const existing = dataByLoginAndDrv.get(key);
        if (existing) {
          existing.enr++;
        } else {
          dataByLoginAndDrv.set(key, { login, drv, enr: 1, ano: 0 });
        }
      }
    });

    // Compter les anomalies par login et DRV
    this.filteredAnoData.forEach(record => {
      const login = this.extractLoginFromAno(record);
      const drv = this.extractDrv(record);
      if (login && drv) {
        const key = `${drv}|${login}`;
        const existing = dataByLoginAndDrv.get(key);
        if (existing) {
          existing.ano++;
        } else {
          dataByLoginAndDrv.set(key, { login, drv, enr: 0, ano: 1 });
        }
      }
    });

    // Grouper par DRV
    const performanceByDrv = new Map<string, any[]>();

    dataByLoginAndDrv.forEach((data) => {
      const { login, drv, enr, ano } = data;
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

      if (!performanceByDrv.has(drv)) {
        performanceByDrv.set(drv, []);
      }
      performanceByDrv.get(drv)!.push(loginPerf);
    });

    // Trier les logins dans chaque DRV par taux d'anomalies (ordre décroissant)
    performanceByDrv.forEach((logins, drv) => {
      logins.sort((a, b) => b.tauxAnomalies - a.tauxAnomalies);
    });

    return performanceByDrv;
  }

  private extractDrv(record: any): string | null {
    // Essayer différentes variantes de noms de colonnes DRV
    const possibleFields = [
      'DRV', 'drv', 'DR', 'dr', 'DIRECTION', 'direction',
      'DRV_ENR', 'drv_enr', 'DR_ENR', 'dr_enr',
      'DRV_ANO', 'drv_ano', 'DR_ANO', 'dr_ano',
      'Direction Régionale', 'direction regionale'
    ];
    
    for (const field of possibleFields) {
      if (record[field]) {
        return record[field].toString();
      }
    }
    
    // Si aucune colonne DRV n'est trouvée, essayer de l'extraire du login
    const login = this.extractLoginFromAny(record);
    if (login) {
      // Essayer de déterminer le DRV à partir du préfixe du login
      if (login.includes('ext_')) {
        // Pour les logins externes, essayer de mapper par agence ou autre logique
        return this.mapLoginToDRV(login);
      }
    }
    
    return 'DRV_INCONNUE';
  }

  private extractLoginFromEnr(record: any): string | null {
    const possibleFields = [
      'LOGIN_ENR', 'login_enr', 'LOGIN', 'login', 'Login', 
      'LOGIN_AGENT', 'login_agent', 'Agent', 'agent',
      'USER', 'user', 'User', 'USERNAME', 'username'
    ];
    
    for (const field of possibleFields) {
      if (record[field]) {
        return record[field].toString();
      }
    }
    
    return null;
  }

  private extractLoginFromAno(record: any): string | null {
    const possibleFields = [
      'LOGIN_ANO', 'login_ano', 'LOGIN', 'login', 'Login',
      'LOGIN_AGENT', 'login_agent', 'Agent', 'agent',
      'USER', 'user', 'User', 'USERNAME', 'username'
    ];
    
    for (const field of possibleFields) {
      if (record[field]) {
        return record[field].toString();
      }
    }
    
    return null;
  }

  private extractLoginFromAny(record: any): string | null {
    // Méthode générique pour extraire un login de n'importe quel record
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

  private mapLoginToDRV(login: string): string {
    // Logique de mapping basée sur les patterns de login
    // À adapter selon vos données réelles
    if (login.includes('biagui') || login.includes('diawara') || login.includes('diop') || 
        login.includes('drame') || login.includes('mansaly') || login.includes('ndecky')) {
      return 'DR1';
    }
    if (login.includes('diagne') || login.includes('gueye') || login.includes('ndiaye') ||
        login.includes('beye') || login.includes('dia') || login.includes('mbow')) {
      return 'DR2';
    }
    if (login.includes('pouye') || login.includes('sane') || login.includes('dieng') ||
        login.includes('thioune')) {
      return 'DRC';
    }
    // Ajouter d'autres mappings selon vos données
    
    return 'DRV_AUTRE';
  }

  private extractAgency(record: any): string | null {
    const possibleFields = [
      'AGENCE', 'agence', 'Agence',
      'AGENCE_ENR', 'agence_enr', 'AGENCE_ANO', 'agence_ano',
      'AGENCE_CLIENT', 'agence_client',
      'agence_cc', 'AGENCE_CC', 'Agence_CC',
      'AGENCE_CC', 'agence_cc', 'Agence_CC'
    ];

    // Chercher dans les champs exacts
    for (const field of possibleFields) {
      if (record[field] !== undefined && record[field] !== null && record[field] !== '') {
        return record[field].toString().trim();
      }
    }

    // Si pas trouvé, chercher dans toutes les clés qui contiennent "agence"
    for (const key of Object.keys(record)) {
      const lowerKey = key.toLowerCase();
      if (lowerKey.includes('agence') && record[key] !== undefined && record[key] !== null && record[key] !== '') {
        return record[key].toString().trim();
      }
    }

    return null;
  }

  private extractProvider(record: any): string | null {
    const possibleFields = [
      'prestataire', 'Prestataire', 'PRESTATAIRE',
      'prest', 'Prest', 'PREST',
      'fournisseur', 'Fournisseur', 'FOURNISSEUR',
      'provider', 'Provider', 'PROVIDER',
      'prestataire_enr', 'prestataire_ano',
      'PRESTATAIRE_ENR', 'PRESTATAIRE_ANO',
      'presta', 'Presta', 'PRESTA'
    ];
    
    for (const field of possibleFields) {
      if (record[field] !== undefined && record[field] !== null && record[field] !== '') {
        return record[field].toString().trim();
      }
    }
    
    // Si aucune clé directe n'est trouvée, chercher dans toutes les clés
    for (const key of Object.keys(record)) {
      const lowerKey = key.toLowerCase();
      if ((lowerKey.includes('prest') || lowerKey.includes('fourn') || lowerKey.includes('provider')) && record[key]) {
        return record[key].toString().trim();
      }
    }
    
    return null;
  }

  private populateFilterOptions(): void {
    const drSet = new Set<string>();
    const agencySet = new Set<string>();
    const providerSet = new Set<string>();
    const agentSet = new Set<string>();
    
    // Map pour stocker les agences par prestataire
    const agenciesByProvider = new Map<string, Set<string>>();
    const providersByAgency = new Map<string, Set<string>>();

    const unionData = [...this.cachedEnrData, ...this.cachedAnoData];

    unionData.forEach(record => {
      const drv = this.extractDrv(record);
      if (drv && drv !== 'DRV_INCONNUE') {
        drSet.add(drv);
      }

      const agency = this.extractAgency(record);
      const provider = this.extractProvider(record);
      const agent = this.extractLoginFromAny(record);
      
      if (agent) {
        agentSet.add(agent);
      }
      
      if (agency) {
        agencySet.add(agency);
        
        // Associer l'agence au prestataire
        if (provider) {
          if (!agenciesByProvider.has(provider)) {
            agenciesByProvider.set(provider, new Set());
          }
          agenciesByProvider.get(provider)!.add(agency);
        }
      }

      if (provider) {
        providerSet.add(provider);
        
        // Associer le prestataire à l'agence
        if (agency) {
          if (!providersByAgency.has(agency)) {
            providersByAgency.set(agency, new Set());
          }
          providersByAgency.get(agency)!.add(provider);
        }
      }
    });

    this.drOptions = Array.from(drSet).sort((a, b) => a.localeCompare(b));
    this.providerOptions = Array.from(providerSet).sort((a, b) => a.localeCompare(b));
    this.agentOptions = Array.from(agentSet).sort((a, b) => a.localeCompare(b));
    
    // Mettre à jour les options d'agence en fonction du prestataire sélectionné
    this.updateAgencyOptions(agenciesByProvider);
    
    // Initialiser la pagination pour chaque DR
    this.drOptions.forEach(dr => {
      if (!this.drPagination.has(dr)) {
        this.drPagination.set(dr, { currentPage: 1, itemsPerPage: this.defaultDrItemsPerPage });
      }
    });

    if (this.selectedDr !== 'all' && !drSet.has(this.selectedDr)) {
      this.selectedDr = 'all';
    }
    if (this.selectedProvider !== 'all' && !providerSet.has(this.selectedProvider)) {
      this.selectedProvider = 'all';
    }
    if (this.selectedAgent !== 'all' && !agentSet.has(this.selectedAgent)) {
      this.selectedAgent = 'all';
    }
    // Vérifier l'agence après mise à jour des options
    if (this.selectedAgency !== 'all' && !this.agencyOptions.includes(this.selectedAgency)) {
      this.selectedAgency = 'all';
    }
  }
  
  private updateAgencyOptions(agenciesByProvider: Map<string, Set<string>>): void {
    if (this.selectedProvider === 'all') {
      // Si aucun prestataire sélectionné, afficher toutes les agences
      const allAgencies = new Set<string>();
      [...this.cachedEnrData, ...this.cachedAnoData].forEach(record => {
        const agency = this.extractAgency(record);
        if (agency) {
          allAgencies.add(agency);
        }
      });
      this.agencyOptions = Array.from(allAgencies).sort((a, b) => a.localeCompare(b));
    } else {
      // Si un prestataire est sélectionné, afficher uniquement les agences de ce prestataire
      const providerAgencies = agenciesByProvider.get(this.selectedProvider);
      if (providerAgencies && providerAgencies.size > 0) {
        this.agencyOptions = Array.from(providerAgencies).sort((a, b) => a.localeCompare(b));
      } else {
        this.agencyOptions = [];
      }
    }
  }

  applyFilters(): void {
    const term = this.searchTerm.trim().toLowerCase();
    
    // Mettre à jour les options d'agence en fonction du prestataire sélectionné
    this.updateAgencyOptionsFromData();

    // Filtrer les données ENR
    this.filteredEnrData = this.cachedEnrData.filter(record => {
      const matches = this.matchesFilters(record, term) && this.matchesColumnFilters(record, this.enrColumnFilters);
      return matches;
    });
    
    // Filtrer les données ANO
    this.filteredAnoData = this.cachedAnoData.filter(record => {
      const matches = this.matchesFilters(record, term) && this.matchesColumnFilters(record, this.anoColumnFilters);
      return matches;
    });

    // Log détaillé pour déboguer
    if (this.selectedProvider !== 'all' && this.selectedAgency !== 'all') {
      // Afficher des exemples d'enregistrements qui ne matchent pas
      const sampleEnr = this.cachedEnrData.find(record => {
        const provider = this.extractProvider(record);
        return provider && provider.trim().toLowerCase() === this.selectedProvider.trim().toLowerCase();
      });
      
      if (sampleEnr) {
        const agency = this.extractAgency(sampleEnr);
        console.log('🔍 Exemple ENR avec prestataire ITR:', {
          colonnes: Object.keys(sampleEnr),
          agenceExtraite: agency,
          agenceRecherchee: this.selectedAgency,
          match: agency && agency.trim().toLowerCase() === this.selectedAgency.trim().toLowerCase(),
          enregistrement: sampleEnr
        });
      }
    }

    console.log('🔍 Filtres appliqués:', {
      prestataire: this.selectedProvider,
      agence: this.selectedAgency,
      dr: this.selectedDr,
      agent: this.selectedAgent,
      enrFiltered: this.filteredEnrData.length,
      anoFiltered: this.filteredAnoData.length
    });

    this.enrCurrentPage = 1;
    this.anoCurrentPage = 1;
    this.cdr.markForCheck();
  }
  
  /**
   * Vérifie si un enregistrement correspond aux filtres de colonnes
   */
  private matchesColumnFilters(record: any, columnFilters: Map<string, string>): boolean {
    for (const [column, filterValue] of columnFilters.entries()) {
      if (filterValue && filterValue.trim() !== '') {
        const recordValue = record[column];
        if (recordValue === undefined || recordValue === null) {
          return false;
        }
        const recordValueStr = recordValue.toString().toLowerCase();
        const filterValueLower = filterValue.trim().toLowerCase();
        if (!recordValueStr.includes(filterValueLower)) {
          return false;
        }
      }
    }
    return true;
  }
  
  /**
   * Met à jour le filtre d'une colonne ENR
   */
  onEnrColumnFilterChange(column: string, value: string): void {
    if (value && value.trim() !== '') {
      this.enrColumnFilters.set(column, value);
    } else {
      this.enrColumnFilters.delete(column);
    }
    this.applyFilters();
  }
  
  /**
   * Met à jour le filtre d'une colonne ANO
   */
  onAnoColumnFilterChange(column: string, value: string): void {
    if (value && value.trim() !== '') {
      this.anoColumnFilters.set(column, value);
    } else {
      this.anoColumnFilters.delete(column);
    }
    this.applyFilters();
  }
  
  /**
   * Obtient la valeur du filtre pour une colonne ENR
   */
  getEnrColumnFilter(column: string): string {
    return this.enrColumnFilters.get(column) || '';
  }
  
  /**
   * Obtient la valeur du filtre pour une colonne ANO
   */
  getAnoColumnFilter(column: string): string {
    return this.anoColumnFilters.get(column) || '';
  }
  
  /**
   * Efface tous les filtres de colonnes
   */
  clearColumnFilters(): void {
    this.enrColumnFilters.clear();
    this.anoColumnFilters.clear();
    this.applyFilters();
  }
  
  private updateAgencyOptionsFromData(): void {
    if (this.selectedProvider === 'all') {
      // Si aucun prestataire sélectionné, afficher toutes les agences
      const allAgencies = new Set<string>();
      [...this.cachedEnrData, ...this.cachedAnoData].forEach(record => {
        const agency = this.extractAgency(record);
        if (agency) {
          allAgencies.add(agency.trim());
        }
      });
      this.agencyOptions = Array.from(allAgencies).sort((a, b) => a.localeCompare(b));
    } else {
      // Si un prestataire est sélectionné, afficher uniquement les agences de ce prestataire
      const providerAgencies = new Set<string>();
      const providerLower = this.selectedProvider.trim().toLowerCase();
      
      [...this.cachedEnrData, ...this.cachedAnoData].forEach(record => {
        const provider = this.extractProvider(record);
        const agency = this.extractAgency(record);
        if (provider && provider.trim().toLowerCase() === providerLower && agency) {
          providerAgencies.add(agency.trim());
        }
      });
      
      this.agencyOptions = Array.from(providerAgencies).sort((a, b) => a.localeCompare(b));
      
      // Log pour déboguer
      if (this.selectedAgency !== 'all') {
        console.log('🔍 Options d\'agence pour prestataire', this.selectedProvider, ':', this.agencyOptions);
        console.log('🔍 Agence sélectionnée:', this.selectedAgency);
        console.log('🔍 Agence dans les options?', this.agencyOptions.includes(this.selectedAgency));
      }
      
      // Réinitialiser la sélection d'agence si elle n'est plus disponible
      if (this.selectedAgency !== 'all' && !this.agencyOptions.includes(this.selectedAgency)) {
        console.warn('⚠️ Agence sélectionnée non disponible, réinitialisation à "all"');
        this.selectedAgency = 'all';
      }
    }
  }
  
  onProviderChange(): void {
    // Mettre à jour les options d'agence quand le prestataire change
    this.updateAgencyOptionsFromData();
    this.applyFilters();
  }
  
  // Méthode pour effacer tous les filtres
  clearFilters(): void {
    this.selectedDr = 'all';
    this.selectedProvider = 'all';
    this.selectedAgency = 'all';
    this.selectedAgent = 'all';
    this.searchTerm = '';
    this.clearColumnFilters();
  }
  
  // Méthode pour vérifier si des filtres sont actifs
  hasActiveFilters(): boolean {
    return this.selectedDr !== 'all' ||
           this.selectedProvider !== 'all' ||
           this.selectedAgency !== 'all' ||
           this.selectedAgent !== 'all' ||
           !!(this.searchTerm && this.searchTerm.trim().length > 0);
  }

  private matchesFilters(record: any, term: string): boolean {
    // Vérifier le filtre DR
    if (this.selectedDr !== 'all') {
      const drv = (this.extractDrv(record) || '').trim().toLowerCase();
      if (drv !== this.selectedDr.trim().toLowerCase()) {
        return false;
      }
    }

    // Vérifier le filtre Prestataire (avant agence pour optimiser)
    if (this.selectedProvider !== 'all') {
      const provider = this.extractProvider(record);
      if (!provider || provider.trim().toLowerCase() !== this.selectedProvider.trim().toLowerCase()) {
        return false;
      }
    }

    // Vérifier le filtre Agence (après prestataire car dépendant)
    if (this.selectedAgency !== 'all') {
      const agency = this.extractAgency(record);
      if (!agency) {
        return false;
      }
      // Normaliser les deux valeurs pour la comparaison (trim, lowercase, supprimer accents si possible)
      const agencyNormalized = agency.trim().toLowerCase().replace(/\s+/g, ' ');
      const selectedAgencyNormalized = this.selectedAgency.trim().toLowerCase().replace(/\s+/g, ' ');
      if (agencyNormalized !== selectedAgencyNormalized) {
        return false;
      }
    }

    // Vérifier le filtre Agent
    if (this.selectedAgent !== 'all') {
      const agent = this.extractLoginFromAny(record);
      if (!agent || agent.trim().toLowerCase() !== this.selectedAgent.trim().toLowerCase()) {
        return false;
      }
    }

    // Vérifier le terme de recherche global
    if (term) {
      const values = Object.values(record);
      const containsTerm = values.some(value =>
        value?.toString().toLowerCase().includes(term)
      );
      if (!containsTerm) {
        return false;
      }
    }

    return true;
  }

  formatTaux(taux: number): string {
    return taux.toFixed(1).replace('.', ',') + '%';
  }

  // Couleur cohérente pour les taux (badges/backgrounds) - palette variée pour graphiques
  getTauxColor(taux: number): string {
    if (taux <= 0.5) {
      return '#d4edda'; // Vert clair - excellent
    } else if (taux <= 1) {
      return '#dcedc8'; // Vert très clair
    } else if (taux <= 1.5) {
      return '#f0f4c3'; // Vert jaunâtre clair
    } else if (taux <= 2) {
      return '#fff9c4'; // Jaune clair
    } else if (taux <= 2.5) {
      return '#fff3cd'; // Ambre clair
    } else if (taux <= 3) {
      return '#ffe0b2'; // Orange clair
    } else if (taux <= 4) {
      return '#ffccbc'; // Orange rose clair
    } else if (taux <= 5) {
      return '#f8bbd0'; // Rose clair
    } else if (taux <= 7) {
      return '#e1bee7'; // Violet clair
    } else {
      return '#d1c4e9'; // Violet très clair - élevé
    }
  }
  
  // Couleur pour les statuts (badges) - Orange, Vert, Noir
  getStatusColor(status: string): string {
    switch(status) {
      case 'Excellent':
        return '#4caf50'; // Vert
      case 'Bon':
        return '#ff9800'; // Orange
      case 'À améliorer':
        return '#ff9800'; // Orange (plus foncé)
      case 'Critique':
        return '#000000'; // Noir
      default:
        return '#6c757d'; // Gris
    }
  }
  
  // Couleur du texte pour les statuts
  getStatusTextColor(status: string): string {
    switch(status) {
      case 'Excellent':
      case 'Bon':
      case 'À améliorer':
        return '#ffffff'; // Blanc pour orange et vert
      case 'Critique':
        return '#ffffff'; // Blanc pour noir
      default:
        return '#ffffff'; // Blanc par défaut
    }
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
    
    if (total <= 7) {
      // Si moins de 7 pages, afficher toutes
      for (let i = 1; i <= total; i++) {
        pages.push(i);
      }
    } else {
      // Afficher toujours la première page
      pages.push(1);
      
      // Calculer la plage autour de la page courante
      let start = Math.max(2, this.enrCurrentPage - 1);
      let end = Math.min(total - 1, this.enrCurrentPage + 1);
      
      // Ajuster si on est proche du début
      if (this.enrCurrentPage <= 3) {
        start = 2;
        end = 4;
      }
      
      // Ajuster si on est proche de la fin
      if (this.enrCurrentPage >= total - 2) {
        start = total - 3;
        end = total - 1;
      }
      
      // Ajouter des ellipses si nécessaire
      if (start > 2) {
        pages.push(-1); // -1 représente les ellipses
      }
      
      // Ajouter les pages de la plage
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      
      // Ajouter des ellipses si nécessaire
      if (end < total - 1) {
        pages.push(-1); // -1 représente les ellipses
      }
      
      // Afficher toujours la dernière page
      pages.push(total);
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
    
    if (total <= 7) {
      // Si moins de 7 pages, afficher toutes
      for (let i = 1; i <= total; i++) {
        pages.push(i);
      }
    } else {
      // Afficher toujours la première page
      pages.push(1);
      
      // Calculer la plage autour de la page courante
      let start = Math.max(2, this.anoCurrentPage - 1);
      let end = Math.min(total - 1, this.anoCurrentPage + 1);
      
      // Ajuster si on est proche du début
      if (this.anoCurrentPage <= 3) {
        start = 2;
        end = 4;
      }
      
      // Ajuster si on est proche de la fin
      if (this.anoCurrentPage >= total - 2) {
        start = total - 3;
        end = total - 1;
      }
      
      // Ajouter des ellipses si nécessaire
      if (start > 2) {
        pages.push(-1); // -1 représente les ellipses
      }
      
      // Ajouter les pages de la plage
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      
      // Ajouter des ellipses si nécessaire
      if (end < total - 1) {
        pages.push(-1); // -1 représente les ellipses
      }
      
      // Afficher toujours la dernière page
      pages.push(total);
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
  
  getTableColumns(): string[] {
    if (this.filteredEnrData.length > 0) {
      return Object.keys(this.filteredEnrData[0]);
    } else if (this.filteredAnoData.length > 0) {
      return Object.keys(this.filteredAnoData[0]);
    }
    return [];
  }

  goBack(): void {
    this.router.navigate(['/upload-table']);
  }

  // Méthode pour obtenir le résumé des taux par DR
  getDrSummary(): any[] {
    const performanceByDrv = this.getPerformanceByDrv();
    const drList = this.getDrvList();
    
    return drList.map(drv => {
      const logins = performanceByDrv.get(drv) || [];
      const totalEnr = logins.reduce((sum, login) => sum + login.enregistrements, 0);
      const totalAno = logins.reduce((sum, login) => sum + login.anomalies, 0);
      const tauxMoyen = totalEnr > 0 ? (totalAno / totalEnr) * 100 : 0;
      const nombreAgents = logins.length;
      
      return {
        drv,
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


  // ===== MÉTHODES POUR LA RECHERCHE ET LE TRI =====

  // Colonnes ENR
  getEnrColumns(): string[] {
    if (this.filteredEnrData.length === 0) return [];
    return Object.keys(this.filteredEnrData[0]);
  }

  // Colonnes ANO
  getAnoColumns(): string[] {
    if (this.filteredAnoData.length === 0) return [];
    return Object.keys(this.filteredAnoData[0]);
  }

  // Tri ENR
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

  // Tri ANO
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

  // Changer page ENR
  changeEnrPage(page: number): void {
    if (page >= 1 && page <= this.getEnrTotalPages()) {
      this.enrCurrentPage = page;
    }
  }

  // Changer page ANO
  changeAnoPage(page: number): void {
    if (page >= 1 && page <= this.getAnoTotalPages()) {
      this.anoCurrentPage = page;
    }
  }

  // Données filtrées ENR
  getFilteredEnrData(): any[] {
    return this.filteredEnrData;
  }

  // Données filtrées ANO
  getFilteredAnoData(): any[] {
    return this.filteredAnoData;
  }

  // Vérifier si une colonne est une colonne de date
  isDateColumn(column: string): boolean {
    const lowerColumn = column.toLowerCase();
    return lowerColumn.includes('date') || lowerColumn === 'date';
  }

  // Formater une valeur de date (convertir date Excel en date lisible)
  formatDateValue(value: any): string {
    if (!value) return '';
    
    try {
      // Si c'est déjà une date
      if (value instanceof Date) {
        return value.toLocaleDateString('fr-FR');
      }
      
      // Convertir date Excel (nombre de jours depuis 1900-01-01)
      // Si c'est un nombre entre 1 et 100000, c'est probablement une date Excel
      if (typeof value === 'number' && value > 1 && value < 100000) {
        const excelEpoch = new Date(1899, 11, 30); // 30 décembre 1899
        const jsDate = new Date(excelEpoch);
        jsDate.setDate(jsDate.getDate() + value);
        if (!isNaN(jsDate.getTime())) {
          return jsDate.toLocaleDateString('fr-FR');
        }
      }
      
      // Si c'est un string, essayer de le convertir
      if (typeof value === 'string') {
        // Essayer de parser comme date standard
        const date = new Date(value);
        if (!isNaN(date.getTime())) {
          return date.toLocaleDateString('fr-FR');
        }
        // Essayer de parser comme nombre Excel
        const numValue = parseFloat(value);
        if (!isNaN(numValue) && numValue > 1 && numValue < 100000) {
          const excelEpoch = new Date(1899, 11, 30);
          const jsDate = new Date(excelEpoch);
          jsDate.setDate(jsDate.getDate() + numValue);
          if (!isNaN(jsDate.getTime())) {
            return jsDate.toLocaleDateString('fr-FR');
          }
        }
      }
      
      // Si c'est un nombre (timestamp Unix en millisecondes)
      if (typeof value === 'number' && value > 1000000000000) {
        const date = new Date(value);
        if (!isNaN(date.getTime())) {
          return date.toLocaleDateString('fr-FR');
        }
      }
      
      return value.toString();
    } catch (error) {
      return value.toString();
    }
  }
}

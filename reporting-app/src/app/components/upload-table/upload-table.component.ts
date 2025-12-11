import { Component, OnInit, OnDestroy, ChangeDetectorRef, ViewChild, ElementRef, AfterViewInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { FileUploadService } from '../../services/file-upload.service';
import { PerformanceService } from '../../services/performance.service';
import { DataSharingService } from '../../services/data-sharing.service';
import { NotificationService } from '../../shared/services/notifications';
import { DatabaseService } from '../../services/database.service';
import { BackendApiService } from '../../services/backend-api.service';
import { Subject, takeUntil, forkJoin } from 'rxjs';

declare const $: any;

@Component({
  selector: 'app-upload-table',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    MatSnackBarModule,
    MatDialogModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './upload-table.component.html',
  styleUrls: ['./upload-table.component.css', './drv-tables.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UploadTableComponent implements OnInit, OnDestroy, AfterViewInit {
  selectedFile: File | null = null;
  selectedEnrFile: File | null = null;
  selectedAnoFile: File | null = null;
  uploadedData: any[] = [];
  isLoading = false;
  dtOptions: any = {};
  private destroy$ = new Subject<void>();
  
  // Cache pour les fichiers chargés (éviter de recharger)
  cachedEnrData: any[] | null = null;
  cachedAnoData: any[] | null = null;
  private cachedEnrFileName: string = '';
  private cachedAnoFileName: string = '';
  isEnrFileLoaded = false;
  isAnoFileLoaded = false;
  
  // Propriétés pour la pagination
  currentPage: number = 1;
  itemsPerPage: number = 25;
  totalItems: number = 0;

  // Pagination séparée pour ENR et ANO
  enrCurrentPage = 1;
  enrItemsPerPage = 50;
  anoCurrentPage = 1;
  anoItemsPerPage = 50;

  // Propriétés pour les graphiques
  @ViewChild('chartCanvas', { static: false }) chartCanvas!: ElementRef<HTMLCanvasElement>;
  chart: any = null;
  chartData: any = null;

  // Propriété pour le mode d'affichage
  displayMode: 'table' | 'list' = 'table';
  
  // Propriétés pour la recherche et le tri
  searchTerm = '';
  sortColumn = '';
  sortDirection: 'asc' | 'desc' = 'asc';
  filteredData: any[] = [];
  // Backend session/rates
  lastSession: any = null;
  lastRates: any = null;
  
  // Propriétés pour l'optimisation du chargement
  isLoadingTable = false;
  tableData: any[] = [];
  currentBatch = 0;
  batchSize = 100; // Charger 100 enregistrements à la fois
  maxVisibleRows = 50; // Afficher maximum 50 lignes à la fois
  virtualScrollEnabled = true;
  
  // Propriétés pour l'optimisation des agents
  agentRecapData: any[] = [];
  displayedAgents: any[] = [];
  currentAgentPage = 1;
  agentsPerPage = 12; // Afficher 12 agents par page (3x4 grid)
  isLoadingAgents = false;
  
  // Cache pour les statistiques (optimisation)
  private cachedStatistics: any = null;
  private cachedColumns: string[] = [];
  private cachedPaginatedData: any[] = [];
  private lastPaginationState = { page: 0, itemsPerPage: 0, dataLength: 0 };
  private disableOverlayForce = true;

  constructor(
    private fileUploadService: FileUploadService,
    private performanceService: PerformanceService,
    private dataSharingService: DataSharingService,
    private notificationService: NotificationService,
    private databaseService: DatabaseService,
    private backendApiService: BackendApiService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.setupDataTableOptions();
    
    // SOLUTION RADICALE - FORCER L'ARRÊT IMMÉDIAT DE L'OVERLAY
    this.isLoading = false;
    this.performanceService.setLoading(false);

    // CHARGER AUTOMATIQUEMENT LES DONNÉES DEPUIS LA BASE AU DÉMARRAGE
    this.loadDataFromDatabaseOnStartup();
    
    // CHARGEMENT AUTOMATIQUE AU DÉMARRAGE (PERSISTANCE)
    this.autoLoadDataOnStartup();
  }

  ngAfterViewInit(): void {
    // Le graphique sera initialisé après le chargement des données
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.destroyDataTable();
    if (this.chart) {
      this.chart.destroy();
    }
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedFile = file;
      console.log('Fichier sélectionné:', file.name, file.type, file.size);
    }
  }

  onEnrFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedEnrFile = file;
      console.log('Fichier ENR sélectionné:', file.name, file.type, file.size);
    }
  }

  onAnoFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedAnoFile = file;
      console.log('Fichier ANO sélectionné:', file.name, file.type, file.size);
    }
  }

  onUpload(): void {
    if (!this.selectedFile) {
      this.notificationService.showNotification('top', 'right', 'warning', 'Aucun fichier', 'Veuillez sélectionner un fichier');
      return;
    }

    this.isLoading = true;
    this.cdr.markForCheck();
    this.performanceService.setLoading(true);
    const startTime = this.performanceService.startTimer();

    // Timeout de sécurité pour éviter le blocage (5 minutes max)
    const timeoutId = setTimeout(() => {
      if (this.isLoading) {
        console.warn('Timeout du chargement - arrêt forcé');
        this.isLoading = false;
        this.performanceService.setLoading(false);
        this.cdr.markForCheck();
        this.notificationService.showNotification(
          'top', 'right', 'warning', 'Timeout', 
          'Le chargement a pris trop de temps. Veuillez réessayer avec un fichier plus petit.'
        );
      }
    }, 300000); // 5 minutes

    this.fileUploadService.processFile(this.selectedFile)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          clearTimeout(timeoutId); // Annuler le timeout
          console.log('Données reçues:', data.length, 'lignes');
          
          // CORRECTION AUTOMATIQUE - Arrêter le chargement dès que les données sont prêtes
          console.log('Correction automatique: arrêt du chargement');
          this.isLoading = false;
          this.performanceService.setLoading(false);
          
          this.uploadedData = data;
          this.filteredData = [...data];
          this.totalItems = data.length;
          this.currentPage = 1;
          
          // Réinitialiser les caches
          this.invalidateCache();
          
          // Créer les données structurées pour le partage
          const structuredData = this.createStructuredData(data);
          this.dataSharingService.setUploadedData(structuredData);
          
          this.performanceService.endTimer(startTime);
          this.performanceService.setLoading(false);
          this.isLoading = false;
          
          // Initialisation optimisée avec requestAnimationFrame
          requestAnimationFrame(() => {
            this.initializeOptimizedTable();
            this.initializeOptimizedAgents();
            this.initializeDataTable();
            this.analyzeDataForChart();
            
            // FORCER l'arrêt du chargement après initialisation
            this.isLoading = false;
            this.performanceService.setLoading(false);
            this.cdr.markForCheck();
          });

          this.notificationService.showNotification(
            'top', 'right', 'success', 'Succès', 
            `Fichier traité avec succès. ${this.uploadedData.length} lignes chargées.`
          );
        },
        error: (error) => {
          clearTimeout(timeoutId); // Annuler le timeout
          console.error('Erreur lors du traitement:', error);
          this.performanceService.handlePerformanceError(error);
          this.isLoading = false;
          this.performanceService.setLoading(false);
          this.cdr.markForCheck();
          this.notificationService.showNotification(
            'top', 'right', 'error', 'Erreur', 
            'Erreur lors du traitement du fichier'
          );
        }
      });
  }

  onUploadBoth(): void {
    if (!this.selectedEnrFile || !this.selectedAnoFile) {
      this.notificationService.showNotification('top', 'right', 'warning', 'Fichiers manquants', 'Veuillez sélectionner les fichiers ENR et ANO');
      return;
    }

    // Traitement local complet (pas d'appel backend tant que les endpoints ne sont pas confirmés)
    this.isLoading = true;
    this.cdr.markForCheck();
    this.performanceService.setLoading(true);
    Promise.all([
      this.fileUploadService.processFile(this.selectedEnrFile).toPromise(),
      this.fileUploadService.processFile(this.selectedAnoFile).toPromise()
    ]).then(([enrData, anoData]) => {
      const rates = this.computeLocalRates(enrData || [], anoData || []);
      this.lastRates = rates;
      this.uploadedData = rates.details;
      this.filteredData = [...this.uploadedData];
      this.totalItems = this.uploadedData.length;
      this.currentPage = 1;
      // Persistance locale (IndexedDB)
      (async () => {
        try {
          const enrId = await this.databaseService.saveEnrData(enrData || [], this.selectedEnrFile!.name);
          const anoId = await this.databaseService.saveAnoData(anoData || [], this.selectedAnoFile!.name);
          const sessionName = `Session ${new Date().toLocaleDateString()} - ${this.selectedEnrFile!.name}`;
          const sessionId = await this.databaseService.createSession(sessionName, enrId, anoId, `Persisté localement (IndexedDB)`);
          this.lastSession = { id: sessionId, name: sessionName };
          this.notificationService.showNotification('top', 'right', 'success', 'Données enregistrées', `ENR #${enrId}, ANO #${anoId}, Session #${sessionId}`);
        } catch (e) {
          console.error('Erreur persistance locale:', e);
          this.notificationService.showNotification('top', 'right', 'warning', 'Persistance locale', 'Échec de l\'enregistrement local');
        }
      })();
      // Persistance backend MySQL (via Node API /api/data/*)
      const enr$ = this.backendApiService.uploadEnrData(enrData || [], this.selectedEnrFile!.name);
      const ano$ = this.backendApiService.uploadAnoData(anoData || [], this.selectedAnoFile!.name);
      forkJoin([enr$, ano$]).subscribe({
        next: ([enrRes, anoRes]) => {
          const sessionName = `Session ${new Date().toLocaleDateString()} - ${this.selectedEnrFile!.name}`;
          this.backendApiService.createSession(sessionName, enrRes.id, anoRes.id, `Persisté en base (MySQL)`).subscribe({
            next: (session) => {
              this.notificationService.showNotification('top', 'right', 'success', 'MySQL', `Session #${session.id} créée (backend)`);
            },
            error: (e2) => {
              console.error('Erreur création session backend:', e2);
              this.notificationService.showNotification('top', 'right', 'warning', 'Backend', 'Création session échouée');
            }
          });
        },
        error: (e1) => {
          console.error('Erreur upload ENR/ANO backend:', e1);
          this.notificationService.showNotification('top', 'right', 'warning', 'Backend', 'Upload ENR/ANO échoué');
        }
      });
      this.isLoading = false;
      this.performanceService.setLoading(false);
      this.invalidateCache();
      requestAnimationFrame(() => {
        this.initializeOptimizedTable();
        this.initializeOptimizedAgents();
        this.initializeDataTable();
        this.analyzeDataForChart();
        this.cdr.markForCheck();
      });
      this.notificationService.showNotification('top', 'right', 'success', 'Traitement local', `Taux global: ${rates.total.taux}%`);
    }).catch(processErr => {
      console.error('Erreur traitement local:', processErr);
      this.isLoading = false;
      this.performanceService.setLoading(false);
      this.cdr.markForCheck();
      this.notificationService.showNotification('top', 'right', 'error', 'Erreur traitement', 'Traitement local échoué');
    });
  }

  private computeLocalRates(enrRows: any[], anoRows: any[]): { total: { enr: number, ano: number, taux: number }, details: any[] } {
    const toLowerKeys = (obj: any) => {
      const out: any = {};
      Object.keys(obj || {}).forEach(k => out[k.toLowerCase()] = obj[k]);
      return out;
    };
    const enr = enrRows.map(toLowerKeys);
    const ano = anoRows.map(toLowerKeys);
    const enrCol = ['enr','enregistrements','nombre_enregistrements','count_enr'].find(c => enr[0] && c in enr[0]) || 'enr';
    const anoCol = ['ano','anomalies','nombre_anomalies','count_ano'].find(c => ano[0] && c in ano[0]) || 'ano';
    const groupCols = ['dr','direction','prestataire','presta','agence','login','agent'];
    const presentCols = groupCols.filter(c => (enr[0] && c in enr[0]) || (ano[0] && c in ano[0]));
    const makeKey = (row: any) => presentCols.map(c => String(row[c] ?? '')).join('||');
    const anoMap = new Map<string, number>();
    for (const r of ano) {
      const key = makeKey(r);
      anoMap.set(key, (anoMap.get(key) || 0) + Number(r[anoCol] || 0));
    }
    let totalEnr = 0;
    let totalAno = 0;
    const details: any[] = [];
    for (const r of enr) {
      const key = makeKey(r);
      const enrVal = Number(r[enrCol] || 0);
      const anoVal = Number(anoMap.get(key) || 0);
      totalEnr += enrVal;
      totalAno += anoVal;
      const row: any = { enr: enrVal, ano: anoVal };
      presentCols.forEach(c => row[c] = r[c]);
      row.taux = Number(((anoVal / (enrVal || 1)) * 100).toFixed(2));
      details.push(row);
    }
    const tauxGlobal = Number(((totalAno / (totalEnr || 1)) * 100).toFixed(2));
    return { total: { enr: totalEnr, ano: totalAno, taux: tauxGlobal }, details };
  }

  // Méthode pour utiliser les données en cache sans recharger
  private useCachedData(): void {
    if (!this.cachedEnrData || !this.cachedAnoData) {
      console.error('Erreur: Pas de données en cache');
      return;
    }

    console.log('⚡ CHARGEMENT INSTANTANÉ depuis le cache !');
    const startTime = performance.now();

    // Créer les données structurées pour le partage
    const structuredData = this.createStructuredDataFromBoth(this.cachedEnrData, this.cachedAnoData);
    this.dataSharingService.setUploadedData(structuredData);
    
    // Combiner les données pour l'affichage
    this.uploadedData = [...this.cachedEnrData, ...this.cachedAnoData];
    this.filteredData = [...this.uploadedData];
    this.totalItems = this.uploadedData.length;
    this.currentPage = 1;
    
    // Réinitialiser les caches de statistiques
    this.invalidateCache();
    
    // Initialisation optimisée avec requestAnimationFrame
    requestAnimationFrame(() => {
      this.initializeOptimizedTable();
      this.initializeOptimizedAgents();
      this.initializeDataTable();
      this.analyzeDataForChart();
      this.cdr.markForCheck();
    });

    const endTime = performance.now();
    const loadTime = Math.round(endTime - startTime);

    this.notificationService.showNotification(
      'top', 'right', 'success', '⚡ Chargement instantané !', 
      `Données chargées depuis le cache en ${loadTime}ms. ${this.cachedEnrData.length} ENR + ${this.cachedAnoData.length} ANO = ${this.uploadedData.length} lignes total.`
    );
  }

  // === MÉTHODES POUR LA BASE DE DONNÉES ===

  // Charger automatiquement les données au démarrage
  private async loadDataFromDatabaseOnStartup(): Promise<void> {
    try {
      console.log('🚀 CHARGEMENT AUTOMATIQUE AU DÉMARRAGE...');
      
      // S'ASSURER QUE L'OVERLAY N'EST PAS ACTIVÉ
      this.isLoading = false;
      this.performanceService.setLoading(false);
      
      // Attendre un peu que l'interface soit prête
      setTimeout(async () => {
        try {
          const enrData = await this.databaseService.getAllEnrData();
          const anoData = await this.databaseService.getAllAnoData();

          if (enrData.length > 0 || anoData.length > 0) {
            console.log(`📊 Données trouvées: ${enrData.length} ENR + ${anoData.length} ANO`);
            
            // Mettre à jour le cache
            this.cachedEnrData = enrData;
            this.cachedAnoData = anoData;
            this.isEnrFileLoaded = enrData.length > 0;
            this.isAnoFileLoaded = anoData.length > 0;

            // Créer les données structurées pour le partage
            const structuredData = this.createStructuredDataFromBoth(enrData, anoData);
            this.dataSharingService.setUploadedData(structuredData);
            
            // Combiner les données pour l'affichage
            this.uploadedData = [...enrData, ...anoData];
            this.filteredData = [...this.uploadedData];
            this.totalItems = this.uploadedData.length;
            this.currentPage = 1;
            
            // Réinitialiser les caches
            this.invalidateCache();
            
            // S'ASSURER QUE L'OVERLAY RESTE MASQUÉ
            this.isLoading = false;
            this.performanceService.setLoading(false);
            
            // Initialisation optimisée
            requestAnimationFrame(() => {
              this.initializeOptimizedTable();
              this.initializeOptimizedAgents();
              this.initializeDataTable();
              this.analyzeDataForChart();
              
              // FORCER L'ARRÊT DE L'OVERLAY APRÈS INITIALISATION
              this.isLoading = false;
              this.performanceService.setLoading(false);
              this.cdr.markForCheck();
            });

            this.notificationService.showNotification(
              'top', 'right', 'success', '🔄 Données restaurées !', 
              `Données chargées automatiquement: ${enrData.length} ENR + ${anoData.length} ANO = ${this.uploadedData.length} lignes total.`
            );
          } else {
            console.log('📊 Aucune donnée trouvée en base de données');
          }
        } catch (error) {
          console.error('❌ Erreur lors du chargement des données:', error);
          // S'assurer que l'overlay est masqué même en cas d'erreur
          this.isLoading = false;
          this.performanceService.setLoading(false);
          this.cdr.markForCheck();
        }
      }, 1000); // Attendre 1 seconde après le démarrage
      
    } catch (error) {
      console.error('❌ Erreur lors du chargement automatique:', error);
      // S'assurer que l'overlay est masqué même en cas d'erreur
      this.isLoading = false;
      this.performanceService.setLoading(false);
      this.cdr.markForCheck();
    }
  }

  // Charger les données depuis la base de données
  async loadDataFromDatabase(): Promise<void> {
    try {
      console.log('📊 CHARGEMENT DEPUIS LA BASE DE DONNÉES...');
      const startTime = performance.now();

      // Charger les données ENR et ANO
      const enrData = await this.databaseService.getAllEnrData();
      const anoData = await this.databaseService.getAllAnoData();

      if (enrData.length === 0 && anoData.length === 0) {
        this.notificationService.showNotification(
          'top', 'right', 'info', 'Base de données', 
          'Aucune donnée trouvée en base de données'
        );
        return;
      }

      // Mettre à jour le cache
      this.cachedEnrData = enrData;
      this.cachedAnoData = anoData;
      this.isEnrFileLoaded = enrData.length > 0;
      this.isAnoFileLoaded = anoData.length > 0;

      // Créer les données structurées pour le partage
      const structuredData = this.createStructuredDataFromBoth(enrData, anoData);
      this.dataSharingService.setUploadedData(structuredData);
      
      // Combiner les données pour l'affichage
      this.uploadedData = [...enrData, ...anoData];
      this.filteredData = [...this.uploadedData];
      this.totalItems = this.uploadedData.length;
      this.currentPage = 1;
      
      // Réinitialiser les caches
      this.invalidateCache();
      
      // Initialisation optimisée
      requestAnimationFrame(() => {
        this.initializeOptimizedTable();
        this.initializeOptimizedAgents();
        this.initializeDataTable();
        this.analyzeDataForChart();
        this.cdr.markForCheck();
      });

      const endTime = performance.now();
      const loadTime = Math.round(endTime - startTime);

      this.notificationService.showNotification(
        'top', 'right', 'success', '📊 Données chargées !', 
        `Données chargées depuis la base en ${loadTime}ms. ${enrData.length} ENR + ${anoData.length} ANO = ${this.uploadedData.length} lignes total.`
      );

    } catch (error) {
      console.error('❌ Erreur lors du chargement depuis la base:', error);
      this.notificationService.showNotification(
        'top', 'right', 'error', 'Erreur base de données', 
        'Erreur lors du chargement des données'
      );
    }
  }

  // Obtenir les statistiques de la base de données
  async getDatabaseStats(): Promise<void> {
    try {
      const stats = await this.databaseService.getDatabaseStats();
      console.log('📊 Statistiques de la base de données:', stats);
      
      this.notificationService.showNotification(
        'top', 'right', 'info', 'Statistiques BDD', 
        `Records: ${stats.totalRecords}, Sessions: ${stats.totalSessions}`
      );
    } catch (error) {
      console.error('❌ Erreur lors de la récupération des statistiques:', error);
    }
  }

  // Exporter toutes les données de la base
  async exportDatabaseData(): Promise<void> {
    try {
      const exportData = await this.databaseService.exportAllData();
      
      // Créer un fichier JSON téléchargeable
      const dataStr = JSON.stringify(exportData, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `export_database_${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      
      URL.revokeObjectURL(url);
      
      this.notificationService.showNotification(
        'top', 'right', 'success', 'Export réussi', 
        `Données exportées: ${exportData.totalEnrRecords} ENR + ${exportData.totalAnoRecords} ANO`
      );
    } catch (error) {
      console.error('❌ Erreur lors de l\'export:', error);
      this.notificationService.showNotification(
        'top', 'right', 'error', 'Erreur export', 
        'Erreur lors de l\'export des données'
      );
    }
  }

  // Vider la base de données
  async clearDatabase(): Promise<void> {
    try {
      await this.databaseService.clearAllData();
      
      // Vider aussi le cache local
      this.cachedEnrData = null;
      this.cachedAnoData = null;
      this.cachedEnrFileName = '';
      this.cachedAnoFileName = '';
      this.isEnrFileLoaded = false;
      this.isAnoFileLoaded = false;
      
      this.uploadedData = [];
      this.filteredData = [];
      this.totalItems = 0;
      
      this.invalidateCache();
      this.cdr.markForCheck();
      
      this.notificationService.showNotification(
        'top', 'right', 'success', 'Base vidée', 
        'Toutes les données ont été supprimées de la base'
      );
    } catch (error) {
      console.error('❌ Erreur lors du vidage de la base:', error);
      this.notificationService.showNotification(
        'top', 'right', 'error', 'Erreur suppression', 
        'Erreur lors de la suppression des données'
      );
    }
  }

  // === MÉTHODES POUR LA PERFORMANCE PAR LOGIN ===

  // Obtenir les performances groupées par DRV
  getPerformanceByDrv(): Map<string, any[]> {
    if (!this.cachedEnrData || !this.cachedAnoData) {
      return new Map();
    }

    console.log('🔍 DIAGNOSTIC - Données disponibles:');
    console.log('ENR:', this.cachedEnrData.length, 'lignes');
    console.log('ANO:', this.cachedAnoData.length, 'lignes');
    
    // Afficher les premiers enregistrements pour diagnostic
    if (this.cachedEnrData.length > 0) {
      console.log('🔍 Premier ENR:', this.cachedEnrData[0]);
    }
    if (this.cachedAnoData.length > 0) {
      console.log('🔍 Premier ANO:', this.cachedAnoData[0]);
    }

    // Créer un Map pour compter les enregistrements par login et DRV
    const dataByLoginAndDrv = new Map<string, { login: string, drv: string, enr: number, ano: number }>();

    // Compter les enregistrements ENR par login et DRV
    this.cachedEnrData.forEach(record => {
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
    this.cachedAnoData.forEach(record => {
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

    console.log('🔍 Données par Login et DRV:', dataByLoginAndDrv);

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

    // Trier les logins dans chaque DRV par taux d'anomalies
    performanceByDrv.forEach((logins, drv) => {
      logins.sort((a, b) => a.tauxAnomalies - b.tauxAnomalies);
    });

    console.log('🔍 Performances par DRV:', performanceByDrv);

    return performanceByDrv;
  }

  // Obtenir la liste des DRV
  getDrvList(): string[] {
    const performanceByDrv = this.getPerformanceByDrv();
    return Array.from(performanceByDrv.keys()).sort();
  }

  // Obtenir les performances pour un DRV spécifique
  getPerformanceForDrv(drv: string): any[] {
    const performanceByDrv = this.getPerformanceByDrv();
    return performanceByDrv.get(drv) || [];
  }

  // Extraire le DRV d'un enregistrement
  private extractDrv(record: any): string | null {
    // Essayer différents champs possibles pour le DRV
    const possibleFields = ['DRV', 'drv', 'DR', 'dr', 'DIRECTION', 'direction'];
    
    for (const field of possibleFields) {
      if (record[field]) {
        return record[field].toString();
      }
    }
    
    return null;
  }

  // Obtenir les performances par login (format exact de l'image) - DEPRECATED, utiliser getPerformanceByDrv
  getLoginPerformance(): any[] {
    if (!this.cachedEnrData || !this.cachedAnoData) {
      return [];
    }

    // Maintenant on retourne toutes les performances sans groupement
    const allPerformances: any[] = [];
    const performanceByDrv = this.getPerformanceByDrv();
    
    performanceByDrv.forEach((logins) => {
      allPerformances.push(...logins);
    });

    return allPerformances.sort((a, b) => a.tauxAnomalies - b.tauxAnomalies);
  }

  // Extraire le login d'un enregistrement ENR
  private extractLoginFromEnr(record: any): string | null {
    return record['LOGIN_ENR'] ? record['LOGIN_ENR'].toString() : null;
  }

  // Extraire le login d'un enregistrement ANO
  private extractLoginFromAno(record: any): string | null {
    return record['LOGIN_ANO'] ? record['LOGIN_ANO'].toString() : null;
  }

  // Compter les performances par catégorie
  getPerformanceCount(category: string): number {
    return this.getLoginPerformance().filter(p => p.performance === category).length;
  }

  // Formater le taux comme dans l'image (0,7% au lieu de 0.7%)
  formatTaux(taux: number): string {
    return taux.toFixed(1).replace('.', ',') + '%';
  }

  // Obtenir la couleur de fond selon le taux
  getTauxColor(taux: number): string {
    if (taux <= 0.5) {
      return '#d4edda'; // Vert clair
    } else if (taux <= 2) {
      return '#fff3cd'; // Orange clair
    } else {
      return '#f8d7da'; // Rouge clair
    }
  }

  // Exposer Math pour le template
  Math = Math;

  // === MÉTHODES DE PAGINATION POUR ENR ===
  
  getPaginatedEnrData(): any[] {
    if (!this.cachedEnrData) return [];
    const start = (this.enrCurrentPage - 1) * this.enrItemsPerPage;
    const end = start + this.enrItemsPerPage;
    return this.cachedEnrData.slice(start, end);
  }

  getEnrTotalPages(): number {
    if (!this.cachedEnrData) return 0;
    return Math.ceil(this.cachedEnrData.length / this.enrItemsPerPage);
  }

  getEnrStartIndex(): number {
    return (this.enrCurrentPage - 1) * this.enrItemsPerPage + 1;
  }

  getEnrEndIndex(): number {
    if (!this.cachedEnrData) return 0;
    return Math.min(this.enrCurrentPage * this.enrItemsPerPage, this.cachedEnrData.length);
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

  onEnrItemsPerPageChange(event: any): void {
    this.enrItemsPerPage = parseInt(event.target.value);
    this.enrCurrentPage = 1;
    this.cdr.markForCheck();
  }

  // === MÉTHODES DE PAGINATION POUR ANO ===
  
  getPaginatedAnoData(): any[] {
    if (!this.cachedAnoData) return [];
    const start = (this.anoCurrentPage - 1) * this.anoItemsPerPage;
    const end = start + this.anoItemsPerPage;
    return this.cachedAnoData.slice(start, end);
  }

  getAnoTotalPages(): number {
    if (!this.cachedAnoData) return 0;
    return Math.ceil(this.cachedAnoData.length / this.anoItemsPerPage);
  }

  getAnoStartIndex(): number {
    return (this.anoCurrentPage - 1) * this.anoItemsPerPage + 1;
  }

  getAnoEndIndex(): number {
    if (!this.cachedAnoData) return 0;
    return Math.min(this.anoCurrentPage * this.anoItemsPerPage, this.cachedAnoData.length);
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

  onAnoItemsPerPageChange(event: any): void {
    this.anoItemsPerPage = parseInt(event.target.value);
    this.anoCurrentPage = 1;
    this.cdr.markForCheck();
  }

  // Chargement automatique amélioré avec persistance
  async autoLoadDataOnStartup(): Promise<void> {
    try {
      console.log('🚀 CHARGEMENT AUTOMATIQUE AMÉLIORÉ...');
      
      // Attendre un peu pour que l'interface soit prête
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const enrData = await this.databaseService.getAllEnrData();
      const anoData = await this.databaseService.getAllAnoData();
      
      if (enrData.length > 0 || anoData.length > 0) {
        console.log('✅ DONNÉES TROUVÉES - Restauration automatique...');
        
        this.cachedEnrData = enrData;
        this.cachedAnoData = anoData;
        this.isEnrFileLoaded = enrData.length > 0;
        this.isAnoFileLoaded = anoData.length > 0;
        
        // Mettre à jour les données affichées
        this.uploadedData = [...enrData, ...anoData];
        this.filteredData = [...this.uploadedData];
        
        // Forcer la mise à jour de l'interface
        this.cdr.detectChanges();
        this.cdr.markForCheck();
        
        console.log('✅ DONNÉES RESTAURÉES AVEC SUCCÈS !');
        console.log(`📊 ENR: ${enrData.length} lignes`);
        console.log(`📊 ANO: ${anoData.length} lignes`);
        console.log(`📊 DRV: ${this.getDrvList().length} trouvés`);
        
        // Masquer définitivement l'overlay
        this.forceHideAllOverlays();
      } else {
        console.log('ℹ️ Aucune donnée en cache - Prêt pour upload');
      }
    } catch (error) {
      console.error('❌ Erreur lors du chargement automatique:', error);
    }
  }

  onClearData(): void {
    this.uploadedData = [];
    this.filteredData = [];
    this.selectedFile = null;
    this.selectedEnrFile = null;
    this.selectedAnoFile = null;
    
    // Vider aussi le cache des fichiers
    this.cachedEnrData = null;
    this.cachedAnoData = null;
    this.cachedEnrFileName = '';
    this.cachedAnoFileName = '';
    this.isEnrFileLoaded = false;
    this.isAnoFileLoaded = false;
    
    this.destroyDataTable();
    this.dataSharingService.clearData();
    this.invalidateCache();
    this.cdr.markForCheck();
    this.notificationService.showNotification('top', 'right', 'info', 'Données effacées', 'Les données et le cache ont été supprimés');
  }

  // Méthode pour forcer l'arrêt du chargement en cas de blocage
  forceStopLoading(): void {
    console.warn('Arrêt forcé du chargement');
    this.isLoading = false;
    this.performanceService.setLoading(false);
    this.cdr.markForCheck();
    this.notificationService.showNotification(
      'top', 'right', 'warning', 'Chargement arrêté', 
      'Le chargement a été arrêté manuellement'
    );
  }

  // Méthode pour vérifier et corriger l'état de chargement
  checkLoadingState(): void {
    if (this.uploadedData.length > 0 && this.isLoading) {
      console.warn('État incohérent détecté: données chargées mais isLoading = true');
      this.isLoading = false;
      this.performanceService.setLoading(false);
      this.cdr.markForCheck();
    }
    
    // CORRECTION AUTOMATIQUE PLUS AGRESSIVE
    if (this.isLoading) {
      // Vérifier si l'overlay est visible dans le DOM
      const overlay = document.querySelector('.loading-overlay');
      if (overlay && this.uploadedData.length > 0) {
        console.warn('🚨 OVERLAY BLOQUÉ DÉTECTÉ - CORRECTION AUTOMATIQUE');
        this.forceHideOverlay();
      }
    }
  }

  // SOLUTION RADICALE - Masquer TOUS les overlays
  forceHideAllOverlays(): void {
    if (this.disableOverlayForce) {
      return;
    }
    console.log('🚨 FORÇAGE RADICAL DE TOUS LES OVERLAYS');
    
    // 1. Forcer l'état à false
    this.isLoading = false;
    this.performanceService.setLoading(false);
    
    // 2. Masquer tous les éléments avec des classes de chargement
    const loadingElements = document.querySelectorAll(
      '.loading-overlay, [class*="loading"], [class*="spinner"], [class*="overlay"]'
    );
    loadingElements.forEach((element: Element) => {
      const htmlElement = element as HTMLElement;
      htmlElement.style.display = 'none';
      htmlElement.style.visibility = 'hidden';
      htmlElement.style.opacity = '0';
      htmlElement.style.pointerEvents = 'none';
      htmlElement.classList.add('force-hidden');
    });
    
    // 3. Masquer tous les divs avec position fixed
    const fixedElements = document.querySelectorAll('div[style*="position: fixed"]');
    fixedElements.forEach((element: Element) => {
      const htmlElement = element as HTMLElement;
      if (htmlElement.textContent?.includes('Chargement') || 
          htmlElement.textContent?.includes('Loading') ||
          htmlElement.textContent?.includes('Processing')) {
        htmlElement.style.display = 'none';
        htmlElement.style.visibility = 'hidden';
        htmlElement.style.opacity = '0';
      }
    });
    
    // 4. Masquer les éléments avec background overlay
    const overlayElements = document.querySelectorAll('div[style*="background-color: rgba"], div[style*="background: rgba"]');
    overlayElements.forEach((element: Element) => {
      const htmlElement = element as HTMLElement;
      htmlElement.style.display = 'none';
    });
    
    // 5. Forcer la mise à jour Angular
    this.cdr.detectChanges();
    this.cdr.markForCheck();
    
    console.log(`🚨 ${loadingElements.length} éléments de chargement masqués radicalement`);
  }

  // Méthode pour forcer la disparition de l'overlay
  forceHideOverlay(): void {
    console.log('=== FORÇAGE DE LA DISPARITION DE L\'OVERLAY ===');
    console.log('État avant:', {
      isLoading: this.isLoading,
      uploadedDataLength: this.uploadedData.length,
      filteredDataLength: this.filteredData.length
    });
    
    // SOLUTION RADICALE - Forcer l'état à false
    this.isLoading = false;
    this.performanceService.setLoading(false);
    
    // Forcer la mise à jour avec TOUTES les méthodes
    this.cdr.detectChanges();
    this.cdr.markForCheck();
    
    // SOLUTION DE CONTOURNEMENT - Masquer l'overlay via CSS
    const overlay = document.querySelector('.loading-overlay') as HTMLElement;
    if (overlay) {
      overlay.style.display = 'none';
      overlay.classList.add('force-hidden');
      overlay.classList.add('overlay-hidden');
      console.log('Overlay masqué via CSS');
    }
    
    // SOLUTION CIBLÉE - Masquer seulement l'overlay problématique
    const allDivs = document.querySelectorAll('div');
    allDivs.forEach((div: Element) => {
      const htmlDiv = div as HTMLElement;
      if (htmlDiv.textContent?.includes('Chargement des données') && 
          !htmlDiv.classList.contains('stats-horizontal-card') &&
          !htmlDiv.classList.contains('card') &&
          !htmlDiv.classList.contains('btn') &&
          !htmlDiv.classList.contains('alert')) {
        htmlDiv.style.display = 'none';
        htmlDiv.classList.add('overlay-hidden');
        console.log('Div avec "Chargement des données" masquée');
      }
    });
    
    console.log('Overlay masqué de manière ciblée');
    
    // Vérification après
    setTimeout(() => {
      console.log('État après:', {
        isLoading: this.isLoading,
        uploadedDataLength: this.uploadedData.length
      });
    }, 100);
    
    this.notificationService.showNotification(
      'top', 'right', 'success', 'Overlay masqué', 
      'L\'overlay de chargement a été masqué manuellement'
    );
  }

  // Méthode de débogage pour diagnostiquer le problème
  debugOverlayState(): void {
    console.log('=== DIAGNOSTIC OVERLAY ===');
    console.log('isLoading:', this.isLoading);
    console.log('uploadedData.length:', this.uploadedData.length);
    console.log('filteredData.length:', this.filteredData.length);
    console.log('totalItems:', this.totalItems);
    console.log('currentPage:', this.currentPage);
    console.log('displayMode:', this.displayMode);
    
    // Vérifier si les données sont vraiment là
    if (this.uploadedData.length > 0) {
      console.log('Première ligne:', this.uploadedData[0]);
      console.log('Dernière ligne:', this.uploadedData[this.uploadedData.length - 1]);
    }
  }

  private createStructuredData(data: any[]): any {
    // Séparer les données ENR et ANO basé sur les colonnes disponibles
    const enrData: any[] = [];
    const anoData: any[] = [];
    
    data.forEach(item => {
      // Déterminer si c'est une donnée ENR ou ANO basé sur les colonnes
      const hasEnrColumn = Object.keys(item).some(key => 
        key.toLowerCase().includes('enr') || key.toLowerCase().includes('enregistrement')
      );
      const hasAnoColumn = Object.keys(item).some(key => 
        key.toLowerCase().includes('ano') || key.toLowerCase().includes('anomalie')
      );
      
      if (hasEnrColumn) {
        enrData.push(item);
      }
      if (hasAnoColumn) {
        anoData.push(item);
      }
    });

    // Calculer le résumé
    const totalEnr = enrData.reduce((sum, item) => {
      const enrValue = this.extractNumericValue(item, 'enr');
      return sum + enrValue;
    }, 0);

    const totalAno = anoData.reduce((sum, item) => {
      const anoValue = this.extractNumericValue(item, 'ano');
      return sum + anoValue;
    }, 0);

    const tauxGlobal = totalEnr > 0 ? (totalAno / totalEnr) * 100 : 0;

    // Extraire les prestataires et agents uniques
    const prestataires = [...new Set(data.map(item => item.prestataire || item.presta).filter(Boolean))];
    const agents = [...new Set(data.map(item => item.agent || item.login).filter(Boolean))];

    return {
      enrData,
      anoData,
      summary: {
        totalEnr,
        totalAno,
        tauxGlobal,
        prestataires,
        agents
      },
      lastUpdate: new Date()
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

  private createStructuredDataFromBoth(enrData: any[], anoData: any[]): any {
    // Calculer le résumé
    const totalEnr = enrData.reduce((sum, item) => {
      const enrValue = this.extractNumericValue(item, 'enr');
      return sum + enrValue;
    }, 0);

    const totalAno = anoData.reduce((sum, item) => {
      const anoValue = this.extractNumericValue(item, 'ano');
      return sum + anoValue;
    }, 0);

    const tauxGlobal = totalEnr > 0 ? (totalAno / totalEnr) * 100 : 0;

    // Extraire les prestataires et agents uniques
    const prestataires = [...new Set([...enrData.map(item => item.prestataire || item.presta), ...anoData.map(item => item.prestataire || item.presta)].filter(Boolean))];
    const agents = [...new Set([...enrData.map(item => item.agent || item.login), ...anoData.map(item => item.agent || item.login)].filter(Boolean))];

    return {
      enrData,
      anoData,
      summary: {
        totalEnr,
        totalAno,
        tauxGlobal,
        prestataires,
        agents
      },
      lastUpdate: new Date()
    };
  }

  onExportData(): void {
    if (this.uploadedData.length === 0) {
      this.notificationService.showNotification('top', 'right', 'warning', 'Aucune donnée', 'Aucune donnée à exporter');
      return;
    }
    // Logique d'export à implémenter
    this.notificationService.showNotification('top', 'right', 'info', 'Export', 'Fonctionnalité d\'export en cours de développement');
  }

  setupDataTableOptions(): void {
    const language = {
      processing: "Traitement en cours...",
      search: "Rechercher&nbsp;:",
      lengthMenu: "Afficher _MENU_ &eacute;l&eacute;ments",
      info: "Affichage des &eacute;lements _START_ &agrave; _END_ sur _TOTAL_ &eacute;l&eacute;ments",
      infoEmpty: "Affichage des &eacute;lements 0 &agrave; 0 sur 0 &eacute;l&eacute;ments",
      infoFiltered: "(filtr&eacute; de _MAX_ &eacute;l&eacute;ments au total)",
      infoPostFix: "",
      loadingRecords: "Chargement en cours...",
      zeroRecords: "Aucun &eacute;lement &agrave; afficher",
      emptyTable: "Aucun &eacute;lement disponible dans le tableau",
      paginate: {
        first: "Premier",
        previous: "Pr&eacute;c&eacute;dent",
        next: "Suivant",
        last: "Dernier",
      },
      aria: {
        sortAscending: ": activer pour trier la colonne par ordre croissant",
        sortDescending: ": activer pour trier la colonne par ordre décroissant",
      },
    };

    const buttons = [
      {
        extend: "copy",
        text: '<i class="material-icons">file_copy</i> Copier',
        titleAttr: "Copier",
      },
      {
        extend: "excel",
        text: '<i class="material-icons">save_alt</i> Excel',
        titleAttr: "Excel",
        filename: () => "donnees_upload",
      },
    ];

    this.dtOptions = {
      pagingType: "full_numbers",
      sorting: true,
      pageLength: 50,
      retrieve: true,
      language: language,
      order: [[0, "asc"]],
      dom: "Bfrtip",
      buttons: buttons,
      responsive: true,
      autoWidth: false,
      data: this.uploadedData, // Utiliser les données JavaScript directement
      columns: this.getTableColumns().map(col => ({ title: col, data: col })),
      columnDefs: [
        { targets: '_all', className: 'text-center' }
      ]
    };
  }

  initializeDataTable(): void {
    // Utiliser juste Angular pour afficher le tableau
    console.log('Initialisation du tableau...');
    console.log('Données à afficher:', this.uploadedData);
    console.log('Colonnes:', this.getTableColumns());
    
    // Forcer la détection des changements
    this.cdr.detectChanges();
    
    console.log('Tableau initialisé avec', this.uploadedData.length, 'lignes');
    
    // CORRECTION FINALE - S'assurer que l'overlay disparaît
    if (this.uploadedData.length > 0 && this.isLoading) {
      console.log('Correction finale: arrêt du chargement après initialisation du tableau');
      this.isLoading = false;
      this.performanceService.setLoading(false);
      this.cdr.detectChanges();
    }
  }

  destroyDataTable(): void {
    try {
      const table = $('#upload-table').DataTable();
      if (table && table.settings && table.settings().length > 0) {
        table.clear().destroy();
        console.log('DataTables détruit avec succès');
      }
    } catch (error) {
      console.log('Aucune instance DataTables à détruire ou erreur lors de la destruction:', error);
    }
  }

  loadSampleData(): void {
    const sampleData = [
      // Agent1 - 5 anomalies
      { 'Demande': 'DEM001', 'NCLI': '123456', 'ND': '789012', 'DATE ENR': '2024-01-15', 'Login enr': 'agent1', 'agence': 'ACAD', 'DRV': 'DR1', 'mois': 'JANVIER', 'presta': 'XPERIENZ' },
      { 'Demande': 'DEM002', 'NCLI': '123457', 'ND': '789013', 'DATE ENR': '2024-01-16', 'Login enr': 'agent1', 'agence': 'ACAD', 'DRV': 'DR1', 'mois': 'JANVIER', 'presta': 'XPERIENZ' },
      { 'Demande': 'DEM003', 'NCLI': '123458', 'ND': '789014', 'DATE ENR': '2024-01-17', 'Login enr': 'agent1', 'agence': 'ACAD', 'DRV': 'DR1', 'mois': 'JANVIER', 'presta': 'XPERIENZ' },
      { 'Demande': 'DEM004', 'NCLI': '123459', 'ND': '789015', 'DATE ENR': '2024-02-15', 'Login enr': 'agent1', 'agence': 'ACAD', 'DRV': 'DR1', 'mois': 'FEVRIER', 'presta': 'XPERIENZ' },
      { 'Demande': 'DEM005', 'NCLI': '123460', 'ND': '789016', 'DATE ENR': '2024-02-16', 'Login enr': 'agent1', 'agence': 'ACAD', 'DRV': 'DR1', 'mois': 'FEVRIER', 'presta': 'XPERIENZ' },
      
      // Agent2 - 3 anomalies
      { 'Demande': 'DEM006', 'NCLI': '234567', 'ND': '890123', 'DATE ENR': '2024-01-20', 'Login enr': 'agent2', 'agence': 'DKR', 'DRV': 'DR2', 'mois': 'JANVIER', 'presta': 'TECHNO' },
      { 'Demande': 'DEM007', 'NCLI': '234568', 'ND': '890124', 'DATE ENR': '2024-02-20', 'Login enr': 'agent2', 'agence': 'DKR', 'DRV': 'DR2', 'mois': 'FEVRIER', 'presta': 'TECHNO' },
      { 'Demande': 'DEM008', 'NCLI': '234569', 'ND': '890125', 'DATE ENR': '2024-03-20', 'Login enr': 'agent2', 'agence': 'DKR', 'DRV': 'DR2', 'mois': 'MARS', 'presta': 'TECHNO' },
      
      // Agent3 - 7 anomalies
      { 'Demande': 'DEM009', 'NCLI': '345678', 'ND': '901234', 'DATE ENR': '2024-01-25', 'Login enr': 'agent3', 'agence': 'THIES', 'DRV': 'DR3', 'mois': 'JANVIER', 'presta': 'SERVICES' },
      { 'Demande': 'DEM010', 'NCLI': '345679', 'ND': '901235', 'DATE ENR': '2024-01-26', 'Login enr': 'agent3', 'agence': 'THIES', 'DRV': 'DR3', 'mois': 'JANVIER', 'presta': 'SERVICES' },
      { 'Demande': 'DEM011', 'NCLI': '345680', 'ND': '901236', 'DATE ENR': '2024-02-25', 'Login enr': 'agent3', 'agence': 'THIES', 'DRV': 'DR3', 'mois': 'FEVRIER', 'presta': 'SERVICES' },
      { 'Demande': 'DEM012', 'NCLI': '345681', 'ND': '901237', 'DATE ENR': '2024-02-26', 'Login enr': 'agent3', 'agence': 'THIES', 'DRV': 'DR3', 'mois': 'FEVRIER', 'presta': 'SERVICES' },
      { 'Demande': 'DEM013', 'NCLI': '345682', 'ND': '901238', 'DATE ENR': '2024-02-27', 'Login enr': 'agent3', 'agence': 'THIES', 'DRV': 'DR3', 'mois': 'FEVRIER', 'presta': 'SERVICES' },
      { 'Demande': 'DEM014', 'NCLI': '345683', 'ND': '901239', 'DATE ENR': '2024-03-25', 'Login enr': 'agent3', 'agence': 'THIES', 'DRV': 'DR3', 'mois': 'MARS', 'presta': 'SERVICES' },
      { 'Demande': 'DEM015', 'NCLI': '345684', 'ND': '901240', 'DATE ENR': '2024-03-26', 'Login enr': 'agent3', 'agence': 'THIES', 'DRV': 'DR3', 'mois': 'MARS', 'presta': 'SERVICES' },
      
      // Agent4 - 2 anomalies
      { 'Demande': 'DEM016', 'NCLI': '456789', 'ND': '012345', 'DATE ENR': '2024-01-30', 'Login enr': 'agent4', 'agence': 'SAINT-LOUIS', 'DRV': 'DR4', 'mois': 'JANVIER', 'presta': 'MAINTENANCE' },
      { 'Demande': 'DEM017', 'NCLI': '456790', 'ND': '012346', 'DATE ENR': '2024-02-28', 'Login enr': 'agent4', 'agence': 'SAINT-LOUIS', 'DRV': 'DR4', 'mois': 'FEVRIER', 'presta': 'MAINTENANCE' },
      
      // Agent5 - 4 anomalies
      { 'Demande': 'DEM018', 'NCLI': '567890', 'ND': '123456', 'DATE ENR': '2024-01-10', 'Login enr': 'agent5', 'agence': 'ZIGUINCHOR', 'DRV': 'DR5', 'mois': 'JANVIER', 'presta': 'SUPPORT' },
      { 'Demande': 'DEM019', 'NCLI': '567891', 'ND': '123457', 'DATE ENR': '2024-01-11', 'Login enr': 'agent5', 'agence': 'ZIGUINCHOR', 'DRV': 'DR5', 'mois': 'JANVIER', 'presta': 'SUPPORT' },
      { 'Demande': 'DEM020', 'NCLI': '567892', 'ND': '123458', 'DATE ENR': '2024-02-10', 'Login enr': 'agent5', 'agence': 'ZIGUINCHOR', 'DRV': 'DR5', 'mois': 'FEVRIER', 'presta': 'SUPPORT' },
      { 'Demande': 'DEM021', 'NCLI': '567893', 'ND': '123459', 'DATE ENR': '2024-03-10', 'Login enr': 'agent5', 'agence': 'ZIGUINCHOR', 'DRV': 'DR5', 'mois': 'MARS', 'presta': 'SUPPORT' }
    ];
    
    this.uploadedData = sampleData;
    this.filteredData = [...sampleData];
    this.totalItems = sampleData.length;
    this.currentPage = 1;
    
    this.invalidateCache();
    
    requestAnimationFrame(() => {
      this.initializeDataTable();
      this.analyzeDataForChart();
      this.cdr.markForCheck();
    });
    
    this.notificationService.showNotification('top', 'right', 'info', 'Données de test', 'Données d\'exemple chargées');
  }

  // Méthode pour diagnostiquer les données
  diagnoseData(): void {
    console.log('=== DIAGNOSTIC COMPLET ===');
    console.log('uploadedData length:', this.uploadedData.length);
    
    if (this.uploadedData.length > 0) {
      console.log('Première ligne complète:', this.uploadedData[0]);
      console.log('Toutes les clés disponibles:', Object.keys(this.uploadedData[0]));
      console.log('Toutes les valeurs de la première ligne:', Object.values(this.uploadedData[0]));
      
      // Afficher chaque colonne avec ses valeurs
      Object.keys(this.uploadedData[0]).forEach(key => {
        console.log(`Colonne "${key}":`, this.uploadedData[0][key]);
      });
      
      // Vérifier les 5 premières lignes
      console.log('=== 5 PREMIÈRES LIGNES ===');
      for (let i = 0; i < Math.min(5, this.uploadedData.length); i++) {
        console.log(`Ligne ${i + 1}:`, this.uploadedData[i]);
      }
    }
  }

  debugState(): void {
    console.log('=== ÉTAT DU COMPOSANT ===');
    console.log('selectedFile:', this.selectedFile);
    console.log('uploadedData:', this.uploadedData);
    console.log('isLoading:', this.isLoading);
    console.log('Colonnes disponibles:', this.getTableColumns());
    console.log('Données formatées:', this.formatDataForDisplay(this.uploadedData));
    
    if (this.uploadedData.length > 0) {
      console.log('=== DIAGNOSTIC DES COLONNES ===');
      const availableColumns = Object.keys(this.uploadedData[0]);
      console.log('Colonnes dans le fichier:', availableColumns);
      console.log('Première ligne de données:', this.uploadedData[0]);
    }
  }

  goBack(): void {
    this.router.navigate(['/prestapay/parametre']);
  }

  goToTablesView(): void {
    this.router.navigate(['/tables-view']);
  }

  // Méthode pour basculer entre les modes d'affichage
  toggleDisplayMode(): void {
    this.displayMode = this.displayMode === 'table' ? 'list' : 'table';
    this.cdr.markForCheck();
  }


  // Méthode pour formater les données avant affichage (toutes les colonnes)
  formatDataForDisplay(data: any[]): any[] {
    // Utiliser directement les données sans filtrage ni optimisation
    return data;
  }

  // Méthodes pour la recherche et le tri
  onSearchChange(): void {
    this.applyFilters();
  }

  onSortChange(): void {
    this.applyFilters();
  }

  sortBy(column: string): void {
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }
    this.applyFilters();
  }

  private applyFilters(): void {
    let filtered = [...this.uploadedData];
    
    // Appliquer la recherche
    if (this.searchTerm) {
      const term = this.searchTerm.toLowerCase();
      filtered = filtered.filter(row => {
        return Object.values(row).some(value => 
          value && value.toString().toLowerCase().includes(term)
        );
      });
    }
    
    // Appliquer le tri
    if (this.sortColumn) {
      filtered.sort((a, b) => {
        const aValue = a[this.sortColumn];
        const bValue = b[this.sortColumn];
        
        if (aValue === bValue) return 0;
        
        const comparison = aValue < bValue ? -1 : 1;
        return this.sortDirection === 'asc' ? comparison : -comparison;
      });
    }
    
    this.filteredData = filtered;
    this.totalItems = filtered.length;
    this.currentPage = 1;
    
    // Invalider le cache
    this.invalidateCache();
    
    // Réinitialiser le chargement optimisé si nécessaire
    if (this.virtualScrollEnabled) {
      this.initializeOptimizedTable();
    }
    
    this.cdr.markForCheck();
  }

  // Méthodes d'optimisation du tableau
  initializeOptimizedTable(): void {
    this.currentBatch = 0;
    this.tableData = [];
    this.isLoadingTable = true;
    
    // Charger le premier lot de données
    this.loadNextBatch();
  }

  loadNextBatch(): void {
    if (this.isLoadingTable) return;
    
    this.isLoadingTable = true;
    const startIndex = this.currentBatch * this.batchSize;
    const endIndex = Math.min(startIndex + this.batchSize, this.filteredData.length);
    
    // Utiliser requestAnimationFrame pour un chargement plus fluide
    requestAnimationFrame(() => {
      const newData = this.filteredData.slice(startIndex, endIndex);
      this.tableData = [...this.tableData, ...newData];
      this.currentBatch++;
      this.isLoadingTable = false;
      this.cdr.markForCheck();
      
      // Si il reste des données, charger le prochain lot
      if (endIndex < this.filteredData.length) {
        this.loadNextBatch();
      }
    });
  }

  // Méthodes pour la pagination optimisée avec cache
  getPaginatedData(): any[] {
    // Vérifier si le cache est valide
    const currentState = {
      page: this.currentPage,
      itemsPerPage: this.itemsPerPage,
      dataLength: this.filteredData.length
    };
    
    if (
      this.cachedPaginatedData.length > 0 &&
      this.lastPaginationState.page === currentState.page &&
      this.lastPaginationState.itemsPerPage === currentState.itemsPerPage &&
      this.lastPaginationState.dataLength === currentState.dataLength
    ) {
      return this.cachedPaginatedData;
    }
    
    // Calculer les nouvelles données paginées
    let result: any[];
    if (this.virtualScrollEnabled && this.tableData.length > 0) {
      const startIndex = (this.currentPage - 1) * this.itemsPerPage;
      const endIndex = Math.min(startIndex + this.itemsPerPage, this.tableData.length);
      result = this.tableData.slice(startIndex, endIndex);
    } else {
      const startIndex = (this.currentPage - 1) * this.itemsPerPage;
      const endIndex = startIndex + this.itemsPerPage;
      result = this.filteredData.slice(startIndex, endIndex);
    }
    
    // Mettre à jour le cache
    this.cachedPaginatedData = result;
    this.lastPaginationState = currentState;
    
    return result;
  }

  getTotalPages(): number {
    return Math.ceil(this.totalItems / this.itemsPerPage);
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.cdr.markForCheck();
  }

  onItemsPerPageChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.itemsPerPage = +target.value;
    this.currentPage = 1;
    this.invalidateCache();
    this.cdr.markForCheck();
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

  // Méthodes pour l'affichage de la pagination
  getStartIndex(): number {
    return (this.currentPage - 1) * this.itemsPerPage + 1;
  }

  getEndIndex(): number {
    return Math.min(this.currentPage * this.itemsPerPage, this.totalItems);
  }

  // Méthode pour obtenir les colonnes dynamiquement avec cache
  getTableColumns(): string[] {
    if (this.uploadedData.length === 0) {
      this.cachedColumns = [];
      return [];
    }
    
    // Utiliser le cache si disponible
    if (this.cachedColumns.length > 0) {
      return this.cachedColumns;
    }
    
    // Calculer et mettre en cache
    this.cachedColumns = Object.keys(this.uploadedData[0]);
    return this.cachedColumns;
  }

  // Méthode pour formater les en-têtes de colonnes
  formatColumnHeader(column: string): string {
    // Formater les en-têtes de colonnes pour un meilleur affichage
    return column
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim();
  }

  // Méthode pour formater les valeurs des cellules
  formatCellValue(column: string, value: any): string {
    if (value === null || value === undefined) return '';
    
    // Formatage spécial pour les colonnes de date
    if (column.toLowerCase().includes('date') || column.toLowerCase().includes('enr')) {
      return this.formatDate(value);
    }
    
    return value;
  }

  // Méthode pour formater les dates
  formatDate(value: any): string {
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


  // Méthode pour obtenir la classe CSS d'un champ spécifique
  getFieldClass(column: string): string {
    const col = column.toLowerCase();
    if (col.includes('demande')) return 'field-demande';
    if (col.includes('ncli') || col.includes('nd') || col.includes('enr') || col.includes('ano') || col.includes('nombre')) return 'field-numeric';
    if (col.includes('date')) return 'field-date';
    if (col.includes('login')) return 'field-login';
    if (col.includes('agence')) return 'field-agence';
    if (col.includes('drv')) return 'field-drv';
    if (col.includes('mois')) return 'field-mois';
    if (col.includes('presta')) return 'field-presta';
    return 'field-default';
  }

  getColumnClass(column: string): string {
    const lowerColumn = column.toLowerCase();
    if (lowerColumn.includes('enr') || lowerColumn.includes('ano') || lowerColumn.includes('nombre') || lowerColumn.includes('ncli') || lowerColumn.includes('nd')) return 'text-end';
    if (lowerColumn.includes('date')) return 'text-center';
    return 'text-start';
  }

  // Méthode pour analyser les données et préparer le graphique
  analyzeDataForChart(): void {
    if (this.uploadedData.length === 0) {
      return;
    }

    const columns = this.getTableColumns();
    const drvCol = columns.find(col => col.toLowerCase().includes('drv'));
    const moisCol = columns.find(col => col.toLowerCase().includes('mois'));

    if (!drvCol || !moisCol) {
      console.log('Colonnes DRV ou Mois non trouvées');
      return;
    }

    // Compter les anomalies par DR et par mois
    const anomaliesByDR: { [key: string]: { [key: string]: number } } = {};

    this.uploadedData.forEach(row => {
      const dr = row[drvCol] || 'Non défini';
      const mois = row[moisCol] || 'Non défini';

      if (!anomaliesByDR[dr]) {
        anomaliesByDR[dr] = {};
      }

      if (!anomaliesByDR[dr][mois]) {
        anomaliesByDR[dr][mois] = 0;
      }

      anomaliesByDR[dr][mois]++;
    });

    // Préparer les données pour le graphique
    const drs = Object.keys(anomaliesByDR);
    const mois = [...new Set(this.uploadedData.map(row => row[moisCol]).filter(val => val))];

    // Créer les datasets pour Chart.js
    const datasets = drs.map((dr, index) => {
      const colors = [
        '#ef6c00', '#ff9800', '#ffc107', '#4caf50', '#2196f3', 
        '#9c27b0', '#f44336', '#795548', '#607d8b', '#e91e63'
      ];
      
      return {
        label: dr,
        data: mois.map(m => anomaliesByDR[dr][m] || 0),
        backgroundColor: colors[index % colors.length] + '80', // 50% opacity
        borderColor: colors[index % colors.length],
        borderWidth: 2,
        fill: false
      };
    });

    this.chartData = {
      labels: mois,
      datasets: datasets
    };

    console.log('Données du graphique préparées:', this.chartData);
    
    // Créer le graphique
    setTimeout(() => {
      this.createChart();
    }, 100);
  }

  // Méthode pour créer le graphique avec Chart.js
  createChart(): void {
    if (!this.chartCanvas || !this.chartData) {
      return;
    }

    // Détruire le graphique existant
    if (this.chart) {
      this.chart.destroy();
    }

    const ctx = this.chartCanvas.nativeElement.getContext('2d');
    if (!ctx) {
      return;
    }

    // Créer le graphique en barres
    this.chart = new (window as any).Chart(ctx, {
      type: 'bar',
      data: this.chartData,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          title: {
            display: true,
            text: 'Nombre d\'anomalies par DR et par mois',
            font: {
              size: 16,
              weight: 'bold'
            }
          },
          legend: {
            display: true,
            position: 'top'
          }
        },
        scales: {
          x: {
            title: {
              display: true,
              text: 'Mois'
            }
          },
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: 'Nombre d\'anomalies'
            }
          }
        },
        interaction: {
          intersect: false,
          mode: 'index'
        }
      }
    });
  }

  // Méthodes d'optimisation pour les agents
  initializeOptimizedAgents(): void {
    this.isLoadingAgents = true;
    this.currentAgentPage = 1;
    
    // Utiliser requestAnimationFrame pour un chargement plus fluide
    requestAnimationFrame(() => {
      this.agentRecapData = this.generateAgentRecap();
      this.updateDisplayedAgents();
      this.isLoadingAgents = false;
      this.cdr.markForCheck();
    });
  }

  updateDisplayedAgents(): void {
    const startIndex = (this.currentAgentPage - 1) * this.agentsPerPage;
    const endIndex = startIndex + this.agentsPerPage;
    this.displayedAgents = this.agentRecapData.slice(startIndex, endIndex);
    this.cdr.markForCheck();
  }

  onAgentPageChange(page: number): void {
    this.currentAgentPage = page;
    this.updateDisplayedAgents();
  }

  getAgentTotalPages(): number {
    return Math.ceil(this.agentRecapData.length / this.agentsPerPage);
  }

  getAgentPageNumbers(): number[] {
    const totalPages = this.getAgentTotalPages();
    const pages: number[] = [];
    const maxVisiblePages = 5;
    
    let startPage = Math.max(1, this.currentAgentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }
    
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    return pages;
  }

  getAgentEndIndex(): number {
    return Math.min(this.currentAgentPage * this.agentsPerPage, this.agentRecapData.length);
  }

  // Méthodes pour le résumé simplifié des agents
  getTopAgents(): any[] {
    return this.agentRecapData.slice(0, 3);
  }

  getTotalAnomalies(): number {
    return this.agentRecapData.reduce((total, agent) => total + agent.anomalies, 0);
  }

  getAverageAnomaliesPerAgent(): number {
    if (this.agentRecapData.length === 0) return 0;
    return this.getTotalAnomalies() / this.agentRecapData.length;
  }

  // Méthode pour générer le récapitulatif par agent (optimisée)
  generateAgentRecap(): any[] {
    if (this.uploadedData.length === 0) {
      return [];
    }

    const columns = this.getTableColumns();
    const loginCol = columns.find(col => col.toLowerCase().includes('login'));
    
    if (!loginCol) {
      console.log('Colonne Login non trouvée');
      return [];
    }

    // Compter les anomalies par agent de manière optimisée
    const agentStats: { [key: string]: number } = {};
    
    // Utiliser une boucle optimisée
    for (let i = 0; i < this.uploadedData.length; i++) {
      const agent = this.uploadedData[i][loginCol] || 'Non défini';
      agentStats[agent] = (agentStats[agent] || 0) + 1;
    }

    // Convertir en tableau et trier par nombre d'anomalies (décroissant)
    const recap = Object.entries(agentStats)
      .map(([agent, count]) => ({ agent, anomalies: count }))
      .sort((a, b) => b.anomalies - a.anomalies);

    return recap;
  }

  // Méthode pour générer les statistiques avec cache (OPTIMISÉ)
  generateStatistics(): any {
    // Utiliser le cache si disponible et valide
    if (this.cachedStatistics && this.uploadedData.length > 0) {
      return this.cachedStatistics;
    }
    
    if (this.uploadedData.length === 0) {
      const emptyStats = {
        totalRows: 0,
        totalColumns: 0,
        fileSize: 0,
        processingTime: 0,
        prestataires: [],
        agences: [],
        mois: [],
        drv: []
      };
      this.cachedStatistics = emptyStats;
      return emptyStats;
    }

    // Calculer les statistiques une seule fois
    const columns = this.getTableColumns();
    const prestataireCol = columns.find(col => col.toLowerCase().includes('presta') || col.toLowerCase().includes('prestataire'));
    const agenceCol = columns.find(col => col.toLowerCase().includes('agence'));
    const moisCol = columns.find(col => col.toLowerCase().includes('mois'));
    const drvCol = columns.find(col => col.toLowerCase().includes('drv'));

    // Utiliser des Sets pour l'extraction plus rapide
    const prestataires = prestataireCol ? [...new Set(this.uploadedData.map(row => row[prestataireCol]).filter(val => val))] : [];
    const agences = agenceCol ? [...new Set(this.uploadedData.map(row => row[agenceCol]).filter(val => val))] : [];
    const mois = moisCol ? [...new Set(this.uploadedData.map(row => row[moisCol]).filter(val => val))] : [];
    const drv = drvCol ? [...new Set(this.uploadedData.map(row => row[drvCol]).filter(val => val))] : [];

    const stats = {
      totalRows: this.uploadedData.length,
      totalColumns: columns.length,
      fileSize: this.selectedFile?.size || 0,
      processingTime: 0,
      prestataires,
      agences,
      mois,
      drv
    };
    
    // Mettre en cache
    this.cachedStatistics = stats;
    
    return stats;
  }
  
  // Méthode pour invalider tous les caches
  private invalidateCache(): void {
    this.cachedStatistics = null;
    this.cachedColumns = [];
    this.cachedPaginatedData = [];
    this.lastPaginationState = { page: 0, itemsPerPage: 0, dataLength: 0 };
  }

}
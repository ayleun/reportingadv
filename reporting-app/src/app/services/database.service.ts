import { Injectable } from '@angular/core';
import { openDB, IDBPDatabase } from 'idb';

@Injectable({
  providedIn: 'root'
})
export class DatabaseService {
  private db: IDBPDatabase | null = null;
  private readonly DB_NAME = 'ReportingAppDB';
  private readonly DB_VERSION = 1;

  private initPromise: Promise<void> | null = null;

  constructor() {
    this.initPromise = this.initDatabase();
  }

  // Initialiser la base de données
  private async initDatabase(): Promise<void> {
    if (this.db) {
      return; // Déjà initialisée
    }

    try {
      this.db = await openDB(this.DB_NAME, this.DB_VERSION, {
        upgrade(db) {
          // Créer la table des enregistrements
          if (!db.objectStoreNames.contains('enregistrements')) {
            const enrStore = db.createObjectStore('enregistrements', {
              keyPath: 'id',
              autoIncrement: true
            });
            enrStore.createIndex('fileName', 'fileName');
            enrStore.createIndex('type', 'type');
            enrStore.createIndex('uploadDate', 'uploadDate');
          }

          // Créer la table des sessions
          if (!db.objectStoreNames.contains('sessions')) {
            const sessionStore = db.createObjectStore('sessions', {
              keyPath: 'id',
              autoIncrement: true
            });
            sessionStore.createIndex('name', 'name');
            sessionStore.createIndex('createdDate', 'createdDate');
          }
        }
      });
      console.log('✅ Base de données initialisée avec succès');
    } catch (error) {
      console.error('❌ Erreur lors de l\'initialisation de la base de données:', error);
      throw error;
    }
  }

  // Attendre que la base de données soit prête
  private async ensureDatabase(): Promise<IDBPDatabase> {
    if (this.initPromise) {
      await this.initPromise;
    }
    if (!this.db) {
      throw new Error('Impossible d\'initialiser la base de données');
    }
    return this.db;
  }

  // === OPÉRATIONS SUR LES ENREGISTREMENTS ===

  // Sauvegarder des données ENR
  async saveEnrData(data: any[], fileName: string): Promise<number> {
    const db = await this.ensureDatabase();
    const transaction = db.transaction('enregistrements', 'readwrite');
    const store = transaction.objectStore('enregistrements');
    
    const record = {
      data: data,
      fileName: fileName,
      uploadDate: new Date(),
      type: 'ENR' as const
    };
    
    const id = await store.add(record);
    console.log(`💾 Données ENR sauvegardées: ${data.length} lignes, ID: ${id}`);
    return id as number;
  }

  // Sauvegarder des données ANO
  async saveAnoData(data: any[], fileName: string): Promise<number> {
    const db = await this.ensureDatabase();
    const transaction = db.transaction('enregistrements', 'readwrite');
    const store = transaction.objectStore('enregistrements');
    
    const record = {
      data: data,
      fileName: fileName,
      uploadDate: new Date(),
      type: 'ANO' as const
    };
    
    const id = await store.add(record);
    console.log(`💾 Données ANO sauvegardées: ${data.length} lignes, ID: ${id}`);
    return id as number;
  }

  // Récupérer toutes les données ENR
  async getAllEnrData(): Promise<any[]> {
    const db = await this.ensureDatabase();
    const transaction = db.transaction('enregistrements', 'readonly');
    const store = transaction.objectStore('enregistrements');
    const index = store.index('type');
    
    const records = await index.getAll('ENR');
    const allData: any[] = [];
    
    // Éviter le débordement de pile avec des données volumineuses
    for (const record of records) {
      if (record.data && Array.isArray(record.data)) {
        this.appendArrayChunked(allData, record.data);
      }
    }
    
    console.log(`📊 Récupération de ${allData.length} enregistrements ENR`);
    return allData;
  }

  // Récupérer toutes les données ANO
  async getAllAnoData(): Promise<any[]> {
    const db = await this.ensureDatabase();
    const transaction = db.transaction('enregistrements', 'readonly');
    const store = transaction.objectStore('enregistrements');
    const index = store.index('type');
    
    const records = await index.getAll('ANO');
    const allData: any[] = [];
    
    // Éviter le débordement de pile avec des données volumineuses
    for (const record of records) {
      if (record.data && Array.isArray(record.data)) {
        this.appendArrayChunked(allData, record.data);
      }
    }
    
    console.log(`📊 Récupération de ${allData.length} enregistrements ANO`);
    return allData;
  }

  // Récupérer les données par ID
  async getDataById(id: number): Promise<any> {
    const db = await this.ensureDatabase();
    const transaction = db.transaction('enregistrements', 'readonly');
    const store = transaction.objectStore('enregistrements');
    
    const record = await store.get(id);
    return record;
  }

  // Supprimer des données par ID
  async deleteDataById(id: number): Promise<void> {
    const db = await this.ensureDatabase();
    const transaction = db.transaction('enregistrements', 'readwrite');
    const store = transaction.objectStore('enregistrements');
    
    await store.delete(id);
    console.log(`🗑️ Données supprimées, ID: ${id}`);
  }

  // === OPÉRATIONS SUR LES SESSIONS ===

  // Créer une nouvelle session
  async createSession(name: string, enrFileId: number, anoFileId: number, description?: string): Promise<number> {
    const db = await this.ensureDatabase();
    const transaction = db.transaction('sessions', 'readwrite');
    const store = transaction.objectStore('sessions');
    
    const session = {
      name: name,
      enrFileId: enrFileId,
      anoFileId: anoFileId,
      createdDate: new Date(),
      description: description
    };
    
    const id = await store.add(session);
    console.log(`📁 Session créée: ${name}, ID: ${id}`);
    return id as number;
  }

  // Récupérer toutes les sessions
  async getAllSessions(): Promise<any[]> {
    const db = await this.ensureDatabase();
    const transaction = db.transaction('sessions', 'readonly');
    const store = transaction.objectStore('sessions');
    
    const sessions = await store.getAll();
    console.log(`📁 Récupération de ${sessions.length} sessions`);
    return sessions;
  }

  // Récupérer une session par ID
  async getSessionById(id: number): Promise<any> {
    const db = await this.ensureDatabase();
    const transaction = db.transaction('sessions', 'readonly');
    const store = transaction.objectStore('sessions');
    
    const session = await store.get(id);
    return session;
  }

  // === OPÉRATIONS DE MAINTENANCE ===

  // Vider toutes les données
  async clearAllData(): Promise<void> {
    const db = await this.ensureDatabase();
    
    // Vider les enregistrements
    const enrTransaction = db.transaction('enregistrements', 'readwrite');
    const enrStore = enrTransaction.objectStore('enregistrements');
    await enrStore.clear();
    
    // Vider les sessions
    const sessionTransaction = db.transaction('sessions', 'readwrite');
    const sessionStore = sessionTransaction.objectStore('sessions');
    await sessionStore.clear();
    
    console.log('🗑️ Toutes les données supprimées');
  }

  // Obtenir les statistiques de la base de données
  async getDatabaseStats(): Promise<any> {
    const db = await this.ensureDatabase();
    
    const enrTransaction = db.transaction('enregistrements', 'readonly');
    const enrStore = enrTransaction.objectStore('enregistrements');
    const enrCount = await enrStore.count();
    
    const sessionTransaction = db.transaction('sessions', 'readonly');
    const sessionStore = sessionTransaction.objectStore('sessions');
    const sessionCount = await sessionStore.count();
    
    return {
      totalRecords: enrCount,
      totalSessions: sessionCount,
      databaseName: this.DB_NAME,
      version: this.DB_VERSION
    };
  }

  // Exporter toutes les données
  async exportAllData(): Promise<any> {
    const enrData = await this.getAllEnrData();
    const anoData = await this.getAllAnoData();
    const sessions = await this.getAllSessions();
    
    return {
      enrData: enrData,
      anoData: anoData,
      sessions: sessions,
      exportDate: new Date(),
      totalEnrRecords: enrData.length,
      totalAnoRecords: anoData.length,
      totalSessions: sessions.length
    };
  }

  // Ajout: appending sécurisée par chunks pour éviter Maximum call stack size exceeded
  private appendArrayChunked(target: any[], source: any[], chunkSize: number = 5000): void {
    for (let i = 0; i < source.length; i += chunkSize) {
      const chunk = source.slice(i, i + chunkSize);
      // Utiliser push avec spread sur des petits chunks limite la taille des arguments
      target.push(...chunk);
    }
  }
}

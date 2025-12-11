import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';

export interface EnrData {
  prestataire: string;
  agent: string;
  login: string;
  nombre_enregistrements: number;
  date: string;
  [key: string]: any;
}

export interface AnoData {
  prestataire: string;
  agent: string;
  login: string;
  nombre_anomalies: number;
  type_anomalie: string;
  date: string;
  [key: string]: any;
}

export interface ProcessedData {
  enrData: EnrData[];
  anoData: AnoData[];
  summary: {
    totalEnr: number;
    totalAno: number;
    tauxGlobal: number;
    prestataires: string[];
    agents: string[];
  };
}

@Injectable({
  providedIn: 'root'
})
export class ExcelProcessorService {

  constructor() { }

  async processFiles(enrFile: File, anoFile: File): Promise<ProcessedData> {
    try {
      // Lire les fichiers Excel
      const enrData = await this.readExcelFile(enrFile, 'ENR');
      const anoData = await this.readExcelFile(anoFile, 'ANO');

      // Calculer le résumé
      const summary = this.calculateSummary(enrData, anoData);

      return {
        enrData,
        anoData,
        summary
      };
    } catch (error) {
      console.error('Erreur lors du traitement des fichiers:', error);
      throw error;
    }
  }

  private async readExcelFile(file: File, type: 'ENR' | 'ANO'): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e: any) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          
          // Prendre la première feuille
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          
          // Convertir en JSON
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
          
          // Traiter les données selon le type
          const processedData = this.processSheetData(jsonData, type);
          resolve(processedData);
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => reject(new Error('Erreur lors de la lecture du fichier'));
      reader.readAsArrayBuffer(file);
    });
  }

  private processSheetData(jsonData: any[][], type: 'ENR' | 'ANO'): any[] {
    if (jsonData.length < 2) {
      throw new Error(`Le fichier ${type} ne contient pas assez de données`);
    }

    // Prendre la première ligne comme en-têtes
    const headers = jsonData[0] as string[];
    const dataRows = jsonData.slice(1) as any[][];

    // Mapper les colonnes (adaptable selon la structure de vos fichiers)
    const columnMapping = this.getColumnMapping(headers, type);

    return dataRows.map((row, index) => {
      const rowData: any = {};
      
      headers.forEach((header, colIndex) => {
        const mappedKey = columnMapping[header.toLowerCase()] || header.toLowerCase();
        rowData[mappedKey] = row[colIndex];
      });

      // Ajouter des valeurs par défaut si nécessaire
      if (type === 'ENR') {
        rowData.nombre_enregistrements = this.parseNumber(rowData.nombre_enregistrements) || 0;
      } else {
        rowData.nombre_anomalies = this.parseNumber(rowData.nombre_anomalies) || 0;
      }

      return rowData;
    }).filter(row => row.prestataire && row.login); // Filtrer les lignes vides
  }

  private getColumnMapping(headers: string[], type: 'ENR' | 'ANO'): { [key: string]: string } {
    const mapping: { [key: string]: string } = {};
    
    headers.forEach(header => {
      const lowerHeader = header.toLowerCase();
      
      // Mapping flexible pour différents formats de colonnes
      if (lowerHeader.includes('prestataire') || lowerHeader.includes('prest')) {
        mapping[lowerHeader] = 'prestataire';
      } else if (lowerHeader.includes('agent') || lowerHeader.includes('nom')) {
        mapping[lowerHeader] = 'agent';
      } else if (lowerHeader.includes('login') || lowerHeader.includes('user')) {
        mapping[lowerHeader] = 'login';
      } else if (lowerHeader.includes('enr') || lowerHeader.includes('enregistrement')) {
        mapping[lowerHeader] = 'nombre_enregistrements';
      } else if (lowerHeader.includes('ano') || lowerHeader.includes('anomalie')) {
        mapping[lowerHeader] = 'nombre_anomalies';
      } else if (lowerHeader.includes('type')) {
        mapping[lowerHeader] = 'type_anomalie';
      } else if (lowerHeader.includes('date')) {
        mapping[lowerHeader] = 'date';
      }
    });

    return mapping;
  }

  private parseNumber(value: any): number {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = parseFloat(value.replace(/[^\d.-]/g, ''));
      return isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  }

  private calculateSummary(enrData: EnrData[], anoData: AnoData[]): any {
    const totalEnr = enrData.reduce((sum, item) => sum + item.nombre_enregistrements, 0);
    const totalAno = anoData.reduce((sum, item) => sum + item.nombre_anomalies, 0);
    const tauxGlobal = totalEnr > 0 ? (totalAno / totalEnr) * 100 : 0;

    const prestataires = [...new Set([...enrData.map(item => item.prestataire), ...anoData.map(item => item.prestataire)])];
    const agents = [...new Set([...enrData.map(item => item.agent), ...anoData.map(item => item.agent)])];

    return {
      totalEnr,
      totalAno,
      tauxGlobal,
      prestataires,
      agents
    };
  }

  // Méthode pour calculer les taux d'anomalie par prestataire et agent
  calculateAnomalyRates(enrData: EnrData[], anoData: AnoData[]): any[] {
    const rates: any[] = [];
    
    // Grouper par prestataire et agent
    const groupedData = new Map<string, { enr: number, ano: number, prestataire: string, agent: string, login: string }>();
    
    // Compter les enregistrements
    enrData.forEach(item => {
      const key = `${item.prestataire}-${item.agent}-${item.login}`;
      if (!groupedData.has(key)) {
        groupedData.set(key, {
          prestataire: item.prestataire,
          agent: item.agent,
          login: item.login,
          enr: 0,
          ano: 0
        });
      }
      groupedData.get(key)!.enr += item.nombre_enregistrements;
    });
    
    // Compter les anomalies
    anoData.forEach(item => {
      const key = `${item.prestataire}-${item.agent}-${item.login}`;
      if (groupedData.has(key)) {
        groupedData.get(key)!.ano += item.nombre_anomalies;
      }
    });
    
    // Calculer les taux
    groupedData.forEach((data, key) => {
      const taux = data.enr > 0 ? (data.ano / data.enr) * 100 : 0;
      rates.push({
        ...data,
        taux: taux
      });
    });
    
    return rates.sort((a, b) => b.taux - a.taux); // Trier par taux décroissant
  }
}

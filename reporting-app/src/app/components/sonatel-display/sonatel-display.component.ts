import { Component, Input, OnInit, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatTabsModule } from '@angular/material/tabs';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { UploadResponse } from '../../services/file-upload.service';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

@Component({
  selector: 'app-sonatel-display',
  standalone: true,
  imports: [
    CommonModule, 
    MatCardModule, 
    MatTableModule, 
    MatButtonModule, 
    MatIconModule, 
    MatTooltipModule,
    MatTabsModule,
    MatChipsModule,
    MatProgressBarModule
  ],
  templateUrl: './sonatel-display.component.html',
  styleUrls: ['./sonatel-display.component.css']
})
export class SonatelDisplayComponent implements OnInit, OnChanges {
  @Input() results: UploadResponse | null = null;
  
  // Colonnes pour les tableaux
  enrColumns = ['prestataire', 'agent', 'login', 'nombre_enregistrements', 'date'];
  anoColumns = ['prestataire', 'agent', 'login', 'nombre_anomalies', 'type_anomalie', 'date'];
  ratesColumns = ['prestataire', 'agent', 'login', 'enr', 'ano', 'taux'];
  
  // Données groupées par prestataire
  groupedByPrestataire: { [key: string]: any } = {};
  prestataires: string[] = [];
  
  // Données filtrées
  filteredEnrData: any[] = [];
  filteredAnoData: any[] = [];
  filteredRatesData: any[] = [];
  
  selectedPrestataire = 'Tous';
  selectedAgent = 'Tous';
  
  // Résumé global
  globalSummary: any = null;

  ngOnInit(): void {
    if (this.results) {
      this.processData();
    }
  }

  ngOnChanges(): void {
    if (this.results) {
      this.processData();
    }
  }

  private processData(): void {
    if (!this.results) return;

    // Grouper par prestataire
    this.groupedByPrestataire = {};
    this.prestataires = [...new Set(this.results.summary.prestataires as string[])];
    
    this.prestataires.forEach(prestataire => {
      this.groupedByPrestataire[prestataire] = {
        enrData: this.results!.enrData.filter((item: any) => item.prestataire === prestataire),
        anoData: this.results!.anoData.filter((item: any) => item.prestataire === prestataire),
        ratesData: this.results!.anomalyRates.filter((item: any) => item.prestataire === prestataire)
      };
    });

    // Initialiser les données filtrées
    this.applyFilters();
    
    // Calculer le résumé global
    this.calculateGlobalSummary();
  }

  private applyFilters(): void {
    let enrData = this.results!.enrData;
    let anoData = this.results!.anoData;
    let ratesData = this.results!.anomalyRates;

    // Filtrer par prestataire
    if (this.selectedPrestataire !== 'Tous') {
      enrData = enrData.filter((item: any) => item.prestataire === this.selectedPrestataire);
      anoData = anoData.filter((item: any) => item.prestataire === this.selectedPrestataire);
      ratesData = ratesData.filter((item: any) => item.prestataire === this.selectedPrestataire);
    }

    // Filtrer par agent
    if (this.selectedAgent !== 'Tous') {
      enrData = enrData.filter((item: any) => item.agent === this.selectedAgent);
      anoData = anoData.filter((item: any) => item.agent === this.selectedAgent);
      ratesData = ratesData.filter((item: any) => item.agent === this.selectedAgent);
    }

    this.filteredEnrData = enrData;
    this.filteredAnoData = anoData;
    this.filteredRatesData = ratesData;
  }

  private calculateGlobalSummary(): void {
    const totalEnr = this.filteredEnrData.reduce((sum, item) => sum + (item.nombre_enregistrements || 0), 0);
    const totalAno = this.filteredAnoData.reduce((sum, item) => sum + (item.nombre_anomalies || 0), 0);
    const tauxGlobal = totalEnr > 0 ? (totalAno / totalEnr) * 100 : 0;

    this.globalSummary = {
      totalEnr,
      totalAno,
      tauxGlobal,
      nombrePrestataires: new Set(this.filteredEnrData.map(item => item.prestataire)).size,
      nombreAgents: new Set(this.filteredEnrData.map(item => item.agent)).size
    };
  }

  onPrestataireChange(prestataire: string): void {
    this.selectedPrestataire = prestataire;
    this.selectedAgent = 'Tous'; // Reset agent filter
    this.applyFilters();
    this.calculateGlobalSummary();
  }

  onAgentChange(agent: string): void {
    this.selectedAgent = agent;
    this.applyFilters();
    this.calculateGlobalSummary();
  }

  getTauxClass(taux: number): string {
    if (taux > 10) return 'taux-high';
    if (taux > 5) return 'taux-medium';
    return 'taux-low';
  }

  formatTaux(taux: number): string {
    return `${taux.toFixed(2)}%`;
  }

  getAgentsForPrestataire(): string[] {
    if (this.selectedPrestataire === 'Tous') {
      return [...new Set(this.results!.enrData.map((item: any) => item.agent))];
    }
    return [...new Set(this.results!.enrData
      .filter((item: any) => item.prestataire === this.selectedPrestataire)
      .map((item: any) => item.agent))];
  }

  exportToExcel(): void {
    if (!this.results) return;

    const wb = XLSX.utils.book_new();
    
    // Feuille des enregistrements
    const enrData = [
      ['ENREGISTREMENTS - SONATEL'],
      ['Prestataire', 'Agent', 'Login', 'Nombre d\'enregistrements', 'Date'],
      ...this.filteredEnrData.map(item => [
        item.prestataire,
        item.agent,
        item.login,
        item.nombre_enregistrements,
        item.date
      ])
    ];
    const enrWs = XLSX.utils.aoa_to_sheet(enrData);
    XLSX.utils.book_append_sheet(wb, enrWs, 'Enregistrements');

    // Feuille des anomalies
    const anoData = [
      ['ANOMALIES - SONATEL'],
      ['Prestataire', 'Agent', 'Login', 'Nombre d\'anomalies', 'Type d\'anomalie', 'Date'],
      ...this.filteredAnoData.map(item => [
        item.prestataire,
        item.agent,
        item.login,
        item.nombre_anomalies,
        item.type_anomalie,
        item.date
      ])
    ];
    const anoWs = XLSX.utils.aoa_to_sheet(anoData);
    XLSX.utils.book_append_sheet(wb, anoWs, 'Anomalies');

    // Feuille des taux
    const ratesData = [
      ['TAUX D\'ANOMALIES - SONATEL'],
      ['Prestataire', 'Agent', 'Login', 'Enregistrements', 'Anomalies', 'Taux (%)'],
      ...this.filteredRatesData.map(item => [
        item.prestataire,
        item.agent,
        item.login,
        item.enr,
        item.ano,
        item.taux.toFixed(2)
      ])
    ];
    const ratesWs = XLSX.utils.aoa_to_sheet(ratesData);
    XLSX.utils.book_append_sheet(wb, ratesWs, 'Taux d\'anomalies');

    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, `rapport_sonatel_${new Date().toISOString().split('T')[0]}.xlsx`);
  }

  getTauxColor(taux: number): string {
    if (taux > 10) return '#f44336'; // Rouge
    if (taux > 5) return '#ff9800';  // Orange
    return '#4caf50'; // Vert
  }

  // Méthode pour accéder à Math dans le template
  get Math() {
    return Math;
  }
}

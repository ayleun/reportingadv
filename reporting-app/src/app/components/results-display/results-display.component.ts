import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { VirtualScrollTableComponent } from '../virtual-scroll-table/virtual-scroll-table.component';
import { UploadResponse } from '../../services/file-upload.service';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

@Component({
  selector: 'app-results-display',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatTableModule, MatButtonModule, MatIconModule, MatTooltipModule, VirtualScrollTableComponent],
  templateUrl: './results-display.component.html',
  styleUrls: ['./results-display.component.css']
})
export class ResultsDisplayComponent implements OnInit {
  @Input() results: UploadResponse | null = null;
  
  groupedData: { [key: string]: { [key: string]: any[] } } = {};
  drKeys: string[] = [];
  
  displayedColumns = ['login', 'enr', 'ano', 'taux'];

  ngOnInit(): void {
    if (this.results) {
      this.groupDataByDR();
    }
  }

  ngOnChanges(): void {
    if (this.results) {
      this.groupDataByDR();
    }
  }

  private groupDataByDR(): void {
    if (!this.results) return;

    // Grouper toutes les données par DR puis par login (chaque login une seule fois)
    this.groupedData = {};
    this.drKeys = Object.keys(this.results);
    
    this.drKeys.forEach(drKey => {
      this.groupedData[drKey] = this.groupAndAggregateByLogin(this.results![drKey].data);
    });
  }

  private groupAndAggregateByLogin(data: any[]): { [key: string]: any[] } {
    // Grouper directement par login et agréger les données
    const groupedByLogin = data.reduce((acc, item) => {
      if (!acc[item.login]) {
        acc[item.login] = {
          dr: item.dr,
          login: item.login,
          enr: 0,
          ano: 0,
          taux: 0
        };
      }
      // Compter les enregistrements (ENR) et les anomalies (ANO)
      acc[item.login].enr += item.enr;
      acc[item.login].ano += item.ano;
      return acc;
    }, {} as { [key: string]: any });

    // Convertir en format tableau et calculer les taux
    const result: { [key: string]: any[] } = {};
    const drKey = data.length > 0 ? data[0].dr : 'UNKNOWN';
    
    result[drKey] = Object.values(groupedByLogin).map((item: any) => {
      // Calculer le taux d'anomalie
      item.taux = item.enr > 0 ? (item.ano / item.enr) * 100 : 0;
      return item;
    });

    return result;
  }

  getTauxClass(taux: number): string {
    if (taux > 10) return 'taux-high';
    if (taux > 5) return 'taux-medium';
    return 'taux-low';
  }

  formatTaux(taux: number): string {
    return `${taux.toFixed(2)}%`;
  }

  getDRKeysForDR(drKey: string): string[] {
    return Object.keys(this.groupedData[drKey] || {}).sort();
  }

  exportToExcel(): void {
    if (!this.results) return;

    const wb = XLSX.utils.book_new();
    
    // Créer une feuille pour chaque DR
    this.drKeys.forEach(drKey => {
      const drData = [
        [`${drKey.toUpperCase()} - Résultats`],
        ['Total Global', 'ENR', 'ANO', 'TAUX'],
        ['', this.results![drKey].total.enr, this.results![drKey].total.ano, this.results![drKey].total.taux],
        [''],
        ['Détail par DR'],
        ['DR', 'Login', 'ENR', 'ANO', 'TAUX']
      ];
      
      this.results![drKey].data.forEach(item => {
        drData.push([item.dr, item.login, item.enr, item.ano, item.taux]);
      });

      const ws = XLSX.utils.aoa_to_sheet(drData);
      XLSX.utils.book_append_sheet(wb, ws, drKey.toUpperCase());
    });

    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, 'resultats_rapport.xlsx');
  }

  exportToPDF(): void {
    // Pour l'export PDF, on peut utiliser une librairie comme jsPDF
    // Pour l'instant, on affiche un message
    alert('Fonctionnalité d\'export PDF à implémenter');
  }
}

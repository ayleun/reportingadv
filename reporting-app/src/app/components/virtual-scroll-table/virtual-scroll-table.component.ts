import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

@Component({
  selector: 'app-virtual-scroll-table',
  standalone: true,
  imports: [CommonModule, MatTableModule, MatPaginatorModule, MatProgressSpinnerModule],
  template: `
    <div class="virtual-scroll-container">
      <div *ngIf="isLoading" class="loading-container">
        <mat-spinner diameter="30"></mat-spinner>
        <p>Chargement des données...</p>
      </div>
      
      <div *ngIf="!isLoading" class="table-container">
        <table mat-table [dataSource]="paginatedData" class="results-table">
          <ng-container matColumnDef="login">
            <th mat-header-cell *matHeaderCellDef>Login</th>
            <td mat-cell *matCellDef="let element">{{ element.login }}</td>
          </ng-container>

          <ng-container matColumnDef="enr">
            <th mat-header-cell *matHeaderCellDef>ENR</th>
            <td mat-cell *matCellDef="let element">{{ element.enr | number }}</td>
          </ng-container>

          <ng-container matColumnDef="ano">
            <th mat-header-cell *matHeaderCellDef>ANO</th>
            <td mat-cell *matCellDef="let element">{{ element.ano | number }}</td>
          </ng-container>

          <ng-container matColumnDef="taux">
            <th mat-header-cell *matHeaderCellDef>TAUX</th>
            <td mat-cell *matCellDef="let element" [ngClass]="getTauxClass(element.taux)">
              {{ formatTaux(element.taux) }}
            </td>
          </ng-container>

          <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
        </table>

        <mat-paginator
          [length]="totalItems"
          [pageSize]="pageSize"
          [pageSizeOptions]="[10, 25, 50, 100, 200]"
          (page)="onPageChange($event)"
          showFirstLastButtons>
        </mat-paginator>
      </div>
    </div>
  `,
  styles: [`
    .virtual-scroll-container {
      width: 100%;
    }
    
    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 20px;
    }
    
    .table-container {
      width: 100%;
    }
    
    .results-table {
      width: 100%;
    }
    
    .taux-high {
      background-color: #ffebee;
      color: #c62828;
      font-weight: bold;
    }
    
    .taux-medium {
      background-color: #fce4ec;
      color: #ad1457;
    }
    
    .taux-low {
      background-color: #f3e5f5;
      color: #7b1fa2;
    }
  `]
})
export class VirtualScrollTableComponent implements OnInit {
  @Input() data: any[] = [];
  @Input() displayedColumns: string[] = ['login', 'enr', 'ano', 'taux'];
  
  paginatedData: any[] = [];
  totalItems = 0;
  pageSize = 25;
  currentPage = 0;
  isLoading = false;

  ngOnInit(): void {
    this.updatePaginatedData();
  }

  ngOnChanges(): void {
    this.updatePaginatedData();
  }

  private updatePaginatedData(): void {
    this.isLoading = true;
    
    // Simuler un délai de chargement pour les grandes quantités
    setTimeout(() => {
      this.totalItems = this.data.length;
      const startIndex = this.currentPage * this.pageSize;
      const endIndex = startIndex + this.pageSize;
      this.paginatedData = this.data.slice(startIndex, endIndex);
      this.isLoading = false;
    }, 100);
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.updatePaginatedData();
  }

  getTauxClass(taux: number): string {
    if (taux > 10) return 'taux-high';
    if (taux > 5) return 'taux-medium';
    return 'taux-low';
  }

  formatTaux(taux: number): string {
    return `${taux.toFixed(2)}%`;
  }
}















































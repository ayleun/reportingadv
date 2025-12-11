import { Component, Input, Output, EventEmitter, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

export interface TableData {
  [key: string]: any;
}

@Component({
  selector: 'app-paginated-table',
  standalone: true,
  imports: [CommonModule, MatTableModule, MatPaginatorModule, MatButtonModule, MatIconModule],
  templateUrl: './paginated-table.component.html',
  styleUrls: ['./paginated-table.component.css']
})
export class PaginatedTableComponent implements OnInit, OnChanges {
  @Input() data: TableData[] = [];
  @Input() columns: string[] = [];
  @Input() pageSize = 10;
  @Input() pageSizeOptions = [5, 10, 25, 50];
  @Input() showPaginator = true;
  @Input() getTauxClass: (taux: number) => string = () => '';
  @Input() formatTaux: (taux: number) => string = (taux) => `${taux}%`;

  @Output() pageChange = new EventEmitter<PageEvent>();

  displayedData: TableData[] = [];
  currentPage = 0;
  totalLength = 0;

  ngOnInit(): void {
    this.updateDisplayedData();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] || changes['pageSize']) {
      this.updateDisplayedData();
    }
  }

  private updateDisplayedData(): void {
    this.totalLength = this.data.length;
    const startIndex = this.currentPage * this.pageSize;
    const endIndex = startIndex + this.pageSize;
    this.displayedData = this.data.slice(startIndex, endIndex);
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.updateDisplayedData();
    this.pageChange.emit(event);
  }

  getColumnValue(row: TableData, column: string): any {
    return row[column];
  }

  isTauxColumn(column: string): boolean {
    return column.toLowerCase() === 'taux';
  }
}















































import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

@Component({
  selector: 'app-file-upload',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatCardModule, MatIconModule, MatProgressBarModule],
  templateUrl: './file-upload.component.html',
  styleUrls: ['./file-upload.component.css']
})
export class FileUploadComponent {
  @Output() filesSelected = new EventEmitter<{enr: File | null, ano: File | null}>();
  
  enrFile: File | null = null;
  anoFile: File | null = null;
  isUploading = false;
  uploadProgress = 0;

  onFileSelected(event: Event, fileType: 'enr' | 'ano'): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      if (file.name.toLowerCase().endsWith('.xlsx')) {
        if (fileType === 'enr') {
          this.enrFile = file;
        } else {
          this.anoFile = file;
        }
        this.emitFiles();
      } else {
        alert('Veuillez sélectionner un fichier Excel (.xlsx)');
      }
    }
  }

  removeFile(fileType: 'enr' | 'ano'): void {
    if (fileType === 'enr') {
      this.enrFile = null;
    } else {
      this.anoFile = null;
    }
    this.emitFiles();
  }

  private emitFiles(): void {
    this.filesSelected.emit({
      enr: this.enrFile,
      ano: this.anoFile
    });
  }

  setUploading(isUploading: boolean): void {
    this.isUploading = isUploading;
    this.uploadProgress = isUploading ? 0 : 100;
  }

  setProgress(progress: number): void {
    this.uploadProgress = progress;
  }
}


import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FileUploadComponent } from './file-upload.component';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

describe('FileUploadComponent', () => {
  let component: FileUploadComponent;
  let fixture: ComponentFixture<FileUploadComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FileUploadComponent, MatButtonModule, MatCardModule, MatIconModule, MatProgressBarModule]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FileUploadComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should emit files when both files are selected', () => {
    spyOn(component.filesSelected, 'emit');
    
    const mockFile1 = new File(['test1'], 'test1.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const mockFile2 = new File(['test2'], 'test2.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    
    component.drv1File = mockFile1;
    component.drv2File = mockFile2;
    component.emitFiles();
    
    expect(component.filesSelected.emit).toHaveBeenCalledWith({
      drv1: mockFile1,
      drv2: mockFile2
    });
  });

  it('should reject non-Excel files', () => {
    const mockFile = new File(['test'], 'test.txt', { type: 'text/plain' });
    
    // Simuler la sélection d'un fichier non-Excel
    const event = {
      target: {
        files: [mockFile]
      }
    } as any;
    
    component.onFileSelected(event, 'drv1');
    
    expect(component.drv1File).toBeNull();
  });
});















































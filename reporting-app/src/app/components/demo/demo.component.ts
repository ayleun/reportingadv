import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';

@Component({
  selector: 'app-demo',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatCardModule, MatIconModule, MatTabsModule],
  templateUrl: './demo.component.html',
  styleUrls: ['./demo.component.css']
})
export class DemoComponent {
  demoData = [
    { taux: 3.2, class: 'taux-low', description: 'Taux normal (≤ 5%)' },
    { taux: 7.8, class: 'taux-medium', description: 'Taux élevé (> 5% et ≤ 10%)' },
    { taux: 12.5, class: 'taux-high', description: 'Taux critique (> 10%)' }
  ];

  features = [
    {
      icon: 'upload_file',
      title: 'Upload de fichiers',
      description: 'Sélectionnez facilement vos fichiers Excel DRV1 et DRV2'
    },
    {
      icon: 'analytics',
      title: 'Analyse des données',
      description: 'Visualisez les totaux globaux et les détails par DR'
    },
    {
      icon: 'format_paint',
      title: 'Mise en forme conditionnelle',
      description: 'Codes couleur automatiques selon les seuils de performance'
    },
    {
      icon: 'download',
      title: 'Export des résultats',
      description: 'Téléchargez vos rapports en Excel ou PDF'
    },
    {
      icon: 'phone_android',
      title: 'Design responsive',
      description: 'Interface adaptée à tous les écrans'
    },
    {
      icon: 'speed',
      title: 'Performance optimisée',
      description: 'Gestion efficace de grandes quantités de données'
    }
  ];
}















































import { Injectable } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

export interface NotificationConfig {
  position: 'top' | 'bottom';
  align: 'left' | 'center' | 'right';
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  duration?: number;
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  constructor(private snackBar: MatSnackBar) {}

  /**
   * Affiche une notification
   * @param position Position verticale (top/bottom)
   * @param align Alignement horizontal (left/center/right)
   * @param type Type de notification (success/error/warning/info)
   * @param title Titre de la notification
   * @param message Message de la notification
   * @param duration Durée d'affichage en ms (défaut: 5000)
   */
  showNotification(
    position: 'top' | 'bottom',
    align: 'left' | 'center' | 'right',
    type: 'success' | 'error' | 'warning' | 'info',
    title: string,
    message: string,
    duration: number = 5000
  ): void {
    const panelClass = this.getPanelClass(type);
    const horizontalPosition = this.getHorizontalPosition(align);
    const verticalPosition = position;

    this.snackBar.open(
      `${title}: ${message}`,
      'Fermer',
      {
        duration,
        horizontalPosition,
        verticalPosition,
        panelClass: [panelClass, 'custom-snackbar']
      }
    );
  }

  /**
   * Notification de succès
   */
  showSuccess(title: string, message: string, duration?: number): void {
    this.showNotification('top', 'right', 'success', title, message, duration);
  }

  /**
   * Notification d'erreur
   */
  showError(title: string, message: string, duration?: number): void {
    this.showNotification('top', 'right', 'error', title, message, duration);
  }

  /**
   * Notification d'avertissement
   */
  showWarning(title: string, message: string, duration?: number): void {
    this.showNotification('top', 'right', 'warning', title, message, duration);
  }

  /**
   * Notification d'information
   */
  showInfo(title: string, message: string, duration?: number): void {
    this.showNotification('top', 'right', 'info', title, message, duration);
  }

  /**
   * Obtient la classe CSS pour le type de notification
   */
  private getPanelClass(type: string): string {
    switch (type) {
      case 'success':
        return 'success-snackbar';
      case 'error':
        return 'error-snackbar';
      case 'warning':
        return 'warning-snackbar';
      case 'info':
        return 'info-snackbar';
      default:
        return 'default-snackbar';
    }
  }

  /**
   * Obtient la position horizontale pour MatSnackBar
   */
  private getHorizontalPosition(align: string): 'start' | 'center' | 'end' {
    switch (align) {
      case 'left':
        return 'start';
      case 'center':
        return 'center';
      case 'right':
        return 'end';
      default:
        return 'end';
    }
  }
}








































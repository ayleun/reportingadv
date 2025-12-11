# Tables View Component

## Description
Ce composant affiche tous les tableaux de données (ENR, ANO et Performance par DRV) sur une page dédiée pour une meilleure lisibilité et organisation.

## Fonctionnalités

### 1. Tableau de Performance par DRV
- Affichage en grille responsive (6 tableaux côte à côte sur grand écran)
- Pour chaque DRV, affiche :
  - LOGIN (nom de l'agent)
  - ENR (nombre d'enregistrements)
  - ANO (nombre d'anomalies)
  - TAUX (taux d'anomalies avec code couleur)
- Code couleur :
  - Vert : taux ≤ 0,5%
  - Orange : taux entre 0,5% et 2%
  - Rouge : taux > 2%

### 2. Tableau ENR (Enregistrements)
- Affichage paginé de toutes les données d'enregistrements
- Pagination configurable (10, 25, 50, 100 éléments par page)
- Toutes les colonnes du fichier source sont affichées

### 3. Tableau ANO (Anomalies)
- Affichage paginé de toutes les données d'anomalies
- Pagination configurable (10, 25, 50, 100 éléments par page)
- Toutes les colonnes du fichier source sont affichées

## Navigation
- **Depuis Upload Table** : Bouton "Voir les tableaux" dans la barre de succès
- **Depuis Upload Table** : Bouton "Accéder à la page des tableaux" dans la section dédiée
- **Retour** : Bouton "Retour" dans le header pour revenir à la page d'upload

## Routes
- URL : `/tables-view`
- Titre : "Visualisation des Tableaux"

## Dépendances
- **DataSharingService** : Récupère les données partagées depuis la page d'upload
- **DatabaseService** : Charge les données depuis IndexedDB si non disponibles dans le service
- **NotificationService** : Affiche les notifications

## Chargement des données
Le composant charge les données dans l'ordre suivant :
1. Essaie de récupérer depuis `DataSharingService` (données en mémoire)
2. Si non disponible, charge depuis la base de données IndexedDB
3. Si aucune donnée n'est trouvée, affiche un message et un bouton pour retourner à l'upload

## Style
- Couleur principale : Orange (#ef6c00) - conforme au thème de l'application
- Design responsive
- Scrollbar personnalisée pour les tableaux DRV
- Hover effects sur les lignes de tableaux

## Performance
- Pagination pour limiter le nombre de lignes affichées
- Utilisation de ChangeDetectionStrategy.OnPush
- Sticky headers pour les tableaux DRV
























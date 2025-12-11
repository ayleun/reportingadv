# Composant Upload & Tableau

Ce composant permet d'uploader des fichiers Excel/CSV et de visualiser les données dans un tableau interactif avec DataTables.

## Fonctionnalités

### 🚀 Upload de fichiers
- Support des formats Excel (.xlsx, .xls) et CSV (.csv)
- Validation de la taille et du type de fichier
- Traitement local des fichiers (pas besoin de backend)
- Indicateur de progression

### 📊 Visualisation des données
- Tableau interactif avec DataTables
- Tri, recherche et pagination
- Export en Excel, PDF et copie
- Colonnes dynamiques basées sur les données
- Statistiques en temps réel

### 🎨 Interface utilisateur
- Design moderne avec thème orange SONATEL
- Interface responsive
- Notifications toast
- États de chargement
- Cartes de statistiques

## Utilisation

### Navigation
1. Accédez à la page via le lien "Upload & Tableau" dans la navigation
2. Ou naviguez directement vers `/upload-table`

### Upload d'un fichier
1. Cliquez sur "Sélectionner un fichier"
2. Choisissez un fichier Excel ou CSV
3. Cliquez sur "Uploader"
4. Les données s'affichent automatiquement dans le tableau

### Fonctionnalités du tableau
- **Recherche** : Utilisez la barre de recherche pour filtrer les données
- **Tri** : Cliquez sur les en-têtes de colonnes pour trier
- **Pagination** : Naviguez entre les pages avec les contrôles en bas
- **Export** : Utilisez les boutons d'export (Excel, PDF, Copie)

### Statistiques
Le composant affiche automatiquement :
- Nombre total d'enregistrements
- Nombre de colonnes
- Bouton d'export rapide
- Indicateur de performance

## Structure des fichiers

```
upload-table/
├── upload-table.component.ts    # Logique du composant
├── upload-table.component.html  # Template HTML
├── upload-table.component.css   # Styles CSS
└── README.md                   # Documentation
```

## Services utilisés

- **FileUploadService** : Gestion de l'upload et du traitement des fichiers
- **PerformanceService** : Optimisation et monitoring des performances
- **NotificationService** : Affichage des notifications

## Configuration

### Formats supportés
- Excel : `.xlsx`, `.xls`
- CSV : `.csv`

### Limites
- Taille maximale : 10MB (configurable)
- Colonnes : Illimitées
- Lignes : Optimisé pour de grandes quantités

## Personnalisation

### Thème
Le composant utilise le thème orange SONATEL :
- Couleur principale : `#ef6c00`
- Couleur secondaire : `#d84315`

### DataTables
Configuration personnalisée avec :
- Pagination complète
- Boutons d'export
- Interface en français
- Design responsive

## Dépannage

### Problèmes courants
1. **Fichier non reconnu** : Vérifiez le format (.xlsx, .xls, .csv)
2. **Erreur de traitement** : Vérifiez que le fichier n'est pas corrompu
3. **Tableau vide** : Assurez-vous que le fichier contient des données

### Logs
Les erreurs sont affichées dans la console du navigateur et via les notifications toast.

## Développement

### Ajout de nouveaux formats
Modifiez le service `FileUploadService` pour ajouter le support d'autres formats.

### Personnalisation du tableau
Modifiez `dtOptions` dans le composant pour personnaliser DataTables.

### Styles
Les styles sont dans `upload-table.component.css` avec des variables CSS pour faciliter la personnalisation.








































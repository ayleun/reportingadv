# Application de Rapport de Performance

Cette application Angular permet d'uploader des fichiers Excel et d'afficher des rapports de performance avec une mise en forme conditionnelle.

## Fonctionnalités

- **Upload de fichiers** : Interface pour sélectionner 2 fichiers Excel (.xlsx)
- **Traitement des données** : Appel à l'API backend `/upload`
- **Affichage des résultats** : 2 blocs côte à côte (DRV1 et DRV2)
- **Mise en forme conditionnelle** :
  - TAUX > 10% → fond rouge
  - TAUX > 5% → fond rose clair
  - Sinon → fond blanc
- **Export** : Boutons pour exporter en Excel ou PDF
- **Design responsive** : Interface adaptée mobile et desktop

## Structure des données

Chaque bloc affiche :
- **Total global** : ENR, ANO, TAUX
- **Tableaux groupés par DR** contenant : Login, ENR, ANO, TAUX

## Installation

```bash
# Installer les dépendances
npm install

# Démarrer l'application
npm start
```

L'application sera accessible sur `http://localhost:4200`

## Configuration API

Pour utiliser l'API backend réelle, modifiez le fichier `src/app/services/file-upload.service.ts` :

1. Commentez la ligne de simulation
2. Décommentez le code de l'API réelle
3. Ajustez l'URL de l'API selon votre configuration

## Technologies utilisées

- Angular 17
- Angular Material
- RxJS
- XLSX (pour l'export Excel)
- File-saver (pour le téléchargement)

## Performance

L'application est optimisée pour gérer jusqu'à 10 000 lignes de données grâce à :
- Virtualisation des tableaux
- Pagination automatique
- Lazy loading des composants
- Optimisation des changements de détection
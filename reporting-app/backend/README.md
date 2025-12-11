# Backend - Application de Rapport de Performance

## Installation

```bash
# Installer les dépendances
npm install

# Démarrer le serveur
npm start

# Démarrer en mode développement (avec nodemon)
npm run dev
```

## API Endpoints

### POST /api/upload
Upload de deux fichiers Excel (DRV1 = ENR, DRV2 = ANO), création d'une session et calcul des taux

**Body (multipart/form-data):**
- `drv1`: Fichier Excel (.xlsx) ENR
- `drv2`: Fichier Excel (.xlsx) ANO

**Response (extrait):**
```
{
  "session": { "id": 1, "name": "session-1", "summary": { "enr": 1000, "ano": 80, "taux": 8.0 } },
  "files": [ { ..drv1.. }, { ..drv2.. } ],
  "rates": { "total": { "enr": 1000, "ano": 80, "taux": 8.0 }, "details": [ ... ] }
}
```

### POST /api/upload/single
Upload d'un seul fichier (métadonnées enregistrées)

Body: `file` (multipart/form-data)

### GET /api/files
Liste des fichiers uploadés (métadonnées)

### GET /api/files/:id
Détails d'un fichier

### DELETE /api/files/:id
Supprime un fichier et sa ressource disque s'il existe

### GET /api/sessions
Liste des sessions

### GET /api/sessions/:id
Détails d'une session

### DELETE /api/sessions/:id
Supprime une session

### GET /api/rates/:sessionId
Recalcule et retourne les taux (global + détails) pour la session donnée

### GET /api/health
Vérification de l'état du serveur

**Response:**
```json
{
  "status": "OK",
  "message": "Serveur en cours d'exécution"
}
```

## Configuration

- Port: 3000 (par défaut)
- Taille max des fichiers: 10MB
- Formats acceptés: .xlsx uniquement

## Stockage

- Fichiers upload: `backend/uploads/`
- Données (JSON) persistées: `backend/data/db.json`


































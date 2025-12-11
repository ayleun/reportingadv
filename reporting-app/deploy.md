# 🚀 Guide de Déploiement

## Déploiement avec Docker

### 1. Build de l'image
```bash
docker build -t reporting-app .
```

### 2. Exécution du conteneur
```bash
docker run -p 80:80 reporting-app
```

### 3. Avec docker-compose
```bash
docker-compose up -d
```

## Déploiement manuel

### 1. Build de production
```bash
npm run build:prod
```

### 2. Serveur web
Copiez le contenu du dossier `dist/reporting-app` vers votre serveur web.

### 3. Configuration Nginx
```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /var/www/reporting-app;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

## Variables d'environnement

### Développement
```bash
export API_URL=http://localhost:3000/api
export NODE_ENV=development
```

### Production
```bash
export API_URL=https://your-api-domain.com/api
export NODE_ENV=production
```

## Monitoring et logs

### 1. Logs d'application
```bash
# Docker
docker logs reporting-app

# PM2
pm2 logs reporting-app
```

### 2. Métriques de performance
- Utilisez les outils de développement du navigateur
- Surveillez les temps de chargement
- Vérifiez l'utilisation mémoire

## Sécurité

### 1. Headers de sécurité
```nginx
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "no-referrer-when-downgrade" always;
```

### 2. HTTPS
Configurez un certificat SSL pour la production.

### 3. CORS
Configurez CORS sur votre API backend.

## Maintenance

### 1. Mise à jour
```bash
git pull origin main
npm install
npm run build:prod
```

### 2. Sauvegarde
Sauvegardez régulièrement :
- Base de données
- Fichiers uploadés
- Configuration

### 3. Monitoring
- Surveillez les erreurs 500
- Vérifiez l'espace disque
- Contrôlez la charge CPU/RAM















































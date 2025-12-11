# 🔧 Guide de Résolution des Problèmes

## ❌ Erreurs courantes et solutions

### 1. "ng: command not found" ou "ng: command is not recognized"

**Problème :** Angular CLI n'est pas installé ou pas dans le PATH.

**Solution :**
```bash
# Installer Angular CLI globalement
npm install -g @angular/cli

# Vérifier l'installation
ng version
```

### 2. "npm error Missing script: start"

**Problème :** Vous êtes dans le mauvais répertoire.

**Solution :**
```bash
# Naviguer vers le bon répertoire
cd reporting-app

# Vérifier que vous êtes dans le bon dossier
ls package.json
```

### 3. "This command is not available when running the Angular CLI outside a workspace"

**Problème :** Vous n'êtes pas dans un projet Angular.

**Solution :**
```bash
# Vérifier que vous êtes dans le bon répertoire
cd reporting-app

# Vérifier la présence d'angular.json
ls angular.json
```

### 4. Erreurs de compilation TypeScript

**Problème :** Types manquants ou erreurs de syntaxe.

**Solution :**
```bash
# Installer les types manquants
npm install --save-dev @types/file-saver

# Nettoyer et réinstaller
rm -rf node_modules package-lock.json
npm install

# Recompiler
ng build
```

### 5. Erreurs de port déjà utilisé

**Problème :** Le port 4200 est déjà utilisé.

**Solution :**
```bash
# Utiliser un autre port
ng serve --port 4201

# Ou tuer le processus utilisant le port
netstat -ano | findstr :4200
taskkill /PID <PID> /F
```

### 6. Erreurs de mémoire

**Problème :** Node.js manque de mémoire.

**Solution :**
```bash
# Augmenter la limite de mémoire
set NODE_OPTIONS=--max_old_space_size=4096
ng serve
```

## ✅ Vérifications préalables

### 1. Vérifier Node.js
```bash
node --version
# Doit afficher v16.x.x ou plus récent
```

### 2. Vérifier npm
```bash
npm --version
# Doit afficher 8.x.x ou plus récent
```

### 3. Vérifier Angular CLI
```bash
ng version
# Doit afficher la version d'Angular CLI
```

### 4. Vérifier les dépendances
```bash
npm list
# Ne doit pas afficher d'erreurs
```

## 🚀 Démarrage rapide

### Option 1 : Script automatique
```bash
# Exécuter le script de vérification
check-errors.bat

# Démarrer l'application
start.bat
```

### Option 2 : Commandes manuelles
```bash
# Naviguer vers le projet
cd reporting-app

# Installer les dépendances
npm install

# Démarrer l'application
ng serve
```

## 🔍 Diagnostic avancé

### 1. Logs détaillés
```bash
# Compilation avec logs détaillés
ng build --verbose

# Serveur avec logs détaillés
ng serve --verbose
```

### 2. Nettoyage complet
```bash
# Supprimer node_modules et package-lock.json
rm -rf node_modules package-lock.json

# Nettoyer le cache npm
npm cache clean --force

# Réinstaller tout
npm install

# Recompiler
ng build
```

### 3. Vérification de l'environnement
```bash
# Vérifier les variables d'environnement
echo $NODE_ENV
echo $PATH

# Vérifier les ports utilisés
netstat -an | findstr :4200
```

## 📞 Support

Si les problèmes persistent :

1. **Vérifiez les logs** dans la console
2. **Consultez la documentation** Angular
3. **Vérifiez les versions** de Node.js et npm
4. **Testez sur un autre port** si nécessaire

## 🎯 Solutions rapides

### Redémarrage complet
```bash
# Arrêter tous les processus Node.js
taskkill /f /im node.exe

# Nettoyer et redémarrer
rm -rf node_modules package-lock.json
npm install
ng serve
```

### Port alternatif
```bash
# Utiliser le port 4201
ng serve --port 4201
```

### Mode développement
```bash
# Démarrer en mode développement
ng serve --configuration development
```















































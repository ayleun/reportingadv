# 📖 Guide d'utilisation - Nouvelle page Tableaux

## 🎯 Comment accéder aux tableaux

### Méthode 1 : Depuis la page d'upload (après chargement des données)
1. Chargez vos fichiers ENR et ANO dans la page d'upload
2. Une fois les données chargées, vous verrez apparaître un bouton **"Voir les tableaux"** dans la barre verte de succès
3. Cliquez sur ce bouton pour accéder à la page des tableaux

### Méthode 2 : Via le lien dans la section tableaux
1. Après le chargement des données, descendez jusqu'à la section des tableaux
2. Vous verrez un message informatif avec un bouton **"Accéder à la page des tableaux"**
3. Cliquez sur ce bouton

### Méthode 3 : Navigation directe
1. Accédez directement à l'URL : `http://localhost:4200/tables-view`
2. Si des données sont disponibles (en mémoire ou en base de données), elles seront affichées automatiquement

## 📊 Que contient la nouvelle page ?

### 1️⃣ Tableaux de Performance par DRV
**Description :** Vue d'ensemble des performances de chaque agent par Direction Régionale (DRV)

**Colonnes :**
- **LOGIN** : Identifiant de l'agent
- **ENR** : Nombre d'enregistrements effectués
- **ANO** : Nombre d'anomalies détectées
- **TAUX** : Taux d'anomalies (avec code couleur)

**Code couleur du taux :**
- 🟢 **Vert** (≤ 0,5%) : Performance excellente
- 🟠 **Orange** (0,5% - 2%) : Performance bonne
- 🔴 **Rouge** (> 2%) : Performance à améliorer

**Affichage :**
- Sur grand écran : plusieurs tableaux DRV côte à côte
- Sur mobile : tableaux empilés verticalement

### 2️⃣ Tableau ENR (Enregistrements)
**Description :** Détails de tous les enregistrements

**Fonctionnalités :**
- Affichage paginé (10, 25, 50, 100 lignes par page)
- Navigation entre les pages
- Affichage du nombre total de lignes
- Header orange distinctif

### 3️⃣ Tableau ANO (Anomalies)
**Description :** Détails de toutes les anomalies

**Fonctionnalités :**
- Affichage paginé (10, 25, 50, 100 lignes par page)
- Navigation entre les pages
- Affichage du nombre total de lignes
- Header orange distinctif

## 🔄 Navigation

### Retour à la page d'upload
Cliquez sur le bouton **"Retour"** dans le header de la page (en haut à droite)

## ⚙️ Options de pagination

### Changer le nombre de lignes affichées
1. Localisez le sélecteur "Afficher: [10▼] éléments"
2. Cliquez sur la liste déroulante
3. Choisissez : 10, 25, 50 ou 100 éléments

### Naviguer entre les pages
1. Utilisez les boutons **◀** et **▶** pour page précédente/suivante
2. Cliquez directement sur un numéro de page
3. Les pages visibles s'ajustent automatiquement (affiche max 5 numéros)

## 💡 Astuces

### Scroll dans les tableaux DRV
- Chaque tableau DRV a une hauteur maximale de 400px
- Si plus de données, utilisez le scroll vertical (scrollbar personnalisée orange)
- Les en-têtes (LOGIN, ENR, ANO, TAUX) restent visibles lors du scroll

### Chargement automatique
- Si vous avez déjà chargé des données dans la session
- Elles seront automatiquement disponibles sur la page tableaux
- Même après un rafraîchissement de page (données en IndexedDB)

### État vide
Si aucune donnée n'est disponible :
- Un message informatif s'affiche
- Un bouton "Retour à l'upload" vous redirige pour charger des fichiers

## 🖥️ Raccourcis clavier (navigateur)

- **F5** : Rafraîchir la page
- **Ctrl + Click** sur les boutons : Ouvrir dans un nouvel onglet
- **Alt + ←** : Page précédente (retour)

## 📱 Utilisation mobile

### Sur smartphone/tablette
- Les tableaux DRV s'empilent verticalement
- Scroll horizontal activé pour les tableaux larges
- Boutons de pagination adaptés pour le tactile
- Contrôles de taille optimisés

## ❓ Résolution de problèmes

### Problème : Aucune donnée affichée
**Solution :**
1. Retournez à la page d'upload
2. Chargez vos fichiers ENR et ANO
3. Attendez que la barre verte de succès apparaisse
4. Cliquez sur "Voir les tableaux"

### Problème : Les tableaux DRV sont vides
**Cause possible :** Les données ne contiennent pas de colonne DRV/DR
**Solution :** Vérifiez que vos fichiers contiennent une colonne nommée "DRV", "DR" ou équivalent

### Problème : Pagination ne fonctionne pas
**Solution :** Rafraîchissez la page (F5)

## 🎨 Personnalisation

### Thème orange
Tous les éléments utilisent la couleur orange (#ef6c00) conformément au thème de l'application :
- Headers des cartes
- Boutons primaires
- Scrollbar personnalisée
- Code couleur "bon" dans les tableaux DRV

## 📊 Exemple de workflow complet

1. **Page d'upload** → Charger fichiers ENR et ANO
2. **Vérification** → Voir les statistiques et graphiques
3. **Navigation** → Cliquer sur "Voir les tableaux"
4. **Page tableaux** → Consulter les détails par DRV, ENR et ANO
5. **Analyse** → Identifier les agents à faible/fort taux d'anomalies
6. **Retour** → Bouton "Retour" pour charger d'autres données

---

**Pour toute question ou problème, consultez la documentation technique dans `NOUVELLE_PAGE_TABLEAUX.md`**
























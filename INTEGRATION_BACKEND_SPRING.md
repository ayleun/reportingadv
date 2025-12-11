# 🔄 Intégration Backend Spring - Guide Complet

## 📋 Vue d'ensemble

L'application Angular est maintenant configurée pour persister toutes les données dans un backend Spring, permettant de **conserver les fichiers même si vous changez de page ou fermez le navigateur**.

## 🎯 Fonctionnalités

### ✅ **Sauvegarde automatique**
- **Double sauvegarde** : IndexedDB (local) + Backend Spring (persistant)
- **Session de travail** : Les fichiers sont liés par session
- **Persistance garantie** : Les données restent même après fermeture du navigateur

### ✅ **Chargement intelligent**
1. **Session courante** : Charge depuis le service de partage de données (en mémoire)
2. **Backend Spring** : Charge les dernières données depuis le serveur
3. **IndexedDB** : Fallback vers la base locale si le backend n'est pas disponible

## 🚀 Configuration

### **1. URL du Backend**

Modifiez l'URL dans `backend-api.service.ts` :

```typescript
private apiUrl = 'http://localhost:8080/api'; // Port de votre Spring Boot
```

### **2. Endpoints Backend Requis**

Votre backend Spring doit exposer les endpoints suivants :

#### **POST `/api/data/enr`** - Upload données ENR
```json
Request Body:
{
  "fileName": "file_name.xlsx",
  "fileType": "ENR",
  "data": [...]
}

Response:
{
  "id": 1,
  "fileName": "file_name.xlsx",
  "fileType": "ENR",
  "data": [...],
  "uploadDate": "2024-01-01T00:00:00"
}
```

#### **POST `/api/data/ano`** - Upload données ANO
```json
Request Body:
{
  "fileName": "file_name.xlsx",
  "fileType": "ANO",
  "data": [...]
}

Response:
{
  "id": 1,
  "fileName": "file_name.xlsx",
  "fileType": "ANO",
  "data": [...],
  "uploadDate": "2024-01-01T00:00:00"
}
```

#### **POST `/api/sessions`** - Créer une session
```json
Request Body:
{
  "name": "Session 01/01/2024",
  "enrDataId": 1,
  "anoDataId": 2,
  "description": "Description optionnelle"
}

Response:
{
  "id": 1,
  "name": "Session 01/01/2024",
  "enrDataId": 1,
  "anoDataId": 2,
  "description": "...",
  "createdDate": "2024-01-01T00:00:00"
}
```

#### **GET `/api/data/enr/latest`** - Dernières données ENR
```json
Response:
{
  "id": 1,
  "fileName": "file_name.xlsx",
  "fileType": "ENR",
  "data": [...],
  "uploadDate": "2024-01-01T00:00:00"
}
```

#### **GET `/api/data/ano/latest`** - Dernières données ANO
```json
Response:
{
  "id": 1,
  "fileName": "file_name.xlsx",
  "fileType": "ANO",
  "data": [...],
  "uploadDate": "2024-01-01T00:00:00"
}
```

#### **GET `/api/sessions`** - Toutes les sessions
```json
Response:
[
  {
    "id": 1,
    "name": "Session 01/01/2024",
    "enrDataId": 1,
    "anoDataId": 2,
    "createdDate": "2024-01-01T00:00:00"
  }
]
```

#### **GET `/api/health`** - Health check
```json
Response:
{
  "status": "OK",
  "message": "Backend is running"
}
```

## 📁 Structure des Entités

### **Entité Data (ENR/ANO)**
```java
@Entity
public class Data {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    private String fileName;
    private String fileType; // "ENR" ou "ANO"
    
    @Column(columnDefinition = "TEXT")
    private String data; // JSON string
    
    @Temporal(TemporalType.TIMESTAMP)
    private Date uploadDate;
    
    // getters/setters
}
```

### **Entité Session**
```java
@Entity
public class Session {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    private String name;
    private Long enrDataId;
    private Long anoDataId;
    private String description;
    
    @Temporal(TemporalType.TIMESTAMP)
    private Date createdDate;
    
    // getters/setters
}
```

## 🔧 Exemple de Controller Spring

```java
@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "http://localhost:4200")
public class DataController {
    
    @Autowired
    private DataService dataService;
    
    @PostMapping("/data/enr")
    public ResponseEntity<Data> uploadEnrData(@RequestBody DataRequest request) {
        Data data = dataService.saveEnrData(request);
        return ResponseEntity.ok(data);
    }
    
    @PostMapping("/data/ano")
    public ResponseEntity<Data> uploadAnoData(@RequestBody DataRequest request) {
        Data data = dataService.saveAnoData(request);
        return ResponseEntity.ok(data);
    }
    
    @GetMapping("/data/enr/latest")
    public ResponseEntity<Data> getLatestEnrData() {
        Data data = dataService.getLatestEnrData();
        return ResponseEntity.ok(data);
    }
    
    @GetMapping("/data/ano/latest")
    public ResponseEntity<Data> getLatestAnoData() {
        Data data = dataService.getLatestAnoData();
        return ResponseEntity.ok(data);
    }
    
    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> health() {
        Map<String, String> response = new HashMap<>();
        response.put("status", "OK");
        response.put("message", "Backend is running");
        return ResponseEntity.ok(response);
    }
}

@RestController
@RequestMapping("/api/sessions")
@CrossOrigin(origins = "http://localhost:4200")
public class SessionController {
    
    @Autowired
    private SessionService sessionService;
    
    @PostMapping
    public ResponseEntity<Session> createSession(@RequestBody SessionRequest request) {
        Session session = sessionService.createSession(request);
        return ResponseEntity.ok(session);
    }
    
    @GetMapping
    public ResponseEntity<List<Session>> getAllSessions() {
        List<Session> sessions = sessionService.getAllSessions();
        return ResponseEntity.ok(sessions);
    }
}
```

## ✅ Avantages de cette architecture

1. **Persistance garantie** : Les données sont sauvegardées dans une base de données
2. **Accès multi-navigateurs** : Les données sont accessibles depuis n'importe quel navigateur
3. **Historique** : Conservation de toutes les sessions de travail
4. **Scalabilité** : Le backend peut gérer plusieurs utilisateurs
5. **Fallback** : Si le backend est indisponible, IndexedDB prend le relais

## 🎯 Workflow

### **Upload de fichiers**
1. L'utilisateur upload 2 fichiers (ENR + ANO)
2. Les données sont traitées côté Angular
3. **Double sauvegarde** :
   - IndexedDB (navigation locale)
   - Backend Spring (persistance globale)

### **Chargement de données**
1. **Priorité 1** : Session en mémoire (navigation rapide)
2. **Priorité 2** : Backend Spring (données persistées)
3. **Priorité 3** : IndexedDB (fallback local)

## 🚨 Dépannage

### **Backend non accessible**
- Vérifiez que le serveur Spring est démarré
- Vérifiez l'URL dans `backend-api.service.ts`
- Vérifiez CORS dans le backend Spring
- L'application basculera automatiquement sur IndexedDB

### **Erreur CORS**
Ajoutez dans votre Spring Boot :
```java
@Configuration
public class CorsConfig {
    @Bean
    public WebMvcConfigurer corsConfigurer() {
        return new WebMvcConfigurer() {
            @Override
            public void addCorsMappings(CorsRegistry registry) {
                registry.addMapping("/api/**")
                        .allowedOrigins("http://localhost:4200")
                        .allowedMethods("GET", "POST", "PUT", "DELETE")
                        .allowedHeaders("*");
            }
        };
    }
}
```

## 📝 Notes importantes

- ⚠️ **Données volumineuses** : Les données sont stockées sous forme de JSON. Pour de très gros fichiers, envisagez d'utiliser une base de données NoSQL (MongoDB) ou un stockage de fichiers.
- 🔒 **Sécurité** : Ajoutez une authentification pour protéger les endpoints
- 🚀 **Performance** : Mettez en cache les requêtes fréquentes

---

**🎉 Votre application est maintenant prête pour la production avec persistance complète !**


















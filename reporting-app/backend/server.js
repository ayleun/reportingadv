const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const XLSX = require('xlsx');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 3001;

const MAX_BODY_SIZE = process.env.JSON_LIMIT || '200mb';

app.use(express.json({ limit: MAX_BODY_SIZE }));
app.use(express.urlencoded({ extended: true, limit: MAX_BODY_SIZE }));

// Ensure storage directories exist
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

// Very light JSON persistence
function readDb() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      return { files: [], sessions: [], seq: 1 };
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(raw || '{"files":[],"sessions":[],"seq":1}');
  } catch (e) {
    console.error('Erreur lecture DB:', e);
    return { files: [], sessions: [], seq: 1 };
  }
}

function writeDb(db) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (e) {
    console.error('Erreur écriture DB:', e);
  }
}

function nextId(db) {
  const id = db.seq || 1;
  db.seq = id + 1;
  return id;
}

function safeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function normalizeHeaders(headers) {
  return headers.map(h => (typeof h === 'string' ? h.trim().toLowerCase() : ''));
}

// Parse XLSX: returns array of objects with normalized keys
function parseXlsx(filePath) {
  const workbook = XLSX.readFile(filePath, { cellDates: false, cellNF: false, cellText: false, raw: true });
  const sheetName = workbook.SheetNames[0];
  const ws = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  if (rows.length < 2) return [];
  const headers = normalizeHeaders(rows[0]);
  const result = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = row[idx];
    });
    result.push(obj);
  }
  return result;
}

// Compute totals and rates from data; tries to detect columns for enr/ano and group keys
function computeRates(enrRows, anoRows) {
  // Detect columns
  const getKeys = (rows) => (rows && rows[0] ? Object.keys(rows[0]) : []);
  const enrKeys = getKeys(enrRows).map(k => k.toLowerCase());
  const anoKeys = getKeys(anoRows).map(k => k.toLowerCase());

  const enrCol = ['enr', 'enregistrement', 'enregistrements', 'count_enr'].find(k => enrKeys.includes(k)) || 'enr';
  const anoCol = ['ano', 'anomalie', 'anomalies', 'count_ano'].find(k => anoKeys.includes(k)) || 'ano';

  // Grouping preference: dr then prestataire then login if present
  const groupCols = ['dr', 'direction', 'prestataire', 'fournisseur', 'agence', 'login', 'agent'];
  const groupBy = groupCols.filter(c => enrKeys.includes(c) || anoKeys.includes(c));

  // Index ano by group key for fast lookup
  const makeKey = (row) => groupBy.map(c => String((row[c] ?? '')).trim()).join('||');
  const anoMap = new Map();
  for (const row of anoRows || []) {
    const key = makeKey(row);
    const current = anoMap.get(key) || 0;
    anoMap.set(key, current + safeNumber(row[anoCol]));
  }

  let totalEnr = 0;
  let totalAno = 0;
  const details = [];
  for (const row of enrRows || []) {
    const key = makeKey(row);
    const enr = safeNumber(row[enrCol]);
    const ano = safeNumber(anoMap.get(key) || 0);
    totalEnr += enr;
    totalAno += ano;
    const detail = { enr, ano };
    for (const c of groupBy) detail[c] = row[c];
    detail.taux = totalEnr > 0 ? Number(((ano / (enr || 1)) * 100).toFixed(2)) : 0;
    details.push(detail);
  }

  const tauxGlobal = totalEnr > 0 ? Number(((totalAno / totalEnr) * 100).toFixed(2)) : 0;
  return {
    total: { enr: totalEnr, ano: totalAno, taux: tauxGlobal },
    details
  };
}

// MySQL pool (phpMyAdmin local default)
const MYSQL_CONFIG = {
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'reporting_bd',
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0
};

let mysqlPool = null;
async function getPool() {
  if (!mysqlPool) {
    mysqlPool = mysql.createPool(MYSQL_CONFIG);
    await initTables();
  }
  return mysqlPool;
}

async function initTables() {
  const pool = mysql.createPool(MYSQL_CONFIG);
  // Tables simples, compatibles avec l'existant: colonnes minimales + donnees_json
  await pool.query(`CREATE TABLE IF NOT EXISTS enregistrements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    file_name VARCHAR(255) NULL,
    donnees_json LONGTEXT NULL,
    date_import DATETIME NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);

  await pool.query(`CREATE TABLE IF NOT EXISTS anomalies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    file_name VARCHAR(255) NULL,
    donnees_json LONGTEXT NULL,
    date_import DATETIME NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);

  await pool.query(`CREATE TABLE IF NOT EXISTS sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    enr_id INT NULL,
    ano_id INT NULL,
    created_date DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    description VARCHAR(500) NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);
}

// Helpers DB
async function insertJson(table, fileName, data) {
  const pool = await getPool();
  const [res] = await pool.query(
    `INSERT INTO ${table} (file_name, donnees_json, date_import) VALUES (?, ?, NOW())`,
    [fileName || null, JSON.stringify(data || []),]
  );
  return res.insertId;
}

async function createSessionRow(name, enrId, anoId, description) {
  const pool = await getPool();
  const [res] = await pool.query(
    `INSERT INTO sessions (name, enr_id, ano_id, created_date, description) VALUES (?, ?, ?, NOW(), ?)`,
    [name, enrId || null, anoId || null, description || null]
  );
  return res.insertId;
}

async function readDashboard() {
  const pool = await getPool();
  const [[enrCount]] = await pool.query(`SELECT COUNT(*) AS cnt FROM enregistrements`);
  const [[anoCount]] = await pool.query(`SELECT COUNT(*) AS cnt FROM anomalies`);
  const [[sessCount]] = await pool.query(`SELECT COUNT(*) AS cnt FROM sessions`);
  return {
    totals: { enregistrements: enrCount.cnt, anomalies: anoCount.cnt, sessions: sessCount.cnt }
  };
}

// Middleware
app.use(cors());
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});
app.use(express.json());

// Configuration de multer pour l'upload de fichiers
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
      cb(null, true);
    } else {
      cb(new Error('Seuls les fichiers Excel (.xlsx) sont autorisés'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB max
  }
});

// Utilitaire: extraire deux fichiers (drv1, drv2) quelle que soit la forme d'envoi
function extractDrvFiles(req) {
  // Cas upload.fields
  if (req.files && !Array.isArray(req.files)) {
    const drv1 = req.files.drv1?.[0];
    const drv2 = req.files.drv2?.[0];
    return { drv1, drv2 };
  }
  // Cas upload.any() → tableau
  if (Array.isArray(req.files)) {
    // Essayer de repérer par champ name
    let drv1 = req.files.find(f => f.fieldname === 'drv1');
    let drv2 = req.files.find(f => f.fieldname === 'drv2');
    // Sinon, prendre les deux premiers fichiers Excel
    const excelFiles = req.files.filter(f => f.mimetype?.includes('spreadsheetml'));
    if (!drv1 && excelFiles[0]) drv1 = excelFiles[0];
    if (!drv2 && excelFiles[1]) drv2 = excelFiles[1];
    return { drv1, drv2 };
  }
  return { drv1: null, drv2: null };
}

// Upload de 2 fichiers ENR/ANO + création de session + calcul taux
app.post('/api/upload', upload.any(), (req, res) => {
  try {
    const { drv1, drv2 } = extractDrvFiles(req);
    if (!drv1 || !drv2) {
      return res.status(400).json({ error: 'Les deux fichiers sont requis (drv1, drv2)' });
    }

    const db = readDb();
    const drv1File = drv1;
    const drv2File = drv2;

    const drv1Id = nextId(db);
    const drv2Id = nextId(db);

    db.files.push({
      id: drv1Id,
      originalName: drv1File.originalname,
      storedName: path.basename(drv1File.path || drv1File.filename || ''),
      type: 'DRV1',
      size: drv1File.size,
      uploadedAt: new Date().toISOString(),
      path: drv1File.path || path.join(UPLOAD_DIR, drv1File.filename)
    });

    db.files.push({
      id: drv2Id,
      originalName: drv2File.originalname,
      storedName: path.basename(drv2File.path || drv2File.filename || ''),
      type: 'DRV2',
      size: drv2File.size,
      uploadedAt: new Date().toISOString(),
      path: drv2File.path || path.join(UPLOAD_DIR, drv2File.filename)
    });

    const enrRows = parseXlsx(drv1File.path || path.join(UPLOAD_DIR, drv1File.filename));
    const anoRows = parseXlsx(drv2File.path || path.join(UPLOAD_DIR, drv2File.filename));
    const rates = computeRates(enrRows, anoRows);

    const sessionId = nextId(db);
    const session = {
      id: sessionId,
      name: `session-${sessionId}`,
      drv1FileId: drv1Id,
      drv2FileId: drv2Id,
      createdDate: new Date().toISOString(),
      summary: rates.total
    };
    db.sessions.push(session);
    writeDb(db);

    res.json({
      session,
      files: [db.files.find(f => f.id === drv1Id), db.files.find(f => f.id === drv2Id)],
      rates
    });
  } catch (error) {
    console.error('Erreur lors du traitement:', error);
    res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

// GET informatif pour éviter les 404 lors d'un accès direct depuis le navigateur
app.get('/api/upload', (req, res) => {
  res.status(405).json({
    error: 'Method Not Allowed',
    message: 'Utilisez POST /api/upload avec form-data: drv1 (xlsx), drv2 (xlsx)'
  });
});

// Alias sans préfixe /api pour compatibilité éventuelle
app.post('/upload', upload.any(), (req, res, next) => {
  req.url = '/api/upload';
  next();
});

// Aide au diagnostic: lister quelques routes
app.get('/api', (req, res) => {
  res.json({
    endpoints: [
      'POST /api/upload',
      'POST /upload',
      'POST /api/data/enr',
      'POST /api/data/ano',
      'POST /api/sessions',
      'GET /api/data/dashboard',
      'GET /api/health',
      'GET /api/files',
      'GET /api/sessions',
      'GET /api/rates/:sessionId'
    ]
  });
});

// ====== API de persistance (compat Spring) ======
app.post('/api/data/enr', async (req, res) => {
  try {
    const { fileName, data } = req.body || {};
    const id = await insertJson('enregistrements', fileName, data);
    res.json({ id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Erreur insertion ENR' });
  }
});

app.post('/api/data/ano', async (req, res) => {
  try {
    const { fileName, data } = req.body || {};
    const id = await insertJson('anomalies', fileName, data);
    res.json({ id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Erreur insertion ANO' });
  }
});

app.post('/api/sessions', async (req, res) => {
  try {
    const { name, enrDataId, anoDataId, description } = req.body || {};
    const id = await createSessionRow(name || `session-${Date.now()}`, enrDataId, anoDataId, description);
    res.json({ id, name, enrDataId, anoDataId, description });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Erreur création session' });
  }
});

app.get('/api/data/dashboard', async (req, res) => {
  try {
    const dash = await readDashboard();
    res.json(dash);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Erreur dashboard' });
  }
});

// Upload d'un fichier unique (garde compatibilité)
app.post('/api/upload/single', upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Aucun fichier reçu' });
    const db = readDb();
    const id = nextId(db);
    const meta = {
      id,
      originalName: req.file.originalname,
      storedName: path.basename(req.file.path || req.file.filename || ''),
      type: 'UNKNOWN',
      size: req.file.size,
      uploadedAt: new Date().toISOString(),
      path: req.file.path || path.join(UPLOAD_DIR, req.file.filename)
    };
    db.files.push(meta);
    writeDb(db);
    res.json({ file: meta });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

// Lister tous les fichiers
app.get('/api/files', (req, res) => {
  const db = readDb();
  res.json(db.files);
});

// Récupérer un fichier par id (métadonnées)
app.get('/api/files/:id', (req, res) => {
  const db = readDb();
  const id = Number(req.params.id);
  const file = db.files.find(f => f.id === id);
  if (!file) return res.status(404).json({ error: 'Fichier introuvable' });
  res.json(file);
});

// Supprimer un fichier (et le fichier disque si présent)
app.delete('/api/files/:id', (req, res) => {
  const db = readDb();
  const id = Number(req.params.id);
  const idx = db.files.findIndex(f => f.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Fichier introuvable' });
  const [removed] = db.files.splice(idx, 1);
  try {
    if (removed?.path && fs.existsSync(removed.path)) fs.unlinkSync(removed.path);
  } catch (e) {
    console.warn('Suppression fichier échouée:', e?.message);
  }
  writeDb(db);
  res.json({ success: true });
});

// Sessions
app.get('/api/sessions', (req, res) => {
  const db = readDb();
  res.json(db.sessions);
});

app.get('/api/sessions/:id', (req, res) => {
  const db = readDb();
  const id = Number(req.params.id);
  const session = db.sessions.find(s => s.id === id);
  if (!session) return res.status(404).json({ error: 'Session introuvable' });
  res.json(session);
});

app.delete('/api/sessions/:id', (req, res) => {
  const db = readDb();
  const id = Number(req.params.id);
  const idx = db.sessions.findIndex(s => s.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Session introuvable' });
  db.sessions.splice(idx, 1);
  writeDb(db);
  res.json({ success: true });
});

// Calcul des taux (résumé + détails) pour une session
app.get('/api/rates/:sessionId', (req, res) => {
  try {
    const db = readDb();
    const sessionId = Number(req.params.sessionId);
    const session = db.sessions.find(s => s.id === sessionId);
    if (!session) return res.status(404).json({ error: 'Session introuvable' });

    const f1 = db.files.find(f => f.id === session.drv1FileId);
    const f2 = db.files.find(f => f.id === session.drv2FileId);
    if (!f1 || !f2) return res.status(400).json({ error: 'Fichiers de la session manquants' });

    const enrRows = parseXlsx(f1.path);
    const anoRows = parseXlsx(f2.path);
    const rates = computeRates(enrRows, anoRows);
    res.json(rates);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

// Route de santé
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Serveur en cours d\'exécution' });
});

// Démarrage du serveur
app.listen(PORT, () => {
  console.log(`Serveur backend démarré sur le port ${PORT}`);
  console.log(`API disponible sur http://localhost:${PORT}/api`);
});

// 404 handler explicite
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    method: req.method,
    path: req.originalUrl,
    hint: 'Vérifiez le port et le chemin. Essayez GET /api ou GET /api/health',
    available: ['/api', '/api/health', 'POST /api/upload']
  });
});


































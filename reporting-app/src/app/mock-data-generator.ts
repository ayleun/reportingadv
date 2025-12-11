import { UploadResponse } from './services/file-upload.service';

// Générateur de données de test pour simuler de grandes quantités
export function generateMockData(): UploadResponse {
  const drKeys = ['drv1', 'drv2', 'drvc', 'drve', 'drvn', 'drvs', 'drvse', 'drvi', 'drvtf'];
  const logins = [
    'ext_duba2024', 'ext_duba2026', 'ext_duba2041', 'ext_duba2004', 'ext_duba2022',
    'ACAD', 'MEDINA', 'FP FATICK', 'FP BAKEL', 'Accueil Agence Bignona',
    'user001', 'user002', 'user003', 'user004', 'user005',
    'agent001', 'agent002', 'agent003', 'agent004', 'agent005',
    'admin001', 'admin002', 'admin003', 'admin004', 'admin005'
  ];

  const result: UploadResponse = {};

  drKeys.forEach(drKey => {
    const totalEnr = Math.floor(Math.random() * 50000) + 15000; // 15k-65k enregistrements
    const totalAno = Math.floor(totalEnr * (Math.random() * 0.05 + 0.01)); // 1-6% d'anomalies
    const taux = totalEnr > 0 ? (totalAno / totalEnr) * 100 : 0;

    result[drKey] = {
      total: {
        enr: totalEnr,
        ano: totalAno,
        taux: taux
      },
      data: []
    };

    // Générer des données pour chaque login
    logins.forEach(login => {
      const loginEnr = Math.floor(Math.random() * 1000) + 100; // 100-1100 enregistrements par login
      const loginAno = Math.floor(loginEnr * (Math.random() * 0.1)); // 0-10% d'anomalies par login
      
      // Créer plusieurs enregistrements pour ce login
      for (let i = 0; i < Math.min(loginEnr, 50); i++) { // Limiter à 50 enregistrements par login pour les tests
        const hasAnomaly = Math.random() < (loginAno / loginEnr);
        result[drKey].data.push({
          dr: drKey.toUpperCase(),
          login: login,
          enr: 1,
          ano: hasAnomaly ? 1 : 0,
          taux: hasAnomaly ? 100 : 0
        });
      }
    });
  });

  return result;
}

// Données de test avec les vrais totaux
export const mockUploadResponse: UploadResponse = {
  drv1: {
    total: { enr: 222051, ano: 3045, taux: 1.37 },
    data: generateMockData()['drv1'].data
  },
  drv2: {
    total: { enr: 180000, ano: 2500, taux: 1.39 },
    data: generateMockData()['drv2'].data
  },
  drvc: {
    total: { enr: 150000, ano: 2000, taux: 1.33 },
    data: generateMockData()['drvc'].data
  },
  drve: {
    total: { enr: 120000, ano: 1500, taux: 1.25 },
    data: generateMockData()['drve'].data
  },
  drvn: {
    total: { enr: 100000, ano: 1200, taux: 1.20 },
    data: generateMockData()['drvn'].data
  },
  drvs: {
    total: { enr: 80000, ano: 1000, taux: 1.25 },
    data: generateMockData()['drvs'].data
  },
  drvse: {
    total: { enr: 60000, ano: 800, taux: 1.33 },
    data: generateMockData()['drvse'].data
  },
  drvi: {
    total: { enr: 40000, ano: 600, taux: 1.50 },
    data: generateMockData()['drvi'].data
  },
  drvtf: {
    total: { enr: 20000, ano: 300, taux: 1.50 },
    data: generateMockData()['drvtf'].data
  }
};

import { UploadResponse } from './services/file-upload.service';

// Générateur de données réalistes avec des logins uniques par DR
export function generateRealisticMockData(): UploadResponse {
  const drKeys = ['drv1', 'drv2', 'drvc', 'drve', 'drvn', 'drvs', 'drvse', 'drvi', 'drvtf'];
  
  // Logins uniques pour chaque DR
  const loginsByDR = {
    drv1: ['ext_duba2024', 'ext_duba2026', 'ext_duba2041', 'ACAD', 'MEDINA', 'FP FATICK', 'FP BAKEL', 'Accueil Agence Bignona'],
    drv2: ['ext_duba2024', 'ext_duba2026', 'ext_duba2041', 'ACAD', 'MEDINA', 'FP FATICK', 'FP BAKEL', 'Accueil Agence Bignona'],
    drvc: ['ext_duba2004', 'ext_duba2022', 'ACAD', 'MEDINA', 'FP FATICK', 'FP BAKEL', 'Accueil Agence Bignona', 'user001'],
    drve: ['ext_duba2024', 'ext_duba2022', 'ACAD', 'MEDINA', 'FP FATICK', 'FP BAKEL', 'Accueil Agence Bignona', 'user002'],
    drvn: ['ext_duba2004', 'ext_duba2026', 'ACAD', 'MEDINA', 'FP FATICK', 'FP BAKEL', 'Accueil Agence Bignona', 'user003'],
    drvs: ['ext_duba2024', 'ext_duba2004', 'ACAD', 'MEDINA', 'FP FATICK', 'FP BAKEL', 'Accueil Agence Bignona', 'user004'],
    drvse: ['ext_duba2026', 'ext_duba2022', 'ACAD', 'MEDINA', 'FP FATICK', 'FP BAKEL', 'Accueil Agence Bignona', 'user005'],
    drvi: ['ext_duba2041', 'ext_duba2004', 'ACAD', 'MEDINA', 'FP FATICK', 'FP BAKEL', 'Accueil Agence Bignona', 'user006'],
    drvtf: ['ext_duba2024', 'ext_duba2026', 'ACAD', 'MEDINA', 'FP FATICK', 'FP BAKEL', 'Accueil Agence Bignona', 'user007']
  };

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

    // Générer des données pour chaque login de ce DR
    const logins = loginsByDR[drKey as keyof typeof loginsByDR];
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

// Données de test avec les vrais totaux et logins uniques
export const mockUploadResponse: UploadResponse = {
  drv1: {
    total: { enr: 222051, ano: 3045, taux: 1.37 },
    data: [
      // DRV1 - Logins uniques
      { dr: 'DRV1', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2024', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRV1', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2026', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRV1', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2041', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRV1', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ACAD', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRV1', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'MEDINA', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRV1', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP FATICK', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRV1', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'Accueil Agence Bignona', enr: 1, ano: 1, taux: 100.0 }
    ]
  },
  drv2: {
    total: { enr: 180000, ano: 2500, taux: 1.39 },
    data: [
      // DRV2 - Logins uniques
      { dr: 'DRV2', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2024', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRV2', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2026', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRV2', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2041', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRV2', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ACAD', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRV2', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP FATICK', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRV2', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'Accueil Agence Bignona', enr: 1, ano: 1, taux: 100.0 }
    ]
  },
  drvc: {
    total: { enr: 150000, ano: 2000, taux: 1.33 },
    data: [
      // DRVC - Logins uniques
      { dr: 'DRVC', login: 'ext_duba2004', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVC', login: 'ext_duba2004', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVC', login: 'ext_duba2022', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVC', login: 'ext_duba2022', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVC', login: 'ext_duba2022', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVC', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVC', login: 'ACAD', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVC', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVC', login: 'MEDINA', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVC', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVC', login: 'FP FATICK', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVC', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVC', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVC', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVC', login: 'Accueil Agence Bignona', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVC', login: 'user001', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVC', login: 'user001', enr: 1, ano: 1, taux: 100.0 }
    ]
  },
  drve: {
    total: { enr: 120000, ano: 1500, taux: 1.25 },
    data: [
      // DRVE - Logins uniques
      { dr: 'DRVE', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVE', login: 'ext_duba2024', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVE', login: 'ext_duba2022', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVE', login: 'ext_duba2022', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVE', login: 'ext_duba2022', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVE', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVE', login: 'ACAD', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVE', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVE', login: 'MEDINA', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVE', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVE', login: 'FP FATICK', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVE', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVE', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVE', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVE', login: 'Accueil Agence Bignona', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVE', login: 'user002', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVE', login: 'user002', enr: 1, ano: 1, taux: 100.0 }
    ]
  },
  drvn: {
    total: { enr: 100000, ano: 1200, taux: 1.20 },
    data: [
      // DRVN - Logins uniques
      { dr: 'DRVN', login: 'ext_duba2004', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVN', login: 'ext_duba2004', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVN', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVN', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVN', login: 'ext_duba2026', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVN', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVN', login: 'ACAD', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVN', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVN', login: 'MEDINA', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVN', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVN', login: 'FP FATICK', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVN', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVN', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVN', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVN', login: 'Accueil Agence Bignona', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVN', login: 'user003', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVN', login: 'user003', enr: 1, ano: 1, taux: 100.0 }
    ]
  },
  drvs: {
    total: { enr: 80000, ano: 1000, taux: 1.25 },
    data: [
      // DRVS - Logins uniques
      { dr: 'DRVS', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVS', login: 'ext_duba2024', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVS', login: 'ext_duba2004', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVS', login: 'ext_duba2004', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVS', login: 'ext_duba2004', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVS', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVS', login: 'ACAD', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVS', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVS', login: 'MEDINA', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVS', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVS', login: 'FP FATICK', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVS', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVS', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVS', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVS', login: 'Accueil Agence Bignona', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVS', login: 'user004', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVS', login: 'user004', enr: 1, ano: 1, taux: 100.0 }
    ]
  },
  drvse: {
    total: { enr: 60000, ano: 800, taux: 1.33 },
    data: [
      // DRVSE - Logins uniques
      { dr: 'DRVSE', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVSE', login: 'ext_duba2026', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVSE', login: 'ext_duba2022', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVSE', login: 'ext_duba2022', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVSE', login: 'ext_duba2022', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVSE', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVSE', login: 'ACAD', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVSE', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVSE', login: 'MEDINA', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVSE', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVSE', login: 'FP FATICK', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVSE', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVSE', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVSE', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVSE', login: 'Accueil Agence Bignona', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVSE', login: 'user005', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVSE', login: 'user005', enr: 1, ano: 1, taux: 100.0 }
    ]
  },
  drvi: {
    total: { enr: 40000, ano: 600, taux: 1.50 },
    data: [
      // DRVI - Logins uniques
      { dr: 'DRVI', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVI', login: 'ext_duba2041', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVI', login: 'ext_duba2004', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVI', login: 'ext_duba2004', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVI', login: 'ext_duba2004', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVI', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVI', login: 'ACAD', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVI', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVI', login: 'MEDINA', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVI', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVI', login: 'FP FATICK', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVI', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVI', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVI', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVI', login: 'Accueil Agence Bignona', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVI', login: 'user006', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVI', login: 'user006', enr: 1, ano: 1, taux: 100.0 }
    ]
  },
  drvtf: {
    total: { enr: 20000, ano: 300, taux: 1.50 },
    data: [
      // DRVTF - Logins uniques
      { dr: 'DRVTF', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVTF', login: 'ext_duba2024', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVTF', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVTF', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVTF', login: 'ext_duba2026', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVTF', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVTF', login: 'ACAD', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVTF', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVTF', login: 'MEDINA', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVTF', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVTF', login: 'FP FATICK', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVTF', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVTF', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVTF', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVTF', login: 'Accueil Agence Bignona', enr: 1, ano: 1, taux: 100.0 },
      { dr: 'DRVTF', login: 'user007', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRVTF', login: 'user007', enr: 1, ano: 1, taux: 100.0 }
    ]
  }
};















































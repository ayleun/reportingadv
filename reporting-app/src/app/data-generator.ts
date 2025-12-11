import { UploadResponse } from './services/file-upload.service';

// Générateur de données réalistes basé sur les vrais chiffres
export function generateRealisticData(): UploadResponse {
  const result: UploadResponse = {};

  // DRV1 - 222,051 enregistrements, 3,045 anomalies (1.37%)
  result.drv1 = {
    total: { enr: 222051, ano: 3045, taux: 1.37 },
    data: generateLoginData('DRV1', 222051, 3045)
  };

  // DRV2 - 180,000 enregistrements, 2,500 anomalies (1.39%)
  result.drv2 = {
    total: { enr: 180000, ano: 2500, taux: 1.39 },
    data: generateLoginData('DRV2', 180000, 2500)
  };

  return result;
}

function generateLoginData(dr: string, totalEnr: number, totalAno: number): any[] {
  const logins = [
    'ext_duba2024', 'ext_duba2026', 'ext_duba2041', 'ext_duba2004', 'ext_duba2022',
    'ACAD', 'MEDINA', 'FP FATICK', 'FP BAKEL', 'Accueil Agence Bignona',
    'user001', 'user002', 'user003', 'user004', 'user005',
    'agent001', 'agent002', 'agent003', 'agent004', 'agent005'
  ];

  const data: any[] = [];
  let remainingEnr = totalEnr;
  let remainingAno = totalAno;

  // Distribuer les enregistrements et anomalies entre les logins
  logins.forEach((login, index) => {
    const isLastLogin = index === logins.length - 1;
    
    // Calculer la part pour ce login
    const loginEnr = isLastLogin ? remainingEnr : Math.floor(totalEnr / logins.length);
    const loginAno = isLastLogin ? remainingAno : Math.floor(totalAno / logins.length);
    
    // Générer les enregistrements pour ce login
    for (let i = 0; i < loginEnr; i++) {
      const hasAnomaly = i < loginAno;
      data.push({
        dr: dr,
        login: login,
        enr: 1,
        ano: hasAnomaly ? 1 : 0,
        taux: hasAnomaly ? 100 : 0
      });
    }
    
    remainingEnr -= loginEnr;
    remainingAno -= loginAno;
  });

  return data;
}

// Données de test avec les vrais chiffres
export const mockUploadResponse: UploadResponse = generateRealisticData();















































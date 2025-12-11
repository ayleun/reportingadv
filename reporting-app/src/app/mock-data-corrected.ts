import { UploadResponse } from './services/file-upload.service';

// Données corrigées avec les vrais chiffres
export const mockUploadResponse: UploadResponse = {
  drv1: {
    total: { enr: 222051, ano: 3045, taux: 1.37 },
    data: [
      // DRV1 - Logins avec des volumes réalistes
      { dr: 'DRV1', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2024', enr: 1, ano: 1, taux: 100.0 },
      
      { dr: 'DRV1', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2026', enr: 1, ano: 1, taux: 100.0 },
      
      { dr: 'DRV1', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ext_duba2041', enr: 1, ano: 1, taux: 100.0 },
      
      { dr: 'DRV1', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'ACAD', enr: 1, ano: 1, taux: 100.0 },
      
      { dr: 'DRV1', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'MEDINA', enr: 1, ano: 1, taux: 100.0 },
      
      { dr: 'DRV1', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP FATICK', enr: 1, ano: 1, taux: 100.0 },
      
      { dr: 'DRV1', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      
      { dr: 'DRV1', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV1', login: 'Accueil Agence Bignona', enr: 1, ano: 1, taux: 100.0 }
    ]
  },
  drv2: {
    total: { enr: 180000, ano: 2500, taux: 1.39 },
    data: [
      // DRV2 - Logins avec des volumes réalistes
      { dr: 'DRV2', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2024', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2024', enr: 1, ano: 1, taux: 100.0 },
      
      { dr: 'DRV2', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2026', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2026', enr: 1, ano: 1, taux: 100.0 },
      
      { dr: 'DRV2', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2041', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ext_duba2041', enr: 1, ano: 1, taux: 100.0 },
      
      { dr: 'DRV2', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ACAD', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'ACAD', enr: 1, ano: 1, taux: 100.0 },
      
      { dr: 'DRV2', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'MEDINA', enr: 1, ano: 0, taux: 0.0 },
      
      { dr: 'DRV2', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP FATICK', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP FATICK', enr: 1, ano: 1, taux: 100.0 },
      
      { dr: 'DRV2', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'FP BAKEL', enr: 1, ano: 0, taux: 0.0 },
      
      { dr: 'DRV2', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'Accueil Agence Bignona', enr: 1, ano: 0, taux: 0.0 },
      { dr: 'DRV2', login: 'Accueil Agence Bignona', enr: 1, ano: 1, taux: 100.0 }
    ]
  }
};















































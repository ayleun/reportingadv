// Données de test pour SONATEL
export const mockEnrData = [
  { prestataire: 'Prestataire A', agent: 'Agent 1', login: 'agent1@prestataire-a.com', nombre_enregistrements: 1500, date: '2024-01-15' },
  { prestataire: 'Prestataire A', agent: 'Agent 2', login: 'agent2@prestataire-a.com', nombre_enregistrements: 1200, date: '2024-01-15' },
  { prestataire: 'Prestataire A', agent: 'Agent 3', login: 'agent3@prestataire-a.com', nombre_enregistrements: 1800, date: '2024-01-15' },
  { prestataire: 'Prestataire B', agent: 'Agent 4', login: 'agent4@prestataire-b.com', nombre_enregistrements: 2000, date: '2024-01-15' },
  { prestataire: 'Prestataire B', agent: 'Agent 5', login: 'agent5@prestataire-b.com', nombre_enregistrements: 1600, date: '2024-01-15' },
  { prestataire: 'Prestataire C', agent: 'Agent 6', login: 'agent6@prestataire-c.com', nombre_enregistrements: 1300, date: '2024-01-15' },
  { prestataire: 'Prestataire C', agent: 'Agent 7', login: 'agent7@prestataire-c.com', nombre_enregistrements: 1100, date: '2024-01-15' },
  { prestataire: 'Prestataire C', agent: 'Agent 8', login: 'agent8@prestataire-c.com', nombre_enregistrements: 1400, date: '2024-01-15' },
];

export const mockAnoData = [
  { prestataire: 'Prestataire A', agent: 'Agent 1', login: 'agent1@prestataire-a.com', nombre_anomalies: 45, type_anomalie: 'Erreur de saisie', date: '2024-01-15' },
  { prestataire: 'Prestataire A', agent: 'Agent 1', login: 'agent1@prestataire-a.com', nombre_anomalies: 30, type_anomalie: 'Données manquantes', date: '2024-01-15' },
  { prestataire: 'Prestataire A', agent: 'Agent 2', login: 'agent2@prestataire-a.com', nombre_anomalies: 20, type_anomalie: 'Erreur de saisie', date: '2024-01-15' },
  { prestataire: 'Prestataire A', agent: 'Agent 3', login: 'agent3@prestataire-a.com', nombre_anomalies: 60, type_anomalie: 'Format incorrect', date: '2024-01-15' },
  { prestataire: 'Prestataire A', agent: 'Agent 3', login: 'agent3@prestataire-a.com', nombre_anomalies: 25, type_anomalie: 'Données manquantes', date: '2024-01-15' },
  { prestataire: 'Prestataire B', agent: 'Agent 4', login: 'agent4@prestataire-b.com', nombre_anomalies: 80, type_anomalie: 'Erreur de saisie', date: '2024-01-15' },
  { prestataire: 'Prestataire B', agent: 'Agent 4', login: 'agent4@prestataire-b.com', nombre_anomalies: 40, type_anomalie: 'Format incorrect', date: '2024-01-15' },
  { prestataire: 'Prestataire B', agent: 'Agent 5', login: 'agent5@prestataire-b.com', nombre_anomalies: 35, type_anomalie: 'Erreur de saisie', date: '2024-01-15' },
  { prestataire: 'Prestataire C', agent: 'Agent 6', login: 'agent6@prestataire-c.com', nombre_anomalies: 15, type_anomalie: 'Données manquantes', date: '2024-01-15' },
  { prestataire: 'Prestataire C', agent: 'Agent 7', login: 'agent7@prestataire-c.com', nombre_anomalies: 10, type_anomalie: 'Erreur de saisie', date: '2024-01-15' },
  { prestataire: 'Prestataire C', agent: 'Agent 8', login: 'agent8@prestataire-c.com', nombre_anomalies: 50, type_anomalie: 'Format incorrect', date: '2024-01-15' },
  { prestataire: 'Prestataire C', agent: 'Agent 8', login: 'agent8@prestataire-c.com', nombre_anomalies: 20, type_anomalie: 'Données manquantes', date: '2024-01-15' },
];

// Calculer les taux d'anomalies
export function calculateAnomalyRates(enrData: any[], anoData: any[]): any[] {
  const rates: any[] = [];
  const groupedData = new Map<string, { enr: number, ano: number, prestataire: string, agent: string, login: string }>();
  
  // Compter les enregistrements
  enrData.forEach(item => {
    const key = `${item.prestataire}-${item.agent}-${item.login}`;
    if (!groupedData.has(key)) {
      groupedData.set(key, {
        prestataire: item.prestataire,
        agent: item.agent,
        login: item.login,
        enr: 0,
        ano: 0
      });
    }
    groupedData.get(key)!.enr += item.nombre_enregistrements;
  });
  
  // Compter les anomalies
  anoData.forEach(item => {
    const key = `${item.prestataire}-${item.agent}-${item.login}`;
    if (groupedData.has(key)) {
      groupedData.get(key)!.ano += item.nombre_anomalies;
    }
  });
  
  // Calculer les taux
  groupedData.forEach((data, key) => {
    const taux = data.enr > 0 ? (data.ano / data.enr) * 100 : 0;
    rates.push({
      ...data,
      taux: taux
    });
  });
  
  return rates.sort((a, b) => b.taux - a.taux);
}

export const mockAnomalyRates = calculateAnomalyRates(mockEnrData, mockAnoData);

export const mockSonatelResponse = {
  enrData: mockEnrData,
  anoData: mockAnoData,
  summary: {
    totalEnr: mockEnrData.reduce((sum, item) => sum + item.nombre_enregistrements, 0),
    totalAno: mockAnoData.reduce((sum, item) => sum + item.nombre_anomalies, 0),
    tauxGlobal: 0,
    prestataires: [...new Set(mockEnrData.map(item => item.prestataire))],
    agents: [...new Set(mockEnrData.map(item => item.agent))]
  },
  anomalyRates: mockAnomalyRates
};

// Calculer le taux global
mockSonatelResponse.summary.tauxGlobal = mockSonatelResponse.summary.totalEnr > 0 
  ? (mockSonatelResponse.summary.totalAno / mockSonatelResponse.summary.totalEnr) * 100 
  : 0;













































// Configuration des performances pour de grandes quantités de données
export const PERFORMANCE_CONFIG = {
  // Pagination
  DEFAULT_PAGE_SIZE: 25,
  PAGE_SIZE_OPTIONS: [10, 25, 50, 100, 200],
  
  // Limites de données
  MAX_DISPLAY_ITEMS: 1000, // Maximum d'éléments à afficher simultanément
  BATCH_SIZE: 100, // Taille des lots pour le traitement
  
  // Délais
  LOADING_DELAY: 100, // Délai de chargement en ms
  DEBOUNCE_TIME: 300, // Délai de debounce pour les recherches
  
  // Mémoire
  CACHE_SIZE: 5000, // Taille du cache en éléments
  CLEANUP_INTERVAL: 30000, // Intervalle de nettoyage en ms
  
  // Export
  EXPORT_BATCH_SIZE: 1000, // Taille des lots pour l'export
  MAX_EXPORT_ITEMS: 100000, // Maximum d'éléments à exporter
  
  // UI
  SHOW_LOADING_INDICATOR: true,
  ENABLE_VIRTUAL_SCROLL: true,
  ENABLE_LAZY_LOADING: true
};

// Configuration spécifique pour les grandes quantités
export const LARGE_DATA_CONFIG = {
  // Pour 222k enregistrements
  ENABLE_VIRTUAL_SCROLL: true,
  ENABLE_PAGINATION: true,
  ENABLE_LAZY_LOADING: true,
  ENABLE_DATA_CACHING: true,
  
  // Optimisations
  USE_WEB_WORKERS: false, // Peut être activé si nécessaire
  USE_INDEXED_DB: false, // Peut être activé pour le stockage local
  USE_COMPRESSION: true, // Compression des données
  
  // Limites
  MAX_CONCURRENT_OPERATIONS: 3,
  MAX_MEMORY_USAGE: 100 * 1024 * 1024, // 100MB
  MAX_PROCESSING_TIME: 5000 // 5 secondes
};
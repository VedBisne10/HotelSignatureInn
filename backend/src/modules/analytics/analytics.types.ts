export interface OperationsOverview {
  activeStaysCount: number;
  rooms: {
    available: number;
    occupied: number;
    maintenance: number;
  };
  requestsByStatus: {
    pending: number;
    in_progress: number;
    completed: number;
  };
  openRequestsByDepartment: Record<string, number>;
  receptionFallbackOpenCount: number;
}

export interface CollectionStorageInfo {
  name: string;
  count: number;
  sizeBytes: number;
  storageBytes: number;
}

export interface DatabaseStorageStats {
  limitMb: number;
  usedMb: number;
  dataSizeMb: number;
  storageSizeMb: number;
  indexSizeMb: number;
  percentUsed: number;
  collections: CollectionStorageInfo[];
}

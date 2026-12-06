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

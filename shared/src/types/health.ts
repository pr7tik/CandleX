export interface HealthResponse {
  status: 'ok';
  service: string;
  phase: number;
  oandaConfigured: boolean;
  oandaEnv: 'practice' | 'live';
  dbConfigured?: boolean;
  dbConnected?: boolean;
  timestamp: string;
}

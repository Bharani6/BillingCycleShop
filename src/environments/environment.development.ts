import { Environment } from './environment.model';

export const environment: Environment = {
  production: false,
  apiUrl: '/api/v1',
  useMockApi: true,
  requestTimeoutMs: 15000,
  mockLatencyMs: 320,
};

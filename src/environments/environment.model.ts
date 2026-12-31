export interface Environment {
  readonly production: boolean;
  readonly apiUrl: string;
  readonly useMockApi: boolean;
  readonly requestTimeoutMs: number;
  readonly mockLatencyMs: number;
}

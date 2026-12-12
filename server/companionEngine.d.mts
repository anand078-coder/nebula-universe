export function handleCompanionRequest(
  rawBody: string | Record<string, unknown>,
): Promise<{ status: number; body: Record<string, unknown> }>;

export function handleIntelligenceRequest(
  rawBody: string | Record<string, unknown>,
): Promise<{ status: number; body: Record<string, unknown> }>;

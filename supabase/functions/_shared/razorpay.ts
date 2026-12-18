export interface RazorpayCredentials {
  keyId: string;
  keySecret: string;
}

export function razorpayCredentials(): RazorpayCredentials | null {
  const keyId = Deno.env.get('RAZORPAY_KEY_ID')?.trim();
  const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET')?.trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

export function razorpayWebhookSecret(): string | null {
  return Deno.env.get('RAZORPAY_WEBHOOK_SECRET')?.trim() || null;
}

export function razorpayAuthorization(credentials: RazorpayCredentials): string {
  return `Basic ${btoa(`${credentials.keyId}:${credentials.keySecret}`)}`;
}

export async function razorpayRequest(
  path: string,
  credentials: RazorpayCredentials,
  init: RequestInit = {},
): Promise<{ ok: boolean; status: number; body: Record<string, unknown> }> {
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: razorpayAuthorization(credentials),
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  let body: Record<string, unknown> = {};
  try {
    body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    body = { message: text };
  }
  return { ok: response.ok, status: response.status, body };
}

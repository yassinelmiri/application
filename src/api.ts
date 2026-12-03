export type DeviceCredentials = { deviceId: string; accessToken: string; expiresAt: string };
export type QueueMessage = { id: string; phoneE164: string; body: string; optIn: boolean; leaseExpiresAt: string };

async function request<T>(url: string, token?: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { Accept: "application/json", "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...init.headers }
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 180);
    throw new Error("API " + response.status + (detail ? ": " + detail : ""));
  }
  if (response.status === 204 || response.status === 205) return undefined as T;
  return response.json() as Promise<T>;
}

export async function pairDevice(baseUrl: string, pairingCode: string, deviceName = 'Anntel Android'): Promise<DeviceCredentials> {
  const result = await request<DeviceCredentials>(baseUrl + "/api/mobile/pair", undefined, {
    method: "POST",
    body: JSON.stringify({ pairingCode, deviceName, appVersion: "1.0.0" })
  });
  if (!result?.deviceId || !result.accessToken || !result.expiresAt || !Number.isFinite(Date.parse(result.expiresAt)) || Date.parse(result.expiresAt) <= Date.now()) {
    throw new Error("Invalid or expired device credential response");
  }
  return result;
}

export async function claimNextMessage(baseUrl: string, device: DeviceCredentials): Promise<QueueMessage | null> {
  const result = await request<QueueMessage | null>(baseUrl + "/api/mobile/queue/claim", device.accessToken, {
    method: "POST",
    body: JSON.stringify({ deviceId: device.deviceId })
  });
  if (result === undefined || result === null) return null;
  if (typeof result !== "object" || Array.isArray(result)) throw new Error("Invalid queue response");
  const raw = result as unknown as Record<string, unknown>;
  if (typeof raw.id !== "string" || !raw.id.trim()) throw new Error("Invalid queue job: missing message ID");
  // Normalize malformed fields so the app rejects the job instead of attempting an unsafe send.
  return {
    id: raw.id,
    phoneE164: typeof raw.phoneE164 === "string" ? raw.phoneE164 : "",
    body: typeof raw.body === "string" ? raw.body : "",
    optIn: raw.optIn === true,
    leaseExpiresAt: typeof raw.leaseExpiresAt === "string" ? raw.leaseExpiresAt : ""
  };
}

export async function reportMessageStatus(
  baseUrl: string,
  device: DeviceCredentials,
  messageId: string,
  status: "submitted" | "failed" | "rejected",
  detail?: string
): Promise<void> {
  if (!messageId) throw new Error("Cannot report status without a message ID");
  await request<void>(baseUrl + "/api/mobile/messages/" + encodeURIComponent(messageId) + "/status", device.accessToken, {
    method: "POST",
    body: JSON.stringify({ deviceId: device.deviceId, status, detail: detail?.slice(0, 500) })
  });
}

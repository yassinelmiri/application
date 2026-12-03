export type DeviceCredentials = { deviceId: string; accessToken: string; expiresAt: string };
export type QueueMessage = { id: string; phoneE164: string; body: string; optIn: boolean; leaseExpiresAt: string };

async function request<T>(url: string, token?: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...init.headers }
  });
  if (!response.ok) throw new Error("API " + response.status + ": " + (await response.text()).slice(0, 180));
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
export async function pairDevice(baseUrl: string, pairingCode: string): Promise<DeviceCredentials> {
  const result = await request<DeviceCredentials>(baseUrl + "/api/mobile/pair", undefined, {
    method: "POST",
    body: JSON.stringify({ pairingCode, deviceName: "Anntel Android", appVersion: "1.0.0" })
  });
  if (!result.deviceId || !result.accessToken || !result.expiresAt) throw new Error("Invalid device credential response");
  return result;
}
export async function claimNextMessage(baseUrl: string, device: DeviceCredentials): Promise<QueueMessage | null> {
  return request<QueueMessage | null>(baseUrl + "/api/mobile/queue/claim", device.accessToken, { method: "POST", body: JSON.stringify({ deviceId: device.deviceId }) });
}
export async function reportMessageStatus(baseUrl: string, device: DeviceCredentials, messageId: string, status: "submitted" | "failed" | "rejected", detail?: string): Promise<void> {
  if (!messageId) return;
  await request<void>(baseUrl + "/api/mobile/messages/" + encodeURIComponent(messageId) + "/status", device.accessToken, { method: "POST", body: JSON.stringify({ deviceId: device.deviceId, status, detail }) });
}

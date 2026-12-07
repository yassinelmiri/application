export type DeviceCredentials = { deviceId: string; accessToken: string; expiresAt: string };
export type QueuedSms = { id: string; to_number: string; body: string; campaign_id: string | null };

async function request<T>(url: string, token?: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...init.headers
    }
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 180);
    throw new Error("API " + response.status + (detail ? ": " + detail : ""));
  }
  return response.json() as Promise<T>;
}

export async function pairDevice(baseUrl: string, pairingCode: string, deviceName = "Anntel Android"): Promise<DeviceCredentials> {
  const result = await request<DeviceCredentials>(baseUrl + "/api/mobile/pair", undefined, {
    method: "POST",
    body: JSON.stringify({ pairingCode, deviceName, appVersion: "1.1.0" })
  });
  if (!result?.deviceId || !result.accessToken || !result.expiresAt ||
      !Number.isFinite(Date.parse(result.expiresAt)) || Date.parse(result.expiresAt) <= Date.now()) {
    throw new Error("Réponse de jumelage invalide ou expirée.");
  }
  return result;
}

export async function heartbeat(baseUrl: string, device: DeviceCredentials): Promise<{ connected: boolean; lastSeenAt: string }> {
  return request(baseUrl + "/api/mobile/heartbeat", device.accessToken, {
    method: "POST",
    body: JSON.stringify({ deviceId: device.deviceId, appVersion: "1.1.0" })
  });
}

export async function claimNextSms(baseUrl: string, device: DeviceCredentials): Promise<QueuedSms | null> {
  const result = await request<{ message: QueuedSms | null }>(baseUrl + "/api/mobile/queue/claim", device.accessToken, {
    method: "POST",
    body: JSON.stringify({})
  });
  return result.message ?? null;
}

export async function reportSmsStatus(
  baseUrl: string,
  device: DeviceCredentials,
  messageId: string,
  status: "sent" | "failed",
  error?: string
): Promise<void> {
  await request(baseUrl + "/api/mobile/messages/" + encodeURIComponent(messageId) + "/status", device.accessToken, {
    method: "POST",
    body: JSON.stringify({ status, ...(error ? { error } : {}) })
  });
}

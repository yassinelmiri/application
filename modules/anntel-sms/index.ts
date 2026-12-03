import { requireNativeModule } from "expo-modules-core";
type NativeSms = {
  requestPermissionAsync(): Promise<{ granted: boolean }>;
  requestNotificationPermissionAsync(): Promise<{ granted: boolean }>;
  sendSmsAsync(phoneNumber: string, message: string): Promise<string>;
  startQueueServiceAsync(): Promise<void>;
  stopQueueServiceAsync(): Promise<void>;
};
export default requireNativeModule<NativeSms>("AnntelSms");

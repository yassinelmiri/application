import { requireNativeModule } from "expo-modules-core";
type NativeSms = { requestPermissionAsync(): Promise<{ granted: boolean }>; sendSmsAsync(phoneNumber: string, message: string): Promise<string> };
export default requireNativeModule<NativeSms>("AnntelSms");

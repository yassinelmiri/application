import { requireNativeModule } from "expo-modules-core";
type AnntelSmsModuleType = {
  sendSms(phoneNumber: string, message: string): Promise<void>;
  startBackgroundGateway(apiUrl: string, deviceId: string, token: string): Promise<void>;
  stopBackgroundGateway(): Promise<void>;
};
export default requireNativeModule<AnntelSmsModuleType>("AnntelSms");
import { requireNativeModule } from "expo-modules-core";

type AnntelSmsModuleType = {
  sendSms(phoneNumber: string, message: string): Promise<void>;
};

export default requireNativeModule<AnntelSmsModuleType>("AnntelSms");

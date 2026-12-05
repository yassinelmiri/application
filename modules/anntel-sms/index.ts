import { requireNativeModule } from "expo-modules-core";

/** Reserved native module namespace; this release exposes no SMS sending methods. */
type AnntelConnectionModule = Record<string, never>;
export default requireNativeModule<AnntelConnectionModule>("AnntelSms");

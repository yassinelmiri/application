const { withAndroidManifest, withDangerousMod, withAppBuildGradle } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

const foreground = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#FFF59E0B" android:pathData="M80,31 A36,36 0,1 0,84 66 H69 A21,21 0,1 1,70 41 L61,50 H91 V20 L80,31 Z"/>
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="6" android:strokeLineCap="round" android:pathData="M38,59 H67"/>
</vector>`;
const legacy = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#FF0B1D3A" android:pathData="M0,0 H108 V108 H0 Z"/>
    <path android:fillColor="#FFF59E0B" android:pathData="M80,31 A36,36 0,1 0,84 66 H69 A21,21 0,1 1,70 41 L61,50 H91 V20 L80,31 Z"/>
    <path android:strokeColor="#FFFFFFFF" android:strokeWidth="6" android:strokeLineCap="round" android:pathData="M38,59 H67"/>
</vector>`;
const adaptive = `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/anntel_icon_background"/>
    <foreground android:drawable="@drawable/anntel_icon_foreground"/>
</adaptive-icon>`;

module.exports = function withAnntelIcon(config) {
  config = withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const permissions = manifest["uses-permission"] || [];
    for (const permission of ["android.permission.FOREGROUND_SERVICE", "android.permission.FOREGROUND_SERVICE_SPECIAL_USE", "android.permission.POST_NOTIFICATIONS", "android.permission.WAKE_LOCK"]) {
      if (!permissions.some(item => item.$["android:name"] === permission)) permissions.push({ $: { "android:name": permission } });
    }
    manifest["uses-permission"] = permissions;
    const application = manifest.application[0];
    application.service = application.service || [];
    if (!application.service.some(item => item.$["android:name"] === "com.anntel.sms.SmsGatewayService")) {
      application.service.push({
        $: { "android:name": "com.anntel.sms.SmsGatewayService", "android:enabled": "true", "android:exported": "false", "android:foregroundServiceType": "specialUse" },
        property: [{ $: { "android:name": "android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE", "android:value": "User-initiated SMS queue processing" } }]
      });
    }
    application.$["android:icon"] = "@mipmap/ic_launcher";
    return mod;
  });
  config = withAppBuildGradle(config, (mod) => {
    mod.modResults.contents += `
android {
    buildTypes {
        release {
            signingConfig signingConfigs.debug
        }
    }
}
`;
    return mod;
  });
  return withDangerousMod(config, ["android", async (mod) => {
    const res = path.join(mod.modRequest.platformProjectRoot, "app/src/main/res");
    const write = async (dir, name, content) => {
      const target = path.join(res, dir);
      await fs.promises.mkdir(target, { recursive: true });
      await fs.promises.writeFile(path.join(target, name), content);
    };
    await write("drawable", "anntel_icon_foreground.xml", foreground);
    await write("values", "anntel_icon_colors.xml",
      '<resources><color name="anntel_icon_background">#0B1D3A</color></resources>');
    await write("mipmap-anydpi-v26", "ic_launcher.xml", adaptive);
    await write("mipmap-anydpi", "ic_launcher.xml", legacy);
    return mod;
  }]);
};

const { withAndroidManifest, withDangerousMod, withAppBuildGradle } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

const foreground = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#FFE85B2A" android:pathData="M54,12 C31,12 13,31 13,54 C13,77 31,96 54,96 C73,96 89,84 95,67 L77,67 C72,77 64,82 54,82 C38,82 27,70 27,54 C27,38 38,26 54,26 C64,26 72,31 77,39 L88,28 C80,18 68,12 54,12 Z"/>
    <path android:fillColor="#FFFFFFFF" android:pathData="M43,58 h8 v18 h-8 z M55,48 h8 v28 h-8 z M67,37 h8 v39 h-8 z"/>
    <path android:fillColor="#FFE85B2A" android:pathData="M35,49 L55,31 L67,39 L88,17 L91,29 L69,51 L56,43 L43,56 Z"/>
</vector>`;
const legacy = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="#FF101112" android:pathData="M0,0 H108 V108 H0 Z"/>
    <path android:fillColor="#FFE85B2A" android:pathData="M54,12 C31,12 13,31 13,54 C13,77 31,96 54,96 C73,96 89,84 95,67 L77,67 C72,77 64,82 54,82 C38,82 27,70 27,54 C27,38 38,26 54,26 C64,26 72,31 77,39 L88,28 C80,18 68,12 54,12 Z"/>
    <path android:fillColor="#FFFFFFFF" android:pathData="M43,58 h8 v18 h-8 z M55,48 h8 v28 h-8 z M67,37 h8 v39 h-8 z"/>
    <path android:fillColor="#FFE85B2A" android:pathData="M35,49 L55,31 L67,39 L88,17 L91,29 L69,51 L56,43 L43,56 Z"/>
</vector>`;
const adaptive = `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/anntel_icon_background"/>
    <foreground android:drawable="@drawable/anntel_icon_foreground"/>
</adaptive-icon>`;

module.exports = function withAnntelIcon(config) {
  config = withAndroidManifest(config, (mod) => {
    mod.modResults.manifest.application[0].$["android:icon"] = "@mipmap/ic_launcher";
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
      '<resources><color name="anntel_icon_background">#101112</color></resources>');
    await write("mipmap-anydpi-v26", "ic_launcher.xml", adaptive);
    await write("mipmap-anydpi", "ic_launcher.xml", legacy);
    return mod;
  }]);
};

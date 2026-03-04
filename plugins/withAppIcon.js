const { withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

function withAppIcon(config) {
  return withDangerousMod(config, [
    "ios",
    async (config) => {
      const projectRoot = config.modRequest.projectRoot;
      const appName = config.modRequest.projectName || "QuotePilot";
      const appiconsetPath = path.join(
        projectRoot,
        "ios",
        appName,
        "Images.xcassets",
        "AppIcon.appiconset"
      );

      // Source .icon bundle from project root
      const iconSourcePath = path.join(
        projectRoot,
        "assets",
        "AppIcon.icon"
      );

      const iconDestPath = path.join(appiconsetPath, "AppIcon.icon");

      // Copy .icon bundle into asset catalog
      if (fs.existsSync(iconSourcePath)) {
        copyRecursiveSync(iconSourcePath, iconDestPath);
        console.log("[withAppIcon] Copied AppIcon.icon to asset catalog");

        // Update Contents.json to include the .icon reference
        const contentsPath = path.join(appiconsetPath, "Contents.json");
        if (fs.existsSync(contentsPath)) {
          const contents = JSON.parse(fs.readFileSync(contentsPath, "utf-8"));

          // Check if .icon entry already exists
          const hasIconEntry = contents.images.some(
            (img) => img.filename === "AppIcon.icon"
          );

          if (!hasIconEntry) {
            contents.images.push({
              filename: "AppIcon.icon",
              idiom: "universal",
              platform: "ios",
              purpose: "all",
            });
            fs.writeFileSync(contentsPath, JSON.stringify(contents, null, 2));
            console.log("[withAppIcon] Updated Contents.json with .icon entry");
          }
        }
      } else {
        console.warn("[withAppIcon] No AppIcon.icon found at", iconSourcePath);
      }

      return config;
    },
  ]);
}

function copyRecursiveSync(src, dest) {
  if (fs.existsSync(dest)) {
    fs.rmSync(dest, { recursive: true });
  }

  if (fs.statSync(src).isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const child of fs.readdirSync(src)) {
      copyRecursiveSync(path.join(src, child), path.join(dest, child));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

module.exports = withAppIcon;

import fs from "fs";
import path from "path";

export interface AppSettings {
  musicDir: string;
  sfxDir: string;
  pexelsApiKey?: string;
}

const SETTINGS_PATH = path.join(process.cwd(), "..", "data", "app-settings.json");

const DEFAULTS: AppSettings = {
  musicDir: "",
  sfxDir: "",
  pexelsApiKey: "",
};

export function readAppSettings(): AppSettings {
  try {
    const raw = fs.readFileSync(SETTINGS_PATH, "utf-8");
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function writeAppSettings(settings: AppSettings): void {
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2), "utf-8");
}

// Windows Terminal settings.json default paths

export interface WTInstallation {
  name: string;
  path: string;
  exists: boolean;
}

/**
 * Get the list of possible Windows Terminal installations
 */
export function getWTSettingsPaths(): string[] {
  const localAppData = getLocalAppData();
  if (!localAppData) return [];

  return [
    // Stable release
    `${localAppData}\\Packages\\Microsoft.WindowsTerminal_8wekyb3d8bbwe\\LocalState\\settings.json`,
    // Preview release
    `${localAppData}\\Packages\\Microsoft.WindowsTerminalPreview_8wekyb3d8bbwe\\LocalState\\settings.json`,
  ];
}

/**
 * Get the LOCALAPPDATA environment variable path
 */
function getLocalAppData(): string | null {
  // In Tauri, we can't access env vars directly from JS
  // This will be called from the backend
  return null;
}

/**
 * Check if a path looks like a Windows Terminal settings file
 */
export function isWTSettingsPath(path: string): boolean {
  return path.includes('Microsoft.WindowsTerminal') && path.endsWith('settings.json');
}

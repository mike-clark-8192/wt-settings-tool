// Windows Terminal settings.json types

export interface WTSettings {
  $schema?: string;
  defaultProfile?: string;
  copyOnSelect?: boolean;
  copyFormatting?: boolean;
  profiles?: {
    defaults?: ProfileDefaults;
    list?: Profile[];
  };
  actions?: WTAction[];
  keybindings?: WTKeybinding[];
  schemes?: ColorScheme[];
  // Many more settings exist - add as needed
  [key: string]: unknown;
}

export interface ProfileDefaults {
  font?: FontConfig;
  [key: string]: unknown;
}

export interface Profile {
  guid: string;
  name: string;
  hidden?: boolean;
  source?: string;
  commandline?: string;
  startingDirectory?: string;
  icon?: string;
  colorScheme?: string;
  font?: FontConfig;
  [key: string]: unknown;
}

export interface FontConfig {
  face?: string;
  size?: number;
  weight?: string | number;
  [key: string]: unknown;
}

export interface WTAction {
  id: string;
  name?: string;
  command: string | ActionCommand;
  icon?: string;
}

export interface ActionCommand {
  action: string;
  [key: string]: unknown;
}

export interface WTKeybinding {
  id?: string;           // Links to action
  keys: string;
  command?: string | ActionCommand;  // Direct command (no action link)
}

export interface ColorScheme {
  name: string;
  [key: string]: unknown;
}

// Validation types
export interface ValidationError {
  type: 'parse' | 'schema' | 'duplicate' | 'orphan';
  message: string;
  path?: string;
}

// Unified view model for keybindings editor
export interface UnifiedKeybindingEntry {
  actionId: string | null;
  actionName: string | null;
  actionCommand: string;
  actionCommandArgs: Record<string, unknown> | null;
  keybindings: Array<{
    keys: string;
    index: number;
  }>;
  hasAction: boolean;
  hasKeybinding: boolean;
  isDuplicate: boolean;
  isOrphanedKeybinding: boolean;
  isUnboundAction: boolean;
  isBuiltinAction?: boolean; // True if this is a built-in action from defaults.json
}

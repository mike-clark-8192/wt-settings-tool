import type { WTSettings, ValidationError } from '../types/settings';

// Svelte 5 reactive state at module level
let rawJson = $state('');
let parsed = $state<WTSettings | null>(null);
let isValidJson = $state(true);
let validationErrors = $state<ValidationError[]>([]);
let originalJson = $state('');
let filePath = $state<string | null>(null);

function reparse() {
  try {
    parsed = JSON.parse(rawJson);
    isValidJson = true;
    validationErrors = validateSettings(parsed!);
  } catch (e) {
    parsed = null;
    isValidJson = false;
    validationErrors = [{
      type: 'parse',
      message: e instanceof Error ? e.message : 'Invalid JSON'
    }];
  }
}

function validateSettings(settings: WTSettings): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!settings.profiles?.list) {
    errors.push({ type: 'schema', message: 'Missing profiles.list array' });
  }

  // Check for duplicate keybindings
  const keyUsage = new Map<string, string[]>();
  for (const kb of settings.keybindings ?? []) {
    if (!kb.keys) continue;
    const key = kb.keys.toLowerCase();
    if (!keyUsage.has(key)) {
      keyUsage.set(key, []);
    }
    keyUsage.get(key)!.push(kb.id || kb.command?.toString() || 'unknown');
  }

  for (const [key, ids] of keyUsage) {
    if (ids.length > 1) {
      errors.push({
        type: 'duplicate',
        message: `Duplicate keybinding "${key}" used by: ${ids.join(', ')}`
      });
    }
  }

  return errors;
}

export const documentStore = {
  // Getters that return reactive state
  get rawJson() { return rawJson; },
  get parsed() { return parsed; },
  get isValidJson() { return isValidJson; },
  get validationErrors() { return validationErrors; },
  get filePath() { return filePath; },
  get isDirty() { return rawJson !== originalJson; },
  get fileName() {
    if (!filePath) return null;
    return filePath.split(/[\\/]/).pop() || filePath;
  },

  loadFromFile(content: string, path: string) {
    rawJson = content;
    originalJson = content;
    filePath = path;
    reparse();
  },

  updateFromJson(newJson: string) {
    rawJson = newJson;
    reparse();
  },

  updateFromSettings(mutator: (settings: WTSettings) => void) {
    if (!parsed) return;
    const cloned = structuredClone(parsed);
    mutator(cloned);
    rawJson = JSON.stringify(cloned, null, 2);
    parsed = cloned;
    isValidJson = true;
  },

  markSaved(newPath?: string) {
    originalJson = rawJson;
    if (newPath) {
      filePath = newPath;
    }
  },

  revertToOriginal() {
    rawJson = originalJson;
    reparse();
  },

  formatJson() {
    if (!parsed) return;
    rawJson = JSON.stringify(parsed, null, 2);
  },

  clear() {
    rawJson = '';
    parsed = null;
    isValidJson = true;
    validationErrors = [];
    originalJson = '';
    filePath = null;
  }
};

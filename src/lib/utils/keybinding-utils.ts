import type { WTSettings, WTAction, WTKeybinding, UnifiedKeybindingEntry } from '../types/settings';

// Built-in action from defaults.json
export interface BuiltinAction {
  id: string;
  command: unknown;
}

/**
 * Normalize a key combination string for comparison.
 * E.g., "Ctrl+Alt+R" -> "alt+ctrl+r"
 */
export function normalizeKeyCombo(keys: string): string {
  return keys
    .toLowerCase()
    .split('+')
    .sort()
    .join('+');
}

/**
 * Format a command value for display
 */
function formatCommand(command: unknown): string {
  if (typeof command === 'string') {
    return command;
  }
  if (typeof command === 'object' && command !== null) {
    const obj = command as Record<string, unknown>;
    if ('action' in obj) {
      return String(obj.action);
    }
  }
  return JSON.stringify(command);
}

/**
 * Build a unified view of actions and keybindings for the UI.
 * This correlates the separate actions[] and keybindings[] arrays
 * into a single list for display.
 *
 * @param settings The user's settings
 * @param builtinActions Optional built-in actions from defaults.json
 */
export function buildUnifiedView(
  settings: WTSettings,
  builtinActions: BuiltinAction[] = []
): UnifiedKeybindingEntry[] {
  const entries: UnifiedKeybindingEntry[] = [];
  const actionMap = new Map<string, WTAction>();
  const builtinActionMap = new Map<string, BuiltinAction>();
  const keybindingsByActionId = new Map<string, { kb: WTKeybinding; index: number }[]>();
  const keyUsageCount = new Map<string, number>();
  const processedActionIds = new Set<string>();

  // Index user actions by ID
  for (const action of settings.actions ?? []) {
    if (action.id) {
      actionMap.set(action.id, action);
    }
  }

  // Index built-in actions by ID
  for (const action of builtinActions) {
    builtinActionMap.set(action.id, action);
  }

  // Group keybindings by action ID and track key usage for duplicate detection
  const keybindings = settings.keybindings ?? [];
  for (let i = 0; i < keybindings.length; i++) {
    const kb = keybindings[i];
    if (!kb.keys) continue;

    const normalizedKey = normalizeKeyCombo(kb.keys);
    keyUsageCount.set(normalizedKey, (keyUsageCount.get(normalizedKey) ?? 0) + 1);

    if (kb.id) {
      // Keybinding linked to an action
      if (!keybindingsByActionId.has(kb.id)) {
        keybindingsByActionId.set(kb.id, []);
      }
      keybindingsByActionId.get(kb.id)!.push({ kb, index: i });
    } else if (kb.command) {
      // Keybinding with direct command (no action link)
      const commandStr = typeof kb.command === 'string' ? kb.command : kb.command.action;
      const commandArgs = typeof kb.command === 'object' ? kb.command : null;

      entries.push({
        actionId: null,
        actionName: null,
        actionCommand: commandStr,
        actionCommandArgs: commandArgs as Record<string, unknown> | null,
        keybindings: [{ keys: kb.keys, index: i }],
        hasAction: false,
        hasKeybinding: true,
        isDuplicate: keyUsageCount.get(normalizedKey)! > 1,
        isOrphanedKeybinding: false,
        isUnboundAction: false,
      });
    }
  }

  // Create entries for all actions (with or without keybindings)
  for (const [id, action] of actionMap) {
    const kbs = keybindingsByActionId.get(id) ?? [];
    const keybindingEntries = kbs.map(({ kb, index }) => ({
      keys: kb.keys,
      index,
    }));

    const commandStr = typeof action.command === 'string' ? action.command : action.command.action;
    const commandArgs = typeof action.command === 'object' ? action.command : null;

    entries.push({
      actionId: id,
      actionName: action.name ?? null,
      actionCommand: commandStr,
      actionCommandArgs: commandArgs as Record<string, unknown> | null,
      keybindings: keybindingEntries,
      hasAction: true,
      hasKeybinding: kbs.length > 0,
      isDuplicate: keybindingEntries.some(kb =>
        keyUsageCount.get(normalizeKeyCombo(kb.keys))! > 1
      ),
      isOrphanedKeybinding: false,
      isUnboundAction: kbs.length === 0,
    });

    processedActionIds.add(id);
  }

  // Find keybindings that reference actions not in user settings
  // Check if they're built-in actions or truly orphaned
  for (let i = 0; i < keybindings.length; i++) {
    const kb = keybindings[i];
    if (kb.id && !actionMap.has(kb.id)) {
      const builtin = builtinActionMap.get(kb.id);
      if (builtin) {
        // This keybinding references a built-in action
        entries.push({
          actionId: kb.id,
          actionName: kb.id.replace('Terminal.', ''), // Use ID as display name
          actionCommand: formatCommand(builtin.command),
          actionCommandArgs: typeof builtin.command === 'object' ? builtin.command as Record<string, unknown> : null,
          keybindings: [{ keys: kb.keys, index: i }],
          hasAction: true, // It has a built-in action
          hasKeybinding: true,
          isDuplicate: false,
          isOrphanedKeybinding: false, // Not orphaned - it's built-in
          isUnboundAction: false,
          isBuiltinAction: true, // Mark as built-in
        });
      } else {
        // Truly orphaned - references unknown action
        entries.push({
          actionId: kb.id,
          actionName: null,
          actionCommand: '(unknown - action not found)',
          actionCommandArgs: null,
          keybindings: [{ keys: kb.keys, index: i }],
          hasAction: false,
          hasKeybinding: true,
          isDuplicate: false,
          isOrphanedKeybinding: true,
          isUnboundAction: false,
        });
      }
    }
  }

  // Sort: actions with keybindings first, then by name/command
  entries.sort((a, b) => {
    // Orphaned and problem entries at the top
    if (a.isOrphanedKeybinding !== b.isOrphanedKeybinding) {
      return a.isOrphanedKeybinding ? -1 : 1;
    }
    if (a.isDuplicate !== b.isDuplicate) {
      return a.isDuplicate ? -1 : 1;
    }
    // Then by whether they have keybindings
    if (a.hasKeybinding !== b.hasKeybinding) {
      return a.hasKeybinding ? -1 : 1;
    }
    // Then alphabetically by name or command
    const aName = a.actionName ?? a.actionCommand;
    const bName = b.actionName ?? b.actionCommand;
    return aName.localeCompare(bName);
  });

  return entries;
}

/**
 * Check if a key combination is already used.
 */
export function findDuplicateKeybinding(
  settings: WTSettings,
  keys: string,
  excludeIndex?: number
): WTKeybinding | null {
  const normalized = normalizeKeyCombo(keys);
  const keybindings = settings.keybindings ?? [];

  for (let i = 0; i < keybindings.length; i++) {
    if (i === excludeIndex) continue;
    if (normalizeKeyCombo(keybindings[i].keys) === normalized) {
      return keybindings[i];
    }
  }

  return null;
}

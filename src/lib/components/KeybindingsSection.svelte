<script lang="ts">
  import { onMount } from 'svelte';
  import { invoke } from '@tauri-apps/api/core';
  import { documentStore } from '../stores/document.svelte';
  import { buildUnifiedView, findDuplicateKeybinding, type BuiltinAction } from '../utils/keybinding-utils';
  import type { UnifiedKeybindingEntry } from '../types/settings';

  let filterText = $state('');
  let showUnbound = $state(true);
  let showProblemsOnly = $state(false);

  // Track which entry is currently being edited for adding a keybinding
  let addingToActionId = $state<string | null>(null);
  let newKeybindingText = $state('');
  let keybindingInputRef: HTMLInputElement | null = null;

  // Built-in actions from defaults.json
  let builtinActions = $state<BuiltinAction[]>([]);

  onMount(async () => {
    try {
      builtinActions = await invoke<BuiltinAction[]>('get_builtin_actions');
      console.log(`Loaded ${builtinActions.length} built-in actions`);
    } catch (e) {
      console.warn('Could not load built-in actions:', e);
    }
  });

  // Build unified view from parsed settings
  let unifiedEntries = $derived.by(() => {
    if (!documentStore.parsed) return [];
    return buildUnifiedView(documentStore.parsed, builtinActions);
  });

  // Apply filters
  let filteredEntries = $derived.by(() => {
    let entries = unifiedEntries;

    if (!showUnbound) {
      entries = entries.filter(e => e.hasKeybinding);
    }

    if (showProblemsOnly) {
      entries = entries.filter(e => e.isDuplicate || e.isOrphanedKeybinding);
    }

    if (filterText) {
      const lower = filterText.toLowerCase();
      entries = entries.filter(e =>
        (e.actionName?.toLowerCase().includes(lower)) ||
        (e.actionCommand.toLowerCase().includes(lower)) ||
        (e.keybindings.some(kb => kb.keys.toLowerCase().includes(lower)))
      );
    }

    return entries;
  });

  function handleRemoveKeybinding(entry: UnifiedKeybindingEntry, kbIndex: number) {
    documentStore.updateFromSettings(settings => {
      settings.keybindings?.splice(kbIndex, 1);
    });
  }

  function startAddingKeybinding(actionId: string) {
    addingToActionId = actionId;
    newKeybindingText = '';
    // Focus the input after it renders
    setTimeout(() => keybindingInputRef?.focus(), 0);
  }

  function cancelAddingKeybinding() {
    addingToActionId = null;
    newKeybindingText = '';
  }

  function confirmAddKeybinding(actionId: string) {
    const keys = newKeybindingText.trim();
    if (!keys) {
      cancelAddingKeybinding();
      return;
    }

    // Check for duplicates
    if (documentStore.parsed) {
      const duplicate = findDuplicateKeybinding(documentStore.parsed, keys);
      if (duplicate) {
        // Still add it, but the UI will show the warning
      }
    }

    documentStore.updateFromSettings(settings => {
      if (!settings.keybindings) settings.keybindings = [];
      settings.keybindings.push({
        id: actionId,
        keys: keys
      });
    });

    cancelAddingKeybinding();
  }

  function handleKeydown(e: KeyboardEvent, actionId: string) {
    if (e.key === 'Enter') {
      e.preventDefault();
      confirmAddKeybinding(actionId);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelAddingKeybinding();
    }
  }
</script>

<div class="keybindings-section">
  <header class="section-header">
    <h2>Keybindings & Actions</h2>
    <p class="description">Manage keyboard shortcuts and their associated actions</p>
  </header>

  <div class="filters">
    <input
      type="text"
      class="filter-input"
      placeholder="Filter by name, command, or keys..."
      bind:value={filterText}
    />
    <label class="filter-checkbox">
      <input type="checkbox" bind:checked={showUnbound} />
      Show unbound actions
    </label>
    <label class="filter-checkbox">
      <input type="checkbox" bind:checked={showProblemsOnly} />
      Problems only
    </label>
  </div>

  <div class="keybindings-table">
    <div class="table-header">
      <span class="col-keys">Keybinding</span>
      <span class="col-name">Action Name</span>
      <span class="col-command">Command</span>
      <span class="col-actions"></span>
    </div>

    {#each filteredEntries as entry (entry.actionId ?? entry.keybindings[0]?.keys ?? Math.random())}
      <div
        class="table-row"
        class:warning={entry.isDuplicate}
        class:error={entry.isOrphanedKeybinding}
        class:unbound={entry.isUnboundAction}
      >
        <div class="col-keys">
          {#if entry.keybindings.length > 0}
            {#each entry.keybindings as kb}
              <span class="keybinding-badge">
                <kbd>{kb.keys}</kbd>
                <button
                  class="remove-key"
                  onclick={() => handleRemoveKeybinding(entry, kb.index)}
                  title="Remove keybinding"
                >×</button>
              </span>
            {/each}
          {:else}
            <span class="unbound-label">(unbound)</span>
          {/if}

          {#if entry.hasAction && entry.actionId}
            {#if addingToActionId === entry.actionId}
              <div class="add-keybinding-input">
                <input
                  type="text"
                  bind:this={keybindingInputRef}
                  bind:value={newKeybindingText}
                  placeholder="e.g., ctrl+shift+k"
                  onkeydown={(e) => handleKeydown(e, entry.actionId!)}
                  onblur={() => confirmAddKeybinding(entry.actionId!)}
                />
              </div>
            {:else}
              <button
                class="add-key-btn"
                title="Add keybinding"
                onclick={() => startAddingKeybinding(entry.actionId!)}
              >+</button>
            {/if}
          {/if}
        </div>

        <div class="col-name">
          {#if entry.actionName}
            {entry.actionName}
            {#if entry.isBuiltinAction}
              <span class="builtin-badge">built-in</span>
            {/if}
          {:else if entry.isOrphanedKeybinding}
            <span class="orphaned">(orphaned)</span>
          {:else}
            <span class="unnamed">(no name)</span>
          {/if}
        </div>

        <div class="col-command">
          <code>{entry.actionCommand}</code>
        </div>

        <div class="col-actions">
          <!-- Future: edit/delete action buttons -->
        </div>

        {#if entry.isDuplicate}
          <div class="row-warning">
            ⚠ Duplicate keybinding
          </div>
        {/if}
        {#if entry.isOrphanedKeybinding}
          <div class="row-error">
            ❌ Action "{entry.actionId}" not found
          </div>
        {/if}
      </div>
    {:else}
      <div class="empty-state">
        {#if filterText || showProblemsOnly}
          No matching entries found
        {:else}
          No keybindings or actions defined
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .keybindings-section {
    max-width: 1000px;
  }

  .section-header {
    margin-bottom: 24px;
  }

  .section-header h2 {
    font-size: 20px;
    font-weight: 600;
    margin-bottom: 4px;
  }

  .description {
    color: var(--text-secondary);
    font-size: 14px;
  }

  .filters {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 16px;
    flex-wrap: wrap;
  }

  .filter-input {
    flex: 1;
    max-width: 300px;
    min-width: 200px;
  }

  .filter-checkbox {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: var(--text-secondary);
    cursor: pointer;
    white-space: nowrap;
  }

  .keybindings-table {
    border: 1px solid var(--border-color);
    border-radius: 8px;
    overflow: hidden;
  }

  .table-header {
    display: grid;
    grid-template-columns: minmax(180px, 250px) 1fr minmax(150px, 200px) 60px;
    padding: 12px 16px;
    background: var(--bg-secondary);
    border-bottom: 1px solid var(--border-color);
    font-size: 12px;
    font-weight: 600;
    color: var(--text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .table-row {
    display: grid;
    grid-template-columns: minmax(180px, 250px) 1fr minmax(150px, 200px) 60px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--border-color);
    align-items: center;
  }

  .table-row:last-child {
    border-bottom: none;
  }

  .table-row:hover {
    background: var(--bg-hover);
  }

  .table-row.warning {
    background: var(--warning-bg);
  }

  .table-row.error {
    background: var(--error-bg);
  }

  .col-keys {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: center;
  }

  .keybinding-badge {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }

  .keybinding-badge kbd {
    background: var(--bg-tertiary);
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 12px;
  }

  .remove-key {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    font-size: 14px;
    line-height: 1;
    color: var(--text-muted);
    opacity: 0;
    transition: opacity 0.15s;
  }

  .keybinding-badge:hover .remove-key {
    opacity: 1;
  }

  .remove-key:hover {
    background: var(--error-bg);
    color: var(--error-text);
  }

  .unbound-label {
    color: var(--text-muted);
    font-style: italic;
    font-size: 13px;
  }

  .add-key-btn {
    width: 24px;
    height: 24px;
    border-radius: 4px;
    font-size: 16px;
    color: var(--text-muted);
    border: 1px dashed var(--border-color);
  }

  .add-key-btn:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
    border-color: var(--text-muted);
  }

  .add-keybinding-input input {
    width: 120px;
    padding: 4px 8px;
    font-size: 12px;
    font-family: inherit;
  }

  .col-name .orphaned,
  .col-name .unnamed {
    color: var(--text-muted);
    font-style: italic;
  }

  .builtin-badge {
    display: inline-block;
    margin-left: 8px;
    padding: 2px 6px;
    font-size: 10px;
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    background: var(--bg-tertiary);
    color: var(--text-muted);
    border-radius: 4px;
  }

  .col-command code {
    font-size: 12px;
    color: var(--text-secondary);
  }

  .row-warning, .row-error {
    grid-column: 1 / -1;
    font-size: 12px;
    padding-top: 8px;
  }

  .row-warning {
    color: var(--warning-text);
  }

  .row-error {
    color: var(--error-text);
  }

  .empty-state {
    padding: 48px;
    text-align: center;
    color: var(--text-muted);
  }
</style>

<script lang="ts">
  import { documentStore } from '../stores/document.svelte';

  const profileCount = $derived(documentStore.parsed?.profiles?.list?.length ?? 0);
  const keybindingCount = $derived(documentStore.parsed?.keybindings?.length ?? 0);
  const actionCount = $derived(documentStore.parsed?.actions?.length ?? 0);
</script>

<footer class="statusbar">
  <div class="statusbar-left">
    {#if documentStore.filePath}
      <span class="status-item" class:valid={documentStore.isValidJson} class:invalid={!documentStore.isValidJson}>
        {documentStore.isValidJson ? '✓ Valid' : '✗ Invalid'}
      </span>
      {#if documentStore.parsed}
        <span class="status-item">{profileCount} profile{profileCount === 1 ? '' : 's'}</span>
        <span class="status-item">{actionCount} action{actionCount === 1 ? '' : 's'}</span>
        <span class="status-item">{keybindingCount} keybinding{keybindingCount === 1 ? '' : 's'}</span>
      {/if}
    {/if}
  </div>

  <div class="statusbar-right">
    {#if documentStore.validationErrors.length > 0}
      <span class="status-item error">
        {documentStore.validationErrors.length} issue{documentStore.validationErrors.length === 1 ? '' : 's'}
      </span>
    {:else if documentStore.filePath && documentStore.isValidJson}
      <span class="status-item success">No issues</span>
    {/if}
  </div>
</footer>

<style>
  .statusbar {
    height: var(--statusbar-height);
    background: var(--bg-secondary);
    border-top: 1px solid var(--border-color);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 12px;
    font-size: 12px;
  }

  .statusbar-left, .statusbar-right {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .status-item {
    color: var(--text-secondary);
  }

  .status-item.valid {
    color: var(--success-text);
  }

  .status-item.invalid {
    color: var(--error-text);
  }

  .status-item.error {
    color: var(--error-text);
  }

  .status-item.success {
    color: var(--success-text);
  }
</style>

<script lang="ts">
  import { fileService } from '../services/file-service.svelte';

  function handleReload() {
    fileService.reloadFile();
  }

  function handleDismiss() {
    fileService.dismissExternalChange();
  }
</script>

{#if fileService.hasExternalChange}
  <div class="external-change-notice">
    <div class="notice-content">
      <svg class="notice-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="10"/>
        <line x1="12" y1="8" x2="12" y2="12"/>
        <line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
      <span class="notice-text">
        File has been modified externally. You have unsaved changes.
      </span>
    </div>
    <div class="notice-actions">
      <button class="btn-reload" onclick={handleReload}>
        Reload from disk
      </button>
      <button class="btn-dismiss" onclick={handleDismiss}>
        Keep my changes
      </button>
    </div>
  </div>
{/if}

<style>
  .external-change-notice {
    background: var(--warning-bg);
    border-bottom: 1px solid var(--warning-text);
    padding: 8px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }

  .notice-content {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .notice-icon {
    color: var(--warning-text);
    flex-shrink: 0;
  }

  .notice-text {
    font-size: 13px;
    color: var(--warning-text);
  }

  .notice-actions {
    display: flex;
    gap: 8px;
    flex-shrink: 0;
  }

  .btn-reload, .btn-dismiss {
    padding: 4px 12px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 500;
  }

  .btn-reload {
    background: var(--warning-text);
    color: black;
  }

  .btn-reload:hover {
    filter: brightness(1.1);
  }

  .btn-dismiss {
    background: transparent;
    color: var(--warning-text);
    border: 1px solid var(--warning-text);
  }

  .btn-dismiss:hover {
    background: rgba(245, 158, 11, 0.1);
  }
</style>

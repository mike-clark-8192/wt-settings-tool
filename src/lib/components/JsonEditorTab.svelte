<script lang="ts">
  import { documentStore } from '../stores/document.svelte';
  import MonacoEditor from './MonacoEditor.svelte';

  let monacoRef: MonacoEditor | null = null;

  function handleFormat() {
    if (monacoRef) {
      monacoRef.format();
    } else {
      documentStore.formatJson();
    }
  }

  function handleChange(newValue: string) {
    documentStore.updateFromJson(newValue);
  }
</script>

<div class="json-editor-tab">
  <div class="editor-toolbar">
    <button class="format-btn" onclick={handleFormat} disabled={!documentStore.isValidJson}>
      Format JSON
    </button>
    <span class="validation-status" class:valid={documentStore.isValidJson} class:invalid={!documentStore.isValidJson}>
      {documentStore.isValidJson ? '✓ Valid JSON' : '✗ Invalid JSON'}
    </span>
    {#if documentStore.validationErrors.length > 0 && documentStore.isValidJson}
      <span class="warning-count">
        {documentStore.validationErrors.length} warning{documentStore.validationErrors.length === 1 ? '' : 's'}
      </span>
    {/if}
  </div>

  {#if !documentStore.filePath}
    <div class="no-file">
      <p>No file open</p>
      <p class="hint">Use the toolbar to open a Windows Terminal settings.json file</p>
    </div>
  {:else}
    <div class="editor-wrapper">
      <MonacoEditor
        bind:this={monacoRef}
        value={documentStore.rawJson}
        language="json"
        onchange={handleChange}
      />
    </div>
  {/if}
</div>

<style>
  .json-editor-tab {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
  }

  .editor-toolbar {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 8px 16px;
    background: var(--bg-secondary);
    border-bottom: 1px solid var(--border-color);
  }

  .format-btn {
    padding: 6px 12px;
    background: var(--accent-primary);
    color: white;
    border-radius: 4px;
    font-size: 13px;
    transition: background 0.15s;
  }

  .format-btn:hover:not(:disabled) {
    background: var(--accent-hover);
  }

  .validation-status {
    font-size: 12px;
  }

  .validation-status.valid {
    color: var(--success-text);
  }

  .validation-status.invalid {
    color: var(--error-text);
  }

  .warning-count {
    font-size: 12px;
    color: var(--warning-text);
  }

  .no-file {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: var(--text-secondary);
    gap: 8px;
  }

  .hint {
    font-size: 13px;
    color: var(--text-muted);
  }

  .editor-wrapper {
    flex: 1;
    overflow: hidden;
  }
</style>

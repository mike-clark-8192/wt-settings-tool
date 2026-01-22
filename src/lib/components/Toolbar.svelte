<script lang="ts">
  import { onMount } from 'svelte';
  import { documentStore } from '../stores/document.svelte';
  import { fileService, type WTInstallation } from '../services/file-service.svelte';

  let wtInstallations = $state<WTInstallation[]>([]);
  let showQuickOpen = $state(false);

  onMount(async () => {
    wtInstallations = await fileService.getWTInstallations();
  });

  async function handleOpen() {
    await fileService.openFile();
  }

  async function handleSave() {
    await fileService.saveFile();
  }

  async function handleSaveAs() {
    await fileService.saveFileAs();
  }

  async function handleReload() {
    await fileService.reloadFile();
  }

  async function handleQuickOpen(path: string) {
    showQuickOpen = false;
    await fileService.openWTSettings(path);
  }

  function toggleQuickOpen() {
    showQuickOpen = !showQuickOpen;
  }

  function closeQuickOpen() {
    showQuickOpen = false;
  }

  const availableInstallations = $derived(wtInstallations.filter(i => i.exists));
</script>

<header class="toolbar">
  <div class="toolbar-left">
    <span class="app-title">WT Settings Editor</span>
  </div>

  <div class="toolbar-center">
    {#if documentStore.filePath}
      <span class="file-path" title={documentStore.filePath}>
        {documentStore.fileName}
        {#if documentStore.isDirty}
          <span class="dirty-indicator">*</span>
        {/if}
      </span>
    {:else}
      <span class="file-path muted">No file open</span>
    {/if}
  </div>

  <div class="toolbar-right">
    {#if availableInstallations.length > 0}
      <div class="quick-open-container">
        <button class="toolbar-btn quick-open-btn" onclick={toggleQuickOpen} title="Quick Open Windows Terminal Settings">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
            <line x1="9" y1="3" x2="9" y2="21"/>
          </svg>
          <svg class="dropdown-arrow" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </button>
        {#if showQuickOpen}
          <div class="quick-open-menu" role="menu">
            <div class="quick-open-header">Open Windows Terminal Settings</div>
            {#each availableInstallations as installation}
              <button
                class="quick-open-item"
                onclick={() => handleQuickOpen(installation.path)}
                role="menuitem"
              >
                <span class="installation-name">{installation.name}</span>
              </button>
            {/each}
          </div>
          <button class="quick-open-backdrop" onclick={closeQuickOpen} aria-label="Close menu"></button>
        {/if}
      </div>
    {/if}
    <button class="toolbar-btn" onclick={handleOpen} title="Open (Ctrl+O)">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
      </svg>
    </button>
    <button class="toolbar-btn" onclick={handleSave} title="Save (Ctrl+S)" disabled={!documentStore.filePath}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
        <polyline points="17 21 17 13 7 13 7 21"/>
        <polyline points="7 3 7 8 15 8"/>
      </svg>
    </button>
    <button class="toolbar-btn" onclick={handleSaveAs} title="Save As (Ctrl+Shift+S)">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
        <path d="M12 17v-6"/>
        <path d="M9 14l3 3 3-3"/>
      </svg>
    </button>
    <div class="toolbar-separator"></div>
    <button class="toolbar-btn" onclick={handleReload} title="Reload from disk (Ctrl+R)" disabled={!documentStore.filePath}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polyline points="23 4 23 10 17 10"/>
        <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
      </svg>
    </button>
  </div>
</header>

<style>
  .toolbar {
    height: var(--toolbar-height);
    background: var(--bg-secondary);
    border-bottom: 1px solid var(--border-color);
    display: flex;
    align-items: center;
    padding: 0 12px;
    gap: 16px;
    -webkit-app-region: drag;
  }

  .toolbar-left, .toolbar-right {
    display: flex;
    align-items: center;
    gap: 4px;
    -webkit-app-region: no-drag;
  }

  .toolbar-center {
    flex: 1;
    text-align: center;
  }

  .app-title {
    font-weight: 600;
    color: var(--text-primary);
  }

  .file-path {
    font-size: 13px;
    color: var(--text-secondary);
  }

  .file-path.muted {
    color: var(--text-muted);
    font-style: italic;
  }

  .dirty-indicator {
    color: var(--accent-primary);
    font-weight: bold;
  }

  .toolbar-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 4px;
    color: var(--text-secondary);
    transition: background 0.15s, color 0.15s;
  }

  .toolbar-btn:hover:not(:disabled) {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .toolbar-separator {
    width: 1px;
    height: 20px;
    background: var(--border-color);
    margin: 0 4px;
  }

  .quick-open-container {
    position: relative;
  }

  .quick-open-btn {
    display: flex;
    align-items: center;
    gap: 2px;
    width: auto;
    padding: 0 8px;
  }

  .dropdown-arrow {
    margin-left: 2px;
  }

  .quick-open-menu {
    position: absolute;
    top: 100%;
    right: 0;
    margin-top: 4px;
    background: var(--bg-secondary);
    border: 1px solid var(--border-color);
    border-radius: 6px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    z-index: 1000;
    min-width: 220px;
  }

  .quick-open-header {
    padding: 8px 12px;
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    color: var(--text-muted);
    border-bottom: 1px solid var(--border-color);
  }

  .quick-open-item {
    display: block;
    width: 100%;
    padding: 10px 12px;
    text-align: left;
    color: var(--text-primary);
    font-size: 13px;
    transition: background 0.1s;
  }

  .quick-open-item:hover {
    background: var(--bg-hover);
  }

  .quick-open-backdrop {
    position: fixed;
    inset: 0;
    z-index: 999;
    background: transparent;
  }

  .installation-name {
    display: block;
  }
</style>

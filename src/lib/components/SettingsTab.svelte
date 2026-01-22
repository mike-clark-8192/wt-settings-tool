<script lang="ts">
  import { documentStore } from '../stores/document.svelte';
  import KeybindingsSection from './KeybindingsSection.svelte';
  import ProfilesSection from './ProfilesSection.svelte';

  let activeSection = $state<'keybindings' | 'profiles'>('keybindings');
</script>

<div class="settings-tab">
  {#if !documentStore.filePath}
    <div class="no-file">
      <p>No file open</p>
      <p class="hint">Use the toolbar to open a Windows Terminal settings.json file</p>
    </div>
  {:else if !documentStore.isValidJson}
    <div class="invalid-json">
      <p>Cannot display settings: JSON is invalid</p>
      <p class="hint">Fix errors in the JSON tab to continue</p>
      <pre class="error-detail">{documentStore.validationErrors[0]?.message}</pre>
    </div>
  {:else}
    <nav class="sidebar">
      <button
        class="nav-item"
        class:active={activeSection === 'keybindings'}
        onclick={() => activeSection = 'keybindings'}
      >
        Keybindings & Actions
      </button>
      <button
        class="nav-item"
        class:active={activeSection === 'profiles'}
        onclick={() => activeSection = 'profiles'}
      >
        Profiles
      </button>
    </nav>

    <div class="settings-content">
      {#if activeSection === 'keybindings'}
        <KeybindingsSection />
      {:else}
        <ProfilesSection />
      {/if}
    </div>
  {/if}
</div>

<style>
  .settings-tab {
    display: flex;
    width: 100%;
    height: 100%;
  }

  .no-file, .invalid-json {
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

  .error-detail {
    margin-top: 16px;
    padding: 12px;
    background: var(--error-bg);
    color: var(--error-text);
    border-radius: 4px;
    font-size: 12px;
    max-width: 400px;
    overflow: auto;
  }

  .sidebar {
    width: var(--sidebar-width);
    background: var(--bg-secondary);
    border-right: 1px solid var(--border-color);
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .nav-item {
    text-align: left;
    padding: 10px 12px;
    border-radius: 4px;
    color: var(--text-secondary);
    font-size: 13px;
    transition: background 0.15s, color 0.15s;
  }

  .nav-item:hover {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  .nav-item.active {
    background: var(--accent-primary);
    color: white;
  }

  .settings-content {
    flex: 1;
    overflow: auto;
    padding: 24px;
  }
</style>

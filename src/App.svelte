<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import Toolbar from './lib/components/Toolbar.svelte';
  import TabBar from './lib/components/TabBar.svelte';
  import StatusBar from './lib/components/StatusBar.svelte';
  import SettingsTab from './lib/components/SettingsTab.svelte';
  import JsonEditorTab from './lib/components/JsonEditorTab.svelte';
  import ExternalChangeNotice from './lib/components/ExternalChangeNotice.svelte';
  import { documentStore } from './lib/stores/document.svelte';
  import { fileService } from './lib/services/file-service.svelte';
  import { getCurrentWindow } from '@tauri-apps/api/window';

  let activeTab = $state<'settings' | 'json'>('settings');

  // Update window title based on document state
  $effect(() => {
    const fileName = documentStore.fileName;
    const isDirty = documentStore.isDirty;

    let title = 'WT Settings Editor';
    if (fileName) {
      title = `${isDirty ? '• ' : ''}${fileName} - WT Settings Editor`;
    }

    getCurrentWindow().setTitle(title);
  });

  // Global keyboard shortcuts
  onMount(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Ctrl/Cmd key shortcuts
      if (e.ctrlKey || e.metaKey) {
        switch (e.key.toLowerCase()) {
          case 's':
            e.preventDefault();
            if (e.shiftKey) {
              // Ctrl+Shift+S: Save As
              fileService.saveFileAs();
            } else {
              // Ctrl+S: Save
              fileService.saveFile();
            }
            break;
          case 'o':
            e.preventDefault();
            // Ctrl+O: Open
            fileService.openFile();
            break;
          case 'r':
            if (!e.shiftKey) {
              e.preventDefault();
              // Ctrl+R: Reload (only if file is open)
              if (documentStore.filePath) {
                fileService.reloadFile();
              }
            }
            break;
          case '1':
            e.preventDefault();
            // Ctrl+1: Settings tab
            activeTab = 'settings';
            break;
          case '2':
            e.preventDefault();
            // Ctrl+2: JSON tab
            activeTab = 'json';
            break;
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      fileService.cleanup();
    };
  });
</script>

<div class="app-container">
  <Toolbar />

  <ExternalChangeNotice />

  <TabBar bind:activeTab />

  <main class="content">
    {#if activeTab === 'settings'}
      <SettingsTab />
    {:else}
      <JsonEditorTab />
    {/if}
  </main>

  <StatusBar />
</div>

<style>
  .app-container {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--bg-primary);
  }

  .content {
    flex: 1;
    overflow: hidden;
    display: flex;
  }
</style>

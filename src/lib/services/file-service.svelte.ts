import { documentStore } from '../stores/document.svelte';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';

// State for file watching
let fileChangeUnlisten: UnlistenFn | null = null;
let externalChangeDetected = $state(false);

// Windows Terminal installation info
export interface WTInstallation {
  name: string;
  path: string;
  exists: boolean;
}

class FileService {
  get hasExternalChange() {
    return externalChangeDetected;
  }

  async openFile(): Promise<void> {
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const { readTextFile } = await import('@tauri-apps/plugin-fs');

      const selected = await open({
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });

      if (selected && typeof selected === 'string') {
        // Stop watching old file
        await this.stopWatching();

        const content = await readTextFile(selected);
        documentStore.loadFromFile(content, selected);

        // Start watching new file
        await this.startWatching(selected);
      }
    } catch (err) {
      console.error('Failed to open file:', err);
    }
  }

  async saveFile(): Promise<void> {
    const filePath = documentStore.filePath;
    if (!filePath) {
      return this.saveFileAs();
    }

    try {
      const { writeTextFile } = await import('@tauri-apps/plugin-fs');

      // Stop watching before save to avoid self-triggered events
      await this.stopWatching();

      await writeTextFile(filePath, documentStore.rawJson);
      documentStore.markSaved();
      externalChangeDetected = false;

      // Resume watching
      await this.startWatching(filePath);
    } catch (err) {
      console.error('Failed to save file:', err);
    }
  }

  async saveFileAs(): Promise<void> {
    try {
      const { save } = await import('@tauri-apps/plugin-dialog');
      const { writeTextFile } = await import('@tauri-apps/plugin-fs');

      const selected = await save({
        filters: [{ name: 'JSON', extensions: ['json'] }],
        defaultPath: documentStore.filePath || 'settings.json',
      });

      if (selected) {
        // Stop watching old file
        await this.stopWatching();

        await writeTextFile(selected, documentStore.rawJson);
        documentStore.markSaved(selected);
        externalChangeDetected = false;

        // Start watching new file
        await this.startWatching(selected);
      }
    } catch (err) {
      console.error('Failed to save file:', err);
    }
  }

  async reloadFile(): Promise<void> {
    const filePath = documentStore.filePath;
    if (!filePath) return;

    try {
      const { readTextFile } = await import('@tauri-apps/plugin-fs');
      const content = await readTextFile(filePath);
      documentStore.loadFromFile(content, filePath);
      externalChangeDetected = false;
    } catch (err) {
      console.error('Failed to reload file:', err);
    }
  }

  async startWatching(path: string): Promise<void> {
    try {
      // Set up event listener first
      if (!fileChangeUnlisten) {
        fileChangeUnlisten = await listen<string>('file-changed', (event) => {
          console.log('File changed externally:', event.payload);
          this.handleExternalChange();
        });
      }

      // Start watching via Tauri command
      await invoke('start_watching', { path });
      console.log('Started watching:', path);
    } catch (err) {
      console.error('Failed to start watching:', err);
    }
  }

  async stopWatching(): Promise<void> {
    try {
      await invoke('stop_watching');
    } catch (err) {
      console.error('Failed to stop watching:', err);
    }
  }

  private handleExternalChange(): void {
    if (documentStore.isDirty) {
      // Document has unsaved changes - notify user
      externalChangeDetected = true;
    } else {
      // No local changes - auto-reload
      this.reloadFile();
    }
  }

  dismissExternalChange(): void {
    externalChangeDetected = false;
  }

  async getWTInstallations(): Promise<WTInstallation[]> {
    try {
      return await invoke<WTInstallation[]>('get_wt_settings_paths');
    } catch (err) {
      console.error('Failed to get WT installations:', err);
      return [];
    }
  }

  async openWTSettings(path: string): Promise<void> {
    try {
      const { readTextFile } = await import('@tauri-apps/plugin-fs');

      // Stop watching old file
      await this.stopWatching();

      const content = await readTextFile(path);
      documentStore.loadFromFile(content, path);

      // Start watching new file
      await this.startWatching(path);
    } catch (err) {
      console.error('Failed to open WT settings:', err);
    }
  }

  async cleanup(): Promise<void> {
    await this.stopWatching();
    if (fileChangeUnlisten) {
      fileChangeUnlisten();
      fileChangeUnlisten = null;
    }
  }
}

export const fileService = new FileService();

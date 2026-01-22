<script lang="ts">
  import { documentStore } from '../stores/document.svelte';
  import type { Profile } from '../types/settings';

  let profiles = $derived(documentStore.parsed?.profiles?.list ?? []);
  let draggedIndex = $state<number | null>(null);
  let dragOverIndex = $state<number | null>(null);

  function handleToggleHidden(index: number) {
    documentStore.updateFromSettings(settings => {
      const profile = settings.profiles?.list?.[index];
      if (profile) {
        profile.hidden = !profile.hidden;
      }
    });
  }

  function handleMoveUp(index: number) {
    if (index === 0) return;
    documentStore.updateFromSettings(settings => {
      const list = settings.profiles?.list;
      if (!list) return;
      [list[index - 1], list[index]] = [list[index], list[index - 1]];
    });
  }

  function handleMoveDown(index: number) {
    if (index >= profiles.length - 1) return;
    documentStore.updateFromSettings(settings => {
      const list = settings.profiles?.list;
      if (!list) return;
      [list[index], list[index + 1]] = [list[index + 1], list[index]];
    });
  }

  function handleDragStart(e: DragEvent, index: number) {
    draggedIndex = index;
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(index));
    }
  }

  function handleDragOver(e: DragEvent, index: number) {
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'move';
    }
    dragOverIndex = index;
  }

  function handleDrop(e: DragEvent, targetIndex: number) {
    e.preventDefault();
    if (draggedIndex !== null && draggedIndex !== targetIndex) {
      documentStore.updateFromSettings(settings => {
        const list = settings.profiles?.list;
        if (!list) return;
        const [removed] = list.splice(draggedIndex!, 1);
        // Adjust target index if we removed an item before it
        const adjustedTarget = draggedIndex! < targetIndex ? targetIndex - 1 : targetIndex;
        list.splice(adjustedTarget, 0, removed);
      });
    }
    draggedIndex = null;
    dragOverIndex = null;
  }

  function handleDragEnd() {
    draggedIndex = null;
    dragOverIndex = null;
  }

  function handleDragLeave(e: DragEvent) {
    // Only clear if we're leaving the row entirely
    const relatedTarget = e.relatedTarget as HTMLElement;
    if (!relatedTarget?.closest('.profile-row')) {
      dragOverIndex = null;
    }
  }

  // Get a display-friendly icon
  function getProfileIcon(profile: Profile): string {
    if (!profile.icon) return '⬛';
    if (profile.icon.startsWith('ms-appx:') || profile.icon.startsWith('file:')) {
      // Return first letter of name as fallback for path-based icons
      return profile.name?.charAt(0)?.toUpperCase() || '?';
    }
    return profile.icon;
  }
</script>

<div class="profiles-section">
  <header class="section-header">
    <h2>Profiles</h2>
    <p class="description">Enable, disable, and reorder terminal profiles</p>
  </header>

  <div class="profiles-list" role="list">
    {#each profiles as profile, index (profile.guid)}
      <div
        class="profile-row"
        class:hidden={profile.hidden}
        class:dragging={draggedIndex === index}
        class:drag-over={dragOverIndex === index && draggedIndex !== index}
        class:drag-above={dragOverIndex === index && draggedIndex !== null && draggedIndex > index}
        class:drag-below={dragOverIndex === index && draggedIndex !== null && draggedIndex < index}
        draggable="true"
        ondragstart={(e) => handleDragStart(e, index)}
        ondragover={(e) => handleDragOver(e, index)}
        ondrop={(e) => handleDrop(e, index)}
        ondragend={handleDragEnd}
        ondragleave={handleDragLeave}
        role="listitem"
      >
        <div class="drag-handle" title="Drag to reorder">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="9" cy="6" r="1.5"/>
            <circle cx="15" cy="6" r="1.5"/>
            <circle cx="9" cy="12" r="1.5"/>
            <circle cx="15" cy="12" r="1.5"/>
            <circle cx="9" cy="18" r="1.5"/>
            <circle cx="15" cy="18" r="1.5"/>
          </svg>
        </div>

        <div class="profile-icon">
          <span class="icon-text">{getProfileIcon(profile)}</span>
        </div>

        <div class="profile-info">
          <span class="profile-name">{profile.name}</span>
          {#if profile.source}
            <span class="profile-source">{profile.source}</span>
          {/if}
          {#if profile.commandline}
            <span class="profile-commandline" title={profile.commandline}>
              {profile.commandline.length > 40 ? profile.commandline.slice(0, 40) + '...' : profile.commandline}
            </span>
          {/if}
        </div>

        <div class="profile-actions">
          <button
            class="move-btn"
            onclick={() => handleMoveUp(index)}
            disabled={index === 0}
            title="Move up"
          >↑</button>
          <button
            class="move-btn"
            onclick={() => handleMoveDown(index)}
            disabled={index === profiles.length - 1}
            title="Move down"
          >↓</button>
        </div>

        <label class="visibility-toggle" title={profile.hidden ? 'Enable profile' : 'Disable profile'}>
          <input
            type="checkbox"
            checked={!profile.hidden}
            onchange={() => handleToggleHidden(index)}
          />
          <span class="toggle-slider"></span>
        </label>
      </div>
    {:else}
      <div class="empty-state">
        No profiles found
      </div>
    {/each}
  </div>

  <p class="help-text">
    Disabled profiles are hidden from the new tab dropdown. Drag rows or use arrows to reorder.
  </p>
</div>

<style>
  .profiles-section {
    max-width: 700px;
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

  .profiles-list {
    border: 1px solid var(--border-color);
    border-radius: 8px;
    overflow: hidden;
  }

  .profile-row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--border-color);
    background: var(--bg-primary);
    transition: background 0.15s, opacity 0.15s, border-color 0.15s;
    position: relative;
  }

  .profile-row:last-child {
    border-bottom: none;
  }

  .profile-row:hover {
    background: var(--bg-hover);
  }

  .profile-row.hidden {
    opacity: 0.5;
  }

  .profile-row.dragging {
    opacity: 0.4;
    background: var(--bg-secondary);
  }

  .profile-row.drag-over {
    background: rgba(59, 130, 246, 0.05);
  }

  .profile-row.drag-above::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 2px;
    background: var(--accent-primary);
  }

  .profile-row.drag-below::after {
    content: '';
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 2px;
    background: var(--accent-primary);
  }

  .drag-handle {
    cursor: grab;
    color: var(--text-muted);
    padding: 4px;
    border-radius: 4px;
    transition: color 0.15s;
  }

  .drag-handle:hover {
    color: var(--text-secondary);
  }

  .drag-handle:active {
    cursor: grabbing;
  }

  .profile-icon {
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-secondary);
    border-radius: 4px;
    font-size: 16px;
    flex-shrink: 0;
  }

  .icon-text {
    line-height: 1;
  }

  .profile-info {
    flex: 1;
    min-width: 0;
  }

  .profile-name {
    display: block;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .profile-source {
    display: block;
    font-size: 12px;
    color: var(--text-muted);
  }

  .profile-commandline {
    display: block;
    font-size: 11px;
    color: var(--text-muted);
    font-family: 'Cascadia Code', 'Fira Code', Consolas, monospace;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .profile-actions {
    display: flex;
    gap: 4px;
  }

  .move-btn {
    width: 28px;
    height: 28px;
    border-radius: 4px;
    font-size: 14px;
    color: var(--text-secondary);
    border: 1px solid var(--border-color);
    transition: background 0.15s, color 0.15s;
  }

  .move-btn:hover:not(:disabled) {
    background: var(--bg-hover);
    color: var(--text-primary);
  }

  /* Toggle switch */
  .visibility-toggle {
    position: relative;
    cursor: pointer;
    flex-shrink: 0;
  }

  .visibility-toggle input {
    position: absolute;
    opacity: 0;
    width: 0;
    height: 0;
  }

  .toggle-slider {
    display: block;
    width: 44px;
    height: 24px;
    background: var(--border-color);
    border-radius: 12px;
    position: relative;
    transition: background 0.2s;
  }

  .toggle-slider::before {
    content: '';
    position: absolute;
    width: 20px;
    height: 20px;
    background: white;
    border-radius: 50%;
    top: 2px;
    left: 2px;
    transition: transform 0.2s;
  }

  .visibility-toggle input:checked + .toggle-slider {
    background: var(--accent-primary);
  }

  .visibility-toggle input:checked + .toggle-slider::before {
    transform: translateX(20px);
  }

  .empty-state {
    padding: 48px;
    text-align: center;
    color: var(--text-muted);
  }

  .help-text {
    margin-top: 12px;
    font-size: 13px;
    color: var(--text-muted);
  }
</style>

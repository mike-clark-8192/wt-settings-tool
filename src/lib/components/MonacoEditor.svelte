<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import * as monaco from 'monaco-editor';
  import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
  import jsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';

  // Props
  let {
    value = '',
    language = 'json',
    readonly = false,
    onchange
  }: {
    value: string;
    language?: string;
    readonly?: boolean;
    onchange?: (value: string) => void;
  } = $props();

  let container: HTMLDivElement;
  let editor: monaco.editor.IStandaloneCodeEditor | null = null;
  let isUpdatingFromProp = false;

  // Configure Monaco workers using Vite's worker import syntax
  self.MonacoEnvironment = {
    getWorker(_: string, label: string) {
      if (label === 'json') {
        return new jsonWorker();
      }
      return new editorWorker();
    }
  };

  // Define dark theme
  monaco.editor.defineTheme('wt-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'string.key.json', foreground: '9CDCFE' },
      { token: 'string.value.json', foreground: 'CE9178' },
      { token: 'number', foreground: 'B5CEA8' },
      { token: 'keyword', foreground: '569CD6' },
    ],
    colors: {
      'editor.background': '#0f0f1a',
      'editor.foreground': '#e4e4e7',
      'editor.lineHighlightBackground': '#1a1a2e',
      'editor.selectionBackground': '#3b82f644',
      'editorCursor.foreground': '#3b82f6',
      'editorLineNumber.foreground': '#71717a',
      'editorLineNumber.activeForeground': '#a1a1aa',
    }
  });

  onMount(() => {
    editor = monaco.editor.create(container, {
      value: value,
      language: language,
      theme: 'wt-dark',
      readOnly: readonly,
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 13,
      fontFamily: "'Cascadia Code', 'Fira Code', Consolas, monospace",
      lineNumbers: 'on',
      scrollBeyondLastLine: false,
      wordWrap: 'on',
      tabSize: 2,
      insertSpaces: true,
      folding: true,
      formatOnPaste: true,
      renderWhitespace: 'selection',
      bracketPairColorization: { enabled: true },
    });

    // Listen for changes
    editor.onDidChangeModelContent(() => {
      if (!isUpdatingFromProp && onchange) {
        onchange(editor!.getValue());
      }
    });

    // Configure JSON validation
    monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
      validate: true,
      allowComments: true,
      trailingCommas: 'ignore',
    });
  });

  onDestroy(() => {
    editor?.dispose();
  });

  // Sync value prop to editor
  $effect(() => {
    if (editor && value !== editor.getValue()) {
      isUpdatingFromProp = true;
      const position = editor.getPosition();
      editor.setValue(value);
      if (position) {
        editor.setPosition(position);
      }
      isUpdatingFromProp = false;
    }
  });

  // Sync readonly prop
  $effect(() => {
    if (editor) {
      editor.updateOptions({ readOnly: readonly });
    }
  });

  // Expose format method
  export function format() {
    if (editor) {
      editor.getAction('editor.action.formatDocument')?.run();
    }
  }
</script>

<div class="monaco-container" bind:this={container}></div>

<style>
  .monaco-container {
    width: 100%;
    height: 100%;
  }
</style>

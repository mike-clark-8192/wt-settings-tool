# JS/TS JSON Parser Options

## PROMPT 1

Is there a JS/TS JSON parser that preserves source line and column information in the parsed data, to enable a "jump to source code" kind of function in a JSON structured editor app?

## RESPONSE 1

Yes — a few solid options in JS/TS already do this (either **directly as line/column**, or as **offset ranges** you can convert).

Best fits for a “jump to source” JSON editor
--------------------------------------------

### 1) `json-source-map` (object + JSON Pointer -> {line, column, pos})

If your editor’s data model is “real JS objects/arrays” and you want to jump from a selected value to its original text span, this is the most direct: it parses JSON and returns both the data **and** a map keyed by **JSON Pointer** with **line/column/pos** ranges for each value (and key ranges for object properties). [GitHub](https://github.com/epoberezkin/json-source-map)

Why it’s nice:

*   You can store the pointer (like `/foo/0/bar`) as the stable ID in your UI.
    
*   Jump-to-source is just “look up pointer -> line/col”.
    

### 2) `json-to-ast` (full AST nodes with `loc: { start/end: { line, column, offset } }`)

If you want a _structured editor_ that operates on a JSON AST (node types like Object/Array/Property/Literal) and keeps locations attached to each node, `json-to-ast` is designed for exactly that — it can emit `loc` info with start/end line/column/offset on nodes. [GitHub+1](https://github.com/vtrushin/json-to-ast)

Why it’s nice:

*   Natural fit if your UI is tree-based and you want node-level ranges.
    

### 3) `jsonc-parser` / `node-jsonc-parser` (tolerant JSON/JSONC + callbacks that include line/column)

If you want JSON-with-comments (JSONC), trailing commas, and “edit in place” workflows, Microsoft’s `jsonc-parser` is popular (it’s what VS Code uses in a bunch of places). Its visitor/callback API includes `startLine` and `startCharacter` (column) along with offsets/lengths. [npm+1](https://www.npmjs.com/package/jsonc-parser?utm_source=chatgpt.com)

Why it’s nice:

*   Great for editor-like scenarios (fault-tolerant parsing, incremental edits, comments).
    
*   Even when you mostly work with offsets, you can get line/column from the visitor callbacks.
    

Quick pick guide
----------------

*   **You want “select a value in the UI -> jump to exact spot in raw JSON”, and JSON Pointer IDs are fine:** use **`json-source-map`**. [GitHub](https://github.com/epoberezkin/json-source-map)
    
*   **You want a proper AST to drive a structured editor (nodes + ranges):** use **`json-to-ast`**. [GitHub+1](https://github.com/vtrushin/json-to-ast)
    
*   **You need JSONC/comments/trailing commas + editor-ish tooling:** use **`jsonc-parser`**. [npm+1](https://www.npmjs.com/package/jsonc-parser?utm_source=chatgpt.com)
    

If you tell me whether you’re targeting **strict JSON vs JSONC**, and whether your internal model is **JS objects** or an **AST**, I can recommend a concrete approach (including how to keep the mapping stable across edits).

## PROMPT 2

re: jsonc-parser

some of my data might be jsonc, so I should probably consider this.  How would you use this to setup like "I'm here in the object graph (maybe using a treepath-like pointer), now I need to go to  offset X   (or Line:Col)  in the json for jump to src?"  

## RESPONSE 2

If you’re already representing “where I am in the object graph” as a _tree path_, `jsonc-parser` basically wants the same thing: a `JSONPath` = `(string | number)[]` segments. [DeepWiki](https://deepwiki.com/microsoft/node-jsonc-parser/3.3-navigation-and-querying)

From there you have two practical ways to get “jump-to-source”:

___________

Option A (most straightforward): `parseTree` + `findNodeAtLocation` -> `node.offset`
------------------------------------------------------------------------------------

1.  Parse once into the AST (DOM-like tree).
    
2.  Given your current `path: (string|number)[]`, call `findNodeAtLocation(root, path)` to get the node. [DeepWiki](https://deepwiki.com/microsoft/node-jsonc-parser/3.3-navigation-and-querying)
    
3.  Jump to `node.offset` (and maybe highlight `node.length`).
    

`Node` includes `offset` and `length` (0-based character positions in the original text). [DeepWiki](https://deepwiki.com/microsoft/node-jsonc-parser/4.2-ast-and-node-trees)

### TS sketch

```ts
import { parseTree, findNodeAtLocation, Node, JSONPath } from "jsonc-parser";

export function nodeRangeForValue(text: string, path: JSONPath) {
  const root = parseTree(text);
  if (!root) return null;

  const node = findNodeAtLocation(root, path);
  if (!node) return null;

  return { offset: node.offset, length: node.length }; // value span
}
```

### If you want the _property key_ span (not the value)

`findNodeAtLocation(root, ["a","b"])` typically gets you the **value** node for `b`. To jump to the **key token** `"b"`, you can:

*   Locate the **parent object** node,
    
*   Find its **property** child node for `"b"`,
    
*   Use `propertyNode.children[0]` (the key string node) which has its own `offset/length`. Property nodes are structured as `[keyNode, valueNode]`. [DeepWiki](https://deepwiki.com/microsoft/node-jsonc-parser/4.2-ast-and-node-trees)
    

```ts
import { parseTree, findNodeAtLocation, Node, JSONPath } from "jsonc-parser";

function findPropertyNode(objNode: Node, key: string): Node | undefined {
  // objNode.children are "property" nodes
  return objNode.children?.find(p =>
    p.type === "property" && p.children?.[0]?.value === key
  );
}

export function nodeRangeForPropertyKey(text: string, pathToPropertyValue: JSONPath) {
  const root = parseTree(text);
  if (!root) return null;

  const key = pathToPropertyValue[pathToPropertyValue.length - 1];
  if (typeof key !== "string") return null;

  const parentPath = pathToPropertyValue.slice(0, -1);
  const parent = findNodeAtLocation(root, parentPath);
  if (!parent || parent.type !== "object") return null;

  const prop = findPropertyNode(parent, key);
  const keyNode = prop?.children?.[0]; // string node for the key
  if (!keyNode) return null;

  return { offset: keyNode.offset, length: keyNode.length };
}
```

___________

Option B (great for editor UIs): `visit` to build a `path -> range` index (with line/col given)
-----------------------------------------------------------------------------------------------

If you want to avoid AST-walking at jump time (or you want line/col “for free”), use the SAX-style `visit()`.

Key detail: the visitor callbacks include:

*   `offset` (global character offset)
    
*   `startLine` and `startCharacter` (0-based line/column) [DeepWiki+1](https://deepwiki.com/microsoft/node-jsonc-parser/4.3-visitor-pattern)
    

And `onObjectProperty` gives you the property name _and_ its `offset/length/startLine/startCharacter`, plus a `pathSupplier()` that returns the enclosing object path (it does **not** include the property name yet). [jsDocs.io+1](https://www.jsdocs.io/package/jsonc-parser?utm_source=chatgpt.com)

So you can store key ranges under a canonical “full path” like:

```ts
fullPath = [...pathSupplier(), propertyName]
```

That gives you a fast `Map<pathKey, {offset,length,line,col}>` for keys.

This approach is usually how you build a high-performance “jump-to-source” feature in a structured editor:

*   Your structured model uses paths.
    
*   Your range index is also keyed by paths.
    
*   Jump is just a map lookup.
    

___________

Converting offset -> (line, col)
--------------------------------

`jsonc-parser` gives you offsets everywhere (and line/col in the visitor). [DeepWiki+1](https://deepwiki.com/microsoft/node-jsonc-parser/4.3-visitor-pattern)

If you go with **Option A** (AST), you’ll likely want your own `offsetToLineCol()` helper:

*   Precompute an array of line-start offsets (`lineStarts[]`) once per document text (or incrementally update it).
    
*   `line = upperBound(lineStarts, offset) - 1`
    
*   `col = offset - lineStarts[line]`
    

(If you’re already in the VS Code/monaco ecosystem, you can also reuse their text model / `TextDocument` utilities for this.)

___________

What I’d do for a JSON/JSONC structured editor
----------------------------------------------

*   Use **paths as your source of truth** (JSONPath segments).
    
*   Build **two range maps**:
    
    *   `valueRanges[path]` from `parseTree + findNodeAtLocation` (easy + robust). [DeepWiki+1](https://deepwiki.com/microsoft/node-jsonc-parser/3.3-navigation-and-querying)
        
    *   `keyRanges[path]` from `visit.onObjectProperty` (gives exact key token + line/col cheaply). [jsDocs.io+1](https://www.jsdocs.io/package/jsonc-parser?utm_source=chatgpt.com)
        
*   On each edit: reparse (small/medium docs) or incrementally update (bigger investment).
    

If you tell me whether your “pointer” is closer to **JSON Pointer** (`/a/0/b`) or **segment arrays** (`["a",0,"b"]`), I can show a clean way to canonicalize map keys and handle escaping (especially for property names containing `/` or `~`).

## PROMPT 3

I think segment arrays.  Can I preserve existing comments (and their location, best effort)?

## RESPONSE 3

Yes — you _can_ preserve existing comments with `jsonc-parser`, but the key is: **don’t round-trip through `JSON.stringify()`**. Instead, treat the JSONC file as **text**, and make **surgical text edits**.

`jsonc-parser` is explicitly built around “compute `Edit` operations, apply them to the original text”, which is what lets it preserve the original structure _and comments_ as much as possible. [DeepWiki](https://deepwiki.com/microsoft/node-jsonc-parser/3.4-formatting-and-editing)

What “preserve comments + their location” realistically means
-------------------------------------------------------------

*   If you generate edits with `modify()` and apply them with `applyEdits()`, any comment text _outside the replaced spans_ stays in the document, and its **new offset/line/col** is whatever it becomes after the edit.
    
*   You generally **re-index** comment locations by re-running a parse/visitor after each edit (simple, reliable).
    
*   If you _replace a whole object/array_, comments inside that region will be removed because you literally replaced that text (expected).
    

Practical approach (segment-array paths + jump-to-src + comment retention)
--------------------------------------------------------------------------

### 1) Use segment arrays everywhere (`JSONPath`)

`jsonc-parser` paths are exactly what you want: arrays of `(string | number)` segments. [jsDocs.io+1](https://www.jsdocs.io/package/jsonc-parser)

### 2) Preserve comments by editing text (not re-serializing)

Use `modify(documentText, path, newValue, options)` to get edit operations, then `applyEdits()` to produce the new document text. That workflow is widely used for JSONC manipulation. [Yarn+1](https://classic.yarnpkg.com/en/package/jsonc-parser?utm_source=chatgpt.com)  
And the edit-based approach is designed to preserve structure/comments. [DeepWiki](https://deepwiki.com/microsoft/node-jsonc-parser/3.4-formatting-and-editing)

Conceptually:

```ts
import { modify, applyEdits } from "jsonc-parser";

function setValue(text: string, path: (string | number)[], value: unknown): string {
  const edits = modify(text, path, value, {
    // formattingOptions: { insertSpaces: true, tabSize: 2 } // optional
  });
  return applyEdits(text, edits);
}
```

### 3) Build a “path -> range” index for jump-to-src

You already planned this. Two good ways:

*   **AST way**: `parseTree()` gives you a DOM-like tree where each node has `offset` and `length`. [GitPlanet](https://www.gitplanet.com/project/node-jsonc-parser)
    
*   **Visitor way**: `visit()` callbacks give you `offset/length` _and_ `startLine/startCharacter` for values and property names. [jsDocs.io](https://www.jsdocs.io/package/jsonc-parser)
    

If you want “best effort” mapping for _both_ key and value spans, the visitor is great because `onObjectProperty` gives the exact property-name token range and also gives you the enclosing path via `pathSupplier()`. [jsDocs.io](https://www.jsdocs.io/package/jsonc-parser)

### 4) Preserve + re-locate comments: use `visit(... onComment ...)`

`visit()` can call `onComment(offset, length, startLine, startCharacter)` whenever it encounters a line/block comment. [jsDocs.io+1](https://www.jsdocs.io/package/jsonc-parser)

So you can index all comment spans on every parse pass.

**But** `onComment` doesn’t tell you “which node this comment belongs to”. So you have to attach it heuristically if you care about comment-to-node association.

### 5) Best-effort “attach comment to nearest node/path”

Two simple, robust heuristics:

**A) Use `getLocation(text, offset)` to infer an enclosing path**  
`getLocation()` returns a `Location` with a `path` (segment array) describing where that offset sits in the JSON document. [GitHub+1](https://github.com/microsoft/node-jsonc-parser/blob/main/src/main.ts?utm_source=chatgpt.com)

So when you see a comment at `offset`, you can do:

*   `const loc = getLocation(text, offset);`
    
*   store `loc.path` as the “enclosing container path”
    

This is great for “this comment lives somewhere under /foo/3”.

**B) Also record “nearest following key/value”**  
If you want “comment belongs to this property/value”, a common best-effort rule is:

*   If the comment is immediately before a property key token on the same indentation level, attach to that property.
    
*   If it’s inline after a value (e.g. `123, // comment`), attach to that value’s path.
    

You can implement this cheaply by collecting:

*   key token ranges via `onObjectProperty` (you get `offset/length` and the enclosing path) [jsDocs.io](https://www.jsdocs.io/package/jsonc-parser)
    
*   value token ranges via `onLiteralValue` / `onArrayBegin` / `onObjectBegin` etc. (also include `pathSupplier`) [jsDocs.io](https://www.jsdocs.io/package/jsonc-parser)
    
*   comment ranges via `onComment` [jsDocs.io+1](https://www.jsdocs.io/package/jsonc-parser)
    

Then, for each comment, pick the nearest “next token” within some distance threshold and attach it to that token’s full path.

### 6) After every edit: re-run indexing (this is how you keep locations correct)

Because edits shift offsets/lines, the easiest correct solution is:

1.  Apply edits to get new text (`applyEdits`)
    
2.  Re-run your visitor pass to rebuild:
    
    *   `path -> valueRange`
        
    *   `path -> keyRange`
        
    *   `commentRanges` (+ any heuristic attachments)
        

That keeps comment _locations_ correct “best effort” automatically, because you’re always measuring against the current text.

___________

Bottom line
-----------

*   **Yes**, you can preserve comments in practice with `jsonc-parser` by using its **edit-based** modification APIs. [DeepWiki+1](https://deepwiki.com/microsoft/node-jsonc-parser/3.4-formatting-and-editing)
    
*   You can track comment **spans** using `visit.onComment` (offset + line/col). [jsDocs.io+1](https://www.jsdocs.io/package/jsonc-parser)
    
*   You can attach comments to your **segment-array paths** heuristically using `getLocation()` + proximity to the next key/value token. [GitHub+1](https://github.com/microsoft/node-jsonc-parser/blob/main/src/main.ts?utm_source=chatgpt.com)
    

If you tell me what editor surface you’re using (Monaco, CodeMirror, VS Code webview, custom), I can show a clean data structure for the indexes and a small “comment attachment” heuristic that behaves well with typical JSONC config-file style.

## PROMPT 4

The structured editor is a custom HTML page. The JSON 'source' editor is Monaco.

## RESPONSE 4

Absolutely — since your **source editor is Monaco** and your structured JSONC editor lives in HTML, you can wire up `jsonc-parser` to do _precise editor jumps_ (including comments in JSONC) and tie that back to Monaco’s APIs. Here’s the clear pattern that works well in that environment:

___________

🎯 Strategy: Map structured editor path → text position → Monaco jump
---------------------------------------------------------------------

### 1) Parse with **jsonc-parser**

Use `parseTree()` or `visit()` to build an index that maps each structured node _path_ (your segment array) to its **text position (offset/length)**.

*   `parseTree()` gives you a full AST with `.offset` and `.length` for nodes.
    
*   `visit()` calls include `offset`, `startLine`, and `startCharacter`, plus a `pathSupplier()` so you always know the JSONPath for each piece encountered — including _comments_.[GitHub+1](https://github.com/microsoft/node-jsonc-parser?utm_source=chatgpt.com)
    

Example of visitor usage:

```ts
import { visit } from "jsonc-parser";

const index = new Map<string, { offset: number; length: number; line: number; col: number }>();

visit(jsonText, {
  onObjectProperty(property, offset, length, startLine, startCharacter, pathSupplier) {
    const path = [...pathSupplier(), property].join('/');
    index.set(path, { offset, length, line: startLine, col: startCharacter });
  },
  onLiteralValue(value, offset, length, startLine, startCharacter, pathSupplier) {
    const path = pathSupplier().join('/');
    index.set(path, { offset, length, line: startLine, col: startCharacter });
  },
  onComment(offset, length, startLine, startCharacter) {
    // Store comments too if you want them
    index.set(`__comment@${offset}`, { offset, length, line: startLine, col: startCharacter });
  }
});
```

Now `index` maps a segment-array-like key (`"foo/0/bar"`) to both offset _and_ line/column.[jsDocs.io](https://www.jsdocs.io/package/jsonc-parser?utm_source=chatgpt.com)

___________

2) Jump to Monaco editor position
---------------------------------

Once you have an `offset` from your index, use Monaco’s API to jump the cursor:

```ts
const position = model.getPositionAt(offset);
editor.setPosition(position);
editor.revealPositionInCenter(position);
```

This is the official way to convert a raw character offset into a Monaco editor line/column and then move the cursor. Monaco’s model has:

*   `getPositionAt(offset)` → `{ lineNumber, column }`
    
*   `setPosition(...)`
    
*   `revealPositionInCenter(...)`  
    So you map your `jsonc-parser` offset into Monaco.[Microsoft GitHub](https://microsoft.github.io/monaco-editor/docs.html?utm_source=chatgpt.com)
    

___________

3) Comments: preserve & locate them
-----------------------------------

`jsonc-parser` _does_ report comments via `onComment(...)` when you call `visit()`, including line/column and offset. That means:

*   You **don’t lose comments** when parsing JSONC — they are reported just like values.
    
*   You can include comment ranges in your jump logic or in the tree index if you want to highlight/attach annotation comments to structured nodes.[jsDocs.io](https://www.jsdocs.io/package/jsonc-parser?utm_source=chatgpt.com)
    

If you want to attach comments to specific structure nodes (best effort):

1.  As you run the visitor, record each comment’s offset/line/col.
    
2.  After the visitor pass, attach each comment to its **nearest node path** (e.g., next literal or property in the parse order) — or just expose them standalone in the UI.
    

___________

4) Keeping it up to date on edits
---------------------------------

Since Monaco is your source editor:

*   Re-parse on edits (e.g., on “model change” events).
    
*   Re-build the index (`path → offset/line/col`) each time you update the JSON text.
    
*   That way your structured tree, comment positions, and jump targets remain correct.
    

Here’s how you can listen for changes:

```ts
model.onDidChangeContent(() => {
  const text = model.getValue();
  // Re-run visit() to update your path index
});
```

Monaco doesn’t expose its own JSON parse tree for JSONC (it uses a worker + `jsonc-parser` internally for JSON schema support), so building your own visitor index is the reliable cross-browser pattern.[GitHub](https://github.com/microsoft/monaco-editor/issues/1798?utm_source=chatgpt.com)

___________

Summary
-------

**Workflow that fits your stack (HTML UI + Monaco + JSONC):**

1.  **Use `jsonc-parser.visit()`** to traverse the document with callbacks that include offsets _and_ line/column.[GitHub+1](https://github.com/microsoft/node-jsonc-parser?utm_source=chatgpt.com)
    
2.  Build a map from **segment-array paths** → `{offset, length, line, col}`.
    
3.  In structured editor, when a user selects a node, look up its path in the map.
    
4.  Use **Monaco API** (`getPositionAt` + `setPosition`) to jump to the right spot in the source editor.[Microsoft GitHub](https://microsoft.github.io/monaco-editor/docs.html?utm_source=chatgpt.com)
    
5.  Store and show comments too — `onComment()` gives you precise comment locations for display or annotation.[jsDocs.io](https://www.jsdocs.io/package/jsonc-parser?utm_source=chatgpt.com)
    

___________

If you want, I can provide a **premade utility module** that takes a JSONC string and returns a ready-to-use `path → position` map tailored for Monaco jumps (with comments attached). Just tell me your preferred path key format (e.g., `'foo/0/bar'` vs `'["foo",0,"bar"]'`).


import fs from 'node:fs';

const file = 'app/discover/page.tsx';
let src = fs.readFileSync(file, 'utf8');

if (!src.includes("import Link from 'next/link';")) {
  src = src.replace(
    "import { useEffect, useMemo, useRef, useState } from 'react';",
    "import Link from 'next/link';\nimport { useCallback, useEffect, useMemo, useRef, useState } from 'react';"
  );
}

if (!src.includes('readJsonSafe')) {
  src = src.replace(
    'export default function DiscoverPage() {',
    `async function readJsonSafe(res) {
  const text = await res.text();
  if (!text) return {};
  try { return JSON.parse(text); } catch { return {}; }
}

export default function DiscoverPage() {`
  );
}

if (!src.includes('requiresSignIn')) {
  src = src.replace(
    'const [items, setItems] = useState<MediaItem[]>([]);',
    'const [items, setItems] = useState<MediaItem[]>([]);\n  const [authenticated, setAuthenticated] = useState(null);\n  const [requiresSignIn, setRequiresSignIn] = useState(false);'
  );
}

src = src.replace(
  'setItems(data.items ?? []);',
  'setItems(Array.isArray(data.items) ? data.items : []);\n        if (typeof data.authenticated === "boolean") setAuthenticated(data.authenticated);'
);

src = src.replace(
  'const data = await res.json();',
  'const data = await readJsonSafe(res);'
);

src = src.replace(
  'if (current?.id === item.id && current.audioUrl) {',
  `if (authenticated === false) {
      setActiveItem(item);
      setRequiresSignIn(true);
      setAudioError('Create a free profile or sign in to stream tracks.');
      return;
    }
    if (current?.id === item.id && current.audioUrl) {`
);

src = src.replace(
  'if (!res.ok || !data.url) {',
  `if (res.status === 401) {
        setAuthenticated(false);
        setRequiresSignIn(true);
        setAudioError('Create a free profile or sign in to stream tracks.');
        return;
      }
      if (!res.ok || !data.url) {`
);

fs.writeFileSync(file, src, 'utf8');
console.log('UPDATED', file);

'use client';

import { useState } from 'react';

export function EmailPreview({ examples }: { examples: { label: string; html: string }[] }) {
  const [selected, setSelected] = useState(0);
  return <div>
    <label htmlFor="email-example">Tipo de correo </label>
    <select id="email-example" value={selected} onChange={event => setSelected(Number(event.target.value))}>
      {examples.map((example, i) => <option key={example.label} value={i}>{example.label}</option>)}
    </select>
    <iframe title="Vista previa del correo" srcDoc={examples[selected].html} sandbox=""
      style={{ width: '100%', height: 800, border: '1px solid #dfd1c9', borderRadius: 12, marginTop: 12 }} />
  </div>;
}

'use client';

import { useState } from 'react';
import { communesFor, regions } from '../../delivery';

export default function LocationFields({ region, commune, address }: { region?: string; commune?: string; address?: string }) {
  const [selected, setSelected] = useState(region ?? '');
  const [town, setTown] = useState(commune ?? '');
  return <>
    <label>Región<select name="region" value={selected} onChange={event => { setSelected(event.target.value); setTown(''); }} required>
      <option value="">Selecciona región</option>
      {regions.map(item => <option key={item}>{item}</option>)}
    </select></label>
    <label>Comuna<select name="commune" value={town} onChange={event => setTown(event.target.value)} required>
      <option value="">Selecciona comuna</option>
      {communesFor(selected).map(item => <option key={item}>{item}</option>)}
    </select></label>
    <label>Dirección<input name="address" defaultValue={address} maxLength={200} required /></label>
  </>;
}

'use client';

import { useFormStatus } from 'react-dom';
import ActionFeedback from '../../action-feedback';

export default function SaveBlogButton() {
  const { pending } = useFormStatus();
  return <button className="btn blog-save-button" type="submit" disabled={pending} aria-busy={pending}>
    {pending && <ActionFeedback state="loading" />}
    {pending ? 'Guardando artículo…' : 'Guardar artículo'}
  </button>;
}

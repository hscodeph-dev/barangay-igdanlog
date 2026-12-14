'use client';

import { useFormStatus } from 'react-dom';

/** A submit button that disables itself while the form is being sent, to prevent double submits. */
export function SubmitButton({
  children,
  pendingText = 'Please wait...',
  className = 'cm-btn cm-btn-primary',
  name,
  value,
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} name={name} value={value}>
      {pending ? pendingText : children}
    </button>
  );
}

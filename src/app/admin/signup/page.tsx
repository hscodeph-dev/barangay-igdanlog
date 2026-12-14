import { AuthShell } from '@/components/auth/auth-shell';
import { AuthForm } from '@/components/auth/auth-form';

export default function Page() {
  return (
    <AuthShell title="Create an Account" subtitle="Join Barangay Igdanlog and be part of our community." backHref="/admin/login">
      <AuthForm mode="signup" />
    </AuthShell>
  );
}

import { AuthShell } from '@/components/auth/auth-shell';
import { AuthForm } from '@/components/auth/auth-form';

export default function Page() {
  return (
    <AuthShell title="Welcome Back!" subtitle="Sign in to your Barangay Igdanlog account.">
      <AuthForm mode="login" />
    </AuthShell>
  );
}

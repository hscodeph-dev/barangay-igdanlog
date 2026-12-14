'use client';
import { useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { signIn, signUp, postLoginDestination } from '@/app/admin/actions';

const roles = [['barangay_admin', 'Barangay Admin'], ['barangay_official', 'Barangay Official'], ['sk_admin', 'SK Admin'], ['sk_official', 'SK Official'], ['content_editor', 'Content Editor']] as const;

const ico = (d: ReactNode) => (
  <svg className="ax-ico" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{d}</svg>
);
const I = {
  user: ico(<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>),
  mail: ico(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>),
  lock: ico(<><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>),
  role: ico(<><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3 3-5 6-5s6 2 6 5" /><circle cx="17" cy="9" r="2.5" /><path d="M16 14.2c2.4.2 5 1.6 5 4.3" /></>),
  eye: ico(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>),
  eyeoff: ico(<><path d="M3 3l18 18" /><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" /></>),
  shield: ico(<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /></>),
  login: ico(<><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><path d="M10 17l5-5-5-5" /><path d="M15 12H3" /></>),
  signup: ico(<><circle cx="9" cy="8" r="4" /><path d="M2 21c0-4 3-6 7-6s7 2 7 6" /><path d="M19 8v6M16 11h6" /></>),
};

function Field({ id, label, icon, children }: { id: string; label: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="ax-field">
      <label htmlFor={id}><span className="ax-label-ico" aria-hidden="true">{icon}</span>{label}</label>
      <div className="ax-input">{children}</div>
    </div>
  );
}

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, start] = useTransition();
  const signup = mode === 'signup';

  return (
    <form className="ax-form" onSubmit={(e) => {
      e.preventDefault();
      setError('');
      const form = new FormData(e.currentTarget);
      if (mode === 'signup' && form.get('password') !== form.get('confirm_password')) {
        setError('Passwords do not match.');
        return;
      }
      start(async () => {
        try {
          const result = mode === 'login' ? await signIn(form) : await signUp(form);
          if (result.error) setError(result.error);
          else if (mode === 'login') router.replace(await postLoginDestination());
          else setMessage('Registration received. Verify your email and wait for Super Admin approval.');
        } catch {
          setError('Service unavailable. Check Supabase configuration.');
        }
      });
    }}>
      {signup ? (
        <Field id="ax-name" label="Full Name" icon={I.user}>
          <span className="ax-input-ico" aria-hidden="true">{I.user}</span>
          <input id="ax-name" name="full_name" autoComplete="name" minLength={2} maxLength={120} required placeholder="Enter your full name" />
        </Field>
      ) : null}

      <Field id="ax-email" label="Email Address" icon={I.mail}>
        <span className="ax-input-ico" aria-hidden="true">{I.mail}</span>
        <input id="ax-email" name="email" type="email" autoComplete="email" required placeholder="Enter your email address" />
      </Field>

      <Field id="ax-password" label="Password" icon={I.lock}>
        <span className="ax-input-ico" aria-hidden="true">{I.lock}</span>
        <input id="ax-password" name="password" type={show ? 'text' : 'password'} minLength={signup ? 12 : 1} autoComplete={signup ? 'new-password' : 'current-password'} required placeholder={signup ? 'Create your password' : 'Enter your password'} />
        <button type="button" className="ax-eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? I.eyeoff : I.eye}</button>
      </Field>

      {signup ? (
        <Field id="ax-confirm" label="Confirm Password" icon={I.lock}>
          <span className="ax-input-ico" aria-hidden="true">{I.lock}</span>
          <input id="ax-confirm" name="confirm_password" type={show ? 'text' : 'password'} autoComplete="new-password" minLength={12} required placeholder="Confirm your password" />
        </Field>
      ) : null}

      {signup ? (
        <div className="ax-field">
          <label htmlFor="ax-role"><span className="ax-label-ico" aria-hidden="true">{I.role}</span>Role</label>
          <div className="ax-input">
            <span className="ax-input-ico" aria-hidden="true">{I.role}</span>
            <select id="ax-role" name="requested_role" required defaultValue="">
              <option value="" disabled>Select your role</option>
              {roles.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
            <span className="ax-chevron" aria-hidden="true">⌄</span>
          </div>
        </div>
      ) : (
        <div className="ax-row">
          <label className="ax-remember"><input type="checkbox" name="remember" /><span>Remember me</span></label>
          <Link href="/admin/forgot-password" className="ax-link">Forgot password?</Link>
        </div>
      )}

      {signup ? (
        <div className="ax-benefits">
          <span className="ax-benefits-ico" aria-hidden="true">{I.shield}</span>
          <div><strong>Account Benefits</strong><p>Post rentals, leave comments, and connect with other members of Barangay Igdanlog.</p></div>
        </div>
      ) : null}

      {error ? <p className="ax-error" role="alert">{error}</p> : null}
      {message ? <p className="ax-success" role="status">{message}</p> : null}

      <button className="ax-submit" type="submit" disabled={busy}>
        {signup ? I.signup : I.login}
        <span>{busy ? 'Please wait...' : signup ? 'Sign Up' : 'Log In'}</span>
      </button>

      {signup ? (
        <>
          <div className="ax-or"><span>or</span></div>
          <p className="ax-terms">By signing up, you agree to our <Link href="/terms" className="ax-link">Terms of Use</Link> and <Link href="/privacy" className="ax-link">Privacy Policy</Link>.</p>
        </>
      ) : (
        <>
          <div className="ax-or"><span>or</span></div>
          <p className="ax-switch">Don&apos;t have an account? <Link href="/admin/signup" className="ax-link">Sign Up</Link></p>
          <div className="ax-secure"><span aria-hidden="true">{I.shield}</span>Secure and Trusted</div>
        </>
      )}
    </form>
  );
}

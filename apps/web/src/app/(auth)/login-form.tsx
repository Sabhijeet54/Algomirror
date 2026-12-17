'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { playCandles } from '@/lib/candles';
import { usePolish } from '@/lib/polish';
import { useLogin } from '@/lib/queries';
import { safeNext } from './safe-next';

export function LoginForm({ portal = 'client' }: { portal?: 'client' | 'staff' }) {
  const router = useRouter();
  const params = useSearchParams();
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const polish = usePolish();
  const formRef = useRef<HTMLFormElement>(null);
  const btnWrapRef = useRef<HTMLDivElement>(null);
  // Motion follows the real server answer only: a rejected login falls, an accepted one rises. Nothing is simulated.
  useEffect(() => {
    if (!polish || !btnWrapRef.current) return;
    if (login.isError) {
      formRef.current?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 360, easing: 'cubic-bezier(.22,1,.36,1)' });
      return playCandles(btnWrapRef.current, 'down', '#e5484d');
    }
    if (login.isSuccess) return playCandles(btnWrapRef.current, 'up', '#16a34a');
  }, [login.status, polish]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    login.mutate(
      { email, password, portal },
      {
        onSuccess: (res) => {
          const fallback = res.user.role === 'ADMIN' || (res.user.role === 'SUB_ADMIN' && !res.user.masterId) ? '/admin' : '/dashboard';
          // Staff portal ignores client deep links and vice versa (different areas).
          router.replace(safeNext(params.get('next'), fallback));
        },
      },
    );
  };

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      {login.error ? (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {login.error.message}
          {/master login/i.test(login.error.message) ? (
            <>
              {' '}
              <Link href="/master-login" className="font-medium underline">
                Open master login
              </Link>
            </>
          ) : /client login/i.test(login.error.message) ? (
            <>
              {' '}
              <Link href="/login" className="font-medium underline">
                Open client login
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
      <div ref={btnWrapRef} className="relative">
        <Button type="submit" className="w-full" disabled={login.isPending || !email || !password}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
      </div>
    </form>
  );
}


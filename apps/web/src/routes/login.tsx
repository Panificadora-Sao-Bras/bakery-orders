import { useState } from 'react';
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Eye, EyeOff, FileSpreadsheet, Truck, Wallet } from 'lucide-react';
import { LIMITS, loginSchema, type LoginInput } from '@orders/shared';
import { BrandLogo } from '@/components/layout/brand-logo';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { FieldError } from '@/components/ui/input';
import { login } from '@/features/auth/api';
import { roleHome } from '@/features/auth/guards';
import { getSession, setSession } from '@/features/auth/session';
import { BRAND } from '@/lib/brand';

export const Route = createFileRoute('/login')({
  beforeLoad: () => {
    const session = getSession();
    if (session) throw redirect({ to: roleHome(session.user.role) });
  },
  component: LoginPage,
});

const HIGHLIGHTS = [
  { icon: Truck, formatted: 'Entregadores registram os pedidos pelo celular' },
  { icon: Wallet, formatted: 'Pagamentos parciais e a prazo, com saldo por cliente' },
  { icon: FileSpreadsheet, formatted: 'Relatório por cliente em planilha e painel financeiro' },
];

function LoginPage() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const signIn = useMutation({
    mutationFn: login,
    onSuccess: (session) => {
      setSession(session);
      void navigate({ to: roleHome(session.user.role) });
    },
  });

  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section className="bg-primary text-primary-foreground hidden flex-col justify-between p-12 lg:flex">
        <div className="flex items-center gap-2.5">
          <img src="/logo.svg" alt="" className="size-14" />
          <span className="text-[17px] font-semibold tracking-tight">{BRAND.name}</span>
        </div>
        <div className="max-w-md">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight">
            Pedidos, entregas e pagamentos
          </h1>
          <ul className="mt-8 flex flex-col gap-4">
            {HIGHLIGHTS.map((d) => (
              <li key={d.formatted} className="flex items-start gap-3 text-white/90">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-white/15">
                  <d.icon className="size-4" />
                </span>
                <span className="text-[15px]">{d.formatted}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-white/60">{BRAND.description}</p>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <BrandLogo className="mb-8 lg:hidden" />
          <h2 className="text-2xl font-semibold tracking-tight">Entrar</h2>
          <p className="text-muted-foreground mt-1 mb-6 text-sm">
            Use o login e a senha que você recebeu.
          </p>
          <form onSubmit={handleSubmit((d) => signIn.mutate(d))} className="flex flex-col gap-4">
            <Field label="Login" htmlFor="login" error={errors.login?.message}>
              <Input
                id="login"
                maxLength={LIMITS.login}
                autoComplete="username"
                autoCapitalize="none"
                autoFocus
                placeholder="Seu login"
                {...register('login')}
              />
            </Field>
            <Field label="Senha" htmlFor="password" error={errors.password?.message}>
              <div className="relative">
                <Input
                  id="password"
                  maxLength={LIMITS.passwordLogin}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Sua senha"
                  className="pr-10"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 grid w-10 place-items-center"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Field>
            <FieldError message={signIn.error?.message} />
            <Button type="submit" size="lg" disabled={signIn.isPending}>
              {signIn.isPending ? 'Entrando…' : 'Entrar'}
            </Button>
          </form>
        </div>
      </section>
    </main>
  );
}

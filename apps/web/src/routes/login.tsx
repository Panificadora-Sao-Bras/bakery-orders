import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { ClipboardCheck, CreditCard, Truck } from 'lucide-react';
import { loginSchema, type LoginInput } from '@pedidos/shared';
import { BrandLogo } from '@/components/layout/brand-logo';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { FieldError } from '@/components/ui/input';
import { login } from '@/features/auth/api';
import { destinoPorPapel } from '@/features/auth/guards';
import { getSessao, setSessao } from '@/features/auth/session';
import { BRAND } from '@/lib/brand';

export const Route = createFileRoute('/login')({
  beforeLoad: () => {
    const sessao = getSessao();
    if (sessao) throw redirect({ to: destinoPorPapel(sessao.usuario.papel) });
  },
  component: LoginPage,
});

const DESTAQUES = [
  { icone: Truck, texto: 'Pedidos registrados na hora da entrega, direto do celular' },
  { icone: ClipboardCheck, texto: 'Entrega e pagamento acompanhados separadamente' },
  { icone: CreditCard, texto: 'Faturado, recebido e a receber sempre à vista' },
];

function LoginPage() {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const entrar = useMutation({
    mutationFn: login,
    onSuccess: (sessao) => {
      setSessao(sessao);
      void navigate({ to: destinoPorPapel(sessao.usuario.papel) });
    },
  });

  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section className="bg-primary text-primary-foreground hidden flex-col justify-between p-12 lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="grid size-9 place-items-center rounded-lg bg-white/15 text-xl font-semibold">
            F
          </div>
          <span className="text-[17px] font-semibold tracking-tight">{BRAND.nome}</span>
        </div>
        <div className="max-w-md">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight">
            Do forno à porta do cliente, tudo no mesmo lugar.
          </h1>
          <ul className="mt-8 flex flex-col gap-4">
            {DESTAQUES.map((d) => (
              <li key={d.texto} className="flex items-start gap-3 text-white/90">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-white/15">
                  <d.icone className="size-4" />
                </span>
                <span className="text-[15px]">{d.texto}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-white/60">{BRAND.descricao}</p>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <BrandLogo className="mb-8 lg:hidden" />
          <h2 className="text-2xl font-semibold tracking-tight">Entrar</h2>
          <p className="text-muted-foreground mt-1 mb-6 text-sm">
            Use o login e a senha que você recebeu.
          </p>
          <form onSubmit={handleSubmit((d) => entrar.mutate(d))} className="flex flex-col gap-4">
            <Field label="Login" htmlFor="login" error={errors.login?.message}>
              <Input
                id="login"
                autoComplete="username"
                autoCapitalize="none"
                autoFocus
                {...register('login')}
              />
            </Field>
            <Field label="Senha" htmlFor="senha" error={errors.senha?.message}>
              <Input
                id="senha"
                type="password"
                autoComplete="current-password"
                {...register('senha')}
              />
            </Field>
            <FieldError message={entrar.error?.message} />
            <Button type="submit" size="lg" disabled={entrar.isPending}>
              {entrar.isPending ? 'Entrando…' : 'Entrar'}
            </Button>
          </form>
        </div>
      </section>
    </main>
  );
}

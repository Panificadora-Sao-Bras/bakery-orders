import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { loginSchema, type LoginInput } from '@pedidos/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldError, Input, Label } from '@/components/ui/input';
import { login } from '@/features/auth/api';
import { destinoPorPapel } from '@/features/auth/guards';
import { getSessao, setSessao } from '@/features/auth/session';

export const Route = createFileRoute('/login')({
  beforeLoad: () => {
    const sessao = getSessao();
    if (sessao) throw redirect({ to: destinoPorPapel(sessao.usuario.papel) });
  },
  component: LoginPage,
});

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
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Pedidos Pão</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit((d) => entrar.mutate(d))} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="login">Login</Label>
              <Input
                id="login"
                autoComplete="username"
                autoCapitalize="none"
                {...register('login')}
              />
              <FieldError message={errors.login?.message} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="senha">Senha</Label>
              <Input
                id="senha"
                type="password"
                autoComplete="current-password"
                {...register('senha')}
              />
              <FieldError message={errors.senha?.message} />
            </div>
            <FieldError message={entrar.error?.message} />
            <Button type="submit" disabled={entrar.isPending}>
              {entrar.isPending ? 'Entrando…' : 'Entrar'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

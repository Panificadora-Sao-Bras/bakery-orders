import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface Health {
  status: string;
  database: string;
}

export const Route = createFileRoute('/admin/')({ component: AdminHome });

function AdminHome() {
  const { data, isPending } = useQuery({
    queryKey: ['health'],
    queryFn: async (): Promise<Health> => {
      const res = await fetch('/api/health');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
    refetchInterval: 10000,
    retry: false,
  });

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Início</h1>
      <p className="text-muted-foreground text-sm">
        O dashboard financeiro entra numa fase futura.
      </p>
      <Card className="max-w-sm">
        <CardHeader>
          <CardTitle>Status do sistema</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span>API</span>
            {isPending ? (
              <Badge variant="secondary">verificando…</Badge>
            ) : data?.status === 'ok' ? (
              <Badge>conectada</Badge>
            ) : (
              <Badge variant="destructive">indisponível</Badge>
            )}
          </div>
          <div className="flex items-center justify-between">
            <span>Banco de dados</span>
            {isPending ? (
              <Badge variant="secondary">verificando…</Badge>
            ) : data?.database === 'up' ? (
              <Badge>conectado</Badge>
            ) : (
              <Badge variant="destructive">indisponível</Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

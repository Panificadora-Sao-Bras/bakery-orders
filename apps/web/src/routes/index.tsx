import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Papel } from '@pedidos/shared';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface HealthResponse {
  status: string;
  database: string;
}

async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export const Route = createFileRoute('/')({
  component: Home,
});

function Home() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    refetchInterval: 5000,
    retry: false,
  });

  const apiOk = !!data && data.status === 'ok';
  const dbOk = !!data && data.database === 'up';

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Pedidos Pão</CardTitle>
        <p className="text-muted-foreground text-sm">
          Fundação · papéis: {Object.values(Papel).join(', ')}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <StatusRow label="API" ok={apiOk} pending={isPending} okText="conectada" />
        <StatusRow
          label="Banco de dados"
          ok={dbOk}
          pending={isPending}
          okText="conectado"
          errorText={isError ? 'indisponível' : undefined}
        />
      </CardContent>
    </Card>
  );
}

function StatusRow(props: {
  label: string;
  ok: boolean;
  pending: boolean;
  okText: string;
  errorText?: string;
}) {
  const { label, ok, pending, okText, errorText = 'indisponível' } = props;
  return (
    <div className="flex items-center justify-between">
      <span>{label}</span>
      {pending ? (
        <Badge variant="secondary">verificando…</Badge>
      ) : ok ? (
        <Badge>{okText}</Badge>
      ) : (
        <Badge variant="destructive">{errorText}</Badge>
      )}
    </div>
  );
}

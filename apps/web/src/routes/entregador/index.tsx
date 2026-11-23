import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/entregador/')({ component: EntregadorHome });

function EntregadorHome() {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-xl font-semibold">Meus pedidos</h1>
      <p className="text-muted-foreground text-sm">O registro de pedidos entra na próxima fase.</p>
    </div>
  );
}

import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { PageHeader } from '@/components/shared/page-header';
import { PedidoForm } from '@/features/pedidos/pedido-form';

export const Route = createFileRoute('/admin/pedidos/novo')({ component: NovoPedido });

function NovoPedido() {
  const navigate = useNavigate();
  return (
    <>
      <PageHeader titulo="Novo pedido" voltar={{ to: '/admin/pedidos', label: 'Pedidos' }} />
      <PedidoForm
        modo="admin"
        onCriado={(p) => void navigate({ to: '/admin/pedidos/$id', params: { id: p.id } })}
      />
    </>
  );
}

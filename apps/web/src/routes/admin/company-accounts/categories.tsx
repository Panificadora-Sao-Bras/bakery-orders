import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Plus, Tag } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { ActiveBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { CategoryDialog } from '@/features/company-accounts/category-dialog';
import { useAccountCategories } from '@/features/company-accounts/queries';
import type { AccountCategory } from '@orders/shared';

export const Route = createFileRoute('/admin/company-accounts/categories')({
  component: CategoriesPage,
});

function CategoriesPage() {
  const { data, isPending, error } = useAccountCategories(true);
  const [editing, setEditing] = useState<AccountCategory | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader
        title="Categorias de contas"
        description="Vocabulário usado nos lançamentos de Patrimônio."
        back={{ to: '/admin/company-accounts', label: 'Patrimônio' }}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus /> Nova categoria
          </Button>
        }
      />
      <Card>
        {isPending && (
          <div className="flex flex-col gap-2 p-4">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        )}
        {error && <p className="text-destructive p-4 text-sm">{error.message}</p>}
        {data && data.length === 0 && (
          <EmptyState
            icon={Tag}
            title="Nenhuma categoria cadastrada"
            description="Crie categorias como Equipamentos ou Empréstimos para organizar o Patrimônio."
          />
        )}
        {data && data.length > 0 && (
          <Table>
            <Thead>
              <tr>
                <Th>Nome</Th>
                <Th>Tipo</Th>
                <Th>Situação</Th>
                <Th className="w-24" />
              </tr>
            </Thead>
            <tbody>
              {data.map((c) => (
                <Tr key={c.id}>
                  <Td className="font-medium">{c.name}</Td>
                  <Td className="text-muted-foreground">
                    {c.type === 'ASSET' ? 'Ativo' : 'Passivo'}
                  </Td>
                  <Td>
                    <ActiveBadge active={c.active} />
                  </Td>
                  <Td className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(c)}>
                      Editar
                    </Button>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <CategoryDialog open={creating} onClose={() => setCreating(false)} />
      <CategoryDialog
        category={editing ?? undefined}
        open={!!editing}
        onClose={() => setEditing(null)}
      />
    </>
  );
}

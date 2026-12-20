import { createFileRoute } from '@tanstack/react-router';
import { History } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Pagination } from '@/components/shared/pagination';
import { usePaged } from '@/lib/use-paged';
import { useSort, useSorted } from '@/lib/use-sort';
import { Skeleton } from '@/components/ui/skeleton';
import { SortHeader } from '@/components/ui/sort-header';
import { Table, Td, Thead, Tr } from '@/components/ui/table';
import { EmployeeForm } from '@/features/employees/employee-form';
import {
  useChangeSalary,
  useEmployee,
  useSalaryHistory,
  useUpdateEmployee,
} from '@/features/employees/queries';
import { brl, dateTimeBR } from '@/lib/format';

export const Route = createFileRoute('/admin/employees/$id')({ component: EmployeeDetails });

function EmployeeDetails() {
  const { id } = Route.useParams();
  const { data, isPending, error } = useEmployee(id);
  const update = useUpdateEmployee(id);
  const changeSalary = useChangeSalary(id);
  const history = useSalaryHistory(id, true);
  const salarySort = useSort<'since' | 'salary' | 'by'>({ key: 'since', dir: 'desc' }, [
    'since',
    'salary',
  ]);
  const sortedSalaries = useSorted(history.data, salarySort.sort, {
    since: (h) => h.effectiveFrom,
    salary: (h) => h.salaryCents,
    by: (h) => h.changedBy.name,
  });
  const salarySortProps = { sort: salarySort.sort, onSort: salarySort.toggle };
  const salaries = usePaged(sortedSalaries, 8, salarySort.resetKey);

  return (
    <>
      <PageHeader
        title={data?.name ?? 'Funcionário'}
        description={data ? `${data.position} · ${brl(data.currentSalaryCents)}` : undefined}
        back={{ to: '/admin/employees', label: 'Funcionários' }}
      />
      {isPending && <Skeleton className="h-72" />}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-6">
            <EmployeeForm
              employee={data}
              pending={update.isPending || changeSalary.isPending}
              error={update.error?.message ?? changeSalary.error?.message}
              onSubmit={async ({
                name,
                position,
                phone,
                document,
                hiredAt: _hiredAt,
                active,
                terminatedAt,
                salaryCents,
              }) => {
                try {
                  await update.mutateAsync({
                    name,
                    position,
                    phone,
                    document,
                    active,
                    terminatedAt: terminatedAt || null,
                  });
                  if (salaryCents !== data.currentSalaryCents) {
                    await changeSalary.mutateAsync({ salaryCents });
                  }
                  toast.success(
                    active === false
                      ? 'Funcionário salvo e desativado. Marque "Mostrar inativos" na lista para vê-lo.'
                      : 'Funcionário atualizado',
                  );
                } catch {
                  /* a mensagem de erro aparece no formulário */
                }
              }}
            />
          </div>
          <div className="flex flex-col gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="text-primary size-4" /> Histórico de salário
                </CardTitle>
              </CardHeader>
              <div className="pt-3">
                {history.isPending && <Skeleton className="mx-5 mb-5 h-24" />}
                {history.data && (
                  <Table>
                    <Thead>
                      <tr>
                        <SortHeader label="Vigente desde" sortKey="since" {...salarySortProps} />
                        <SortHeader
                          label="Salário"
                          sortKey="salary"
                          align="right"
                          className="text-right"
                          {...salarySortProps}
                        />
                        <SortHeader label="Alterado por" sortKey="by" {...salarySortProps} />
                      </tr>
                    </Thead>
                    <tbody>
                      {salaries.items.map((h) => (
                        <Tr key={h.id}>
                          <Td className="text-muted-foreground">
                            {dateTimeBR(h.effectiveFrom)}
                            {h.id === history.data?.[0]?.id && (
                              <span className="text-primary ml-2 text-xs font-medium">atual</span>
                            )}
                          </Td>
                          <Td className="text-right font-medium tabular-nums">
                            {brl(h.salaryCents)}
                          </Td>
                          <Td>{h.changedBy.name}</Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                )}
                {history.data && history.data.length > 0 && <Pagination {...salaries.pagination} />}
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { EmployeeForm } from '@/features/employees/employee-form';
import { useCreateEmployee } from '@/features/employees/queries';

export const Route = createFileRoute('/admin/employees/new')({ component: NewEmployee });

function NewEmployee() {
  const navigate = useNavigate();
  const create = useCreateEmployee();
  return (
    <>
      <PageHeader
        title="Novo funcionário"
        back={{ to: '/admin/employees', label: 'Funcionários' }}
      />
      <div>
        <EmployeeForm
          pending={create.isPending}
          error={create.error?.message}
          onSubmit={({ active: _active, terminatedAt: _terminatedAt, ...input }) =>
            create.mutate(input, {
              onSuccess: () => {
                toast.success('Funcionário cadastrado');
                void navigate({ to: '/admin/employees' });
              },
            })
          }
        />
      </div>
    </>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { LIMITS, createEmployeeSchema, type Employee } from '@orders/shared';
import { DatePicker } from '@/components/ui/date-picker';
import { MoneyInput } from '@/components/shared/money-input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, FieldError, Input, RequiredLegend } from '@/components/ui/input';
import { todayISO } from '@/lib/format';

// `active`/`terminatedAt` only make sense when editing: Zod drops unknown keys.
const formSchema = createEmployeeSchema.extend({
  active: z.boolean().optional(),
  terminatedAt: z.string().optional(),
});
type FormIn = z.input<typeof formSchema>;
type FormOut = z.output<typeof formSchema>;

/** Create and edit share this form; a salary change creates history (done by the page). */
export function EmployeeForm({
  employee,
  onSubmit,
  pending,
  error,
}: {
  employee?: Employee;
  onSubmit: (v: FormOut) => void;
  pending: boolean;
  error?: string;
}) {
  const editing = !!employee;
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(formSchema as never) as never,
    defaultValues: {
      name: employee?.name ?? '',
      position: employee?.position ?? '',
      phone: employee?.phone ?? '',
      document: employee?.document ?? '',
      hiredAt: employee?.hiredAt ?? todayISO(),
      salaryCents: employee?.currentSalaryCents ?? 0,
      active: employee?.active ?? true,
      terminatedAt: employee?.terminatedAt ?? '',
    },
  });

  return (
    <form onSubmit={handleSubmit((v) => onSubmit(v))}>
      <Card>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Nome"
            required
            htmlFor="name"
            error={errors.name?.message}
            className="sm:col-span-2"
          >
            <Input
              id="name"
              maxLength={LIMITS.personName}
              placeholder="Ex.: João da Silva"
              {...register('name')}
            />
          </Field>
          <Field label="Cargo" required htmlFor="position" error={errors.position?.message}>
            <Input
              id="position"
              maxLength={LIMITS.position}
              placeholder="Ex.: Padeiro"
              {...register('position')}
            />
          </Field>
          <Field label="Telefone" htmlFor="phone" error={errors.phone?.message}>
            <Input
              id="phone"
              maxLength={LIMITS.phone}
              placeholder="(82) 99999-9999"
              {...register('phone')}
            />
          </Field>
          <Field label="CPF" htmlFor="document" error={errors.document?.message}>
            <Input id="document" maxLength={LIMITS.document} {...register('document')} />
          </Field>
          <Field
            label="Data de admissão"
            required
            htmlFor="hiredAt"
            error={errors.hiredAt?.message}
          >
            <Controller
              control={control}
              name="hiredAt"
              render={({ field }) => (
                <DatePicker id="hiredAt" value={field.value ?? ''} onChange={field.onChange} />
              )}
            />
          </Field>
          <Field
            label={editing ? 'Salário' : 'Salário inicial'}
            required
            htmlFor="salary"
            error={errors.salaryCents?.message}
            hint={editing ? 'Mudar o salário registra uma nova linha no histórico' : undefined}
          >
            <Controller
              control={control}
              name="salaryCents"
              render={({ field }) => (
                <MoneyInput id="salary" value={field.value ?? 0} onChange={field.onChange} />
              )}
            />
          </Field>
          {editing && (
            <>
              <Field
                label="Data de desligamento"
                htmlFor="terminatedAt"
                error={errors.terminatedAt?.message}
                hint="Deixe em branco para funcionário ativo"
              >
                <Controller
                  control={control}
                  name="terminatedAt"
                  render={({ field }) => (
                    <DatePicker
                      id="terminatedAt"
                      value={field.value ?? ''}
                      onChange={field.onChange}
                    />
                  )}
                />
              </Field>
              <label className="flex items-center gap-2 self-end pb-2 text-sm">
                <input type="checkbox" className="accent-primary size-4" {...register('active')} />
                Funcionário ativo
              </label>
            </>
          )}
          <div className="sm:col-span-2">
            <FieldError message={error} />
          </div>
          <div className="flex items-center justify-between sm:col-span-2">
            <RequiredLegend />
            <Button type="submit" disabled={pending}>
              {pending ? 'Salvando…' : 'Salvar'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

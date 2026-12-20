import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { LIMITS, createCompanyAccountSchema, type CompanyAccount } from '@orders/shared';
import { DatePicker } from '@/components/ui/date-picker';
import { MoneyInput } from '@/components/shared/money-input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, FieldError, Input, Select, RequiredLegend } from '@/components/ui/input';
import { useAccountCategories } from './queries';

// `dueDate` stays a plain string here ('' means "not set"): the shared schema's `isoDate.nullish()`
// only accepts a real date, null or undefined, and would reject '' before the field is even touched.
const formSchema = createCompanyAccountSchema.extend({
  settled: z.boolean().optional(),
  dueDate: z.string().optional(),
});
type FormIn = z.input<typeof formSchema>;
type FormOut = z.output<typeof formSchema>;

/** Create and edit share this form. */
export function CompanyAccountForm({
  account,
  onSubmit,
  pending,
  error,
}: {
  account?: CompanyAccount;
  onSubmit: (v: FormOut) => void;
  pending: boolean;
  error?: string;
}) {
  const editing = !!account;
  const categories = useAccountCategories(editing);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(formSchema as never) as never,
    defaultValues: {
      categoryId: account?.category.id ?? '',
      description: account?.description ?? '',
      amountCents: account?.amountCents ?? 0,
      date: account?.date ?? '',
      dueDate: account?.dueDate ?? '',
      settled: account?.settled ?? false,
    },
  });

  return (
    <form onSubmit={handleSubmit((v) => onSubmit(v))}>
      <Card>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Categoria"
            required
            htmlFor="category"
            error={errors.categoryId?.message}
            className="sm:col-span-2"
          >
            <Select id="category" {...register('categoryId')}>
              <option value="">Selecione…</option>
              {categories.data
                ?.filter((c) => c.active || c.id === account?.category.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.type === 'ASSET' ? 'Ativo' : 'Passivo'} · {c.name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field
            label="Descrição"
            required
            htmlFor="description"
            error={errors.description?.message}
            className="sm:col-span-2"
          >
            <Input
              id="description"
              maxLength={LIMITS.accountDescription}
              placeholder="Ex.: Forno industrial, Empréstimo banco X"
              {...register('description')}
            />
          </Field>
          <Field label="Valor" required htmlFor="amount" error={errors.amountCents?.message}>
            <Controller
              control={control}
              name="amountCents"
              render={({ field }) => (
                <MoneyInput id="amount" value={field.value ?? 0} onChange={field.onChange} />
              )}
            />
          </Field>
          <Field label="Data" required htmlFor="date" error={errors.date?.message}>
            <Controller
              control={control}
              name="date"
              render={({ field }) => (
                <DatePicker id="date" value={field.value ?? ''} onChange={field.onChange} />
              )}
            />
          </Field>
          <Field
            label="Vencimento"
            htmlFor="dueDate"
            error={errors.dueDate?.message}
            hint="Opcional: para passivos com data pra pagar"
          >
            <Controller
              control={control}
              name="dueDate"
              render={({ field }) => (
                <DatePicker id="dueDate" value={field.value ?? ''} onChange={field.onChange} />
              )}
            />
          </Field>
          {editing && (
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input type="checkbox" className="accent-primary size-4" {...register('settled')} />
              Quitado
            </label>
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

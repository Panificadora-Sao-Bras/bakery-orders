import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { createCustomerSchema, type Customer } from '@orders/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, FieldError, Input, Textarea, RequiredLegend } from '@/components/ui/input';
import { formatDocument } from '@/lib/format';

// `active` must be in the form schema: Zod drops unknown keys.
const formSchema = createCustomerSchema.extend({ active: z.boolean().optional() });
type FormIn = z.input<typeof formSchema>;
type FormOut = z.output<typeof formSchema>;

export function CustomerForm({
  customer,
  onSubmit,
  pending,
  error,
}: {
  customer?: Customer;
  onSubmit: (v: FormOut) => void;
  pending: boolean;
  error?: string;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(formSchema) as never,
    defaultValues: {
      name: customer?.name ?? '',
      document: customer?.document ? formatDocument(customer.document) : '',
      phone: customer?.phone ?? '',
      address: customer?.address ?? '',
      notes: customer?.notes ?? '',
      active: customer?.active ?? true,
    },
  });

  return (
    <form onSubmit={handleSubmit((v) => onSubmit(v))}>
      <Card className="max-w-2xl">
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Nome / Razão social"
            required
            htmlFor="name"
            error={errors.name?.message}
            className="sm:col-span-2"
          >
            <Input id="name" placeholder="Ex.: Mercadinho Bom Preço" {...register('name')} />
          </Field>
          <Field
            label="CPF ou CNPJ"
            htmlFor="document"
            error={errors.document?.message}
            hint="Opcional"
          >
            <Input
              id="document"
              inputMode="numeric"
              placeholder="Somente números"
              {...register('document')}
            />
          </Field>
          <Field label="Telefone" htmlFor="phone" error={errors.phone?.message}>
            <Input
              id="phone"
              inputMode="tel"
              placeholder="(82) 99999-9999"
              {...register('phone')}
            />
          </Field>
          <Field
            label="Endereço de entrega"
            htmlFor="address"
            error={errors.address?.message}
            className="sm:col-span-2"
          >
            <Input
              id="address"
              placeholder="Rua, número, bairro, cidade"
              {...register('address')}
            />
          </Field>
          <Field
            label="Observações"
            htmlFor="notes"
            error={errors.notes?.message}
            className="sm:col-span-2"
          >
            <Textarea
              id="notes"
              placeholder="Ex.: receber pela porta dos fundos, horário de entrega…"
              {...register('notes')}
            />
          </Field>
          {customer && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" className="accent-primary size-4" {...register('active')} />
              Cliente ativo (inativos não aparecem para novos pedidos)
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

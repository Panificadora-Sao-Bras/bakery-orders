import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { Pencil } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { LIMITS, createCustomerSchema, type Customer } from '@orders/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  CharCount,
  Field,
  FieldError,
  Input,
  Textarea,
  RequiredLegend,
} from '@/components/ui/input';
import { formatDocument } from '@/lib/format';

// `active` must be in the form schema: Zod drops unknown keys.
const formSchema = createCustomerSchema.extend({ active: z.boolean().optional() });
type FormIn = z.input<typeof formSchema>;
type FormOut = z.output<typeof formSchema>;

const valuesOf = (customer?: Customer): FormIn => ({
  name: customer?.name ?? '',
  document: customer?.document ? formatDocument(customer.document) : '',
  phone: customer?.phone ?? '',
  address: customer?.address ?? '',
  notes: customer?.notes ?? '',
  active: customer?.active ?? true,
});

export function CustomerForm({
  customer,
  onSubmit,
  pending,
  error,
  title,
  readOnly = false,
  onEdit,
  onCancel,
}: {
  customer?: Customer;
  onSubmit: (v: FormOut) => void;
  pending: boolean;
  error?: string;
  /** Shows a card header with this title (and the "Editar" button while read-only). */
  title?: string;
  /** Fields locked until the user clicks "Editar". */
  readOnly?: boolean;
  onEdit?: () => void;
  onCancel?: () => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(formSchema) as never,
    defaultValues: valuesOf(customer),
  });

  const notes = useWatch({ control, name: 'notes' });

  // Back to the saved values after saving, cancelling or when the customer is refetched.
  useEffect(() => {
    reset(valuesOf(customer));
  }, [customer, readOnly, reset]);

  return (
    <form onSubmit={handleSubmit((v) => onSubmit(v))}>
      <Card>
        {title && (
          <CardHeader className="flex-row items-center justify-between gap-3">
            <CardTitle>{title}</CardTitle>
            {readOnly && (
              <Button type="button" variant="outline" size="sm" onClick={onEdit}>
                <Pencil /> Editar
              </Button>
            )}
          </CardHeader>
        )}
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <fieldset disabled={readOnly} className="contents">
            <Field
              label="Nome / Razão social"
              required
              htmlFor="name"
              error={errors.name?.message}
              className="sm:col-span-2"
            >
              <Input
                id="name"
                maxLength={LIMITS.personName}
                placeholder="Ex.: Mercadinho Bom Preço"
                {...register('name')}
              />
            </Field>
            <Field
              label="CPF ou CNPJ"
              htmlFor="document"
              error={errors.document?.message}
              hint="Opcional"
            >
              <Input
                id="document"
                maxLength={LIMITS.document}
                inputMode="numeric"
                placeholder="Somente números"
                {...register('document')}
              />
            </Field>
            <Field label="Telefone" htmlFor="phone" error={errors.phone?.message}>
              <Input
                id="phone"
                maxLength={LIMITS.phone}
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
                maxLength={LIMITS.address}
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
                maxLength={LIMITS.customerNotes}
                placeholder="Ex.: receber pela porta dos fundos, horário de entrega…"
                {...register('notes')}
              />
              <CharCount value={notes ?? ''} max={LIMITS.customerNotes} />
            </Field>
            {customer && (
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" className="accent-primary size-4" {...register('active')} />
                Cliente ativo (inativos não aparecem para novos pedidos)
              </label>
            )}
          </fieldset>
          <div className="sm:col-span-2">
            <FieldError message={error} />
          </div>
          {!readOnly && (
            <div className="flex items-center justify-between sm:col-span-2">
              <RequiredLegend />
              <div className="flex gap-2">
                {onCancel && (
                  <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
                    Cancelar
                  </Button>
                )}
                <Button type="submit" disabled={pending}>
                  {pending ? 'Salvando…' : 'Salvar'}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </form>
  );
}

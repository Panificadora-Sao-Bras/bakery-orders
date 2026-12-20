import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { LIMITS, createProductSchema, type Product } from '@orders/shared';
import { MoneyInput } from '@/components/shared/money-input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  CharCount,
  Field,
  FieldError,
  Input,
  Select,
  Textarea,
  RequiredLegend,
} from '@/components/ui/input';

// `active` must be in the form schema: Zod drops unknown keys.
const formSchema = createProductSchema.extend({ active: z.boolean().optional() });
type FormIn = z.input<typeof formSchema>;
type FormOut = z.output<typeof formSchema>;

const UNITS = [
  ['UN', 'Unidade (UN)'],
  ['PCT', 'Pacote (PCT)'],
  ['DZ', 'Dúzia (DZ)'],
  ['KG', 'Quilo (KG)'],
  ['CX', 'Caixa (CX)'],
];

/** Create and edit share this form; when editing, a price change creates history (done by the page). */
export function ProductForm({
  product,
  onSubmit,
  pending,
  error,
}: {
  product?: Product;
  onSubmit: (v: FormOut) => void;
  pending: boolean;
  error?: string;
}) {
  const editing = !!product;
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(formSchema as never) as never,
    defaultValues: {
      name: product?.name ?? '',
      description: product?.description ?? '',
      unit: product?.unit ?? 'UN',
      priceCents: product?.currentPriceCents ?? 0,
      costCents: product?.costCents ?? undefined,
      active: product?.active ?? true,
    },
  });
  const description = useWatch({ control, name: 'description' });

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
              maxLength={LIMITS.productName}
              placeholder="Ex.: Pão francês"
              {...register('name')}
            />
          </Field>
          <Field label="Unidade de venda" required htmlFor="unit" error={errors.unit?.message}>
            <Select id="unit" {...register('unit')}>
              {UNITS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={editing ? 'Preço' : 'Preço inicial'}
            required
            htmlFor="price"
            error={errors.priceCents?.message}
            hint={editing ? 'Mudar o preço registra uma nova linha no histórico' : undefined}
          >
            <Controller
              control={control}
              name="priceCents"
              render={({ field }) => (
                <MoneyInput id="price" value={field.value ?? 0} onChange={field.onChange} />
              )}
            />
          </Field>
          <Field
            label="Custo de compra"
            htmlFor="cost"
            error={errors.costCents?.message}
            hint="Opcional: quanto custa produzir, pra comparar com o preço de venda no Estoque"
          >
            <Controller
              control={control}
              name="costCents"
              render={({ field }) => (
                <MoneyInput id="cost" value={field.value ?? 0} onChange={field.onChange} />
              )}
            />
          </Field>
          <Field
            label="Descrição"
            htmlFor="description"
            error={errors.description?.message}
            className="sm:col-span-2"
          >
            <Textarea
              id="description"
              maxLength={LIMITS.productDescription}
              placeholder="Opcional: peso, tamanho, observações…"
              {...register('description')}
            />
            <CharCount value={description ?? ''} max={LIMITS.productDescription} />
          </Field>
          {editing && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" className="accent-primary size-4" {...register('active')} />
              Produto ativo (inativos não aparecem para novos pedidos)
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

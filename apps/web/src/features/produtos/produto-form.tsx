import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { criarProdutoSchema, type Produto } from '@pedidos/shared';
import { MoneyInput } from '@/components/shared/money-input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, FieldError, Input, Select, Textarea } from '@/components/ui/input';

// `ativo` precisa estar no schema do formulário: o Zod descarta chaves desconhecidas.
const formSchema = criarProdutoSchema.extend({ ativo: z.boolean().optional() });
type FormIn = z.input<typeof formSchema>;
type FormOut = z.output<typeof formSchema>;

const UNIDADES = [
  ['UN', 'Unidade (UN)'],
  ['PCT', 'Pacote (PCT)'],
  ['DZ', 'Dúzia (DZ)'],
  ['KG', 'Quilo (KG)'],
  ['CX', 'Caixa (CX)'],
];

/** Criação e edição no mesmo formulário; na edição, mudar o preço gera histórico (feito pela página). */
export function ProdutoForm({
  produto,
  onSubmit,
  pending,
  erro,
}: {
  produto?: Produto;
  onSubmit: (v: FormOut) => void;
  pending: boolean;
  erro?: string;
}) {
  const editando = !!produto;
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(formSchema as z.ZodTypeAny) as never,
    defaultValues: {
      nome: produto?.nome ?? '',
      descricao: produto?.descricao ?? '',
      unidade: produto?.unidade ?? 'UN',
      precoCentavos: produto?.precoAtualCentavos ?? 0,
      ativo: produto?.ativo ?? true,
    },
  });

  return (
    <form onSubmit={handleSubmit((v) => onSubmit(v))}>
      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" htmlFor="nome" error={errors.nome?.message} className="sm:col-span-2">
            <Input id="nome" {...register('nome')} />
          </Field>
          <Field label="Unidade de venda" htmlFor="unidade" error={errors.unidade?.message}>
            <Select id="unidade" {...register('unidade')}>
              {UNIDADES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={editando ? 'Preço' : 'Preço inicial'}
            htmlFor="preco"
            error={errors.precoCentavos?.message}
            hint={editando ? 'Mudar o preço registra uma nova linha no histórico' : undefined}
          >
            <Controller
              control={control}
              name="precoCentavos"
              render={({ field }) => (
                <MoneyInput id="preco" value={field.value ?? 0} onChange={field.onChange} />
              )}
            />
          </Field>
          <Field
            label="Descrição"
            htmlFor="descricao"
            error={errors.descricao?.message}
            className="sm:col-span-2"
          >
            <Textarea id="descricao" {...register('descricao')} />
          </Field>
          {editando && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" className="accent-primary size-4" {...register('ativo')} />
              Produto ativo (inativos não aparecem para novos pedidos)
            </label>
          )}
          <div className="sm:col-span-2">
            <FieldError message={erro} />
          </div>
          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending ? 'Salvando…' : 'Salvar'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

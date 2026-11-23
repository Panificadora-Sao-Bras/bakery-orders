import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { criarClienteSchema, type Cliente } from '@pedidos/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, FieldError, Input, Textarea } from '@/components/ui/input';
import { formatarDocumento } from '@/lib/format';

type FormIn = z.input<typeof criarClienteSchema> & { ativo?: boolean };
type FormOut = z.output<typeof criarClienteSchema> & { ativo?: boolean };

export function ClienteForm({
  cliente,
  onSubmit,
  pending,
  erro,
}: {
  cliente?: Cliente;
  onSubmit: (v: FormOut) => void;
  pending: boolean;
  erro?: string;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(criarClienteSchema) as never,
    defaultValues: {
      nome: cliente?.nome ?? '',
      documento: cliente?.documento ? formatarDocumento(cliente.documento) : '',
      telefone: cliente?.telefone ?? '',
      endereco: cliente?.endereco ?? '',
      observacoes: cliente?.observacoes ?? '',
      ativo: cliente?.ativo ?? true,
    },
  });

  return (
    <form onSubmit={handleSubmit((v) => onSubmit({ ...v, ativo: (v as FormOut).ativo }))}>
      <Card className="max-w-2xl">
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Nome / Razão social"
            htmlFor="nome"
            error={errors.nome?.message}
            className="sm:col-span-2"
          >
            <Input id="nome" {...register('nome')} />
          </Field>
          <Field
            label="CPF ou CNPJ"
            htmlFor="documento"
            error={errors.documento?.message}
            hint="Opcional"
          >
            <Input id="documento" inputMode="numeric" {...register('documento')} />
          </Field>
          <Field label="Telefone" htmlFor="telefone" error={errors.telefone?.message}>
            <Input id="telefone" inputMode="tel" {...register('telefone')} />
          </Field>
          <Field
            label="Endereço de entrega"
            htmlFor="endereco"
            error={errors.endereco?.message}
            className="sm:col-span-2"
          >
            <Input id="endereco" {...register('endereco')} />
          </Field>
          <Field
            label="Observações"
            htmlFor="obs"
            error={errors.observacoes?.message}
            className="sm:col-span-2"
          >
            <Textarea id="obs" {...register('observacoes')} />
          </Field>
          {cliente && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" className="accent-primary size-4" {...register('ativo')} />
              Cliente ativo (inativos não aparecem para novos pedidos)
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

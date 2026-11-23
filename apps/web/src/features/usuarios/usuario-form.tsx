import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PapelEnum, criarUsuarioSchema, type Usuario } from '@pedidos/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, FieldError, Input, Select } from '@/components/ui/input';

// Na edição o login não muda e a senha é opcional (vazia = não alterar).
const editarFormSchema = z.object({
  nome: criarUsuarioSchema.shape.nome,
  papel: PapelEnum,
  ativo: z.boolean(),
  senha: z.union([z.literal(''), criarUsuarioSchema.shape.senha]),
});
type CriarForm = z.input<typeof criarUsuarioSchema>;
type EditarForm = z.infer<typeof editarFormSchema>;

export type UsuarioFormProps =
  | {
      modo: 'criar';
      onSubmit: (v: z.infer<typeof criarUsuarioSchema>) => void;
      pending: boolean;
      erro?: string;
    }
  | {
      modo: 'editar';
      usuario: Usuario;
      onSubmit: (v: EditarForm) => void;
      pending: boolean;
      erro?: string;
    };

export function UsuarioForm(props: UsuarioFormProps) {
  const criando = props.modo === 'criar';
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CriarForm & Partial<EditarForm>>({
    resolver: zodResolver(
      (criando ? criarUsuarioSchema : editarFormSchema) as z.ZodTypeAny,
    ) as never,
    defaultValues: criando
      ? { nome: '', login: '', senha: '', papel: 'ENTREGADOR' }
      : {
          nome: props.usuario.nome,
          papel: props.usuario.papel,
          ativo: props.usuario.ativo,
          senha: '',
        },
  });

  return (
    <form onSubmit={handleSubmit((v) => (props.onSubmit as (v: unknown) => void)(v))}>
      <Card className="max-w-xl">
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" htmlFor="nome" error={errors.nome?.message} className="sm:col-span-2">
            <Input id="nome" {...register('nome')} />
          </Field>
          <Field label="Login" htmlFor="login" error={errors.login?.message}>
            {criando ? (
              <Input id="login" autoCapitalize="none" {...register('login')} />
            ) : (
              <Input id="login" value={props.usuario.login} disabled readOnly />
            )}
          </Field>
          <Field label="Papel" htmlFor="papel">
            <Select id="papel" {...register('papel')}>
              <option value="ENTREGADOR">Entregador</option>
              <option value="ADMIN">Administrador</option>
            </Select>
          </Field>
          <Field
            label={criando ? 'Senha' : 'Nova senha'}
            htmlFor="senha"
            error={errors.senha?.message}
            hint={criando ? undefined : 'Deixe em branco para manter a atual'}
            className="sm:col-span-2"
          >
            <Input id="senha" type="password" autoComplete="new-password" {...register('senha')} />
          </Field>
          {!criando && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" className="accent-primary size-4" {...register('ativo')} />
              Usuário ativo
            </label>
          )}
          <div className="sm:col-span-2">
            <FieldError message={props.erro} />
          </div>
          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" disabled={props.pending}>
              {props.pending ? 'Salvando…' : 'Salvar'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PapelEnum, criarUsuarioSchema, type Usuario } from '@pedidos/shared';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label, Select } from '@/components/ui/input';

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
    <form
      onSubmit={handleSubmit((v) => (props.onSubmit as (v: unknown) => void)(v))}
      className="flex max-w-md flex-col gap-4"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="nome">Nome</Label>
        <Input id="nome" {...register('nome')} />
        <FieldError message={errors.nome?.message} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="login">Login</Label>
        {criando ? (
          <Input id="login" autoCapitalize="none" {...register('login')} />
        ) : (
          <Input id="login" value={props.usuario.login} disabled readOnly />
        )}
        <FieldError message={errors.login?.message} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="papel">Papel</Label>
        <Select id="papel" {...register('papel')}>
          <option value="ENTREGADOR">Entregador</option>
          <option value="ADMIN">Administrador</option>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="senha">{criando ? 'Senha' : 'Nova senha (opcional)'}</Label>
        <Input id="senha" type="password" autoComplete="new-password" {...register('senha')} />
        <FieldError message={errors.senha?.message} />
      </div>
      {!criando && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register('ativo')} />
          Ativo
        </label>
      )}
      <FieldError message={props.erro} />
      <Button type="submit" disabled={props.pending}>
        {props.pending ? 'Salvando…' : 'Salvar'}
      </Button>
    </form>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { LIMITS, RoleEnum, createUserSchema, type User } from '@orders/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, FieldError, Input, Select, RequiredLegend } from '@/components/ui/input';

// When editing, the login does not change and the password is optional (empty = keep).
const editFormSchema = z.object({
  name: createUserSchema.shape.name,
  role: RoleEnum,
  active: z.boolean(),
  password: z.union([z.literal(''), createUserSchema.shape.password]),
});
type CreateForm = z.input<typeof createUserSchema>;
type EditForm = z.infer<typeof editFormSchema>;

export type UserFormProps =
  | {
      mode: 'criar';
      onSubmit: (v: z.infer<typeof createUserSchema>) => void;
      pending: boolean;
      error?: string;
    }
  | {
      mode: 'editar';
      user: User;
      onSubmit: (v: EditForm) => void;
      pending: boolean;
      error?: string;
    };

export function UserForm(props: UserFormProps) {
  const creating = props.mode === 'criar';
  const locked = !creating && props.user.protected;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateForm & Partial<EditForm>>({
    resolver: zodResolver((creating ? createUserSchema : editFormSchema) as never) as never,
    defaultValues: creating
      ? { name: '', login: '', password: '', role: 'DELIVERER' }
      : {
          name: props.user.name,
          role: props.user.role,
          active: props.user.active,
          password: '',
        },
  });

  return (
    <form onSubmit={handleSubmit((v) => (props.onSubmit as (v: unknown) => void)(v))}>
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
              placeholder="Ex.: Maria da Silva"
              {...register('name')}
            />
          </Field>
          <Field label="Login" required={creating} htmlFor="login" error={errors.login?.message}>
            {creating ? (
              <Input
                id="login"
                maxLength={LIMITS.login}
                autoCapitalize="none"
                placeholder="Ex.: maria.silva"
                {...register('login')}
              />
            ) : (
              <Input id="login" value={props.user.login} disabled readOnly />
            )}
          </Field>
          <Field
            label="Papel"
            htmlFor="role"
            hint={locked ? 'O administrador principal não pode mudar de papel' : undefined}
          >
            {locked ? (
              <Input id="role" value="Administrador" disabled readOnly />
            ) : (
              <Select id="role" {...register('role')}>
                <option value="DELIVERER">Entregador</option>
                <option value="ADMIN">Administrador</option>
              </Select>
            )}
          </Field>
          <Field
            label={creating ? 'Senha' : 'Nova senha'}
            required={creating}
            htmlFor="password"
            error={errors.password?.message}
            hint={creating ? undefined : 'Deixe em branco para manter a atual'}
            className="sm:col-span-2"
          >
            <Input
              id="password"
              maxLength={LIMITS.password}
              type="password"
              autoComplete="new-password"
              placeholder={
                creating ? `Mínimo ${LIMITS.passwordMin} caracteres` : 'Digite para trocar a senha'
              }
              {...register('password')}
            />
          </Field>
          {!creating && !locked && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" className="accent-primary size-4" {...register('active')} />
              Usuário ativo
            </label>
          )}
          <div className="sm:col-span-2">
            <FieldError message={props.error} />
          </div>
          <div className="flex items-center justify-between sm:col-span-2">
            <RequiredLegend />
            <Button type="submit" disabled={props.pending}>
              {props.pending ? 'Salvando…' : 'Salvar'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}

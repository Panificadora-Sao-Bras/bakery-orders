import { useState } from 'react';
import { toast } from 'sonner';
import { LIMITS, type AccountCategory, type AccountType } from '@orders/shared';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldError, Input, Select } from '@/components/ui/input';
import { useCreateAccountCategory, useUpdateAccountCategory } from './queries';

function CategoryForm({ category, onClose }: { category?: AccountCategory; onClose: () => void }) {
  const editing = !!category;
  const create = useCreateAccountCategory();
  const update = useUpdateAccountCategory(category?.id ?? '');
  const [name, setName] = useState(category?.name ?? '');
  const [type, setType] = useState<AccountType>(category?.type ?? 'ASSET');
  const [active, setActive] = useState(category?.active ?? true);
  const [error, setError] = useState<string>();
  const pending = create.isPending || update.isPending;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    if (editing) {
      update.mutate(
        { name, active },
        {
          onSuccess: () => {
            toast.success('Categoria atualizada');
            onClose();
          },
          onError: (err) => setError(err.message),
        },
      );
    } else {
      create.mutate(
        { name, type },
        {
          onSuccess: () => {
            toast.success('Categoria criada');
            onClose();
          },
          onError: (err) => setError(err.message),
        },
      );
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Nome" required htmlFor="category-name">
        <Input
          id="category-name"
          maxLength={LIMITS.accountCategoryName}
          placeholder="Ex.: Equipamentos"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
      </Field>
      <Field label="Tipo" htmlFor="category-type">
        {editing ? (
          <Input
            id="category-type"
            value={type === 'ASSET' ? 'Ativo' : 'Passivo'}
            disabled
            readOnly
          />
        ) : (
          <Select
            id="category-type"
            value={type}
            onChange={(e) => setType(e.target.value as AccountType)}
          >
            <option value="ASSET">Ativo (o que a empresa tem)</option>
            <option value="LIABILITY">Passivo (o que a empresa deve)</option>
          </Select>
        )}
      </Field>
      {editing && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="accent-primary size-4"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />
          Categoria ativa
        </label>
      )}
      <FieldError message={error} />
      <div className="flex justify-end gap-2">
        <Button type="submit" disabled={pending || !name.trim()}>
          {pending ? 'Salvando…' : 'Salvar'}
        </Button>
      </div>
    </form>
  );
}

/** Create (category=undefined) and edit share this dialog. */
export function CategoryDialog({
  category,
  open,
  onClose,
}: {
  category?: AccountCategory;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogTitle>{category ? 'Editar categoria' : 'Nova categoria'}</DialogTitle>
        <DialogDescription>
          Categorias organizam os lançamentos de Patrimônio em ativos e passivos.
        </DialogDescription>
        {open && <CategoryForm category={category} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

import type { LucideIcon } from 'lucide-react';

export function EmptyState({
  icone: Icone,
  titulo,
  descricao,
  acao,
}: {
  icone: LucideIcon;
  titulo: string;
  descricao?: string;
  acao?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <div className="bg-primary-soft text-primary mb-1 grid size-12 place-items-center rounded-full">
        <Icone className="size-6" />
      </div>
      <p className="font-medium">{titulo}</p>
      {descricao && <p className="text-muted-foreground max-w-sm text-sm">{descricao}</p>}
      {acao && <div className="mt-2">{acao}</div>}
    </div>
  );
}

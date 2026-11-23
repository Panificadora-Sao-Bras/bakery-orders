import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';

export function PageHeader({
  titulo,
  descricao,
  voltar,
  acoes,
}: {
  titulo: string;
  descricao?: string;
  /** Mostra "Seção › Título" e link para a listagem. */
  voltar?: { to: string; label: string };
  acoes?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {voltar && (
          <nav className="text-muted-foreground mb-1 flex items-center gap-1 text-[13px]">
            <Link to={voltar.to} className="hover:text-foreground">
              {voltar.label}
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="text-foreground">{titulo}</span>
          </nav>
        )}
        <h1 className="truncate text-2xl font-semibold tracking-tight">{titulo}</h1>
        {descricao && <p className="text-muted-foreground mt-1 text-sm">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </div>
  );
}

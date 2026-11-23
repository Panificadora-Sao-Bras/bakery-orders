import { Link, createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useUsuarios } from '@/features/usuarios/queries';

export const Route = createFileRoute('/admin/usuarios/')({ component: UsuariosPage });

function UsuariosPage() {
  const [inativos, setInativos] = useState(false);
  const { data, isPending, error } = useUsuarios(inativos);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Usuários</h1>
        <Button asChild>
          <Link to="/admin/usuarios/novo">Novo usuário</Link>
        </Button>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={inativos} onChange={(e) => setInativos(e.target.checked)} />
        Mostrar inativos
      </label>
      {isPending && <p className="text-muted-foreground text-sm">Carregando…</p>}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && (
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="p-3">Nome</th>
                <th className="p-3">Login</th>
                <th className="p-3">Papel</th>
                <th className="p-3">Situação</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {data.map((u) => (
                <tr key={u.id} className="border-t">
                  <td className="p-3">{u.nome}</td>
                  <td className="p-3">{u.login}</td>
                  <td className="p-3">{u.papel === 'ADMIN' ? 'Administrador' : 'Entregador'}</td>
                  <td className="p-3">
                    <Badge variant={u.ativo ? 'default' : 'secondary'}>
                      {u.ativo ? 'Ativo' : 'Inativo'}
                    </Badge>
                  </td>
                  <td className="p-3 text-right">
                    <Link to="/admin/usuarios/$id" params={{ id: u.id }} className="underline">
                      Editar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

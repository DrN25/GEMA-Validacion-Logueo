import { Info } from 'lucide-react';
import { SPACING_TABLE_89 } from '../../utils/geomechMath';

export function SpacingPlaceholderCard() {
  return (
    <section className="rounded-2xl border border-navy-800 bg-navy-950 p-4 shadow-sm">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
            <Info className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-100">Gráfico de espaciamiento no disponible</h3>
            <p className="max-w-2xl text-xs text-slate-400">
              Validación tabular de espaciamiento (mm o clase A–E) contra la tabla discreta de Bieniawski ’89.
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-navy-800 bg-navy-900/70">
          <table className="text-left text-[11px]">
            <thead>
              <tr className="border-b border-navy-800 bg-navy-900 text-slate-300">
                <th className="px-3 py-1.5 font-bold">Clase</th>
                <th className="px-3 py-1.5 font-bold">Rango de Espaciamiento</th>
                <th className="px-3 py-1.5 font-bold">Rating RMR’89</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-800/70">
              {SPACING_TABLE_89.map((item) => (
                <tr key={item.code} className="text-slate-200">
                  <td className="px-3 py-1 font-mono font-bold text-[var(--accent-text)]">{item.code}</td>
                  <td className="px-3 py-1">{item.rangeLabel}</td>
                  <td className="px-3 py-1 font-mono font-bold">{item.rating} pts</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

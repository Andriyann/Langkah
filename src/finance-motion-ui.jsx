import { ArrowRight, Check, CircleDollarSign } from 'lucide-react';
import { money } from './model';

export function AllocationFlow({ flow }) {
  if (!flow) return null;
  return <aside className="allocation-flow" key={flow.id} role="status">
    <div className="allocation-flow-heading"><CircleDollarSign size={18} aria-hidden="true"/>
      <strong>{money(flow.amount)} dialokasikan ke {flow.kind === 'asset' ? 'aset' : 'tujuan'}</strong></div>
    <div className="allocation-flow-track" aria-hidden="true"><span/></div>
    <ol className="allocation-flow-path">
      <li>{flow.wallet}</li><li><ArrowRight size={15} aria-hidden="true"/>{flow.category}</li>
      <li><ArrowRight size={15} aria-hidden="true"/>{flow.target}</li>
    </ol>
  </aside>;
}

export function GoalCompletion({ id, achieved, flash }) {
  if (!achieved) return null;
  return <span key={flash?.id === id ? flash.sequence : 'achieved'} className="goal-completion"
    data-goal-flash={flash?.id === id ? '' : undefined}>
    <Check size={16} aria-hidden="true"/>Tercapai
  </span>;
}

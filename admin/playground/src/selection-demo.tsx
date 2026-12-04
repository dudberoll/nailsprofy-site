import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Check } from 'lucide-react';
import { SelectionBasket } from './components/ui/SelectionBasket';

const items = [
  { id: 'item-1', name: 'invoice_oct_2026.pdf', size: '2.4 MB', type: 'PDF' },
  { id: 'item-2', name: 'design_system_tokens.json', size: '84 KB', type: 'JSON' },
  { id: 'item-3', name: 'customer_churn_analytics.csv', size: '1.8 MB', type: 'CSV' },
  { id: 'item-4', name: 'production_ssl_certificates.pem', size: '12 KB', type: 'KEY' },
];
function Showcase() {
  const [selected, setSelected] = useState(['item-1', 'item-3']);
  const toggleAll = () => setSelected(selected.length === items.length ? [] : items.map(item => item.id));
  return <div className="basket-showcase">
    <div><div className="basket-header"><span>Select items to trigger bottom toolbar</span><button onClick={toggleAll}>{selected.length === items.length ? 'Deselect All' : 'Select All'}</button></div>
      <div className="basket-items">{items.map(item => <button key={item.id} className={'basket-item' + (selected.includes(item.id) ? ' selected' : '')} aria-pressed={selected.includes(item.id)} onClick={() => setSelected(prev => prev.includes(item.id) ? prev.filter(id => id !== item.id) : [...prev, item.id])}><span className="basket-name"><span className="basket-check">{selected.includes(item.id) && <Check size={12} strokeWidth={3} />}</span>{item.name}</span><span className="basket-meta">{item.type} · {item.size}</span></button>)}</div>
    </div>
    <SelectionBasket mode="contained" selectedCount={selected.length} totalCount={items.length} onClearSelection={() => setSelected([])} onSelectAll={toggleAll} />
  </div>;
}
createRoot(document.getElementById('selection-basket')!).render(<Showcase />);

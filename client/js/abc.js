// Plain helpers for ABC text.
export const head = (abc, k) => { const m = abc.match(new RegExp('^' + k + ':\\s*(.*)$', 'm')); return m ? m[1].trim() : ''; };
export const titleOf = (abc) => head(abc, 'T') || 'Zonder titel';
export const newId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

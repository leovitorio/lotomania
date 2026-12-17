export default function Pagination({ page, totalPages, totalItems, onChange }) {
  if (totalPages <= 1) return <div className="pagination" />;

  const set = new Set([1, totalPages, page]);
  for (let i = Math.max(1, page - 2); i <= Math.min(totalPages, page + 2); i++) set.add(i);
  const pages = [...set].sort((a, b) => a - b);

  const items = [];
  let prev = null;
  pages.forEach(n => {
    if (prev !== null && n - prev > 1) items.push(<span key={`gap${n}`} className="page-info">…</span>);
    items.push(
      <button key={n} className={`page-btn${n === page ? ' active' : ''}`} onClick={() => onChange(n)}>{n}</button>
    );
    prev = n;
  });

  return (
    <div className="pagination">
      <button className="page-btn" onClick={() => onChange(page - 1)} disabled={page === 1}>‹</button>
      {items}
      <button className="page-btn" onClick={() => onChange(page + 1)} disabled={page === totalPages}>›</button>
      <span className="page-info">{page}/{totalPages} · {totalItems} sorteios</span>
    </div>
  );
}

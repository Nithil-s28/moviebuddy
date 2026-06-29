const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'female', label: '♀ Women' },
  { key: 'male', label: '♂ Men' },
  { key: '18-25', label: '18–25' },
  { key: '26-35', label: '26–35' },
  { key: '36+', label: '36+' },
];

export default function FilterBar({ activeFilters, onFilterChange }) {
  const toggle = (key) => {
    const next = new Set(activeFilters);

    // Gender filters are exclusive
    if (key === 'female' || key === 'male') {
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.delete('male');
        next.delete('female');
        next.add(key);
      }
    }
    // Age filters are exclusive
    else if (['18-25', '26-35', '36+'].includes(key)) {
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.delete('18-25');
        next.delete('26-35');
        next.delete('36+');
        next.add(key);
      }
    }
    // "all" clears everything
    else if (key === 'all') {
      next.clear();
    }

    onFilterChange(next);
  };

  const isActive = (key) => {
    if (key === 'all') return activeFilters.size === 0;
    return activeFilters.has(key);
  };

  return (
    <div className="flex flex-wrap gap-2 items-center">
      <span className="text-cinema-muted text-sm font-medium mr-1">Filter:</span>
      {FILTERS.map(({ key, label }) => (
        <button
          key={key}
          id={`filter-${key}`}
          onClick={() => toggle(key)}
          className={isActive(key) ? 'chip-active' : 'chip-inactive'}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

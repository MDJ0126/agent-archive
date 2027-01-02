// These IDs share a board. Source paths still identify the original files.
export function boardProject(id) {
  if (id === 'runekra-motion-studio') return 'runekra-pixel-studio';
  return id === 'camp-guardian' || id === 'dotaction' ? 'iron-dirge' : id;
}

export function boardActivity(projects) {
  const result = Object.create(null);
  for (const [id, days] of Object.entries(projects)) {
    const totals = result[boardProject(id)] ||= {};
    for (const [date, count] of Object.entries(days)) {
      totals[date] = (totals[date] || 0) + count;
    }
  }
  return result;
}

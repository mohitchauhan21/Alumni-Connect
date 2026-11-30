export type StrengthItem = { ok: boolean; label: string; tip: string; anchor: string };

/** Profile strength drives match quality. Each item says what to do and which profile section holds it. */
export function strengthItems(p: any): StrengthItem[] {
  if (!p) return [];
  return [
    { ok: !!p.goals?.length, label: 'a career goal', tip: 'Add at least one career goal under “Career goals”.', anchor: 'goals' },
    { ok: !!p.targetRoles?.length, label: 'target roles', tip: 'Type a role you’re aiming for (e.g. Data Scientist) and press Enter.', anchor: 'aiming' },
    { ok: !!p.targetIndustries?.length, label: 'target industries', tip: 'Pick one or more industries you want to work in.', anchor: 'aiming' },
    { ok: (p.interests?.length ?? 0) >= 3, label: 'at least 3 interests', tip: `Select at least 3 skills or interests${p.interests?.length ? ` (you have ${p.interests.length})` : ''}.`, anchor: 'interests' },
    { ok: !!p.mentoringAreasWanted?.length, label: 'the help you want', tip: 'Choose the kind of help you’re looking for from a mentor.', anchor: 'aiming' },
    { ok: !!p.department, label: 'your department', tip: 'Select your department under “Education”.', anchor: 'education' },
    { ok: !!p.bio?.trim?.(), label: 'a short bio', tip: 'Write a few lines about you under “About”.', anchor: 'about' },
  ];
}

export function strength(p: any): { pct: number; missing: string[] } {
  const items = strengthItems(p);
  if (!items.length) return { pct: 0, missing: [] };
  return { pct: Math.round((items.filter((i) => i.ok).length / items.length) * 100), missing: items.filter((i) => !i.ok).map((i) => i.label) };
}

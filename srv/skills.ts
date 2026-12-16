export function normalizeSkills(value?: string | null): string[] {
  const tokens = (value ?? '').split(',').map((tag) => tag.trim().toLowerCase());
  return [...new Set(tokens.filter(Boolean))];
}

export interface CandidateProgram {
  ID: string;
  title: string;
  requiredSkills: string | null;
}

export function recommend(skills: string | null, programs: CandidateProgram[]) {
  const known = new Set(normalizeSkills(skills));
  const results = programs.map((program) => {
    const required = normalizeSkills(program.requiredSkills);
    const matchedSkills = required.filter((tag) => known.has(tag));
    const missingSkills = required.filter((tag) => !known.has(tag));
    const score = required.length ? Math.round((100 * matchedSkills.length) / required.length) : 100;
    const explanation = required.length
      ? `${matchedSkills.length} of ${required.length} required skills match. ` +
        (missingSkills.length
          ? `To prepare, learn ${missingSkills.join(', ')}.`
          : 'All listed requirements are covered.')
      : 'This program has no listed prerequisites.';
    return {
      programID: program.ID,
      title: program.title,
      matchedSkills,
      missingSkills,
      score,
      explanation,
    };
  });
  return results.sort(
    (a, b) =>
      b.score - a.score ||
      a.title.localeCompare(b.title, 'en') ||
      a.programID.localeCompare(b.programID),
  );
}

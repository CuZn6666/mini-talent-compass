import { z } from 'zod';
import { normalizeSkills } from '../srv/skills';

const inputs = {
  getStudentProfile: z.strictObject({}),
  searchPrograms: z.strictObject({
    title: z.string().max(160).optional(),
    requiredSkill: z.string().max(100).optional(),
  }),
  recommendPrograms: z.strictObject({
    skills: z.array(z.string().trim().min(1).max(80)).max(12),
  }),
};
const descriptions = {
  getStudentProfile: 'Read only the skill tags of the preselected profile.',
  searchPrograms: 'Look up prerequisites by program title or filter by one exact required skill.',
  recommendPrograms:
    'Score programs and find missing skills. Pass each supplied skill as a separate array item, or [] for the preselected profile.',
};

// Use unrelated examples to distinguish exact filters from skill comparisons.
const routing = `You are a tool router. Output exactly ONE tool call. Never invent skills or select people for jobs.
- Matching or comparing skills: recommendPrograms. Split the list into individual skills.
- Looking up a single prerequisite or course: searchPrograms. Do not use for matching or missing skills.
Examples:
"Find programs that match SQL and Java" -> recommendPrograms({"skills":["SQL","Java"]})
"Which courses require Go?" -> searchPrograms({"requiredSkill":"Go"})
"List prerequisites for Data Analytics" -> searchPrograms({"title":"Data Analytics"})
Use getStudentProfile only to list a profile's skills.`;

const profile = z.object({ skills: z.string().nullable() });
const programs = z.object({
  value: z.array(
    z.object({
      title: z.string(),
      requiredSkills: z.string().nullable(),
    }),
  ),
});
const recommendations = z.object({
  value: z.array(
    z.object({
      title: z.string(),
      score: z.int().min(0).max(100),
      matchedSkills: z.array(z.string()),
      missingSkills: z.array(z.string()),
      explanation: z.string(),
    }),
  ),
});
const responseSchema = z.object({
  message: z.object({
    tool_calls: z
      .array(
        z.object({
          function: z.object({
            name: z.enum(['getStudentProfile', 'searchPrograms', 'recommendPrograms']),
            arguments: z.record(z.string(), z.unknown()),
          }),
        }),
      )
      .length(1),
  }),
});

export async function ask(
  question: string,
  model: string,
  studentID?: string,
  request: typeof fetch = fetch,
) {
  const prompt = z.string().trim().min(1).max(500).parse(question);
  if (/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}/i.test(prompt)) {
    throw new Error('Keep profile IDs out of questions. Select the profile with STUDENT_ID.');
  }
  async function send(service: 'Ollama' | 'CAP', url: string, options: RequestInit) {
    try {
      return await request(url, options);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new Error(`${service} request timed out.`, { cause: error });
      }
      if (!(error instanceof TypeError)) throw error;
      const message =
        service === 'Ollama'
          ? 'Cannot reach Ollama on port 11434. Start Ollama or use Program Assistant in the web app.'
          : 'Cannot reach CAP on port 4004. Start the app with npm run dev:demo.';
      throw new Error(message, { cause: error });
    }
  }
  const tools = (Object.keys(inputs) as (keyof typeof inputs)[]).map((name) => ({
    type: 'function',
    function: { name, description: descriptions[name], parameters: z.toJSONSchema(inputs[name]) },
  }));
  const response = await send('Ollama', 'http://127.0.0.1:11434/api/chat', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(90_000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      tools,
      stream: false,
      think: false,
      options: { temperature: 0 },
      messages: [
        {
          role: 'system',
          content: studentID
            ? routing +
              ' A profile is selected. Use the existing profile to find skill gaps.\n"What skills are missing for the Cloud Foundations program?" -> recommendPrograms({"skills":[]})'
            : routing + ' No profile is selected.',
        },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!response.ok) throw new Error(`Ollama returned ${response.status}. Check the local model.`);
  const result = responseSchema.safeParse(await response.json());
  if (!result.success)
    throw new Error('Expected exactly one supported tool call. Try a more specific program question.');
  const call = result.data.message.tool_calls[0].function;

  async function read(path: string) {
    const res = await send('CAP', 'http://127.0.0.1:4004/odata/v4/talent/' + path, {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`CAP lookup failed (${res.status}).`);
    return res.json();
  }

  // The model chooses a tool. Only validated CAP results reach the terminal.
  switch (call.name) {
    case 'getStudentProfile': {
      inputs.getStudentProfile.parse(call.arguments);
      if (!studentID) throw new Error('Select a fictional profile with STUDENT_ID first.');
      const row = profile.parse(await read(`Students(${z.uuid().parse(studentID)})?$select=skills`));
      return normalizeSkills(row.skills);
    }
    case 'searchPrograms': {
      const { title, requiredSkill } = inputs.searchPrograms.parse(call.arguments);
      const rows = programs.parse(
        await read('Programs?$filter=active%20eq%20true&$select=title,requiredSkills'),
      );
      return rows.value.filter(
        (p) =>
          (!title || p.title.toLowerCase().includes(title.trim().toLowerCase())) &&
          (!requiredSkill ||
            normalizeSkills(p.requiredSkills).includes(requiredSkill.trim().toLowerCase())),
      );
    }
    case 'recommendPrograms': {
      const { skills } = inputs.recommendPrograms.parse(call.arguments);
      if (!skills.length && !studentID)
        throw new Error('List skills or select a fictional profile with STUDENT_ID.');
      const params = skills.length
        ? `studentID=null,skills='${encodeURIComponent(skills.join(',').replaceAll("'", "''"))}'`
        : `studentID=${z.uuid().parse(studentID)},skills=null`;
      return recommendations.parse(await read(`recommendPrograms(${params})`)).value;
    }
  }
}

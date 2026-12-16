import { ask } from './assistant';

async function main() {
  const { OLLAMA_MODEL, STUDENT_ID } = process.env;
  if (!OLLAMA_MODEL)
    throw new Error('Optional assistant disabled. Set OLLAMA_MODEL to a local tool-capable model.');
  const question = process.argv.slice(2).join(' ');
  if (!question) throw new Error('Usage: npm run ask -- "Which programs require TypeScript?"');
  const facts = await ask(question, OLLAMA_MODEL, STUDENT_ID);
  console.log(facts.length ? JSON.stringify(facts, null, 2) : 'No matching records.');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Lookup failed.');
  process.exitCode = 1;
});

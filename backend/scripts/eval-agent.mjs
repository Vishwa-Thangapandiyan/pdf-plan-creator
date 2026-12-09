// The agent eval (issue #13): runs every case in evals/agent-cases.mjs against one model and
// scores it (evals/score.mjs). Results go to docs/evals/runs/<model>.json, and
// docs/evals/agent-scores.md is rebuilt from every run there, one column per model.
//
// From backend/:
//   node --env-file=../.env scripts/eval-agent.mjs                       the model in .env
//   node --env-file=../.env scripts/eval-agent.mjs --model stepfun-ai/step-5-preview
//   node --env-file=../.env scripts/eval-agent.mjs --only house-3bhk     one plan's cases
//   node --env-file=../.env scripts/eval-agent.mjs --only cubicasa       the 30 CubiCasa plans (#26)
//   node --env-file=../.env scripts/eval-agent.mjs --scores              rebuild the page only
// Each case calls the model 1–5 times; the full set (61 cases) takes 20–40 minutes on the free tier.
// Re-run it whenever the prompt, the tools or the model change: the "agent" column in the
// scores is a fingerprint of the agent's code, so an old score can't pass for a new agent.

import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { loadConfig } from '../src/config.js'
import { createChat } from '../src/model/chat.js'
import { readAllLabels, readPage } from '../src/pages/read-page.js'
import { runAgent } from '../src/agent/loop.js'
import { ICON_TYPES } from '../src/icon-types.js'
import { cleanLabel, keyFor, shortFor } from '../src/icon-type-store.js'
import { cases } from '../evals/agent-cases.mjs'
import { scoreCase } from '../evals/score.mjs'
import { plans } from '../../samples/plans/index.mjs'

const arg = (name) => {
  const i = process.argv.indexOf(name)
  return i > 0 ? process.argv[i + 1] : undefined
}
if (arg('--model')) process.env.MODEL_ID = arg('--model')
const only = arg('--only')

const settings = loadConfig().model
const chatWith = createChat(settings)
const runsDir = new URL('../../docs/evals/runs/', import.meta.url)

// A short fingerprint of the agent's code: the prompt, the tools, the checks, the room rules.
function agentVersion() {
  const hash = createHash('sha256')
  for (const file of ['loop.js', 'tools.js', 'validate.js', 'rooms.js']) {
    hash.update(readFileSync(new URL(`../src/agent/${file}`, import.meta.url)))
  }
  return hash.digest('hex').slice(0, 7)
}

// Each plan's labels and each page's picture are read once, as the app reads them.
const read = new Map()
async function planOf(planId) {
  if (!read.has(planId)) {
    const plan = plans.find((p) => p.id === planId)
    const pdf = readFileSync(new URL(`../../samples/${plan.file}`, import.meta.url))
    const pictures = new Map()
    const pictureOf = async (number) => {
      if (!pictures.has(number)) pictures.set(number, (await readPage(pdf, number)).image)
      return pictures.get(number)
    }
    read.set(planId, { plan, labelsOfEach: await readAllLabels(pdf), pictureOf })
  }
  return read.get(planId)
}

// Icon types made in one case (#29), kept in memory: the eval never writes to the database.
// Each case starts with the 22 only. Mirrors icon-type-store.js make().
function memoryTypes() {
  const made = new Map()
  return async (rawLabel, rawShort) => {
    const label = cleanLabel(rawLabel)
    const key = keyFor(label)
    if (ICON_TYPES.includes(key)) {
      return { type: { key, label, short: null, builtin: true }, made: false }
    }
    if (made.has(key)) return { type: made.get(key), made: false }
    const type = { key, label, short: shortFor(label, rawShort), builtin: false }
    made.set(key, type)
    return { type, made: true }
  }
}

async function runCase(testCase) {
  const { plan, labelsOfEach, pictureOf } = await planOf(testCase.plan)
  const roomsOn = (number) => plan.pages.find((p) => p.number === number)?.rooms ?? []
  let turns = 0
  const chat = (request) => {
    turns += 1
    return chatWith(request)
  }
  const started = Date.now()
  try {
    const result = await runAgent({
      chat,
      image: await pictureOf(testCase.page),
      labelsOfEach,
      pageNumber: testCase.page,
      lookAt: pictureOf,
      instruction: testCase.instruction,
      makeIconType: memoryTypes(),
    })
    const score = scoreCase(testCase, result, roomsOn)
    return {
      ...score,
      question: result.question,
      reply: result.reply,
      lookedAt: result.lookedAt,
      turns,
      error: null,
      started,
    }
  } catch (err) {
    // A failed run is a failed case, with the reason kept: a timeout is a result too.
    return {
      pass: false,
      why: `error: ${err.message}`,
      placed: [],
      lookedAt: [],
      turns,
      error: err.message,
      started,
    }
  }
}

// --scores: only rebuild the scores page from the saved runs, without calling any model.
if (process.argv.includes('--scores')) {
  writeScores()
  console.log('Rebuilt docs/evals/agent-scores.md')
  process.exit(0)
}

// ---- run ----
const isCubicasa = (c) => c.plan.startsWith('cubicasa-')
const chosen = cases.filter(
  (c) => !only || c.plan === only || (only === 'cubicasa' && isCubicasa(c)),
)
const version = agentVersion()
console.log(`Agent ${version}, model ${settings.modelId}: ${chosen.length} cases\n`)

const results = []
for (const [i, testCase] of chosen.entries()) {
  const { started, ...outcome } = await runCase(testCase)
  const seconds = Math.round((Date.now() - started) / 100) / 10
  results.push({ ...testCase, ...outcome, seconds })
  const mark = outcome.pass ? 'pass' : 'FAIL'
  console.log(
    `${i + 1}/${chosen.length} ${mark} ${testCase.plan} p${testCase.page}: ${testCase.instruction}`,
  )
  const looked = outcome.lookedAt.length ? `, looked at page ${outcome.lookedAt.join(', ')}` : ''
  console.log(`      ${outcome.why} (${outcome.turns} turns${looked}, ${seconds}s)`)
}

const passed = results.filter((r) => r.pass).length
console.log(`\n${passed}/${results.length} passed`)

// ---- save this run, then rebuild the scores page from every run ----
mkdirSync(runsDir, { recursive: true })
const slug = settings.modelId.replace(/[^a-z0-9.-]+/gi, '_')
if (!only) {
  const run = {
    model: settings.modelId,
    provider: settings.provider,
    date: new Date().toISOString().slice(0, 10),
    agent: version,
    results,
  }
  writeFileSync(new URL(`${slug}.json`, runsDir), `${JSON.stringify(run, null, 2)}\n`)
  writeScores()
  console.log('Wrote docs/evals/runs and docs/evals/agent-scores.md')
} else {
  console.log('(--only: a partial run, so the scores page is not changed)')
}

// A case whose room is on a page other than the one on screen (issue #21). A function
// declaration, so writeScores can use it even though the run above calls writeScores first.
function otherPage(c) {
  return Array.isArray(c.expect) && c.expect.some((e) => e.page && e.page !== c.page)
}

function writeScores() {
  const runs = readdirSync(runsDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(new URL(f, runsDir), 'utf8')))
  const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0
  const count = (run, test) => {
    const some = run.results.filter(test)
    return `${some.filter((r) => r.pass).length}/${some.length}`
  }

  const summary = runs.map((run) =>
    [
      `\`${run.model}\``,
      run.date,
      `\`${run.agent}\``,
      `**${count(run, () => true)}**`,
      count(run, (r) => r.expect !== 'ask'),
      count(run, (r) => r.expect === 'ask'),
      count(run, (r) => ['flat-1bhk-scan', 'commons-2bhk'].includes(r.plan)),
      count(run, isCubicasa),
      count(run, otherPage),
      `${median(run.results.map((r) => r.seconds))}s`,
    ].join(' | '),
  )

  const rows = cases.map((c) => {
    const cells = runs.map((run) => {
      const r = run.results.find((x) => x.instruction === c.instruction && x.plan === c.plan)
      // no result, or one scored against an older version of this case: not comparable
      if (!r || JSON.stringify(r.expect) !== JSON.stringify(c.expect)) return '–'
      return r.pass ? '✓' : `✗ ${r.why.replace(/\|/g, '/')}`
    })
    return `| ${c.plan} p${c.page} | ${c.instruction} | ${c.tests} | ${cells.join(' | ')} |`
  })

  const page = `# Agent eval scores

Built by \`backend/scripts/eval-agent.mjs\` from the runs in \`runs/\`; don't edit by hand.
Each case is one instruction on one page of a sample plan (\`samples/\`). A placement is right when it lands inside the right room (\`samples/plans/index.mjs\`: a box, or for the 30 CubiCasa5K plans the room's real outline); a case passes when every icon asked for is right and nothing else was placed, or, for an "ask" case, when the agent asks and places nothing. **Agent** is a fingerprint of \`backend/src/agent/\`: a score counts only for the agent version it names.

## Summary

| Model | Date | Agent | Passed | Placing | Asking | No text (scan, picture) | CubiCasa (real plans) | Another page | Median time |
|---|---|---|---|---|---|---|---|---|---|
${summary.map((s) => `| ${s} |`).join('\n')}

## Each case

| Plan | Instruction | Tests | ${runs.map((r) => `\`${r.model.split('/').pop()}\``).join(' | ')} |
|---|---|---|${runs.map(() => '---|').join('')}
${rows.join('\n')}
`
  writeFileSync(new URL('../agent-scores.md', runsDir), page)
}

// What the factory's tools are called and what they take. A name that is not in this list is
// refused, whatever else the engine can do.
export const TOOL_SPECS = [
  {
    name: 'initialize_loop_run',
    description: 'Start a campaign. If the task is too vague it asks a few short questions once: the goal, whether to improve a loop or look for one, what counts as better, any hard limit, and which models. Call it again with { answers }, or "defaults", to begin. It keeps every message the person typed, with a fingerprint, and does not ask again after this. Only a person can end a campaign.',
    inputSchema: { type: 'object', properties: {
      task: { type: 'string', description: 'what to improve, in your own words' },
      runId: { type: 'string', description: 'an earlier run to carry on, or leave it out for a new one' },
      userMessages: { type: 'array', items: { type: 'string' }, description: 'what the person typed, word for word' },
      answers: { type: 'array', items: { type: 'string' }, description: 'answers to its questions, or "defaults"' },
      model: { type: 'string', description: 'the main model. Default gpt-6.2-sol' },
      modelPolicy: { type: 'object', description: 'which models do what: { primary, testRoutes, builderRoutes, judgeRoute, banlist: { mode, extraDeny, extraAllow }, allowUnknownFrontier }. Leave it out for the defaults' },
      acceptanceCriteria: { type: 'string' },
      config: { type: 'object', description: '{ failurePatience (10 to 15), comparisonRule, promotion, mode }' }
    } }
  },
  {
    name: 'loop_start',
    description: 'Open a loop and get its first section. The rest comes one section at a time through request_next_phase, so you act on each part before you read the next. Bundled: "strip-miner" looks for a workflow in the person\'s own material, "loop-de-loop" improves one. Your own loops work too, by the id you gave them in loop_register.',
    inputSchema: { type: 'object', required: ['runId', 'loop'], properties: {
      runId: { type: 'string' }, loop: { type: 'string', description: 'strip-miner, loop-de-loop, or a custom loop id from loop_library' }
    } }
  },
  {
    name: 'request_next_phase',
    description: 'Get the next section of the open loop. Refused (PHASE_SKIP) until observation_record holds something for the section you are on.',
    inputSchema: { type: 'object', required: ['runId'], properties: { runId: { type: 'string' }, loop: { type: 'string' } } }
  },
  {
    name: 'loop_next',
    description: 'The same as request_next_phase.',
    inputSchema: { type: 'object', required: ['runId'], properties: { runId: { type: 'string' }, loop: { type: 'string' } } }
  },
  {
    name: 'observation_record',
    description: 'Write down what you did or saw in this section. With { loop, phase } it counts as the evidence that opens the next one.',
    inputSchema: { type: 'object', required: ['runId', 'summary'], properties: {
      runId: { type: 'string' }, summary: { type: 'string' }, loop: { type: 'string' }, phase: { type: 'integer' }, kind: { type: 'string' }, sourceRef: { type: 'string' }
    } }
  },
  {
    name: 'artifact_record',
    description: 'Save raw output, such as a run log or the original you want to improve, with a fingerprint. role "baseline" locks the original, and it can be written only once. Give measurement { tokenCost, quality } if this file is what a score will point to.',
    inputSchema: { type: 'object', required: ['runId'], properties: {
      runId: { type: 'string' }, name: { type: 'string' }, content: { type: 'string' }, sourcePath: { type: 'string', description: 'switched off. Pass content' },
      role: { type: 'string', description: 'baseline, evidence or runlog' },
      measurement: { type: 'object', properties: { tokenCost: { type: 'number' }, quality: { type: 'number' } } },
      loop: { type: 'string' }, phase: { type: 'integer' }, newEpoch: { type: 'boolean' }, rationale: { type: 'string' }
    } }
  },
  {
    name: 'benchmark_propose',
    description: 'Suggest one or more ways to score changes, built from things that really went wrong or were really used. Each needs at least one measure of how good the work is, one of what it costs, and one real case, or it is refused.',
    inputSchema: { type: 'object', required: ['runId', 'benchmarks'], properties: {
      runId: { type: 'string' },
      benchmarks: { type: 'array', items: { type: 'object', properties: {
        name: { type: 'string' }, taskValueDimensions: { type: 'array', items: { type: 'string' } },
        resourceDimensions: { type: 'array', items: { type: 'string' } }, cases: { type: 'array' },
        oracle: { type: 'string' }, qualityScale: { type: 'string' }, comparisonRule: { type: 'string' }
      } } }
    } }
  },
  {
    name: 'benchmark_select',
    description: 'Pick one suggested benchmark and freeze it for this round. The original has to be locked first. To change it later you need a new epoch and a reason.',
    inputSchema: { type: 'object', required: ['runId', 'benchmarkId'], properties: {
      runId: { type: 'string' }, benchmarkId: { type: 'string' }, newEpoch: { type: 'boolean' }, rationale: { type: 'string' }
    } }
  },
  {
    name: 'benchmark_freeze_maker',
    description: 'For whoever makes the benchmarks: freeze one directly, without benchmark_propose. While it is frozen, benchmark_propose changes nothing. It counts as held out ("gate") unless you say "harvest".',
    inputSchema: { type: 'object', required: ['runId', 'benchmark'], properties: {
      runId: { type: 'string' },
      benchmark: { type: 'object', description: 'name, taskValueDimensions, resourceDimensions, cases, oracle and so on' },
      benchPartition: { type: 'string', description: 'gate (held out, the default) or harvest' },
      newEpoch: { type: 'boolean' }, rationale: { type: 'string' }
    } }
  },
  {
    name: 'benchmark_run',
    description: 'Record a measured run on the frozen benchmark. arm "baseline" sets the score that changes have to beat. It needs a measurementRef that points to saved raw output. A score you typed yourself never counts.',
    inputSchema: { type: 'object', required: ['runId', 'arm', 'measurementRef'], properties: {
      runId: { type: 'string' }, arm: { type: 'string', description: '"baseline", or the id of a change' }, measurementRef: { type: 'string' }
    } }
  },
  {
    name: 'register_hypotheses',
    description: 'Write down three to five changes to try, before any is tested, each with a model the campaign allows. The original has to be locked and measured, and the benchmark frozen, before this.',
    inputSchema: { type: 'object', required: ['runId', 'hypotheses'], properties: {
      runId: { type: 'string' },
      hypotheses: { type: 'array', items: { type: 'object', properties: {
        title: { type: 'string' }, bottleneck: { type: 'string' }, operation: { type: 'string' },
        expectedMovement: { type: 'string' }, route: { type: 'object', properties: { model: { type: 'string' } } },
        tradeoff: { type: 'string' }, falsifier: { type: 'string' }
      } } }
    } }
  },
  {
    name: 'test_hypothesis',
    description: 'Record one full test of a change: three to five agents that ran the whole loop, each with a measurementRef to its saved output. The result is compared with the original. No improvement is recorded as NO_IMPROVEMENT and counts towards giving up on this branch.',
    inputSchema: { type: 'object', required: ['runId', 'hypothesisId', 'fullTest'], properties: {
      runId: { type: 'string' }, hypothesisId: { type: 'string' },
      fullTest: { type: 'object', properties: { agentRuns: { type: 'array', items: { type: 'object', properties: {
        model: { type: 'string' }, measurementRef: { type: 'string' }
      } } }, workflow: { type: 'object', description: 'the changed workflow the agents ran, saved first with artifact_record { role:"workflow" }. With it, an approval saves the new text under saveAs', properties: { ref: { type: 'string' }, saveAs: { type: 'string' }, summary: { type: 'string', description: 'one sentence that says what changed' } } }, notes: { type: 'string' } } }
    } }
  },
  {
    name: 'execute_full_test',
    description: 'Have Loop Factory start the three to five agents itself and record the test from what they return. Off unless the person set SUPER_LOOP_ALLOW_EXEC=1, and refused (EXEC_DISABLED) without it. Only known agents are started. A run that fails or takes too long makes the test invalid, and an invalid test counts for nothing.',
    inputSchema: { type: 'object', required: ['runId', 'hypothesisId', 'routes', 'prompt'], properties: {
      runId: { type: 'string' }, hypothesisId: { type: 'string' },
      routes: { type: 'array', items: { type: 'string' }, description: 'three to five models, one for each agent to start' },
      prompt: { type: 'string', description: 'the loop and the task the agents should work through' },
      timeoutMs: { type: 'integer', description: 'time limit for each agent. Default 600000' }
    } }
  },
  {
    name: 'reverify_run',
    description: 'Check a finished test again: every saved file against its fingerprint, and every score worked out from scratch. Nothing can be promoted before this passes.',
    inputSchema: { type: 'object', required: ['runId'], properties: { runId: { type: 'string' }, testId: { type: 'string' }, hypothesisId: { type: 'string' } } }
  },
  {
    name: 'promotion_request',
    description: 'Ask for a tested change to become the campaign\'s best version. It needs a full, measured, rechecked test on the frozen benchmark, ahead by more than the threshold. The person\'s own loop file is never overwritten.',
    inputSchema: { type: 'object', required: ['runId', 'hypothesisId'], properties: { runId: { type: 'string' }, hypothesisId: { type: 'string' } } }
  },
  {
    name: 'cycle_decision_request',
    description: 'Ask to move the campaign on: promote, advance_phase, change_baseline, change_benchmark or saturate. The supervisor decides from the saved evidence. An argument without evidence is refused, and so is any request to finish or stop, because only a person can do that.',
    inputSchema: { type: 'object', required: ['runId', 'intent'], properties: {
      runId: { type: 'string' }, intent: { type: 'string' }, hypothesisId: { type: 'string' }, loop: { type: 'string' }, newEpoch: { type: 'boolean' }, rationale: { type: 'string' }
    } }
  },
  {
    name: 'run_campaign',
    description: 'Run a whole campaign in one call: go through the targets, start the agents, measure and recheck every change, and queue the good ones for the person. Off unless the person set SUPER_LOOP_ALLOW_EXEC=1. It never waits for a review. When there is nothing new to do it returns IDLE_NO_NEW_WORK and starts no more agents. maxBatches is a limit on the work, and reaching it does not mean the campaign is finished. For a campaign that stays up and picks up new work by itself, use the command `loop-factory run`.',
    inputSchema: { type: 'object', required: ['runId', 'config'], properties: {
      runId: { type: 'string' },
      config: { type: 'object', description: '{ task, routes: [three to five models], benchmark: { name, taskValueDimensions, resourceDimensions, cases, oracle }, targets: [{ kind: "improve", baselineContent: the whole workflow to improve, saveAs: the name an approved change gets, benchmark?, routes? } or { kind: "mine" } to look for workflows first], evidenceCapsule?: [{ path, content }], the files "mine" looks in and needs, noImprovePolicy? (30), remineOnEmpty?, realTest?: { enabled, maxFindings: 5, maxImprovementAttempts: 10, planSha256, approvedPlanSha256, planApproved } }' }
    } }
  },
  {
    name: 'report_saturation',
    description: 'Say that the open loop turns up nothing new, with the evidence. The supervisor then moves to the next one, for example from strip-miner to loop-de-loop. It does not end the campaign.',
    inputSchema: { type: 'object', required: ['runId'], properties: {
      runId: { type: 'string' }, evidence: { type: 'string', description: 'the rounds that brought nothing new' }
    } }
  },
  {
    name: 'campaign_status',
    description: 'Where the campaign is: what is queued, what it moved on from, how many tests in a row brought no improvement, and how many changes wait for the person. Changes nothing.',
    inputSchema: { type: 'object', required: ['runId'], properties: { runId: { type: 'string' } } }
  },
  {
    name: 'continue_run',
    description: 'After a report, a dashboard or a refused request to stop, say what you will work on now and the first thing you will do. Follow it with that thing: this call alone is not progress.',
    inputSchema: { type: 'object', required: ['runId', 'lane', 'firstAction'], properties: {
      runId: { type: 'string' },
      lane: { type: 'string', description: 'what you will work on now' },
      firstAction: { type: 'string', description: 'the next tool or step, exactly' },
      rationale: { type: 'string' }
    } }
  },
  {
    name: 'human_review_request',
    description: 'Put a change in front of the person on the dashboard, or list what is waiting there. You can\'t answer it. Only the person can, on the dashboard, and the campaign goes on meanwhile.',
    inputSchema: { type: 'object', required: ['runId'], properties: {
      runId: { type: 'string' }, action: { type: 'string', description: 'add or list' },
      item: { type: 'object', properties: { title: { type: 'string' }, kind: { type: 'string' }, summary: { type: 'string' }, hypothesisId: { type: 'string' }, evidenceRef: { type: 'string' } } },
      reviewId: { type: 'string', description: 'not used. Only the dashboard can answer' },
      decision: { type: 'string', description: 'not used. Only the dashboard can answer' },
      notes: { type: 'string', description: 'not used. Only the dashboard can answer' }
    } }
  },
  {
    name: 'update_dashboard',
    description: 'Draw dashboard.html again: the scores, the progress, and what waits for the person.',
    inputSchema: { type: 'object', required: ['runId'], properties: { runId: { type: 'string' } } }
  },
  {
    name: 'report_export',
    description: 'Write a markdown report of the campaign into its folder: the original, the benchmark, every score and every promotion.',
    inputSchema: { type: 'object', required: ['runId'], properties: { runId: { type: 'string' }, format: { type: 'string' } } }
  },
  {
    name: 'export_trajectories',
    description: 'Write the campaign\'s tool calls to a JSONL file in the Hermes format, one line for each, with what the supervisor decided. Refused for a campaign that is held out ("gate").',
    inputSchema: { type: 'object', required: ['runId', 'outPath'], properties: {
      runId: { type: 'string' },
      outPath: { type: 'string', description: 'a path inside the folder of the run, or a full path under SUPER_LOOP_HOME/exports/' }
    } }
  },
  {
    name: 'loop_register',
    description: 'Add your own loop, or a skill with role "skill", to this computer. Pass the whole text as content. A loop is then handed out one section at a time, and a skill can be fetched section by section. The two bundled loops can\'t be replaced. Nothing leaves this computer.',
    inputSchema: { type: 'object', required: ['id', 'content'], properties: {
      id: { type: 'string', description: 'lowercase, without spaces or slashes, and not the name of a bundled loop' },
      content: { type: 'string', description: 'the whole text in markdown. In a loop every heading starts a section. A skill has frontmatter and a _synthesis section' },
      title: { type: 'string' },
      trigger: { type: 'string', description: 'for a loop, such as "/loop my-loop"' },
      role: { type: 'string', description: '"custom" for a loop (the default) or "skill"' },
      license: { type: 'string', description: 'needed for a skill: an SPDX id or LicenseRef-…' },
      source: { type: 'string', description: 'needed for a skill: where it comes from' },
      tags: { type: 'array', items: { type: 'string' }, description: 'words to find the skill by' },
      stack: { type: 'array', items: { type: 'string' }, description: 'languages and tools the skill is about' },
      supports_tasks: { type: 'array', items: { type: 'string' }, description: 'kinds of task the skill helps with' },
      anti_patterns: { type: 'array', items: { type: 'string' }, description: 'what must not be copied out of the skill' },
      synthesis_guidance: { type: 'string', description: 'how to use the skill without copying it' },
      token_budget_hint: { type: 'integer', description: 'about how big the whole skill is, in tokens' },
      skillPartition: { type: 'string', description: '"working" (the default) or "reference", which is only found when asked for' },
      source_paths: { type: 'array', items: { type: 'string' }, description: 'other files that belong to the skill' },
      overwrite: { type: 'boolean', description: 'save this as a new version of the one with the same id' },
      runId: { type: 'string', description: 'only for the record of that run' }
    } }
  },
  {
    name: 'loop_library',
    description: 'List the loops and skills on this computer: names, versions and sizes, without the text.',
    inputSchema: { type: 'object', properties: { runId: { type: 'string', description: 'only for the record of that run' } } }
  },
  {
    name: 'skill_fetch',
    description: 'Look something up in the skills on this computer. mode "plan" lists the skills and sections that fit your query, with their size. mode "section" returns the text of one section. Give runId so the campaign remembers which version you read.',
    inputSchema: { type: 'object', properties: {
      mode: { type: 'string', description: 'plan (the index) or section (the text of one section). Default plan.' },
      query: { type: 'string', description: 'for plan: what you are working on' },
      skill_id: { type: 'string', description: 'for section: which skill' },
      section_id: { type: 'string', description: 'for section: which section' },
      topK: { type: 'integer', description: 'for plan: how many skills at most. Default 5' },
      partition: { type: 'string', description: '"working" (the default) or "reference"' },
      runId: { type: 'string', description: 'remembers in this run which version you read' }
    } }
  },
  {
    name: 'host_capability_preflight',
    description: 'Which agents are installed on this computer (claude, codex, gemini, opencode, glm), and what this kind of host can do. It only looks for files and starts nothing, so it can\'t tell if an agent is signed in.',
    inputSchema: { type: 'object', properties: { runId: { type: 'string', description: 'only for the record of that run' } } }
  },
  {
    name: 'host_runtime_detect',
    description: 'A guess at which app you are running in, from which settings files exist. It doesn\'t read or change them. SUPER_LOOP_HOST decides if it is set.',
    inputSchema: { type: 'object', properties: { runId: { type: 'string', description: 'only for the record of that run' } } }
  }
];

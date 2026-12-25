// The factory's files: runs, saved output, your own loops and skills, all plain JSON on this
// computer. Every file is written next to the old one and then swapped in, so a crash can't
// leave half a file behind.
import { mkdirSync, writeFileSync, readFileSync, renameSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { isPortableId, isSafeId, portableId, safeId } from './util.mjs';
import { parseSkillFile } from './skill-schema.mjs';

export function createStore(homeDir) {
  const runsRoot = resolve(homeDir, 'runs');
  const loopsRoot = resolve(homeDir, 'custom-loops');
  const skillsRoot = resolve(homeDir, 'skills');
  const stopFile = resolve(homeDir, 'STOP');

  function assertWithin(base, target, label) {
    const rel = relative(base, target);
    if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
      throw new Error(`${label} escaped the super-loop home`);
    }
  }

  function runDir(runId) {
    const target = resolve(runsRoot, safeId(runId, 'runId'));
    assertWithin(runsRoot, target, 'runId');
    return target;
  }
  function statePath(runId) {
    return join(runDir(runId), 'state.json');
  }
  function artifactsDir(runId) {
    return join(runDir(runId), 'artifacts');
  }
  function artifactPath(runId, artifactId) {
    return join(artifactsDir(runId), `${safeId(artifactId, 'artifactId')}.json`);
  }
  function runFilePath(runId, relPath) {
    const relPathString = String(relPath || '');
    if (!relPathString || relPathString.includes('\0') || isAbsolute(relPathString)) {
      throw new Error('run file path must be a relative path inside the run directory');
    }
    const base = runDir(runId);
    const full = resolve(base, relPathString);
    assertWithin(base, full, 'run file path');
    return full;
  }

  function atomicWrite(path, contents) {
    const tmp = `${path}.tmp`;
    writeFileSync(tmp, contents);
    renameSync(tmp, path);
  }

  function namesUnder(root) {
    if (!existsSync(root)) return [];
    try { return readdirSync(root); } catch { return []; }
  }

  function exactEntry(root, name) {
    return namesUnder(root).includes(name);
  }

  function caseCollision(root, name) {
    const folded = name.toLowerCase();
    return namesUnder(root).find((entry) => entry !== name && entry.toLowerCase() === folded) || null;
  }

  function assertNewPortableEntry(root, id, label, suffix = '') {
    const entry = `${id}${suffix}`;
    if (!isSafeId(id)) safeId(id, label);
    if (exactEntry(root, entry)) return;
    portableId(id, label);
    const collision = caseCollision(root, entry);
    if (collision) {
      throw new Error(`${label} "${id}" has a case-insensitive collision with "${collision.slice(0, suffix ? -suffix.length : undefined)}"`);
    }
  }

  return {
    homeDir,
    runDir,

    // While this file exists no worker starts, and one that is running is ended. The
    // dashboard's stop button writes it. No tool a model can call touches it.
    stopFile,
    isStopped: () => existsSync(stopFile),
    setStopped(stop) {
      mkdirSync(homeDir, { recursive: true });
      if (stop) writeFileSync(stopFile, `Stopped ${new Date().toISOString()}. Delete this file, or press Start again on the dashboard, to carry on.\n`);
      else rmSync(stopFile, { force: true });
    },

    runIdCollision(runId) {
      return caseCollision(runsRoot, String(runId));
    },

    exists(runId) {
      return exactEntry(runsRoot, String(runId)) && existsSync(statePath(runId));
    },

    save(state) {
      assertNewPortableEntry(runsRoot, state.runId, 'runId');
      mkdirSync(runDir(state.runId), { recursive: true });
      mkdirSync(artifactsDir(state.runId), { recursive: true });
      atomicWrite(statePath(state.runId), JSON.stringify(state, null, 2));
      return state;
    },

    load(runId) {
      if (!this.exists(runId)) return null;
      return JSON.parse(readFileSync(statePath(runId), 'utf8'));
    },

    listRuns() {
      if (!existsSync(runsRoot)) return [];
      return readdirSync(runsRoot).filter((name) => isSafeId(name) && existsSync(statePath(name)));
    },

    /** Persist a raw artifact (run log, baseline copy, measurement record). */
    writeArtifact(runId, artifactId, record) {
      mkdirSync(artifactsDir(runId), { recursive: true });
      atomicWrite(artifactPath(runId, artifactId), JSON.stringify(record, null, 2));
      return artifactId;
    },

    readArtifact(runId, artifactId) {
      const path = artifactPath(runId, artifactId);
      if (!existsSync(path)) return null;
      return JSON.parse(readFileSync(path, 'utf8'));
    },

    /** Write a human-facing file (dashboard.html / report.md) into the run dir. */
    writeRunFile(runId, relPath, contents) {
      mkdirSync(runDir(runId), { recursive: true });
      const full = runFilePath(runId, relPath);
      mkdirSync(dirname(full), { recursive: true });
      atomicWrite(full, contents);
      return full;
    },
    readRunFile(runId, relPath) {
      const full = runFilePath(runId, relPath);
      if (!existsSync(full)) return null;
      try { return readFileSync(full, 'utf8'); } catch { return null; }
    },
    // While a campaign runs, it applies the person's answers itself, between two steps. When it
    // has ended, the dashboard does. This file is how the dashboard can tell.
    markRunning(runId) {
      const write = (pid) => this.writeRunFile(runId, 'campaign.json', JSON.stringify({ pid }));
      write(process.pid);
      return () => write(null);
    },
    /** 'running', 'over', or null for a run that an agent drives itself. */
    campaign(runId) {
      const id = [runId, String(runId).replace(/-t\d+$/, '')].find((one) => this.runFileExists(one, 'campaign.json'));
      if (!id) return null;
      try {
        const { pid } = JSON.parse(this.readRunFile(id, 'campaign.json'));
        if (!pid) return 'over';
        process.kill(pid, 0);
        return 'running';
      } catch (error) {
        return error.code === 'EPERM' ? 'running' : 'over';
      }
    },
    runFileExists(runId, relPath) {
      return existsSync(runFilePath(runId, relPath));
    },
    // Atomically move a run file (used to archive a consumed inbox so it is not re-applied).
    moveRunFile(runId, fromRel, toRel) {
      const from = runFilePath(runId, fromRel);
      if (!existsSync(from)) return false;
      const to = runFilePath(runId, toRel);
      mkdirSync(dirname(to), { recursive: true });
      renameSync(from, to);
      return true;
    },

    // ---- custom local loop library (user-added loops) ----------------------
    // Lives under <home>/custom-loops, separate from runs. The mandated, bundled
    // loops are NEVER stored here — they stay hash-locked in src/loops + constants.
    loopPath(loopId) {
      const target = resolve(loopsRoot, `${safeId(loopId, 'loopId')}.json`);
      assertWithin(loopsRoot, target, 'loopId');
      return target;
    },
    /** The same text as a plain file, to read or copy. The .json is the one that counts. */
    loopTextPath(loopId) {
      return this.loopPath(loopId).replace(/\.json$/, '.md');
    },
    loopExists(loopId) {
      return exactEntry(loopsRoot, `${loopId}.json`) && existsSync(this.loopPath(loopId));
    },
    loopIdCollision(loopId) {
      const hit = caseCollision(loopsRoot, `${loopId}.json`);
      return hit ? hit.slice(0, -5) : null;
    },
    writeLoop(record) {
      assertNewPortableEntry(loopsRoot, record.id, 'loopId', '.json');
      mkdirSync(loopsRoot, { recursive: true });
      atomicWrite(this.loopPath(record.id), JSON.stringify(record, null, 2));
      atomicWrite(this.loopTextPath(record.id), record.content);
      return record.id;
    },
    readLoop(loopId) {
      if (!isSafeId(loopId)) return null;
      const path = this.loopPath(loopId);
      if (!existsSync(path)) return null;
      return JSON.parse(readFileSync(path, 'utf8'));
    },
    listLoops() {
      if (!existsSync(loopsRoot)) return [];
      return readdirSync(loopsRoot)
        .filter((f) => f.endsWith('.json'))
        .map((f) => f.slice(0, -5))
        .filter((id) => isSafeId(id));
    },

    // ---- local skill library (retrievable knowledge files) ----------------
    skillPath(skillId) {
      const target = resolve(skillsRoot, `${safeId(skillId, 'skillId')}.md`);
      assertWithin(skillsRoot, target, 'skillId');
      return target;
    },
    indexPath(skillId) {
      const target = resolve(skillsRoot, `${safeId(skillId, 'skillId')}.index.json`);
      assertWithin(skillsRoot, target, 'skillId');
      return target;
    },
    skillExists(skillId) {
      return exactEntry(skillsRoot, `${skillId}.md`) && existsSync(this.skillPath(skillId));
    },
    skillIdCollision(skillId) {
      const hit = caseCollision(skillsRoot, `${skillId}.md`);
      return hit ? hit.slice(0, -3) : null;
    },
    writeSkill(record) {
      assertNewPortableEntry(skillsRoot, record.id, 'skillId', '.md');
      mkdirSync(skillsRoot, { recursive: true });
      atomicWrite(this.skillPath(record.id), record.content);
      return record.id;
    },
    readSkill(skillId) {
      if (!isSafeId(skillId)) return null;
      const path = this.skillPath(skillId);
      if (!existsSync(path)) return null;
      const raw = readFileSync(path, 'utf8');
      return splitSkillMarkdown(raw);
    },
    listSkills() {
      if (!existsSync(skillsRoot)) return [];
      return readdirSync(skillsRoot)
        .filter((f) => f.endsWith('.md'))
        .map((f) => f.slice(0, -3))
        .filter((id) => isSafeId(id));
    },
    writeIndex(skillId, obj) {
      assertNewPortableEntry(skillsRoot, skillId, 'skillId', '.index.json');
      mkdirSync(skillsRoot, { recursive: true });
      atomicWrite(this.indexPath(skillId), JSON.stringify(obj, null, 2));
      return skillId;
    },
    readIndex(skillId) {
      if (!isSafeId(skillId)) return null;
      const path = this.indexPath(skillId);
      if (!existsSync(path)) return null;
      return JSON.parse(readFileSync(path, 'utf8'));
    },
    archiveSkill(skillId) {
      const archiveDir = join(skillsRoot, 'archive');
      mkdirSync(archiveDir, { recursive: true });
      const mdPath = this.skillPath(skillId);
      if (!existsSync(mdPath)) return false;
      const parsed = splitSkillMarkdown(readFileSync(mdPath, 'utf8'));
      const index = this.readIndex(skillId);
      const version = index?.version ?? parsed.frontmatter.version ?? 1;
      const digest = index?.sha256 ?? parsed.frontmatter.sha256 ?? 'unknown';
      const prefix = `${safeId(skillId, 'skillId')}-v${version}-${String(digest).slice(0, 12)}`;
      renameSync(mdPath, join(archiveDir, `${prefix}.md`));
      const idxPath = this.indexPath(skillId);
      if (existsSync(idxPath)) {
        renameSync(idxPath, join(archiveDir, `${prefix}.index.json`));
      }
      return true;
    }
  };
}

/** Split a skill markdown file into frontmatter + body (shared parser in skill-schema). */
function splitSkillMarkdown(raw) {
  return parseSkillFile(raw);
}

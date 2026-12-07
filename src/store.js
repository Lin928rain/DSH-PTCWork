import { createHash, randomUUID } from 'node:crypto'
import { closeSync, mkdirSync, openSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, normalize, parse, resolve, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

function databasePath() {
  return join(resolve(process.env.DSH_HOME || join(homedir(), '.dsh')), 'ptcwork', 'scripts.sqlite')
}

export function projectFromPath(directory) {
  if (typeof directory !== 'string' || !isAbsolute(directory)) {
    throw new Error('PTC scripts require a session with an absolute project directory.')
  }
  const normalized = normalize(directory)
  const path = normalized.endsWith(sep) && normalized !== parse(normalized).root
    ? normalized.slice(0, -1) : normalized
  const key = process.platform === 'win32' ? path.toLowerCase() : path
  return { id: createHash('sha256').update(key).digest('hex'), path }
}

export function projectForAgent(agent) {
  return projectFromPath(agent?.session.header.cwd)
}

export function scriptName(name) {
  if (typeof name !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(name)) {
    throw new Error('Use a script name of 1–64 lowercase letters, digits, underscores or hyphens, starting with a letter or digit.')
  }
  return name
}

function projectId(id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id)) {
    throw new Error('Use the project ID shown by ptc_scripts (action: projects) or dsh-ptcwork projects.')
  }
  return id
}

function fields(description, code) {
  if (typeof description !== 'string' || !description.trim() || description.length > 500) {
    throw new Error('Provide a description of 1–500 characters.')
  }
  if (typeof code !== 'string' || !code.trim() || Buffer.byteLength(code) > 256 * 1024) {
    throw new Error('Provide a non-empty TypeScript script of at most 256 KiB.')
  }
  return [description.trim(), code]
}

const metadata = `project_id AS project, project_path AS projectPath, name, description,
  revision, creator, created_at AS createdAt, updated_at AS updatedAt`

// Connections are short-lived so CLI and Harness processes can share the same file.
export function withLibrary(use) {
  const path = databasePath()
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  closeSync(openSync(path, 'a', 0o600))
  const db = new DatabaseSync(path)
  try {
    db.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS scripts (
        project_id TEXT NOT NULL,
        project_path TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        code TEXT NOT NULL,
        revision TEXT NOT NULL,
        creator TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (project_id, name)
      ) STRICT;
    `)
    return use(new Library(db))
  } finally {
    db.close()
  }
}

class Library {
  constructor(db) {
    this.db = db
  }

  projects() {
    return this.db.prepare(`SELECT project_id AS id, MIN(project_path) AS path,
      COUNT(*) AS scripts FROM scripts GROUP BY project_id ORDER BY path, id`).all()
  }

  list(project) {
    return this.db.prepare(`SELECT ${metadata} FROM scripts WHERE project_id = ? ORDER BY name`).all(projectId(project))
  }

  get(project, name) {
    const script = this.db.prepare(`SELECT ${metadata}, code FROM scripts WHERE project_id = ? AND name = ?`)
      .get(projectId(project), scriptName(name))
    if (!script) throw new Error(`Script "${name}" was not found in project ${project}.`)
    return script
  }

  create(project, name, description, code, creator) {
    const now = new Date().toISOString()
    const script = this.db.prepare(`
      INSERT INTO scripts (project_id, project_path, name, description, code, revision, creator, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (project_id, name) DO NOTHING RETURNING ${metadata}
    `).get(projectId(project.id), project.path, scriptName(name), ...fields(description, code), randomUUID(), creator, now, now)
    if (!script) throw new Error(`Script "${name}" already exists in this project. Use update to change it.`)
    return script
  }

  update(project, name, revision, description, code) {
    const script = this.db.prepare(`
      UPDATE scripts SET description = ?, code = ?, revision = ?, updated_at = ?
      WHERE project_id = ? AND name = ? AND revision = ? RETURNING ${metadata}
    `).get(...fields(description, code), randomUUID(), new Date().toISOString(),
      projectId(project), scriptName(name), revision)
    if (!script) throw new Error(`Script "${name}" is missing or its revision changed. Read it again before updating.`)
    return script
  }

  delete(project, name, revision) {
    const removed = this.db.prepare('DELETE FROM scripts WHERE project_id = ? AND name = ? AND revision = ?')
      .run(projectId(project), scriptName(name), revision)
    if (removed.changes !== 1) {
      throw new Error(`Script "${name}" is missing or its revision changed. Read it again before deleting.`)
    }
    return { deleted: name, project }
  }
}

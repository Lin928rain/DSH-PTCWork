#!/usr/bin/env node
import { readFileSync, realpathSync, statSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { projectFromPath, withLibrary } from './store.js'

const help = `Usage: dsh-ptcwork <command> [options]

  projects
  list [--project DIR | --project-id ID]
  get NAME [--project DIR | --project-id ID]
  create NAME --description TEXT --file PATH [--project DIR]
  update NAME --revision REV --description TEXT --file PATH [--project DIR | --project-id ID]
  delete NAME --revision REV [--project DIR | --project-id ID]

The project directory defaults to the current directory. Use --file - for stdin.
Output is JSON. The revision is available in the output of list and get.`

const projectOptions = ['project', 'project-id']
const commandOptions = {
  projects: [],
  list: projectOptions,
  get: projectOptions,
  create: ['project', 'description', 'file'],
  update: [...projectOptions, 'revision', 'description', 'file'],
  delete: [...projectOptions, 'revision'],
}

function getProject(directory) {
  const path = realpathSync.native(directory ?? process.cwd())
  if (!statSync(path).isDirectory()) throw new Error('The project path must be a directory.')
  return projectFromPath(path)
}

function main([command, ...rest]) {
  if (command === undefined || command === 'help' || command === '--help') {
    console.log(help)
    return
  }
  if (!Object.hasOwn(commandOptions, command)) throw new Error(`Unknown command "${command}". See --help.`)
  const { values, positionals } = parseArgs({
    args: rest,
    options: Object.fromEntries(commandOptions[command].map(key => [key, { type: 'string' }])),
    allowPositionals: true,
  })
  const needsName = command !== 'projects' && command !== 'list'
  if (positionals.length !== Number(needsName)) {
    throw new Error(needsName ? 'Provide exactly one script name.' : 'This command accepts no script name.')
  }
  if (values.project !== undefined && values['project-id'] !== undefined) {
    throw new Error('Provide either --project or --project-id.')
  }
  for (const option of ['file', 'description', 'revision']) {
    if (commandOptions[command].includes(option) && values[option] === undefined) {
      throw new Error(`--${option} is required.`)
    }
  }
  const [name] = positionals
  const code = values.file === undefined ? undefined : readFileSync(values.file === '-' ? 0 : values.file, 'utf8')
  const selected = command === 'projects' || values['project-id'] !== undefined ? undefined : getProject(values.project)
  const project = values['project-id'] ?? selected?.id
  const result = withLibrary(library => {
    switch (command) {
      case 'projects': return library.projects()
      case 'list': return { project, scripts: library.list(project) }
      case 'get': return library.get(project, name)
      case 'create': return library.create(selected, name, values.description, code, 'user')
      case 'update': return library.update(project, name, values.revision, values.description, code)
      case 'delete': return library.delete(project, name, values.revision)
    }
  })
  console.log(JSON.stringify(result, null, 2))
}

try {
  main(process.argv.slice(2))
} catch (error) {
  console.error(`dsh-ptcwork: ${error.message}`)
  process.exitCode = 1
}

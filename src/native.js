import { ToolArgsError } from '@deepseek-ai/dsh-tools'
import { Config, ScriptExecutor } from './executor.js'

export { Config }
export const name = 'ptcwork-native'
export const inject = ['tools', 'systemPrompt', 'ptcRuntime']

export function apply(ctx, config) {
  // Use the upstream transport for the program and its child calls. The
  // active executor still owns dispatch of the outer tool call.
  const transport = new ScriptExecutor(ctx, config).requirePtcTransport()
  ctx.tools.register({
    name: 'ptc_run',
    get description() {
      return transport.description.replace('per the declarations in the system prompt',
        'using the names and argument schemas of the tools available in this session')
        + ' Call ptc_run directly, outside the program.'
    },
    get parameters() {
      return transport.parameters
    },
    output: transport.output,
    presentCall: transport.presentCall,
    execute(args, exec) {
      if (exec.parent !== undefined) throw new ToolArgsError(['call ptc_run directly, outside the program'])
      return transport.execute(args, exec)
    },
  })
}

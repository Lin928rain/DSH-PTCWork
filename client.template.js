window.__ModuleLoader__.load({
  id: 'dsh-ptcwork',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    // UPDATE_COMPONENT
    return {
      name: 'dsh-ptcwork',
      inject: ['slots'],
      apply(ctx) {
        ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'dsh-ptcwork', order: 23, label: () => 'PTCWork', inject: () => ({}),
        }, () => h('section', {style:{maxWidth:680,padding:'10px 20px',margin:'0 auto'}},
          h('h2', null, 'PTCWork'),
          h('p', null, '管理当前 Profile 的 PTCWork 版本。脚本库与执行模式沿用现有配置。'),
          h(Updates, {ctx})))), 'ptcwork.settings')
      },
    }
  },
})

export const EPIC = 'software-factory-ux'

export const SCREENS = [
  { name: 'all-epics', path: '/', ready: 'Software Factory UX' },
  { name: 'planning-board', path: '/planning', ready: 'Every epic that is being planned' },
  { name: 'epic-workspace', path: `/epics/${EPIC}?doc=prd`, ready: 'PRD: Software Factory UX' },
  { name: 'execution-board', path: '/in-progress', ready: '#409' },
  { name: 'run-details', path: '/in-progress/issue-409-1', ready: 'What the agents did' },
  { name: 'shipped-archive', path: '/shipped', ready: 'Phase 12' },
  { name: 'inbox', path: '/inbox', ready: 'Everything that waits for you' },
  { name: 'design-system', path: '/__design-system', ready: 'Design system' },
]

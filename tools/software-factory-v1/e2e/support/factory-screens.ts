export const EPIC = 'software-factory-ux'

export const SCREENS = [
  { name: 'all-epics', path: '/', ready: 'Software Factory UX' },
  { name: 'planning-board', path: '/planning', ready: 'Planning Board' },
  { name: 'epic-workspace', path: `/epics/${EPIC}?doc=prd`, ready: 'Stages (8)' },
  { name: 'execution-board', path: '/in-progress', ready: '#409' },
  { name: 'run-details', path: '/in-progress/issue-409-1', ready: 'Technical details' },
  { name: 'shipped-archive', path: '/shipped', ready: 'Phase 12' },
  { name: 'inbox', path: '/inbox', ready: 'of your comments' },
  { name: 'design-system', path: '/__design-system', ready: 'Living CAD' },
]

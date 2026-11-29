// Same order as the tiles in public/About/toolkit-sprite.svg.
export const TOOLS = [
  'Figma', 'Claude', 'VS Code', 'Codex', 'React', 'React Native',
  'TypeScript', 'JavaScript', 'Three.js', 'Animations', 'GitHub', 'Vercel',
] as const

export type Tool = (typeof TOOLS)[number]
export type Edge = { from: Tool; to: Tool; label: string }

/** Where each tool sits in the Workflow view, as [column, row]. */
export const FLOW_CELLS: Record<Tool, [number, number]> = {
  Figma: [0, 0], Claude: [1, 0], 'VS Code': [2, 0],
  JavaScript: [0, 1], TypeScript: [1, 1], Codex: [2, 1],
  'Three.js': [0, 2], React: [1, 2], 'React Native': [2, 2],
  Animations: [0, 3], GitHub: [1, 3], Vercel: [2, 3],
}

export const EDGES: Edge[] = [
  { from: 'Figma', to: 'Claude', label: 'design' },
  { from: 'Claude', to: 'VS Code', label: 'plan' },
  { from: 'VS Code', to: 'Codex', label: 'pair' },
  { from: 'Codex', to: 'TypeScript', label: 'write' },
  { from: 'TypeScript', to: 'JavaScript', label: 'compile' },
  { from: 'TypeScript', to: 'React', label: 'web' },
  { from: 'TypeScript', to: 'React Native', label: 'mobile' },
  { from: 'React', to: 'Three.js', label: '3D' },
  { from: 'Three.js', to: 'Animations', label: 'motion' },
  { from: 'Animations', to: 'GitHub', label: 'commit' },
  { from: 'React Native', to: 'GitHub', label: 'commit' },
  { from: 'GitHub', to: 'Vercel', label: 'deploy' },
]

/** The journey, one step at a time. */
export const STORY: { text: string; tools: Tool[] }[] = [
  { text: 'It starts as a sketch in Figma.', tools: ['Figma'] },
  { text: 'I talk the idea through with Claude.', tools: ['Claude'] },
  { text: 'Then I open VS Code and pair with Codex.', tools: ['VS Code', 'Codex'] },
  { text: 'The logic takes shape in TypeScript and JavaScript.', tools: ['TypeScript', 'JavaScript'] },
  { text: 'It becomes screens: React for web, React Native for mobile.', tools: ['React', 'React Native'] },
  { text: 'Three.js and motion bring it to life.', tools: ['Three.js', 'Animations'] },
  { text: 'I push to GitHub, and Vercel ships it.', tools: ['GitHub', 'Vercel'] },
]

/** The story step at which each tool appears. */
export const stepOf = (tool: Tool) => STORY.findIndex((s) => s.tools.includes(tool))

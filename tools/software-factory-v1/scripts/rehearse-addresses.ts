/**
 * The ports the rehearsal listens on. They are fixed and away from the two a person's own run holds
 * (4848 and 5179), so a rehearsal never takes the port of a run that was already up.
 * @riviere-role cli-option
 */
export const REHEARSAL_PORTS = {
  main: 4900,
  sandbox: 4901,
  pi: 4902,
  live: 4903,
  missing: 4904,
  sourceBff: 4905,
  source: 5181,
  epicPageBff: 4906,
  epicPage: 5182,
} as const

/** @riviere-role cli-option */
export type RehearsalPortName = keyof typeof REHEARSAL_PORTS

/** @riviere-role cli-option */
export function addressOn(portName: RehearsalPortName): string {
  return `http://127.0.0.1:${String(REHEARSAL_PORTS[portName])}`
}

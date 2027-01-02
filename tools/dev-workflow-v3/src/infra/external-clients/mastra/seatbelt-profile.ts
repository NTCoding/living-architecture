/** The services of macOS that git, the GitHub CLI and Node.js ask for. */
const SERVICES = [
  'com.apple.SecurityServer',
  'com.apple.bsd.dirhelper',
  'com.apple.distributed_notifications@Uv3',
  'com.apple.logd',
  'com.apple.securityd.xpc',
  'com.apple.system.logger',
  'com.apple.system.notification_center',
  'com.apple.system.opendirectoryd.libinfo',
  'com.apple.system.opendirectoryd.membership',
  'com.apple.trustd.agent',
]

/** @riviere-role external-client-model */
export interface SeatbeltFolders {
  readonly writableFolders: readonly string[]
  /** Nothing in these folders may change, also when they are inside a writable folder. */
  readonly protectedFolders: readonly string[]
  /** The exceptions to the protected folders. */
  readonly writableInProtected: {
    readonly folders: readonly string[]
    readonly files: readonly string[]
  }
}

/**
 * The rules for sandbox-exec of macOS. The last rule that matches wins.
 *
 * @riviere-role external-client-service
 */
export function seatbeltProfile(folders: SeatbeltFolders): string {
  const { writableInProtected } = folders
  return [
    '(version 1)',
    '(deny default)',
    '(allow process-exec)',
    '(allow process-fork)',
    '(allow process-info* (target same-sandbox))',
    '(allow signal (target same-sandbox))',
    `(allow mach-lookup ${filtersOf('global-name', SERVICES)})`,
    '(allow ipc-posix-shm)',
    '(allow ipc-posix-sem)',
    '(allow user-preference-read)',
    '(allow sysctl-read)',
    '(allow pseudo-tty)',
    '(allow network*)',
    '(allow file-read*)',
    '(allow file-ioctl (subpath "/dev"))',
    '(allow file-write-data (subpath "/dev"))',
    ...writeRule('allow', 'subpath', folders.writableFolders),
    ...writeRule('deny', 'subpath', folders.protectedFolders),
    ...writeRule('allow', 'subpath', writableInProtected.folders),
    ...writeRule('allow', 'literal', writableInProtected.files),
    String.raw`(deny file-read-data file-write* (regex #"/\.env(\.[^/]*)?$"))`,
  ].join('\n')
}

function writeRule(
  decision: 'allow' | 'deny',
  filter: 'subpath' | 'literal',
  paths: readonly string[],
): readonly string[] {
  if (paths.length === 0) return []
  return [`(${decision} file-write* ${filtersOf(filter, paths)})`]
}

function filtersOf(filter: string, values: readonly string[]): string {
  return values.map((value) => `(${filter} ${JSON.stringify(value)})`).join(' ')
}

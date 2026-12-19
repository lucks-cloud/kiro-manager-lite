import { fail, handle, ok } from './ipcCore'
import { t } from './i18n'
import { clearKiroSsoCache, readKiroAuthToken } from './kiroAuth'
import { logoutKiroCli, readKiroCliActive } from './kiroCliAuth'

// Only the original platform adapters touch external session storage.
export async function signOut(target: 'ide' | 'cli', forgetIde: () => void) {
  if (target === 'cli') return ok(await logoutKiroCli())
  if (target !== 'ide') throw Error('Invalid sign-out request')
  forgetIde()
  return ok({ deleted: await clearKiroSsoCache() })
}

const lookupActions = {
  ideState: async () => {
    const token = await readKiroAuthToken()
    if (!token) return fail(t('service.noLocalKiroLogin'))
    return ok({
      refreshToken: token.refreshToken,
      accessToken: token.accessToken,
      expiresAt: token.expiresAt,
      authMethod: token.authMethod,
      provider: token.provider
    })
  },
  cliState: async () => ok(await readKiroCliActive())
}

export function registerLookupIpc(): void {
  handle('kiro:get-active-token', lookupActions.ideState)
  handle('kiro:cli-active', lookupActions.cliState)
}

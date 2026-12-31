import { AsyncLocalStorage } from 'node:async_hooks'

const userStore = new AsyncLocalStorage<string>()

export function runWithUser<T>(userId: string, work: () => T): T {
  return userStore.run(userId, work)
}

export function currentUserId() {
  return userStore.getStore() || null
}

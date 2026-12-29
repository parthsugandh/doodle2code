import type { Status } from './sync'

// When something is wrong, it says what that means for your work.
export const PROBLEM: Partial<Record<Status, string>> = {
  offline: 'Saved on this device. It goes to your account when you’re back online.',
  full: 'Saved, but not all your pictures fit in your account. Those only show on this device.',
  big: 'This website is too big for your account. It is only saved on this device.',
  many: 'Your account is full. Delete a website you no longer need to save this one.',
  old: 'This website was made with a newer version. Reload the page to go on.',
}

// The Android apps (android/) each show a single tab, so there the site drops its tab bar.
export const IN_APP = /\bPromesApp\//.test(navigator.userAgent)
if (IN_APP) document.documentElement.classList.add('in-app')

/**
 * A connect link's public pages (CON-616), read by whoever owns a social
 * account — with no Ogen login, and maybe no idea what Ogen is. Say who sent
 * it and why, and never name anyone a dead link was meant for.
 */
export const connectLink = {
  eyebrow: 'Connect request',
  loading: 'Opening the link…',
  /** A sender with no name on file. */
  someone: 'Someone',
  closePage: 'You can close this page.',
  landing: {
    title: 'Connect {{platform}} to {{workspace}}',
    reconnectTitle: 'Reconnect {{account}}',
    subtitle:
      '{{sender}} asked you to connect a {{platform}} account you manage, so {{workspace}} can publish to it from Ogen.',
    reconnectSubtitle:
      '{{sender}} asked you to renew {{workspace}}’s connection to this {{platform}} page. {{platform}} asks for this from time to time.',
    waitingPosts_one: '{{formatted}} scheduled post is waiting',
    waitingPosts_other: '{{formatted}} scheduled posts are waiting',
    sameAccount:
      'Sign in with the {{platform}} account that manages {{account}}. Your posts and settings in {{workspace}} stay as they are.',
    ableTo: '{{workspace}} will be able to',
    canPublish: 'Publish posts to the page or profile you choose',
    canMeasure: 'See how those posts perform',
    noPassword: 'Never see your password or read your messages',
    noteBy: '{{sender}} · {{workspace}}',
    continue: 'Continue with {{platform}}',
    footnote: 'No Ogen account needed. This link works once, until {{date}}.',
    notExpecting: 'Not expecting this? Close the page and nothing happens.',
    previewNote:
      'This is how your link looks to them. Opening it here doesn’t count as their visit.',
  },
  choose: {
    title: 'Choose what to connect',
    subtitle:
      'Your {{platform}} account manages more than one profile. Pick the one {{workspace}} should publish to.',
    subtitleNoWorkspace:
      'Your {{platform}} account manages more than one profile. Pick the one to connect.',
    legend: 'Your {{platform}} pages',
    alreadyIn: 'Already connected to {{workspace}}',
    already: 'Already connected',
    submit: 'Connect {{name}}',
    submitNone: 'Connect',
    signedInAs:
      'Signed in to {{platform}} as {{name}}. This choice stays open for 15 minutes.',
    staysOpen: 'This choice stays open for 15 minutes.',
    /** The link sits mid-sentence; `<start>` is the way back to the link. */
    wrongAccount: 'Wrong {{platform}} account? <start>Start again</start>',
    expiredTitle: 'This choice has expired',
    expiredSubtitle:
      'The page list stays open for 15 minutes. Start again from the link to sign in once more.',
    startAgainButton: 'Start again',
    alreadyError:
      'That page is already connected to {{workspace}}. Pick another one.',
    alreadyErrorNoWorkspace:
      'That page is already connected. Pick another one.',
    limitError:
      'The workspace can’t add another account right now. Let the person who sent the link know.',
    invalidTarget:
      'That page isn’t available anymore. Start again from the link.',
  },
  done: {
    title: '{{account}} is connected',
    subtitle:
      '{{workspace}} can now publish to this {{platform}} page. You can close this tab.',
    alreadyTitle: '{{account}} is already connected',
    alreadySubtitle: '{{account}} is already connected to {{workspace}}.',
    nothingMore: 'There’s nothing more to do. You can close this tab.',
    yourAccount: 'Your {{platform}} account',
    takeAway:
      'To take Ogen’s access away later, remove it in your {{platform}} settings or ask {{workspace}} to disconnect it.',
  },
  failure: {
    noPageTitle: '{{platform}} didn’t share a page',
    noPageSubtitle:
      'You signed in, but {{platform}} didn’t give Ogen access to a page you manage. Try again, and on {{platform}}’s screen allow access to the page.',
    upstreamTitle: 'We couldn’t reach {{platform}}',
    upstreamSubtitle:
      'The sign-in didn’t finish. Please try again in a moment.',
    cancelledSubtitle:
      'The sign-in was cancelled before it finished. Try again when you’re ready.',
    wrongAccountTitle: 'That’s a different {{platform}} account',
    wrongAccountSubtitle:
      'You signed in with an account that doesn’t manage {{account}}. Sign out of {{platform}}, then try again with the account that manages the page.',
    limitTitle: 'This can’t be connected right now',
    stillWorksTold:
      'The link still works until {{date}}. {{sender}} has been told.',
    stillWorks: 'The link still works until {{date}}.',
    unchanged: '{{account}} wasn’t changed.',
  },
  errors: {
    limitReached:
      '{{workspace}} can’t add another account right now. Let {{sender}} know.',
    busy: 'Someone is signing in with this link right now. Try again in a moment.',
    rateLimited: 'Too many tries. Wait a minute, then try again.',
    upstream: 'We couldn’t reach {{platform}}. Please try again in a moment.',
  },
  dead: {
    title: 'This link no longer works',
    subtitle:
      'Connect links work once and only for a limited time. Ask the person who sent it for a new one.',
    footnote:
      'If you already connected the account, there’s nothing more to do.',
  },
  loadFailed: {
    title: 'We couldn’t open this link',
    subtitle: 'Check your connection and try again.',
  },
}

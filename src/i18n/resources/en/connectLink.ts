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
    reconnectTitle: 'Reconnect {{platform}} to {{workspace}}',
    subtitle:
      '{{sender}} asked you to connect a {{platform}} account so their team can post to it from Ogen.',
    reconnectSubtitle:
      '{{sender}} asked you to sign in to {{platform}} again, so their team’s posts keep going out.',
    waitingPosts_one: '{{formatted}} post waiting to go out',
    waitingPosts_other: '{{formatted}} posts waiting to go out',
    sameAccount:
      'Sign in to {{platform}} with the account that manages {{account}}.',
    ableTo: 'Once it’s connected, {{workspace}} will be able to:',
    canPublish: 'Schedule and publish posts on it',
    canMeasure: 'See how those posts perform',
    noPassword:
      'You sign in on {{platform}} itself. Ogen never sees your password.',
    continue: 'Continue with {{platform}}',
    footnote: 'No Ogen account needed. This link works once, until {{date}}.',
    notExpecting: 'Not expecting this? Close the page and nothing happens.',
    previewNote:
      'This is how your link looks to them. Opening it here doesn’t count as their visit.',
  },
  choose: {
    title: 'Choose the page to connect',
    subtitle:
      'Your {{platform}} account manages more than one page. Pick the one {{workspace}} should post to.',
    subtitleNoWorkspace:
      'Your {{platform}} account manages more than one page. Pick the one to connect.',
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
    subtitle: 'It’s now part of {{workspace}} on Ogen.',
    alreadyTitle: '{{account}} is already connected',
    alreadySubtitle: '{{account}} is already connected to {{workspace}}.',
    yourAccount: 'Your {{platform}} account',
    connected: '{{workspace}} can now post to it.',
    nothingChanged: 'Nothing changed, so there’s nothing more to do.',
    takeAway:
      'You can take {{workspace}}’s access away at any time in your {{platform}} settings.',
  },
  failure: {
    noPageTitle: '{{platform}} didn’t share a page',
    noPageSubtitle:
      'When {{platform}} asks, allow access to a page or profile you manage, then try again.',
    upstreamTitle: 'We couldn’t reach {{platform}}',
    upstreamSubtitle:
      'The sign-in didn’t finish. Please try again in a moment.',
    cancelledSubtitle:
      'The sign-in was cancelled before it finished. Try again when you’re ready.',
    wrongAccountTitle: 'That’s a different {{platform}} account',
    wrongAccountSubtitle:
      'Sign in to {{platform}} with the account that manages {{account}}, then try again.',
    limitTitle: 'This can’t be connected right now',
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
      'It may have expired, been used already or been turned off. Ask whoever sent it for a new one.',
  },
  loadFailed: {
    title: 'We couldn’t open this link',
    subtitle: 'Check your connection and try again.',
  },
}

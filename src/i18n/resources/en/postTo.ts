/**
 * The "Post to" selector (CON-591 board 3 B): one choice of network, account
 * and board, for every network. Behind the `post-to` flag.
 */
export const postTo = {
  label: 'Post to',
  trigger: {
    label: 'Change where the post goes',
    pick: 'Pick where it goes',
    pickHint: 'Pick a network and an account to publish to.',
    pickAccount: 'Pick a {{platform}} account',
    noAccount: '{{platform}} · no account connected',
    goneHint:
      'The account this post was set to publish as is no longer connected. Pick another.',
    withBoard: '{{account}} · {{board}}',
    network: '{{platform}} · @{{handle}}',
  },
  menu: {
    label: 'Networks and accounts',
    search: 'Find an account or board',
    notConnected: 'Not connected',
    connect: 'Connect',
    connectLabel: 'Connect {{platform}}',
    noMatch: 'Nothing matches.',
    withBoard: '{{handle}} · {{board}}',
    reconnect: '{{handle}} · needs reconnecting',
    off: '{{platform}} is switched off',
    boardsOf: 'Boards of {{account}}',
  },
}

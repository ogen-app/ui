export const postsTable = {
  sortSaveFailed: "Couldn't save the order you sorted by",
  /** Group by, at the end of the filter line; the table's group heads. */
  view: {
    groupBy: 'Group by',
    groupByHeading: 'Group by',
    group: {
      status: 'Status',
      campaign: 'Campaign',
      none: 'No grouping',
    },
    fold: 'Fold {{group}}',
    unfold: 'Unfold {{group}}',
  },

  /**
   * The column headers, also drawn in the empty state's sketch of the table
   * — one set of words for both, so the sketch is of *this* table.
   */
  columnTitle: 'Title',
  columnStatus: 'Status',
  /**
   * What is wrong with the post, as a mark only; the words are in the
   * drawer it opens (`warnings` below).
   */
  columnWarnings: 'Warnings',
  columnPlatform: 'Platform',
  /** Who the post goes out as, badged with its network (CON-550). */
  columnAccount: 'Account',
  columnFormat: 'Format',
  /** A post with no platform or no type yet, and a folded row whose posts differ. */
  noFormat: '—',
  /** Only on the workspace's list, where the rows come from every campaign. */
  columnCampaign: 'Campaign',
  columnSeries: 'Series',
  columnPublishDate: 'Publish date',
  columnWhen: 'When',

  /** A post with no publish date, in either date column. */
  notSet: 'Not scheduled',
  /** A published post whose publish time the server never recorded. */
  dateNotRecorded: 'Date not recorded',

  /** The table with no rows in it — the campaign has posts, this filter doesn't. */

  /**
   * The select column. The header's name changes with what pressing it will
   * do, because a tick box that both selects all and clears all cannot say
   * which from its state alone.
   */
  selectAll: 'Select all posts',
  selectAllCount_one: 'Select the {{formatted}} post',
  selectAllCount_other: 'Select all {{formatted}} posts',
  selectAllMatching_one: 'Select the {{formatted}} matching post',
  selectAllMatching_other: 'Select all {{formatted}} matching posts',
  clearSelection: 'Clear selection',

  selectPost: 'Select {{title}}',

  /**
   * The `When` column, which says the same date as `Publish date` in the
   * terms a person would use out loud. The three named days come first
   * because they are the ones worth recognising without arithmetic; beyond
   * that it counts.
   */
  today: 'Today',
  tomorrow: 'Tomorrow',
  yesterday: 'Yesterday',
  inDays_one: 'In {{count}} day',
  inDays_other: 'In {{count}} days',
  daysAgo_one: '{{count}} day ago',
  daysAgo_other: '{{count}} days ago',

  /**
   * The Warnings column and the drawer it opens: what the list can tell is
   * wrong with a post from the list alone (`lib/postWarnings`). The editor's
   * Quality checks go further; these are the ones worth a mark in a row.
   */
  warnings: {
    /** The row's mark, read aloud: it opens the drawer. */
    open_one: '{{formatted}} warning on {{title}}',
    open_other: '{{formatted}} warnings on {{title}}',
    panelTitle: 'Warnings',
    openPost: 'Open post',
    /** The post was fixed, or left the list, while the drawer was open. */
    none: 'Nothing to fix on this post any more.',
    kind: {
      failed: {
        title: 'Publishing failed',
        detail:
          'The platform refused it. Open the post to see why and try again.',
      },
      missed: {
        title: 'Missed its date',
        detail:
          'Its publish time passed without it going out. Give it a new date.',
      },
      noPlatform: {
        title: 'No platform',
        detail: 'Choose where it publishes before it can be scheduled.',
      },
      noAccount: {
        title: 'No account connected',
        detail:
          'Nothing is connected for its platform. Connect an account in Workspace Settings.',
      },
      chooseAccount: {
        title: 'Choose an account',
        detail:
          'More than one account is connected for its platform. Pick the one it publishes as.',
      },
      accountGone: {
        title: 'Account disconnected',
        detail:
          'The account it was set to publish as is no longer connected. Choose another.',
      },
      outsidePlatform: {
        title: 'Not a platform of this campaign',
        detail:
          'The campaign no longer targets this platform. Move the post, or add the platform back to the campaign.',
      },
      outsidePostType: {
        title: 'Not a post type of this campaign',
        detail:
          'The campaign no longer takes this post type on this platform. Choose another type.',
      },
      notGrounded: {
        title: 'Written without sources',
        detail:
          'It was generated from general knowledge rather than from the campaign’s own material.',
      },
    },
  },

  /**
   * An original and its adaptations as one row (CON-640). Like the
   * calendar, the screen has no noun for them together — never "set",
   * "piece", "group", "family" or "bundle".
   */
  fold: {
    /** The filter line's switch. */
    switch: 'Adaptations under their original',
    saveFailed: "Couldn't save whether adaptations sit under their original",
    /** At the filter line's end: folding never hides how many posts there are. */
    posts_one: '{{formatted}} post',
    posts_other: '{{formatted}} posts',
    rows_one: '{{formatted}} row',
    rows_other: '{{formatted}} rows',
    /** "24 posts · 17 rows" */
    count: '{{posts}} · {{rows}}',
    /** After a filtered list's "8 of 24". */
    rowsSuffix: ' · {{rows}}',
    /** The count after a folded row's title, when the filter leaves some out. */
    ofSize: '{{shown}} of {{size}}',
    /** The folded row's status: "3 auto-publish · 2 draft". */
    status: {
      planned_one: '{{formatted}} planned',
      planned_other: '{{formatted}} planned',
      draft_one: '{{formatted}} draft',
      draft_other: '{{formatted}} draft',
      ready_for_publish_one: '{{formatted}} ready to publish',
      ready_for_publish_other: '{{formatted}} ready to publish',
      scheduled_one: '{{formatted}} auto-publish',
      scheduled_other: '{{formatted}} auto-publish',
      scheduled_for_manual_publishing_one: '{{formatted}} manual publish',
      scheduled_for_manual_publishing_other: '{{formatted}} manual publish',
      published_one: '{{formatted}} published',
      published_other: '{{formatted}} published',
      failed_one: '{{formatted}} failed',
      failed_other: '{{formatted}} failed',
      not_published_one: '{{formatted}} not published',
      not_published_other: '{{formatted}} not published',
    },
    /** The line under an open row's posts. */
    hidden_one: '{{formatted}} more not shown by this filter',
    hidden_other: '{{formatted}} more not shown by this filter',
    /** The caret's name, by what pressing it does. */
    expand_one: 'Show the {{formatted}} adaptation of “{{title}}”',
    expand_other: 'Show the {{formatted}} adaptations of “{{title}}”',
    collapse: 'Hide the adaptations of “{{title}}”',
    select: 'Select “{{title}}” and its adaptations',
    /**
     * The folded row's link, read aloud: “Why we stopped writing briefs”,
     * original and 4 adaptations, 3 auto-publish, 2 draft.
     */
    rowLabel: '“{{title}}”, {{members}}, {{statuses}}',
    withOriginal_one: 'original and {{formatted}} adaptation',
    withOriginal_other: 'original and {{formatted}} adaptations',
    /** When the filter leaves the original out. */
    adaptationsOnly_one: '{{formatted}} adaptation',
    adaptationsOnly_other: '{{formatted}} adaptations',
    /** A post's link under its folded row. */
    memberLink: {
      original: '{{platform}}, the original',
      adaptation: '{{platform}}, adaptation of “{{title}}”',
    },
    /** The mark after the title of a post standing on its own row. */
    originalOn_one: 'Original · on {{formatted}} platform',
    originalOn_other: 'Original · on {{formatted}} platforms',
    adaptedFrom: 'Adapted from the {{platform}} original',
    /** The folded row's warning mark: it opens the row. */
    warnings_one: '{{formatted}} post here has warnings',
    warnings_other: '{{formatted}} posts here have warnings',
  },

  /**
   * ADD POST on the all-campaigns list: a post belongs to one campaign, so
   * the button asks which before it makes one.
   */
  chooseCampaign: {
    title: 'Add a post to which campaign?',
    description: 'A post belongs to one campaign. Pick where this one goes.',
  },
}

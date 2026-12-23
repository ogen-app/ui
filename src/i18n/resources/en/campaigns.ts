export const campaigns = {
  accounts: {
    groups: {
      available_other: 'Available accounts',
      available_one: 'Available account',
      inactive: 'Inactive',
      active: 'Active',
    },
    use: 'Use',
    activate: 'Activate',
  },
  platforms: {
    deactivateAll: 'Deactivate all',
  },
  create: {
    title: 'New campaign',
    name: 'Campaign name',
    namePlaceholder: 'e.g. Spring product launch',
    type: 'Campaign type',
    typeExplainer:
      'The type sets the phases your content is planned and written against, so it shapes every post the campaign produces. Pick the outcome you’re after — you can’t easily change it later.',
    submit: 'Create campaign',
    /** The New campaign dialog's language field (CON-613), by where its default came from. */
    language: {
      workspace:
        'Same as your workspace’s other campaigns. Ogen writes this campaign’s ideas, drafts and posts in it.',
      mixed:
        'Same as most of your campaigns. Ogen writes this campaign’s ideas, drafts and posts in it.',
      other:
        'Ogen writes this campaign’s ideas, drafts and posts in {{language}}. Pick another if your audience reads a different one.',
    },
  },
  /** The posts list's and calendar's selection bar (CON-482). */
  bulk: {
    selected_one: '{{formatted}} selected',
    selected_other: '{{formatted}} selected',
    allMatching_one: 'All {{formatted}} matching post selected',
    allMatching_other: 'All {{formatted}} matching posts selected',
    changeDate: 'Change date',
    changeTime: 'Change time',
    unschedule: 'Unschedule',
    delete: 'Delete',
    clear: 'Clear',
    deleted_one: '{{formatted}} post deleted',
    deleted_other: '{{formatted}} posts deleted',
  },
  add: 'Add campaign',
  error: 'Failed to load campaigns',
  /** The list's rows: the Overview in one row each, grouped by stage. */
  list: {
    group: {
      live: 'Live',
      planning: 'Planning',
      new: 'New',
      ended: 'Ended',
    },
    /** The row's link, named for what it opens. */
    open: 'Open {{name}}',
    /** The row's three-dots button: what can be done to the campaign. */
    actions: 'Actions for {{name}}',
    noChannels: 'No channels yet',
    /** The third column when nothing wants the user. */
    goodShape: 'In good shape',
    /**
     * The progress column's line under the bar, one sentence per figure.
     * `days` is the window either side of today the bar covers.
     */
    line: {
      published_one: '{{formatted}} published in the last {{days}} days',
      published_other: '{{formatted}} published in the last {{days}} days',
      publishedTotal_one: '{{formatted}} published',
      publishedTotal_other: '{{formatted}} published',
      publishedOf_one: '{{formatted}} of {{goal}} published',
      publishedOf_other: '{{formatted}} of {{goal}} published',
      /** No end date (CON-514): the goal is the current period's. */
      publishedOfWeek_one: '{{formatted}} of {{goal}} published this week',
      publishedOfWeek_other: '{{formatted}} of {{goal}} published this week',
      publishedOfMonth_one: '{{formatted}} of {{goal}} published this month',
      publishedOfMonth_other: '{{formatted}} of {{goal}} published this month',
      publishedOfFirstWeek_one: '{{formatted}} of {{goal}} published in week 1',
      publishedOfFirstWeek_other:
        '{{formatted}} of {{goal}} published in week 1',
      publishedOfFirstMonth_one:
        '{{formatted}} of {{goal}} published in the first month',
      publishedOfFirstMonth_other:
        '{{formatted}} of {{goal}} published in the first month',
      publishedSinceLaunch_one: '{{formatted}} published since launch',
      publishedSinceLaunch_other: '{{formatted}} published since launch',
      scheduledNext_one: '{{formatted}} scheduled in the next {{days}} days',
      scheduledNext_other: '{{formatted}} scheduled in the next {{days}} days',
      scheduled_one: '{{formatted}} scheduled',
      scheduled_other: '{{formatted}} scheduled',
      pace_one: 'Pace {{formatted}} post a week',
      pace_other: 'Pace {{formatted}} posts a week',
      pacePlanned_one: 'Planned pace {{formatted}} post a week',
      pacePlanned_other: 'Planned pace {{formatted}} posts a week',
      nothingYet: 'Nothing published or scheduled yet',
      failed_one: '{{formatted}} failed',
      failed_other: '{{formatted}} failed',
      neverPublished_one: '{{formatted}} never went out',
      neverPublished_other: '{{formatted}} never went out',
      reach: '{{formatted}} reach',
      interactions_one: '{{formatted}} interaction',
      interactions_other: '{{formatted}} interactions',
    },
    /** A campaign with no dates: the third column is its setup left. */
    setUp: 'Set up',
    /** A campaign with no dates, where the others have their window. */
    notDated: 'No dates yet',
    loadFailed:
      'Couldn’t load the posts. The figures appear once they can be reached again.',
  },
  untitled: 'this campaign',
  empty: {
    title: 'No campaigns yet',
    subtitle: 'Create your first campaign to get started',
  },
  /** The drawer at the foot of the list, not a second view of the screen. */
  archivedSection: 'Archived campaigns',
  archivedError: 'Failed to load archived campaigns',
  archivedOn: 'Archived {{archivedOn}}',
  unarchive: 'Unarchive',
  archivedEmpty:
    'Nothing is archived. Archiving a campaign takes it off the list without deleting anything: its posts, schedule and content stay exactly as they are.',
  // The two campaign section pages the drill-down left behind Strategy and
  // Settings — card headings, so they name what the card is a group of.
  /**
   * The Campaign language card on Strategy (CON-613): the field, what changing
   * it redoes, the confirm step on Save and the re-read that follows.
   * `{{language}}` is a language's own name ("Deutsch").
   */
  language: {
    title: 'Campaign language',
    hint: 'Ogen writes this campaign’s asset summaries, ideas, brief, drafts and posts in {{language}}. To get one piece in another language, name it in your request, like “write this in English”. Only that piece changes.',
    unset:
      'Pick the language Ogen should write in. Until you do, it writes in English.',
    previewLoading: 'Working out what changes…',
    previewAssets_one:
      'When you save, Ogen re-reads this campaign’s {{formatted}} asset in {{language}} and rewrites its summary.',
    previewAssets_other:
      'When you save, Ogen re-reads this campaign’s {{formatted}} assets in {{language}} and rewrites their summaries.',
    previewIdeas_one:
      '{{formatted}} idea nobody has decided on is replaced with a new one.',
    previewIdeas_other:
      '{{formatted}} ideas nobody has decided on are replaced with new ones.',
    previewStays:
      'Staying in {{old}}: kept ideas {{kept}} · drafts {{drafts}} · scheduled or published posts {{scheduled}}.',
    previewNothing:
      'Nothing to redo: this campaign has no asset summaries or open ideas yet. What Ogen writes from now on is in {{language}}.',
    previewFailed: 'Couldn’t work out what changes.',
    previewRetry: 'Try again',
    previewFailedTitle: 'The language isn’t saved yet',
    previewFailedBody:
      'Ogen couldn’t work out what switching language redoes, so nothing was changed. Try saving again in a moment.',
    dialog: {
      title: 'Write this campaign in {{language}}?',
      body: 'From now on, Ogen writes ideas, the brief, plans, drafts and Assistant edits for {{campaign}} in {{language}}.',
      assets_one: '{{formatted}} asset summary is rewritten.',
      assets_other: '{{formatted}} asset summaries are rewritten.',
      allowance_one:
        'This uses {{formatted}} of the {{left}} asset analyses left this month.',
      allowance_other:
        'This uses {{formatted}} of the {{left}} asset analyses left this month.',
      ideas_one:
        '{{formatted}} idea nobody has decided on is replaced with a new one in {{language}}.',
      ideas_other:
        '{{formatted}} ideas nobody has decided on are replaced with new ones in {{language}}.',
      stays:
        'Kept ideas ({{kept}}), drafts ({{drafts}}) and scheduled or published posts ({{scheduled}}) stay in {{old}}.',
      cancel: 'Cancel',
      confirm: 'Switch to {{language}}',
    },
    unsupportedTitle: 'Ogen doesn’t write in that language',
    unsupportedBody: 'The campaign stays in {{language}}.',
    reread_one:
      'Re-reading assets in {{language}} · {{done}} of {{formatted}} done',
    reread_other:
      'Re-reading assets in {{language}} · {{done}} of {{formatted}} done',
    rereadFailed: 'Couldn’t check how the re-read in {{language}} is going.',
    rereadRetry: 'Try again',
  },
  strategy: {
    commitment: 'The commitment',
    startDate: 'Start date',
    endDate: 'End date',
    /**
     * A type with one phase may run on with no end date (CON-514); each plan
     * then reaches a few goal periods ahead.
     */
    noEndDate: 'No end date',
    runsOn: 'Runs on with no end date',
    horizonWeek: 'Ogen plans 4 weeks ahead at a time.',
    horizonMonth: 'Ogen plans a month ahead at a time.',
    /** A type whose phases are laid out between the two dates. */
    endDateNeeded_one:
      'This type has {{formatted}} phase, which needs an end date to be laid out.',
    endDateNeeded_other:
      'This type has {{formatted}} phases, which need an end date to be laid out.',
    /**
     * What the assistant just took off the campaign (CON-483), until the
     * page reloads; the platforms or types in the server's words.
     */
    removedByAssistant: '{{what}} removed by the assistant',
    undoInThread: 'UNDO is in the thread',
    /**
     * Strategy for all campaigns: every campaign, with what each commits to
     * and the voice it writes in.
     */
    /** The Goals card's one action: it opens or closes the section. */
    goals: {
      switchOn: 'Switch on',
      switchOff: 'Switch off',
      /**
       * The number the campaign is planned against, with the arithmetic that
       * produced it. `rate` is `campaigns.perWeek`/`perMonth`.
       */
      total: {
        needsCount: 'Number of posts total will appear here.',
        sum_one: '{{formatted}} post in total',
        sum_other: '{{formatted}} posts in total',
        weeks_one: '{{formatted}} week',
        weeks_other: '{{formatted}} weeks',
        months_one: '{{formatted}} month',
        months_other: '{{formatted}} months',
        formula: '{{rate}} × {{periods}} = {{sum}}.',
        undated:
          '{{rate}}. Set the campaign dates — without them the goal counts once, for {{sum}}.',
        /** No end date (CON-514): one plan's worth, not a campaign total. */
        openEndedWeek_one:
          '{{rate}}. With no end date, Ogen plans four weeks at a time: {{formatted}} post.',
        openEndedWeek_other:
          '{{rate}}. With no end date, Ogen plans four weeks at a time: {{formatted}} posts.',
        openEndedMonth_one:
          '{{rate}}. With no end date, Ogen plans a month at a time: {{formatted}} post.',
        openEndedMonth_other:
          '{{rate}}. With no end date, Ogen plans a month at a time: {{formatted}} posts.',
      },
    },
    /** The Messaging card's one action, which asks the assistant. */
    messaging: {
      generateBrief: 'Generate brief',
      improveBrief: 'Improve brief',
    },
    campaigns: {
      title: 'Campaigns',
      empty: 'No campaigns yet.',
      windowAndRate: '{{window}} · {{rate}}',
      perWeek_one: '{{formatted}} post a week',
      perWeek_other: '{{formatted}} posts a week',
      perMonth_one: '{{formatted}} post a month',
      perMonth_other: '{{formatted}} posts a month',
      noRate: 'No post goal',
      noPlatforms: 'No platforms',
      noVoice: 'No voice',
      defaultVoice: '{{voice}} (default)',
    },
  },
  /**
   * The campaign's type on Strategy (CON-166). It locks once a post is
   * planned against one of its phases; the lock line is state, not
   * teaching, so it sits under the card rather than in an Explainer.
   */
  type: {
    label: 'Campaign type',
    change: 'Change',
    cancel: 'Cancel',
    locked_one:
      "Locked — {{count}} post is planned against this type's phases.",
    locked_other:
      "Locked — {{count}} posts are planned against this type's phases.",
    lockedUncounted: "Locked — posts are planned against this type's phases.",
    lockedToastTitle: "The campaign type can't change any more",
    lockedToastBody:
      'Posts are now planned against its phases, so the type has been put back. Your other changes are still unsaved.',
  },
  /**
   * When each phase of the campaign's type runs (CON-166). The windows are
   * the server's; a person only moves the boundary between two phases.
   */
  phases: {
    title: 'Phases',
    derived: 'Split evenly across the campaign dates.',
    manual: 'Dates set by hand.',
    reset: 'Split evenly again',
    unscheduled: 'Set a start and end date to see when each phase runs.',
    /** No end date (CON-514), and a type with one phase. */
    openEnded:
      'The campaign has no end date, so its one phase runs on from the start date.',
    /** No end date, and a type whose phases need one. */
    needsEndDate:
      'Set an end date to see when each phase runs: they are laid out between the two dates.',
    tooShort_one:
      "The campaign is shorter than its {{count}} phase, so it can't be split.",
    tooShort_other:
      "The campaign is shorter than its {{count}} phases, so they can't be split.",
    pendingDates: 'Save the new dates to re-plan the phases.',
    pendingType: 'Save the new type to see its phases.',
    empty: 'This campaign type has no phases.',
    loadError: "The phases couldn't be loaded.",
    meta: '{{range}} · {{days}} · {{posts}}',
    explainer:
      'A campaign moves through its phases in order, and Ogen writes each post for the phase its date falls in — so a post in the first phase is written for what that phase is for. The dates decide when the campaign moves on.',
    howToMove:
      'Change when a phase ends to give it more or less time; the next one starts the day after.',
    timeline: 'When each phase runs',
    now: 'Now',
    done: 'Done',
    days_one: '{{count}} day',
    days_other: '{{count}} days',
    ends: 'Ends',
    endsWithCampaign: 'Ends with the campaign, {{date}}',
    posts_one: '{{count}} post',
    posts_other: '{{count}} posts',
    endsLabel: 'When {{phase}} ends',
    saveError: 'Unable to save the phase dates',
    resetError: 'Unable to split the phases evenly again',
    resetBySave:
      "The phase dates went back to an even split, because the campaign's dates or type changed.",
  },
  settings: {
    record: 'The record',
    /** The card beside the campaign's settings that leads to the workspace's. */
    workspace: {
      title: 'Workspace settings',
      body: 'Connected accounts, people, integrations and the plan belong to the workspace, and every campaign shares them.',
      open: 'Open workspace settings',
    },
  },
  /**
   * One card holds both ways of stopping a campaign, so its own copy stays
   * general and each modal carries the consequences of the button that
   * opened it — read where they are acted on rather than skipped on the way
   * down the page.
   */
  dangerZone: {
    title: 'Danger Zone',
    body: 'Two ways to stop running this campaign. Archiving keeps everything and can be undone; deleting removes the campaign and its posts for good.',
    archive: {
      action: 'Archive campaign',
      confirmTitle: 'Archive {{name}}?',
      confirmBody:
        'The campaign comes off the Campaigns list and stops being offered anywhere new work is filed. Nothing is deleted. Its posts, schedule, brief and content stay exactly as they are, and you can bring it back from the archive at any time.',
      keep: 'Keep it active',
      confirm: 'Archive campaign',
    },
    delete: {
      action: 'Delete campaign',
      confirmTitle: 'Delete {{name}}?',
      confirmBody:
        'The campaign, its posts and its schedule are removed, and nothing in the app can bring them back. Posts that have already been published stay live on the social networks. Archive it instead if you only want it off the list.',
      keep: 'Keep campaign',
      confirm: 'Delete campaign',
    },
  },
  accountsSaveFailed: "Couldn't save the campaign's accounts",
  createFailed: 'Unable to create the campaign',
  attachFailed: {
    title: 'Unable to add to this campaign',
    body: 'The document was saved but is not attached to the campaign.',
  },
}

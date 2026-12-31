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
    /** The row's accessible names: what pressing it does. */
    activateLabel: 'Activate {{name}} for this campaign',
    postTypesLabel: '{{name}} — post types',
    useLabel: 'Use {{name}} instead of the placeholder',
    noneActive: 'No accounts active — this campaign has nowhere to publish.',
    /** Over the list: `accountCount`, and `platforms.postTypeCount`. */
    summary: '{{accounts}} active with {{postTypes}}.',
    accountCount_one: '{{formatted}} account',
    accountCount_other: '{{formatted}} accounts',
    /** After `summary`: the platforms chosen before anyone connected them. */
    placeholders_one: '{{formatted}} of them has no account behind it yet.',
    placeholders_other:
      '{{formatted}} of them have no account behind them yet.',
    noPostTypes: 'No post types selected',
    noPostTypesAccount:
      'No post types selected — this account won’t publish anything.',
    noPostTypesPlatform:
      'No post types selected — this platform won’t publish anything.',
    /** Accounts connected since the platform was chosen; the row is open… */
    found_one: 'Account available.',
    found_other: 'Accounts available.',
    /** …or folded, when the line also says where they are. */
    foundInside_one: 'Account available — open the row to use it.',
    foundInside_other: 'Accounts available — open the row to use one.',
    notConnected: 'No account connected.',
    addPlaceholder: 'No account connected — add it as a placeholder.',
    deactivateAccount: 'Deactivate account',
    deactivatePlatform: 'Deactivate platform',
    staysConnected: 'The account stays connected to the workspace.',
    removesPlatform: 'Removes this platform from the campaign.',
  },
  platforms: {
    deactivateAll: 'Deactivate all',
    none: 'No platforms available',
    noneSelected:
      'No platforms selected — this campaign has nowhere to publish.',
    /** Over the list. The two counts are `platformCount` and `postTypeCount`. */
    summary: '{{platforms}} added with {{postTypes}}.',
    platformCount_one: '{{formatted}} platform',
    platformCount_other: '{{formatted}} platforms',
    postTypeCount_one: '{{formatted}} post type',
    postTypeCount_other: '{{formatted}} post types',
    postTypesChosen_one: '{{chosen}} of {{formatted}} post type',
    postTypesChosen_other: '{{chosen}} of {{formatted}} post types',
    postTypesAvailable_one: '{{formatted}} post type available',
    postTypesAvailable_other: '{{formatted}} post types available',
    manualOnly: 'Manual publishing only',
    notConnected: 'Not connected to the workspace.',
    add: 'Add {{platform}}',
    addToCampaign: 'Add {{platform}} to the campaign',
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
    /** The posts list's status moves (CON-673). */
    schedule: 'Schedule',
    moveToDraft: 'Move to draft',
    scheduleFailed: "Couldn't schedule the post",
    moveToDraftFailed: "Couldn't move the post to draft",
    /** Why a scheduled post didn't reach draft: the cancel is the worker's. */
    moveToDraftUnconfirmed:
      "The publisher hasn't confirmed the cancellation yet. Check the post again in a moment.",
    moveToDraftRaced: 'It became “{{status}}” before the cancellation landed.',
    scheduled_one: '{{formatted}} post scheduled',
    scheduled_other: '{{formatted}} posts scheduled',
    movedToDraft_one: '{{formatted}} post moved to draft',
    movedToDraft_other: '{{formatted}} posts moved to draft',
    /** Takes ticked posts out of their message (CON-640). */
    unlink: 'Unlink',
    unlinkFailed: "Couldn't unlink the post",
    unlinked_one: '{{formatted}} post unlinked',
    unlinked_other: '{{formatted}} posts unlinked',
    deleted_one: '{{formatted}} post deleted',
    deleted_other: '{{formatted}} posts deleted',
    updated_one: '{{formatted}} post updated',
    updated_other: '{{formatted}} posts updated',
    /** Posts an edit left alone, by why; listed in the dialog and the toast. */
    skipped: {
      scheduled_one: '{{formatted}} already scheduled',
      scheduled_other: '{{formatted}} already scheduled',
      published_one: '{{formatted}} already published',
      published_other: '{{formatted}} already published',
      undated_one: '{{formatted}} has no date yet',
      undated_other: '{{formatted}} have no date yet',
      draft_one: '{{formatted}} is already a draft',
      draft_other: '{{formatted}} are already drafts',
      planned_one: '{{formatted}} is only planned',
      planned_other: '{{formatted}} are only planned',
      unpublished_one: '{{formatted}} has to go back to draft first',
      unpublished_other: '{{formatted}} have to go back to draft first',
    },
    /** What each action says before it does it. */
    dialog: {
      date: {
        title: 'Change publication date',
        field: 'New date',
        placeholder: 'Pick a date',
        help: 'Each post keeps its own time of day. Posts with no date yet get 09:00.',
      },
      time: {
        title: 'Change publication time',
        field: 'New time ({{zone}})',
        help: 'Each post keeps its own date. Posts with no date are left alone.',
      },
      unschedule: {
        title: 'Unschedule posts',
        body: 'The publication date and time are cleared. The posts stay as drafts and go nowhere until they are scheduled again.',
      },
      unlink: {
        title_one: 'Unlink this post?',
        title_other: 'Unlink {{formatted}} posts?',
        body_one: 'It stays as a post on its own; nothing in it changes.',
        body_other: 'Each stays as a post on its own; nothing in them changes.',
      },
      schedule: {
        title_one: 'Schedule this post?',
        title_other: 'Schedule {{formatted}} posts?',
        body: 'Each goes out at its own date and time.',
      },
      moveToDraft: {
        title_one: 'Move this post to draft?',
        title_other: 'Move {{formatted}} posts to draft?',
        body: 'Scheduled posts are unscheduled first.',
      },
      delete: {
        title: 'Delete posts',
        body: 'These posts are permanently deleted from Ogen. This cannot be undone.',
        confirm: 'Delete posts',
      },
      moved_one: '{{formatted}} post will be moved.',
      moved_other: '{{formatted}} posts will be moved.',
      noneMoved: 'No posts will be moved.',
      unscheduled_one: '{{formatted}} post will be unscheduled.',
      unscheduled_other: '{{formatted}} posts will be unscheduled.',
      noneUnscheduled: 'No posts will be unscheduled.',
      scheduled_one: '{{formatted}} post will be scheduled.',
      scheduled_other: '{{formatted}} posts will be scheduled.',
      noneScheduled: 'No posts will be scheduled.',
      movedToDraft_one: '{{formatted}} post will move to draft.',
      movedToDraft_other: '{{formatted}} posts will move to draft.',
      noneMovedToDraft: 'No posts will move to draft.',
      deleted_one: '{{formatted}} post will be deleted.',
      deleted_other: '{{formatted}} posts will be deleted.',
      unlinked_one: '{{formatted}} post will be unlinked.',
      unlinked_other: '{{formatted}} posts will be unlinked.',
      unlinkNotLinked_one:
        'Left alone: {{formatted}} isn’t an original or an adaptation.',
      unlinkNotLinked_other:
        'Left alone: {{formatted}} aren’t originals or adaptations.',
      originalHandOver:
        'Where an original is unlinked, its earliest adaptation becomes the original.',
      deleteHandOver:
        'Deleting an original makes its earliest adaptation the original.',
      /** After any of these: the posts left alone, as `skipped` lists them. */
      leftAlone: 'Left alone: {{reasons}}.',
      deleteBlocked_one:
        'Left alone: {{formatted}} scheduled or published, which has to be cancelled first.',
      deleteBlocked_other:
        'Left alone: {{formatted}} scheduled or published, which have to be cancelled first.',
    },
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
    /** The card of accounts or platforms, by what the campaign can choose. */
    targets: {
      accountsTitle: 'Accounts & Post Types',
      platformsTitle: 'Platforms & Post Types',
      noAccounts: 'No accounts selected',
      noPlatforms: 'No platforms selected',
      updateFailed: 'Unable to update platforms',
    },
    scheduling: {
      title: 'Scheduling',
      explainer:
        'The assistant places every post at the publishing time, then nudges each one a little either side of it so a week of posts doesn’t all land on the same minute. Days you switch off are skipped entirely.',
      time: 'Publishing time',
      timeHelp:
        'Posts are placed around this time, in this zone, on every publishing day.',
      spread: 'Spread',
      spreadHelp: 'How far a post may drift from the publishing time.',
      spreadNone: 'Exactly on time',
      spreadMinutes_one: '± {{formatted}} minute',
      spreadMinutes_other: '± {{formatted}} minutes',
      spreadHours_one: '± {{formatted}} hour',
      spreadHours_other: '± {{formatted}} hours',
      days: 'Publishing days',
      everyDay: 'Publishing on every day of the week.',
      skipping: 'Skipping {{days}}.',
    },
    /**
     * Strategy for all campaigns: every campaign, with what each commits to
     * and the voice it writes in.
     */
    /** The Goals card's one action: it opens or closes the section. */
    goals: {
      title: 'Goals',
      off: 'No post goal — Ogen plans the campaign without a number to hit.',
      explainer:
        'The post goal is what Ogen plans against — how much content it drafts for the campaign, and what the overview measures progress against. You set the rate, and Ogen works out the campaign total from how long the campaign runs.',
      posts: 'Posts',
      postsPlaceholder: 'e.g. 3',
      notANumber: 'Must be a number',
      counted: 'Counted',
      everyWeek: 'Every week',
      everyMonth: 'Every month',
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
      title: 'Messaging',
      description: 'Description',
      descriptionPlaceholder:
        'What is this campaign about and why does it matter?',
      keyMessages: 'Key messages',
      keyMessagesPlaceholder:
        'The core points every piece of content should land.',
      /** Written into the campaign's composer; the send is the user's. */
      askImprove:
        'Improve the campaign brief — tighten it and make it more specific.',
      askWrite:
        'Write the campaign brief: the description, target persona, key messages and tone guidelines.',
      /** `fields` is `campaigns.briefField`, listed. */
      askFinish:
        'Finish the campaign brief — fill in the {{fields}}, and leave what is already written alone.',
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
    required: 'Campaign type is required',
    /** The card, where a campaign has none. */
    none: 'No type set',
    noneHint: "Pick one so the campaign's content has a plan to follow.",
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
    tags: 'Tags',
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
  notFound: 'Campaign not found',
  /**
   * The campaign types, by the API's name for each (`campaignTypeInfo`). One
   * clause each, about as long as the others: they are read as a set.
   */
  types: {
    evergreen: {
      label: 'Evergreen',
      description:
        'Timeless content that holds its value for months and years — guides and reference material.',
    },
    awareness: {
      label: 'Awareness',
      description:
        "Put the brand in front of people who haven't come across it yet.",
    },
    engagement: {
      label: 'Engagement',
      description:
        'Give the audience something to reply to, share, and come back for.',
    },
    conversion: {
      label: 'Conversion',
      description:
        'Drive one specific action — a purchase, a signup, a demo, a subscription.',
    },
    retention: {
      label: 'Retention',
      description:
        'Keep current customers active and getting more out of what they have.',
    },
  },
  /** The brief's fields inside a sentence, so lower case. */
  briefField: {
    description: 'description',
    key_messages: 'key messages',
  },
  /** A targeted platform the API no longer returns: nothing names it. */
  unknownChannel: 'Unknown channel',
  /**
   * What wants the user in a campaign, one sentence per rule of
   * `docs/attention-rules.md` (`lib/campaignReadiness`): the Overview's list,
   * the Campaigns list's third column and Activity's Needs you card.
   */
  attention: {
    failedPosts_one: '{{formatted}} post failed to publish',
    failedPosts_other: '{{formatted}} posts failed to publish',
    manualPublishDue_one: '{{formatted}} post is waiting for you to publish',
    manualPublishDue_other:
      '{{formatted}} posts are waiting for you to publish',
    autoPublishOverdue_one: '{{formatted}} post missed its publishing slot',
    autoPublishOverdue_other:
      '{{formatted}} posts missed their publishing slot',
    notPublished_one: '{{formatted}} post was never published',
    notPublished_other: '{{formatted}} posts were never published',
    plannedTodayUnscheduled_one:
      "{{formatted}} post planned for today isn't scheduled yet",
    plannedTodayUnscheduled_other:
      "{{formatted}} posts planned for today aren't scheduled yet",
    pipelineGap: 'Nothing scheduled for the next 7 days',
    slotCollision_one: '{{formatted}} post shares a slot on {{channels}}',
    slotCollision_other: '{{formatted}} posts share a slot on {{channels}}',
    /** Scheduled posts and no account, on one channel; then on several. */
    accountMissing_one:
      '{{channel}} has {{formatted}} scheduled post but no connected account',
    accountMissing_other:
      '{{channel}} has {{formatted}} scheduled posts but no connected account',
    accountsMissing_one:
      '{{formatted}} scheduled post on {{channels}} has no connected account',
    accountsMissing_other:
      '{{formatted}} scheduled posts on {{channels}} have no connected account',
    accountInactive: "{{channel}}'s account is inactive",
    accountsInactive: 'Accounts are inactive for {{channels}}',
    noConnectedChannel: 'No channel has a connected account',
    noPostTypes: 'No post type selected for {{channels}}',
    /** Scheduled posts on a channel taken off the campaign; then on several. */
    droppedScheduled_one:
      '{{formatted}} post is scheduled on {{channel}}, which is no longer a campaign channel',
    droppedScheduled_other:
      '{{formatted}} posts are scheduled on {{channel}}, which is no longer a campaign channel',
    droppedScheduledSeveral_one:
      '{{formatted}} scheduled post targets channels the campaign no longer includes: {{channels}}',
    droppedScheduledSeveral_other:
      '{{formatted}} scheduled posts target channels the campaign no longer includes: {{channels}}',
    /** The same, for posts not scheduled yet. */
    dropped_one:
      '{{formatted}} post targets {{channel}}, which is no longer a campaign channel',
    dropped_other:
      '{{formatted}} posts target {{channel}}, which is no longer a campaign channel',
    droppedSeveral_one:
      '{{formatted}} post targets channels the campaign no longer includes: {{channels}}',
    droppedSeveral_other:
      '{{formatted}} posts target channels the campaign no longer includes: {{channels}}',
    outsideDates_one:
      '{{formatted}} post is scheduled outside the campaign dates',
    outsideDates_other:
      '{{formatted}} posts are scheduled outside the campaign dates',
    postTypeDropped_one:
      '{{formatted}} post uses a post type the campaign no longer includes',
    postTypeDropped_other:
      '{{formatted}} posts use a post type the campaign no longer includes',
    /** `type` is the campaign type's name, `campaigns.types`. */
    phaseOrphaned_one:
      "{{formatted}} post sits in a phase the {{type}} plan doesn't have",
    phaseOrphaned_other:
      "{{formatted}} posts sit in a phase the {{type}} plan doesn't have",
    briefEmpty: 'The brief is not filled in',
    /** `fields` is `campaigns.briefField`, listed. */
    briefPartial: 'Brief is missing: {{fields}}',
    noDates: 'Campaign dates are not set',
    noEndDate: 'Set an end date to plan this campaign',
    noChannels: 'No channels selected',
    readyNotScheduled_one: '{{formatted}} post is ready but not scheduled',
    readyNotScheduled_other: '{{formatted}} posts are ready but not scheduled',
    nothingScheduled_one: '{{formatted}} draft, nothing scheduled yet',
    nothingScheduled_other: '{{formatted}} drafts, nothing scheduled yet',
    channelUncovered: 'No posts for {{channels}} yet',
    /** Both are percentages, "48%". */
    behindPace: 'Campaign is {{elapsed}} through, {{done}} published',
    endedOpenItems_one: 'Campaign ended with {{formatted}} unpublished post',
    endedOpenItems_other: 'Campaign ended with {{formatted}} unpublished posts',
    staleDrafts_one: '{{formatted}} draft untouched for two weeks',
    staleDrafts_other: '{{formatted}} drafts untouched for two weeks',
    /** The way to each fix. */
    action: {
      reviewPosts: 'Review posts',
      publishNow: 'Publish now',
      checkPosts: 'Check posts',
      schedulePosts: 'Schedule posts',
      connectAccounts: 'Connect accounts',
      connectAccount: 'Connect an account',
      reconnect: 'Reconnect',
      choosePostTypes: 'Choose post types',
      reassignPosts: 'Reassign posts',
      startBrief: 'Start the brief',
      completeBrief: 'Complete the brief',
      setEndDate: 'Set end date',
      addPosts: 'Add posts',
      reviewDrafts: 'Review drafts',
    },
  },
  /** The campaign's setup, set or not (`setupChecks`): a name and a line. */
  checks: {
    dates: 'Campaign dates',
    datesFrom: 'From {{date}}, no end date',
    endDateNeeded: 'Campaign needs an end date',
    endDateNeededDetail_one:
      'Its type has {{formatted}} phase, which is laid out between the start and end dates.',
    endDateNeededDetail_other:
      'Its type has {{formatted}} phases, which are laid out between the start and end dates.',
    datesIncomplete: 'Campaign dates are incomplete',
    datesIncompleteDetail:
      'Only the end is set; the start bounds the schedule.',
    noDates: 'Campaign dates not set',
    noDatesDetail:
      'Dates bound the campaign — scheduling and pace are measured against them.',
    channels: 'Channels',
    noChannelsDetail:
      'Channels decide where this campaign publishes and which post formats it can use.',
    notConnected: 'No connected account for {{channels}}',
    notConnectedDetail:
      'A channel needs a connected account before anything can be published to it.',
    noPostTypesDetail:
      'Post types tell Ogen what to write — a text post, an image post, a carousel.',
    publishing: 'Publishing to {{channels}}',
    publishingPartly:
      'Publishing to {{channels}} ({{notReady}} of {{total}} not ready)',
  },
}

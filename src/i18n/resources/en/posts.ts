export const posts = {
  preview: {
    notesHeading: 'Notes',
    title: 'Preview',
    noPlatform: 'Pick a platform for this post and its preview appears here.',
    noRenderer: 'No {{platform}} preview yet.',
    /** The card's timestamp for a post with no date. */
    justNow: 'Just now',
    /** The byline when no account is connected. */
    placeholderName: 'Your account',
    /** The same, written as a handle — the Threads card shows only that. */
    placeholderHandle: 'your.account',
    /** X's own fold link. */
    showMore: 'Show more',
    /** Threads' own fold link. */
    more: 'more',
    /**
     * The notes under the card: each one a difference between what was typed
     * and what publishes.
     */
    notes: {
      storyCaption:
        'The caption is not published — a story has no text field. Anything that has to be read must be part of the image itself.',
      storyNoImage:
        'A story is one image, full screen. This post has none, so it cannot be scheduled.',
      /** Only ever more than one. */
      storyManyImages_one:
        'A story takes exactly one image and this post has {{formatted}} — {{platform}} will not accept it. Remove the rest, or split them across posts.',
      storyManyImages_other:
        'A story takes exactly one image and this post has {{formatted}} — {{platform}} will not accept it. Remove the rest, or split them across posts.',
      titleNotPublished:
        "The title is not published. {{platform}} posts have no title field, so it stays in Ogen as the post's name.",
      noTitle:
        'There is no title, so {{platform}} falls back to the first line of the description — or to "Untitled Video" when there is none.',
      formatting:
        'The formatting is not published — {{platform}} captions are plain text, so bold, headings and lists are flattened before the post goes out. Links keep their address in the text, which counts toward the limit.',
      /** `count` images, of which `cap` publish. Only ever more than one. */
      imagesCapped_one:
        'Only the first {{cap}} of {{formatted}} images will publish — {{platform}} takes {{cap}} in one post. Remove the rest, or split them across posts.',
      imagesCapped_other:
        'Only the first {{cap}} of {{formatted}} images will publish — {{platform}} takes {{cap}} in one post. Remove the rest, or split them across posts.',
      /** `count` images publish, `tiles` show in the feed. */
      feedTiles_one:
        '{{formatted}} image publishes, and the feed shows the first {{tiles}} — the rest open when the reader taps the post.',
      feedTiles_other:
        '{{formatted}} images publish, and the feed shows the first {{tiles}} — the rest open when the reader taps the post.',
      carousel:
        "A carousel: the reader swipes through the slides and only the first is in the feed, so it carries the post. Every slide is cropped to the first one's shape.",
      videos_one:
        'The video is drawn as its poster frame — the same still {{platform}} shows before playback. Nothing here plays, and the poster is generated rather than chosen.',
      videos_other:
        'The {{formatted}} videos are drawn as their poster frames — the same still {{platform}} shows before playback. Nothing here plays, and the poster is generated rather than chosen.',
      pdfs_one:
        'A PDF is attached and not drawn above — {{platform}} treats documents as their own kind of post, which this preview does not cover.',
      pdfs_other:
        '{{formatted}} PDFs are attached and not drawn above — {{platform}} treats documents as their own kind of post, which this preview does not cover.',
      missingImages_one:
        'One image has no download link yet, so it is missing from the card — object storage may not be configured.',
      missingImages_other:
        '{{formatted}} images have no download link yet, so they are missing from the card — object storage may not be configured.',
      missingPosters_one:
        'One video has no poster frame, so it is missing from the card. The upload is fine — the frame is taken after it lands, and that step did not run.',
      missingPosters_other:
        '{{formatted}} videos have no poster frame, so they are missing from the card. The upload is fine — the frame is taken after it lands, and that step did not run.',
      noAccount:
        'No {{platform}} account is connected, so the name and picture above are placeholders.',
      /** `limit` arrives formatted. */
      overLimit:
        "The text is past {{platform}}'s limit of {{limit}} characters and will be rejected.",
      approximation:
        "Everything else is an approximation — the real post depends on the reader's device and on whatever {{platform}} changed this week.",
    },
    /** The byline on the networks that post as a page. */
    placeholderPage: 'Your page',
    /** In a frame with nothing to draw: a video’s still, or an image that failed. */
    noPoster: 'No poster frame',
    imageUnavailable: 'Image unavailable',
    /** The carousel’s arrows and dots, as a screen reader hears them. */
    previousImage: 'Previous image',
    nextImage: 'Next image',
    imageNumber: 'Image {{n}}',
    /** The networks’ own words on their cards, as each writes them. */
    facebook: {
      seeMore: 'See more',
      like: 'Like',
      comment: 'Comment',
      share: 'Share',
    },
    linkedin: {
      seeMore: 'see more',
      like: 'Like',
      comment: 'Comment',
      repost: 'Repost',
      send: 'Send',
    },
    instagram: {
      noMedia: 'Instagram posts need an image or video — this one has none.',
    },
    story: {
      noMedia:
        'A story is one photo or video, full screen. This post has none.',
      sendMessage: 'Send message',
      reply: 'Reply to story',
    },
    youtube: {
      placeholderName: 'Your channel',
      placeholderHandle: 'yourchannel',
      subscribe: 'Subscribe',
      share: 'Share',
      noVideo: 'No video attached yet.',
      noDescription: 'No description yet.',
      noShort:
        'A Short is one vertical video, full screen. This post has none.',
      originalAudio: 'original audio · {{when}}',
    },
  },
  /**
   * Moving a post from one status to the next: what the buttons say, what
   * stands in the way, and how the move ended (`lib/postStatusMachine`).
   */
  transition: {
    actions: {
      backToDraft: 'Back to draft',
      markReady: 'Mark as ready',
      schedule: 'Schedule',
      unschedule: 'Unschedule',
      unscheduleToDraft: 'Unschedule to draft',
      switchToManual: 'Switch to manual publishing',
      markPublished: 'Mark as published',
      markNotPublished: 'Mark as not published',
      markFailed: 'Mark as failed',
      retry: 'Retry to publish',
      reschedule: 'Reschedule',
      moveToReady: 'Move to ready for publish',
    },
    blockers: {
      platform: 'Pick a platform first',
      postType: 'Pick a post type first',
      date: 'Set a publish date first',
      datePast: 'Publish date must be in the future',
      accountGone: 'Pick a connected account to publish as',
      accountUnchosen: 'Choose which account to publish as',
    },
    notReady: 'Not ready yet',
    scheduled: 'Post scheduled',
    scheduledManual: 'Scheduled for manual publishing',
    scheduledManualBody:
      "This platform isn't set up for auto-publishing, so you'll need to publish it yourself when the reminder comes up.",
    failed: {
      notLoaded: 'Post not loaded',
      update: 'Unable to update post',
      schedule: 'Unable to schedule post',
      unschedule: 'Unable to unschedule post',
      verify: 'Unable to verify the published post',
    },
  },
  delete: {
    keep: 'Keep post',
    title: 'Delete "{{title}}"?',
    titleUntitled: 'Delete this post?',
    done: 'Post deleted',
    failed: 'Unable to delete post',
    body: 'This post will be permanently deleted. This cannot be undone.',
    published: {
      confirm: 'Delete anyway',
      body: 'This post has already been published. Deleting it removes it from Ogen only — <strong>the published post stays live on the social network</strong> and will not be taken down.',
      loses:
        "You'll lose the content, settings and history we keep for it here. This cannot be undone.",
    },
    scheduled: {
      confirm: 'Cancel schedule and delete',
      body: 'This post is <strong>scheduled to publish on {{when}}</strong>. Deleting it cancels the scheduled publish — it will never go out.',
      bodyNoDate:
        'This post is <strong>scheduled to publish</strong>. Deleting it cancels the scheduled publish — it will never go out.',
      sure: 'Please confirm. This cannot be undone.',
    },
  },
  /**
   * The post statuses, as the app names them. Not the server's words: these
   * are read on a card at a glance, so `scheduled` is written as the thing
   * that will happen to the post ("Auto-publish") rather than as the state
   * it is sitting in.
   */
  status: {
    draft: 'Draft',
    planned: 'Planned',
    ready_for_publish: 'Ready to publish',
    scheduled: 'Auto-publish',
    scheduled_for_manual_publishing: 'Manual publish',
    failed: 'Failed',
    published: 'Published',
    not_published: 'Not published',
  },

  /**
   * The absences a card or a locked post can carry. Each is shown in place
   * of a name, so it has to read as a fact about the post rather than as a
   * missing value — on a published post nobody can go back and fill these
   * in, which is exactly why they are stated rather than warned about.
   */
  noPlatform: 'No platform',
  noAccount: 'No account',
  noPostType: 'No post type',

  /**
   * **Auto** — the post works out its own format from what is in it, rather
   * than asking the author to name one first (`lib/postTypeAuto`).
   *
   * `autoResolved` carries both halves on purpose: *Auto* is the state the
   * picker is in, and the format beside it is what the post would publish as
   * right now. Dropping either one loses something — the first, and the
   * author cannot see the decision without opening the menu; the second, and
   * it reads as a type somebody chose.
   *
   * The format name itself is not translated. Post-type labels are FE-owned
   * and deliberately English everywhere they appear (`platformDictionary`),
   * so this places one rather than composing it.
   */
  postType: {
    auto: 'Auto',
    autoResolved: 'Auto · {{type}}',
    /** Beside *Auto* in the menu: what choosing it means, in three words. */
    autoHint: 'From the post',
    /** The check row's own label, replacing the legacy English one. */
    checkLabel: 'Post type',
    autoPending: 'Working out the format…',
    /**
     * Why no format fits. Each names a different thing to change, and only
     * the first two are things the author changes by editing — so none of
     * them says "pick a post type", which is the one thing they did not do
     * wrong.
     */
    autoUnfit: {
      tooLong:
        'Too long for any format on this campaign — the longest takes {{limit}} characters',
      mediaKind: 'Nothing this campaign publishes takes the files attached',
      tooMany: 'Too many files for any format on this campaign',
      noCandidates:
        'This campaign enables no format that can be chosen automatically',
    },
  },

  /**
   * The post editor (`components/posts/editor`): its part of the bar over
   * the page, and the side column's tabs.
   */
  editor: {
    titlePlaceholder: 'Title',
    /** The post's bar names it by its title; this when it has none. */
    untitled: 'Post with no title',
    back: 'Back to posts',
    more: 'More actions',
    downloadMarkdown: 'Download as Markdown',
    delete: 'Delete post',
    previous: 'Previous post',
    next: 'Next post',
    /** The post's place in the campaign's timeline: "3 of 21". */
    position: '{{position}} of {{total}}',
    tabs: {
      label: 'About this post',
      overview: 'Overview',
      preview: 'Preview',
      checks: 'Checks',
      quality: 'Quality',
      sources: 'Sources',
      notes: 'Notes',
      history: 'History',
      /** A closed tab's name while something on it needs a look. */
      withWarnings_one: '{{label}} — 1 thing to look at',
      withWarnings_other: '{{label}} — {{count}} things to look at',
    },
    settings: {
      platform: 'Platform',
      postType: 'Post type',
      account: 'Account',
      date: 'Publish',
      publishing: 'Publishing',
      phase: 'Phase',
      noPhase: 'No phase',
      format: 'Format',
      platformChange: 'Change platform',
      platformPick: 'Select platform',
      platformPickHint:
        'Pick the platform this post publishes to — it decides the available post types and the publishing account.',
      platformNone: 'No platforms on this campaign',
      platformDeselect: 'Deselect platform',
      postTypeChange: 'Change post type',
      postTypePick: 'Select post type',
      postTypePickHint:
        'Pick the {{platform}} post type — it sets the format this post publishes as.',
      postTypeNone: 'No post types on this campaign',
      /** A post type the campaign plans for, with no account to publish it. */
      notConnected: 'Not connected',
      accountChange: 'Change the account this post publishes as',
      accountNone: 'No account connected',
      accountNoneHint:
        'No {{platform}} account is connected, so nothing can publish this post. Connect one in Platform settings.',
      accountNotRecorded: 'Account not recorded',
      accountDisconnected: '{{name}} — disconnected',
      accountDisconnectedUnnamed: 'Account disconnected',
      accountGoneHint:
        '{{name}} is no longer connected to {{platform}}, so this post can’t publish as it. Pick another account.',
      accountGoneHintUnnamed:
        'The account this post publishes as is no longer connected to {{platform}}. Pick another one.',
      accountPick: 'Select account',
      accountPickHint_one:
        'This workspace has {{count}} {{platform}} account connected — pick the one this post publishes as.',
      accountPickHint_other:
        'This workspace has {{count}} {{platform}} accounts connected — pick the one this post publishes as.',
      methodChange: 'Change how this post publishes',
      methodNotAllowed:
        'Not allowed for {{platform}} in this workspace — change it in Workspace Settings.',
      methodNotAllowedUnnamed:
        'Not allowed for this platform in this workspace — change it in Workspace Settings.',
      methodNoAccount:
        'No {{platform}} account is connected — this will fall back to a reminder.',
      methodNoAccountUnnamed:
        'No publishing account is connected — this will fall back to a reminder.',
      /** What each publish method does. Their names are the statuses they lead to. */
      methodHint: {
        auto: 'Ogen posts it for you at the scheduled time.',
        manual:
          'Ogen reminds you at the scheduled time — you post it yourself.',
      },
    },
    /** The Overview tab's sections, and its one-line summaries of the rest. */
    overview: {
      publishing: 'Publishing',
      health: 'Health',
      quality: 'Quality',
      notes: 'Notes',
      sources: 'Sources',
      writing: 'Writing',
      /** The tooltip on a line that opens another tab. */
      open: 'Open {{tab}}',
      moreChecks_one: 'and {{count}} more',
      moreChecks_other: 'and {{count}} more',
      moreNotes_one: 'and {{count}} more note',
      moreNotes_other: 'and {{count}} more notes',
      /** The Quality section's one row. */
      score: 'Score',
      notAssessed: 'Not assessed yet',
      /** A note with no title, where its title would be the row's label. */
      note: 'Note',
      /** The Sources section's one row: what is attached to the post. */
      attached: 'Attached',
      sourceCount_one: '{{count}} source',
      sourceCount_other: '{{count}} sources',
      noSources: 'No sources',
      notGrounded: 'Not grounded — written from general knowledge',
      /** A failing check as one sentence (`CheckProblem` in lib/postValidation). */
      problems: {
        platform: 'Pick a platform.',
        postType: 'Pick a post type.',
        videoUnsupported:
          'This post type needs video, which the platform doesn’t publish.',
        videoTitle: 'The video needs a title.',
        titleOver_one: 'The title is {{count}} character over.',
        titleOver_other: 'The title is {{count}} characters over.',
        copy: 'The post needs copy.',
        copyEmpty: 'There’s no copy yet.',
        lengthOver_one: 'Length is {{count}} character over.',
        lengthOver_other: 'Length is {{count}} characters over.',
        needVideo: 'The post needs a video.',
        needImage: 'The post needs an image.',
        needFile: 'The post needs a file.',
        tooFew_one: 'The post needs {{count}} more file.',
        tooFew_other: 'The post needs {{count}} more files.',
        tooMany_one: 'One file too many — the platform takes {{max}}.',
        tooMany_other: '{{count}} files too many — the platform takes {{max}}.',
        unwanted: 'This post type publishes without media.',
        wrongKind_one: '{{count}} file can’t go out with this post type.',
        wrongKind_other: '{{count}} files can’t go out with this post type.',
        altText_one: '{{count}} image has no alt text.',
        altText_other: '{{count}} images have no alt text.',
      },
    },
    /** The publishing list's date row, and what it says once it is history. */
    schedule: {
      setDate: 'Set publish date',
      pickDate: 'Select publish date',
      time: 'Publish time',
      noDateHint:
        'This post has no publish date, so it can’t be scheduled. Pick a date and time to publish it.',
      pastHint:
        'The publish date is in the past. Scheduling needs a date in the future — pick a new one.',
      unscheduling: 'Unscheduling…',
      noDate: 'No publish date set',
      autoAt: 'Auto-publishes {{when}}',
      manualAt: 'Manual publish — reminder {{when}}',
      publishedAt: 'Published {{when}}',
      published: 'Published',
      failedAt: 'Publish failed — was scheduled for {{when}}',
      failed: 'Publish failed',
      notPublishedAt: 'Not published — was planned for {{when}}',
      notPublished: 'Not published',
      plannedAt: 'Planned for {{when}}',
      notScheduled: 'Not scheduled yet',
      /** In place of a zone’s offset ("GMT+3") when the browser gives none. */
      localTime: 'local time',
    },
    checks: {
      notAssessed: 'Not assessed yet.',
      /** What each row says beside its label. */
      pickPlatform: 'Pick a platform',
      pickPostType: 'Pick a post type',
      /** `type` is the platform’s own label ("Text post"). */
      videoUnsupported:
        "{{type}} needs video, which this platform doesn't publish",
      videoTitle: '{{platform}} rejects a video with no title',
      videoTitleUnnamed: 'This platform rejects a video with no title',
      titleLength: 'Title length',
      copy: 'Copy',
      copyNeeded: 'This post type needs copy',
      copyEmpty: 'No copy yet',
      length: 'Length',
      noLimit_one: '{{formatted}} character — no limit on this platform',
      noLimit_other: '{{formatted}} characters — no limit on this platform',
      /** Files short of the post type’s minimum: of one, then of several. */
      need: {
        video: 'This post type needs a video',
        image: 'This post type needs an image',
        file: 'This post type needs a file',
      },
      needAtLeast: {
        video_one:
          'This post type needs at least {{formatted}} video — {{attached}} attached',
        video_other:
          'This post type needs at least {{formatted}} videos — {{attached}} attached',
        image_one:
          'This post type needs at least {{formatted}} image — {{attached}} attached',
        image_other:
          'This post type needs at least {{formatted}} images — {{attached}} attached',
        file_one:
          'This post type needs at least {{formatted}} file — {{attached}} attached',
        file_other:
          'This post type needs at least {{formatted}} files — {{attached}} attached',
      },
      /** `n` files, a formatted number. */
      attached: '{{n}} attached',
      noneAttached: 'None attached',
      tooManyAttached: '{{n}} attached — this platform takes {{max}}',
      unwanted: '{{n}} attached, but this post type publishes without media',
      mediaType: 'Media type',
      wrongKind_one: "{{formatted}} attachment this post type can't publish",
      wrongKind_other: "{{formatted}} attachments this post type can't publish",
      /** The label of a row whose detail is the server’s own sentence. */
      mediaRules: 'Media rules',
      described_one: 'The image is described',
      described_other: 'All {{formatted}} images are described',
      /** The post’s one image; then `formatted` of several. */
      altMissingOnly: 'The image has no alt text',
      altMissing_one: '{{formatted}} of {{total}} images has no alt text',
      altMissing_other: '{{formatted}} of {{total}} images have no alt text',
      /** Over the list: whose rules it applies, as far as they are chosen. */
      heading: {
        full: '{{platform}} {{postType}} requirements',
        platform: '{{platform}} requirements',
        generic: 'Platform requirements',
      },
      /** The one line that says how the post stands. */
      summary: {
        noPlatform: 'Select platform to see requirements',
        pending: 'Checking this post…',
        toFix_one: '{{formatted}} issue to fix',
        toFix_other: '{{formatted}} issues to fix',
        toFixAndLook_one: '{{formatted}} issue to fix, {{more}} to look at',
        toFixAndLook_other: '{{formatted}} issues to fix, {{more}} to look at',
        toLook_one: '{{formatted}} issue to look at',
        toLook_other: '{{formatted}} issues to look at',
        met: 'Post meets platform requirements',
      },
    },
    notFound: 'Post not found',
    /** The autosave’s toast. */
    saveFailed: 'Unable to save your changes',
  },

  /**
   * The card's warning mark. What is wrong is in the post itself — the mark
   * only says to go and look — so this is deliberately the whole of it.
   */
  hasProblem: 'This post has a problem',
  /** A post left outside its campaign's platforms or post types (CON-483). */
  outsideCampaign: {
    check: 'Campaign',
    platform: 'Not a platform of this campaign',
    postType: 'Not a post type of this campaign',
  },

  /**
   * The bottom bar's read-only publish status (CON-195). `when` arrives
   * already localised from `Intl.RelativeTimeFormat` ("in 2 days", "2 days
   * ago", "now"), so a translation places it rather than rebuilding it.
   *
   * Auto and manual are separate sentences on purpose: only one of them is
   * a promise that the app will publish anything. A manual post gets a
   * reminder on the date and nothing else.
   */
  publishStatus: {
    auto: 'Auto-publishing {{when}}',
    manual: 'Reminding {{when}}',
    /** The short forms, for a bar too narrow for the sentence. */
    compactNow: 'now',
    compactLate: '{{amount}} late',
  },

  /**
   * The two states a published post's permalink can be in (CON-165), on the
   * quick bar's scheduling line. Never both: pasting the URL is how the link
   * gets recorded, so a post that has one has already been asked.
   *
   * "View post" rather than "View on LinkedIn" — the line already names
   * nothing platform-specific, and the platform is stated a row below.
   */
  publishedLink: {
    view: 'View post',
    add: 'Add post link',
    /** The dialog that asks for the address, and its toasts (CON-149). */
    added: 'Post link added',
    saved: 'Post link saved',
    published: 'Post marked as published',
    publishedUnverified: 'Post marked as published, link saved unverified',
    saveFailed: 'Unable to save the link',
    publishFailed: 'Unable to mark the post as published',
    title: 'Where did you publish it?',
    addTitle: 'Add the post link',
    body: "Paste the link to the post you just published on {{platform}}. We'll check it's really there before marking this one as published — and it's what lets us track how it performs.",
    bodyUnnamed:
      "Paste the link to the post you just published. We'll check it's really there before marking this one as published — and it's what lets us track how it performs.",
    addBody:
      "Paste the link to this post on {{platform}} and we'll match it up, so its performance shows up in Ogen.",
    addBodyUnnamed:
      "Paste the link to this post and we'll match it up, so its performance shows up in Ogen.",
    field: 'Post link',
    notFound:
      "We couldn't find that post on {{platform}}. Check the link is the published post itself and try again — a just-published post can also take a moment to show up.",
    notFoundUnnamed:
      "We couldn't find that post. Check the link is the published post itself and try again — a just-published post can also take a moment to show up.",
    saveUnchecked: 'Save without checking',
    publishUnchecked: 'Publish without checking',
    noLink: "I don't have the link",
    addLink: 'Add link',
    confirm: 'Confirm published',
  },

  /**
   * Thread sequences (CON-196) — a post on X or Threads that publishes as a
   * chain of connected posts rather than one.
   *
   * The vocabulary is fixed here and everything follows it. The whole thing
   * is a **thread**; each part of it is a **post**, numbered from 1, because
   * that is what each one becomes on the platform — calling them "items" or
   * "segments" would name the data structure rather than the thing the
   * reader will scroll through. Both networks use "thread" for this in their
   * own apps, so it needs no gloss on either.
   *
   * Every limit these sentences quote is per *post*, never for the thread,
   * which is the one thing about the format that surprises people.
   */
  sequence: {
    /**
     * Teaching, and only teaching — it can be dismissed for good, so nothing
     * a person needs while writing may live here (CLAUDE.md). What the body
     * actually became is the summary beside the title and the numbers down
     * the thread line, which cannot be dismissed.
     */
    explainer:
      'Each numbered part goes out as its own post, replying to the one before. Press + to add a post, or type --- on its own line to break here.',

    /**
     * One post, and therefore no rule to name: the body has no divider and
     * no blank line, or it has one and still fits. How to make a second post
     * is the Explainer's job, above — this line is a verdict.
     */
    splitSingle: 'Publishes as a single post.',
    splitPending: 'Working out how this breaks into posts…',
    /**
     * Why there is no split to report (CON-556): nothing written yet, no
     * platform to split it for, or the request failed. The last carries a
     * Retry (`retry`), and so does `splitOutdated`, said after the last split
     * that did come back.
     */
    splitEmpty: 'Write the thread, and the preview shows each post.',
    splitNoPlatform: 'Pick X or Threads to see how this splits.',
    splitFailed: "Couldn't work out how this splits.",
    splitOutdated: 'This may be out of date.',
    retry: 'Retry',
    /** The media picker's toast when moving a file fails. */
    moveFailed: "Couldn't move this file to another post.",
    /**
     * A thread's type on a calendar card or a list row, with how many posts
     * it publishes as (CON-556). `type` is the platform's own label, `n` a
     * formatted number.
     */
    typeWithCount: '{{type}} · {{n}}',
    /**
     * The editor's thread line (CON-584): each post numbered down a line, its
     * counts and actions under it. `n`, `total`, `length` and `limit` arrive
     * formatted; `words` is the post's last words before a suggested cut.
     */
    line: {
      count: '{{length}} / {{limit}}',
      countNoLimit: '{{length}} characters',
      images_one: '{{formatted}} image',
      images_other: '{{formatted}} images',
      videos_one: '{{formatted}} video',
      videos_other: '{{formatted}} videos',
      aria: 'Post {{n}} of {{total}}, {{length}} of {{limit}} characters',
      ariaNoLimit: 'Post {{n}} of {{total}}, {{length}} characters',
      /** A post the server has not counted yet — one just typed. */
      ariaNoCount: 'Post {{n}} of {{total}}',
      /** Under post 1: the one most readers see. */
      shownInFeed: 'Shown in the feed',
      addMedia: 'Add media',
      moveUp: 'Move up',
      moveDown: 'Move down',
      merge: 'Merge with post {{n}}',
      addHere: 'Add a post here',
      addEnd: 'Add a post at the end',
      /** Where the server cut for length, offered as a break to keep. */
      autoBreak: 'Ogen breaks here for length',
      keepBreak: 'Keep this break',
      over_one: '{{formatted}} over the limit.',
      over_other: '{{formatted}} over the limit.',
      splitAfter: 'Split after “…{{words}}”',
      empty: 'Empty posts are left out when it publishes.',
      /** In an empty post, where its words go. */
      write: 'Write post {{n}}',
      dropRefused: 'Write something in this post first, then add its files.',
      /** A file under a post, as a screen reader hears it (CON-585). */
      file: '{{name}}, on post {{n}}. Alt+Up or Alt+Down moves it to another post.',
      image: 'Image',
    },
    /**
     * Beside the title (CON-584): what the thread publishes as. `posts` is
     * the worded count, `limit` arrives formatted.
     */
    summary: {
      posts_one: '{{formatted}} post',
      posts_other: '{{formatted}} posts',
      limit: '{{posts}} · {{platform}} · {{limit}} characters each',
      noLimit: '{{posts}} · {{platform}}',
      over_one: ' · {{formatted}} over the limit',
      over_other: ' · {{formatted}} over the limit',
    },
    /** The preview's thread, numbered and linked to the editor (CON-557). */
    preview: {
      /** Beside each post: "1/3". */
      position: '{{n}}/{{total}}',
      /** A post's name as a control: pressing it goes there in the editor. */
      select: 'Post {{n}} of {{total}} — go to it in the editor',
      tooLong: 'Too long · {{length}} / {{limit}}',
      tooLongNoLimit: 'Too long',
      tooManyImages: 'More images than one post takes',
      tooManyVideos: 'More videos than one post takes',
      runt: 'Very short — a stray break?',
      viewLabel: 'Show the thread',
      wholeThread: 'Whole thread',
      inFeed: 'In the feed',
      /** X's link under a thread's first post in a timeline. */
      showThread: 'Show this thread',
      /** Threads' count under a thread's first post. */
      replies_one: '{{formatted}} reply',
      replies_other: '{{formatted}} replies',
    },
    splitOverflow:
      'This is more than {{max}} posts. Shorten it, or publish it as more than one thread.',

    postCount_one: '{{count}} post',
    postCount_other: '{{count}} posts',

    /**
     * The row this adds to the pre-publish bar.
     *
     * Length and media are separate failures rather than one "these posts
     * have a problem", because they are separate jobs: one is rewriting a
     * message, the other is moving a file to a different one.
     */
    check: {
      label: 'Thread',
      pending: 'Checking…',
      overflow: 'More than {{max}} posts',
      /**
       * Only reachable for a body broken with dividers — where there are
       * none the split is made to fit, so nothing can come out over the
       * limit. Your breaks are kept as written, which is why this is
       * reported rather than quietly re-cut.
       */
      tooLong_one: 'Post {{positions}} is over {{limit}} characters',
      tooLong_other: 'Posts {{positions}} are over {{limit}} characters',
      /**
       * The same finding when the rule carries no positive ceiling to name
       * — never print "over 0 characters".
       */
      tooLongNoLimit_one:
        "Post {{positions}} is over the platform's length limit",
      tooLongNoLimit_other:
        "Posts {{positions}} are over the platform's length limit",
      issues_one: 'Post {{positions}} carries more media than one post takes',
      issues_other: 'Posts {{positions}} carry more media than one post takes',
      /**
       * Not a failure. A chain of one is what the platforms call a post, and
       * publishing writes it as one — so this row says what will happen
       * rather than what is wrong. `singularAs` names the format; the bare
       * one is for the rare case where nothing on the campaign fits it.
       */
      singular: 'One message, so this publishes as a single post.',
      /** `type` is the platform's own label ("Text post"), never a slug. */
      singularAs: 'One message, so this publishes as a single {{type}}.',
      /**
       * A warning, never a refusal — the platforms take a two-character
       * message, and the author may have meant it. Almost always a divider
       * typed one line early.
       */
      runts_one: 'Post {{positions}} is very short — is that a stray break?',
      runts_other:
        'Posts {{positions}} are very short — are those stray breaks?',
      /**
       * Divider lines in a post that is not a thread (CON-556): the breaks
       * would be dropped, and the ready gate refuses it
       * (`thread_breaks_in_single_post`). `makeThread` is the row's fix.
       */
      strayBreaks: "This has breaks between posts but isn't a thread.",
      makeThread: 'Make it a thread',
      /** The toast's title when the server, not this screen, found them. */
      refused: 'Not ready to publish',
      /**
       * A thread that came to one post with a divider still in it — before
       * or after all the text. Neither a thread of one nor a single post
       * publishes it.
       */
      singularBreaks:
        'There is a break with nothing on one side of it. Remove it, or write the next post.',
    },

    /**
     * The preview panel's note. It replaces a sentence that said the
     * publisher does the splitting — it does not, and never did: without
     * `threadItems` the whole body goes out as a single post.
     */
    previewNote:
      'A thread: each post below goes out separately, replying to the one before it.',
  },

  /**
   * Attaching an image from Assets to a post (CON-290). The bank copies the
   * image into the post server-side, so these are the picker's words and
   * the refusals the copy can meet.
   */
  media: {
    /** The media card's header button, and its first add tile. */
    /** A file refused before it was uploaded; the reason is the description. */
    skipped: 'File skipped',
    overCap_one: 'Only {{formatted}} file fits on this post type',
    overCap_other: 'Only {{formatted}} files fit on this post type',
    notUploaded_one: '{{formatted}} file was not uploaded.',
    notUploaded_other: '{{formatted}} files were not uploaded.',
    add: 'Add media',
    /** The add tile once something is attached. */
    addMore: 'Add more',
    fromAssets: {
      tile: 'From Assets',
      title: 'Add images from Assets',
      scopeCampaign: 'This campaign',
      scopeWorkspace: 'All assets',
      search: 'Search images',
      searchLabel: 'Search images in Assets',
      clearSearch: 'Clear search',
      room_one: 'One more image fits on this post.',
      room_other: '{{count}} more images fit on this post.',
      error: 'Unable to read Assets.',
      emptyCampaign:
        'This campaign has no images yet. Switch to All assets to choose from the whole workspace.',
      emptyWorkspace: 'There are no images in Assets yet.',
      noMatch: 'No images match that.',
      onPost: 'On this post',
      processing: 'Processing',
      failed: 'Failed',
      add: 'Add',
      addCount_one: 'Add {{count}} image',
      addCount_other: 'Add {{count}} images',
      failedToast: "Couldn't add {{title}}",
      errors: {
        locked:
          'This post is scheduled or published, so its media can no longer change.',
        gone: 'This image is no longer in Assets.',
        postGone: 'This post has been deleted.',
        noFile: 'This asset has no stored image to attach.',
      },
    },
    /** One attached file's tile in the media card. */
    tile: {
      label: 'Attachment {{index}} of {{total}}',
      labelMovable:
        'Attachment {{index}} of {{total}} — Alt+arrow keys to reorder',
      pages_one: '{{count}} page',
      pages_other: '{{count}} pages',
      pagesUnknown: '? pages',
      video: 'Video',
      noPreview: 'No preview',
      remove: 'Remove attachment',
      pdf: 'PDF · {{size}}',
    },
    /**
     * An image's accessibility description, published with it on the
     * platforms that take one. "Generated" is image-service's own text,
     * which publishes as-is until someone reads it.
     */
    altText: {
      missing: 'No alt text',
      edit: 'Edit alt text',
      view: 'View alt text',
      title: 'Alt text',
      help: 'Describe what the image shows for people using a screen reader. It publishes with the image.',
      generatedNote:
        'Ogen wrote this description from the image. It publishes as it is unless you change it — saving it, even unchanged, keeps it from being rewritten.',
      placeholder: 'e.g. A barista pouring latte art into a white cup',
      count: '{{length}} / {{limit}} characters',
      over: '{{length}} / {{limit}} characters — {{over}} over',
      save: 'Save',
      cancel: 'Cancel',
      close: 'Close',
      saveFailed: 'Unable to save alt text',
    },
    /** The card’s title, and its row among the checks. */
    title: 'Media',
    unwanted:
      'This post type publishes without media. These files stay attached — remove them, or pick a post type that uses them.',
    videoUnsupported:
      "This post type needs video, which this platform doesn't publish.",
    /** Files short of the post type’s minimum: of one, then of several. */
    need: {
      video: 'This post type needs a video before it can be published.',
      image: 'This post type needs an image before it can be published.',
      file: 'This post type needs a file before it can be published.',
    },
    needAtLeast: {
      video_one:
        'This post type needs at least {{formatted}} video before it can be published.',
      video_other:
        'This post type needs at least {{formatted}} videos before it can be published.',
      image_one:
        'This post type needs at least {{formatted}} image before it can be published.',
      image_other:
        'This post type needs at least {{formatted}} images before it can be published.',
      file_one:
        'This post type needs at least {{formatted}} file before it can be published.',
      file_other:
        'This post type needs at least {{formatted}} files before it can be published.',
    },
    /** Why a file was refused before it was uploaded: the toast under `skipped`. */
    refused: {
      unsupported: '{{name}}: only images, PDFs and video are supported',
      pdf: "{{name}}: this post type doesn't take PDFs",
      video: "{{name}}: this post type doesn't take video",
      image: "{{name}}: this post type doesn't take images",
      platformVideo: "{{name}}: this platform doesn't publish video",
      videoTooBig: '{{name}} is over the {{size}} video limit',
      tooBigFor: '{{name}} is larger than this platform allows ({{size}})',
      tooBig: '{{name}} is larger than this platform allows',
      videoFormat: "{{name}}: this platform doesn't accept {{format}} video",
      format: "{{name}}: this platform doesn't accept that format",
    },
    /** What a file may be, on the add tile’s tooltip — facts set side by side. */
    limits: {
      size: 'up to {{size}}',
      sizeWithGif: 'up to {{size}} (GIF up to {{gif}})',
      perPost: 'max {{n}} per post',
      longest: 'up to {{duration}}',
      shortest: 'at least {{duration}}',
      hours: '{{n}} h',
      seconds: '{{n}}s',
    },
    /** What a change to the files says when it fails. */
    uploadFailed: 'Unable to upload {{name}}',
    removeFailed: 'Unable to remove file',
    reorderFailed: 'Unable to reorder media',
  },

  /**
   * Why a post failed to publish (CON-200), one sentence per code the
   * publishing worker writes. Each says what went wrong and, where there is
   * one, what to do before scheduling it again.
   */
  failure: {
    noAccount:
      'No account is connected for this network, so there was nowhere to publish it. Connect one, then schedule it again.',
    chooseAccount:
      'More than one account is connected for this network and none was chosen. Choose one, then schedule it again.',
    accountGone:
      'The account chosen for this post is no longer connected. Choose another, then schedule it again.',
    accountMismatch:
      'The account chosen for this post belongs to a different network. Choose one for this network, then schedule it again.',
    duplicate:
      'Identical content was already submitted in the last 24 hours, so the publishing service refused it. Change the wording, then schedule it again.',
    rejected: 'The publishing service refused this post. It said:',
    rejectedAlone: 'The publishing service refused this post.',
    retryRejected:
      'The publishing service refused to submit this post again. It said:',
    retryRejectedAlone:
      'The publishing service refused to submit this post again.',
    networkRefused: 'The network refused this post when it came to publish.',
    partial: 'This post only partly published, so it is marked as failed.',
    noPlatform: 'This post had no network set, so it could not be published.',
    unsupported:
      'This network can’t be published to automatically. Publish it by hand instead.',
    notSetUp: 'Automatic publishing isn’t set up for this workspace yet.',
    unknown: 'Publishing failed. The server said:',
    unknownAlone:
      'Publishing failed for a reason this version of the app doesn’t recognise.',
  },

  /**
   * What a post writes from. The same control renders as the card under the
   * copy and as a section in the settings rail, so the two empty states are
   * one idea at two lengths — the card can afford to explain what the list
   * is for, the rail cannot.
   */
  sources: {
    attachFailed: {
      title: 'Unable to add this to the post',
      body: 'The document was saved but the post is not reading from it.',
    },
    detachFailed: {
      title: 'Unable to remove this from the post',
      body: 'The post is still reading from that document.',
    },
    heading: 'Sources',
    /** The rail section's title. Its capitals are the copy, as everywhere. */
    sectionTitle: 'SOURCES',
    add: 'Add a source',
    fromBank: 'Choose from content bank',
    upload: 'Upload files',
    webPage: 'Add a web page',
    emptyCard:
      'This post writes from the campaign brief alone. Add the documents it should also draw on — the assistant reads exactly what is listed here.',
    emptyRail: 'Nothing yet — this post writes from the campaign brief alone.',
    /**
     * The same fact with nothing to do about it. Deliberately present
     * tense: a scheduled post has not gone out yet, so the past tense would
     * be wrong for half the statuses this is shown in.
     */
    emptyLocked: 'This post writes from the campaign brief alone.',
    /** An id whose document has not arrived in this tab yet. */
    loading: 'Loading…',
    /**
     * The one fact about a source nobody can infer from its title: a
     * document retrieval skips is sitting in the list doing nothing.
     */
    unreadable: "Can't be read",
    unreadableHint:
      'Nothing was extracted from this document, so retrieval skips it.',
    reading: 'Still reading',
    remove: 'Remove {{title}} from this post',
    /** The modal that picks documents for the post. */
    picker: {
      title: 'Choose from the content bank',
      explainer:
        'The post writes from what you pick here, and so does its assistant. Anything chosen also joins the campaign.',
      search: 'Search documents',
      searchLabel: 'Search the content bank',
      error: 'Unable to read the content bank.',
      noMatch: 'No documents match that',
      empty: 'There is nothing in the content bank yet',
      addCount: 'Add ({{n}})',
      alreadyAdded: 'Already added',
    },
  },

  /**
   * Why a post is read-only (CON-251). One sentence per locked status,
   * never a shared one: they differ by whether there is a way back, and
   * that difference is the whole of what the reader needs.
   *
   * `scheduled` names the way out, because there is one and a screen that
   * hid it would read as broken. `published` deliberately offers none —
   * the post is on the network, and editing here would change our record
   * of it rather than the thing itself.
   */
  locked: {
    scheduled: 'This post is scheduled. Unschedule it to make changes.',
    /** A scheduled post's lock, with when it goes out (CON-585). */
    scheduledAt: 'Scheduled for {{when}}. Unschedule to edit.',
    published:
      'This post is published — what is here is the record of what went out.',
  },

  /**
   * The post's own numbers, and the three answers that are not numbers.
   *
   * Each names what is true rather than what is missing. "No analytics" would
   * cover all three and explain none: one has an action behind it, one is a
   * clock, and one is a fact about the deployment that no reader can act on.
   */
  performance: {
    title: 'Analytics',
    unlinked: {
      body: 'Nothing links this post to what was published. It went out by hand, so we have no way to find it on the platform and no figures for it. Adding the post link connects the two — from then on it is measured like any other.',
      action: 'Add post link',
    },
    waiting: {
      body: 'Numbers are on their way. This post has gone out and the first figures have not come back yet. They usually arrive within a few hours; this will fill in on its own.',
    },
    unavailable: {
      body: 'Analytics is not switched on for this deployment, so no figures are collected for published posts.',
    },
    error: {
      body: "This post's figures could not be loaded.",
    },
  },

  /**
   * The CON-85 score, where it shares a line with the platform checks and
   * where it stands alone in the rail.
   *
   * The score survives a lock and the offer to re-take it does not: an
   * assessment costs a model call, and on a submitted post it would be paid
   * for a verdict about text nobody can act on without unscheduling first.
   * What a stored score gains instead is meaning — its "assessed at" stamp
   * can no longer drift out of date behind an edit.
   */
  quality: {
    /**
     * The three bands, in flat words with no praise or alarm in them — the
     * score is advisory, and copy that congratulated or scolded would make an
     * opinion sound like a result.
     */
    bands: {
      strong: 'Good',
      workable: 'Workable',
      weak: 'Weak',
    },
    score: 'Post quality {{score}}',
    assess: 'Assess quality',
    reassess: 'Re-assess',
    assessing: 'Assessing…',
    neverScored: 'This post was never scored.',
    scoringIsForDrafts: 'Scoring is for a post you can still change.',

    /**
     * The rubric's names as a user reads them (CON-440). "Correctness" and
     * "Delivery" are the API's keys; the panel says Accuracy and Channel fit.
     */
    dimensions: {
      correctness: 'Accuracy',
      clarity: 'Clarity',
      engagement: 'Engagement',
      delivery: 'Channel fit',
    },
    outOfTen: '/10',

    /**
     * The lines beside and under the overall (CON-440). The `<strong>` is
     * the previous run's score.
     */
    summary: {
      upFrom: 'Up from <strong>{{score}}</strong> before your edits',
      downFrom: 'Down from <strong>{{score}}</strong> before your edits',
      sameAs: 'The same as before your edits',
      weighsMost: '{{dimension}} weighs most for this format.',
    },

    /** The four dimensions drawn as a square web (CON-440). */
    radar: {
      writing: 'The writing',
      channel: 'Fit for {{platform}}',
      channelGeneric: 'Fit for the channel',
      /** The chart's accessible name: every score, then the lowest. */
      scores: '{{scores}}.',
      scoreItem: '{{dimension}} {{score}}',
      lowest: '{{dimension}} is lowest.',
      corner: '{{dimension}}: {{score}} out of 10. Show why.',
      legendNow: 'This run',
      legendBefore: 'Before your edits',
      legendGood: '8+ is good',
    },

    /** The ⓘ pop-over beside the radar. */
    guide: {
      open: 'How to read the radar',
      title: 'Reading the radar',
      close: 'Close',
      ringsTitle: 'Rings at 5 and 8',
      ringsBody: 'Inside 5 is weak, 5–7 workable, 8+ good.',
      halvesTitle: 'Two halves',
      halvesBody: 'Left: the writing. Right: fit for {{platform}}.',
      halvesBodyGeneric: 'Left: the writing. Right: fit for the channel.',
      linesTitle: 'Solid and dashed',
      linesBody: 'Solid is this run. Dashed is the run before your edits.',
      cornersTitle: 'Corners',
      cornersBody:
        'Name, score and change since last run. Click one to see its verdict.',
      zoneTitle: 'Shaded edge',
      zoneBody: 'Scores of 8 and up land here.',
    },

    /** Every suggestion in one list, most severe first. */
    fixFirst: {
      title: 'Fix first',
      order: 'Highest impact first',
      none: 'No suggestions on this run.',
      /** The span has changed since the run (CON-441); nothing knows yet whether it is fixed. */
      edited: 'Edited',
      /** In place of the quote when the span is most of the post, so nothing is marked. */
      wholePost: 'The whole post <muted>· not marked in the text</muted>',
      /** Read out when a suggestion is chosen and its span marked in the post. */
      announce: 'Highlighted in the post: {{span}}',
      announceWhole: 'This suggestion is about the whole post.',
    },

    /** One line per dimension: the model's verdict on it. */
    reasons: {
      title: 'Why these scores',
    },

    /** The digest inside the expanded checks bar (CON-183). */
    inline: {
      /** The teaser's count line, one whole sentence per case (CON-443). */
      countNoneHigh_one: '{{count}} suggestion, not high.',
      countNoneHigh_other: '{{count}} suggestions, none high.',
      countAllHigh_one: '{{count}} suggestion, high.',
      countAllHigh_other: '{{count}} suggestions, all high.',
      countSomeHigh_one: '{{count}} suggestions, {{high}} of them high.',
      countSomeHigh_other: '{{count}} suggestions, {{high}} of them high.',
      seeAll_one: 'See the suggestion',
      seeAll_other: 'See all {{count}} suggestions',
    },

    title: 'Quality',
    inlineHeading: 'Post content quality',
    seeBreakdown: 'See the full breakdown',
    assessPost: 'Assess this post',
    reassessPost: 'Re-assess this post',
    assessingPost: 'Assessing this post…',
    scored: 'Scored',
    scoredAt: 'Scored {{when}}',
    scoredCached: 'Scored · unchanged since the last run',
    scoredAtCached: 'Scored {{when}} · unchanged since the last run',
    captionScoped:
      "Only the text was scored. This post carries media the model can't see, so the visual is not part of the number above.",
    runFailed: "The assessment didn't finish",
    loadFailed: "Couldn't load the assessment",
    suggestionCount_one: '{{count}} suggestion',
    suggestionCount_other: '{{count}} suggestions',
    severity: {
      high: 'High',
      medium: 'Medium',
      low: 'Low',
    },

    /**
     * What started the stored score, when it wasn't the author (CON-438).
     * A manual run says nothing — "you asked for this" is no news.
     */
    trigger: {
      ready: 'Assessed automatically when it was marked ready',
      version: 'Assessed automatically when a version was saved',
      scheduled: 'Assessed automatically when it was scheduled',
      published: 'Assessed automatically when it was published',
    },

    /** An automatic run in progress, which no button in this tab started. */
    auto: {
      running: {
        ready: 'Assessing automatically, as the post was marked ready.',
        version: 'Assessing automatically, as a version was saved.',
        scheduled: 'Assessing automatically, as the post was scheduled.',
        published: 'Assessing automatically, as the post was published.',
      },
      runningGeneric: 'Assessing automatically.',
    },

    /**
     * The score no longer describes the post. The reasons are worded apart
     * because they behave apart: a content change is caught by the next
     * checkpoint, a context change never is — re-assessing is the only way.
     */
    stale: {
      badge: 'May be outdated',
      content:
        "The post has changed since it was scored. It's re-scored automatically at the next checkpoint, or you can re-assess now.",
      context:
        "The campaign brief, its assets or the way posts are scored have changed since this was scored. That's never re-scored automatically.",
      both: 'The post and its campaign context have both changed since this was scored. Re-assess to see where it stands now.',
      action: 'Re-assess',
    },

    /**
     * The post's `quality_reviews_per_post` allowance (CON-438). Automatic
     * and manual runs share it; an unchanged post re-assessed is free.
     * `count` is what selects the plural, so it is the number left — or,
     * in `none`, the cap.
     */
    runs: {
      left_one: '{{count}} of {{limit}} reviews left for this post',
      left_other: '{{count}} of {{limit}} reviews left for this post',
      none_one: "You've used the one review your plan allows for this post.",
      none_other:
        "You've used all {{count}} reviews your plan allows for this post.",
      noneFlat: "You've used every review your plan allows for this post.",
      noneShort: 'No reviews left',
      limitTitle: 'No reviews left for this post',
    },

    /** Everything the rail says when there is no score on screen. */
    empty: {
      unavailable: 'Scoring is switched off for this workspace.',
      unavailableHint: 'Someone with admin rights can turn it on in settings.',
      goToSettings: 'Go to workspace settings',
      broke: 'Oops, something broke.',
      loadFailed: "We couldn't fetch this post's score just now.",
      tryAgain: 'Try again',
      runFailed:
        'The assessment stopped before it finished. Nothing was saved, so running it again is safe.',
      notScored: "This post hasn't been scored yet.",
      notScoredHow:
        "Ogen reads it against the campaign brief and the channel's conventions, then scores correctness, clarity, engagement and delivery.",
      notScoredAuto:
        "It's also scored automatically once you mark it ready for publish.",
    },
    /** A run’s stages, by the names the flow gives them, and the line under them. */
    steps: {
      validateInput: 'Checking the post',
      buildContext: 'Gathering campaign context',
      evaluate: 'Scoring the four dimensions',
      validateOutput: 'Validating the result',
      composeScore: 'Composing the overall score',
      persist: 'Saving',
    },
    stepsNote:
      'Scoring runs on a small model and usually takes under a minute. You can keep editing — the run reads the post as it was when you started it.',
  },

  /**
   * The version history's first row — the live document, which is always
   * listed because a post with no snapshots has a history of one rather than
   * an empty state.
   *
   * It reads two ways. On an editable post it is a draft nobody has
   * snapshotted. On a submitted one it is the post itself: calling that a
   * "draft" that is "unsaved" describes the opposite of what happened to it.
   * The second pair goes away on its own once the server writes a version at
   * publish (CON-253) — the snapshot will match the live text and the row
   * collapses into a numbered version.
   */
  versions: {
    create: 'Create new version',
    restore: 'Restore this version',
    deleteVersion: 'Delete',
    liveDraft: 'Draft',
    liveDraftTime: 'Unsaved',
    liveDraftNote: 'Not snapshotted yet',
    liveSubmitted: 'Current text',
    liveSubmittedNote: 'Never snapshotted',
    /**
     * Who took a snapshot. `system` is the server keeping a record at a
     * lifecycle moment — marked ready, submitted, published — and its note
     * says which; the author didn't take it, so it isn't "You".
     */
    creator: {
      user: 'You',
      assistant: 'Assistant',
      system: 'Ogen',
    },
    /** The notes the server stamps on its own snapshots, in our words. */
    systemNote: {
      markedReady: 'Marked ready for publish',
      submitted: 'Submitted for scheduled publishing',
      published: 'Published',
    },
    title: 'Versions',
    number: 'Version {{n}}',
    /** The badge on the row that is the post’s own text. */
    current: 'Current',
    currentDraft: 'Current draft',
    more: 'More options for version {{n}}',
    deleteThis: 'Delete version',
    deleteConfirm:
      'Delete this snapshot? The post keeps its text — you just lose the ability to come back to this one.',
    view: 'View',
    /** A row’s button; the reader’s says which (`restore`). */
    restoreShort: 'Restore',
    back: 'Back to all versions',
    restoreHint:
      'Saved as a new version on top — nothing is overwritten, and you can come back to where you are now.',
    liveNote: 'The post as it stands — not snapshotted yet',
    empty: 'There is no text here yet.',
    notePlaceholder: 'What changed? (optional)',
    noteLabel: 'Version note',
    /** The server’s own note on a restore, and a version named inside any other. */
    restoredFrom: 'Restored from version {{n}}',
    inNote: 'version {{n}}',
    saved: 'Version saved',
    restored: 'Restored version {{n}}',
    restoredBody: 'Saved as a new version — the earlier ones are still here.',
    deleted: 'Version {{n}} deleted',
    saveFailed: 'Unable to save a version',
    restoreFailed: 'Unable to restore the version',
    deleteFailed: 'Unable to delete the version',
  },

  /**
   * "Split into a thread" (CON-558): the offer above a long post on X or
   * Threads, and the toast after it. `over` wraps the figure in <figure> so
   * the component can set it; `count`, `limit` arrive formatted there.
   */
  splitThread: {
    label: 'Too long for one post',
    over: '<figure>{{count}}</figure> characters, written for a longer format. A post on {{platform}} takes {{limit}}.',
    split: 'Split into a thread',
    rewrite: 'Rewrite as a thread',
    makes_one:
      'Splitting keeps every word and makes {{formatted}} post. You can move or remove any break.',
    makes_other:
      'Splitting keeps every word and makes {{formatted}} posts. You can move or remove any break.',
    /** Before the preview has said how many posts it makes. */
    keepsWords: 'Splitting keeps every word. You can move or remove any break.',
    tooLong:
      'This would be more than {{max}} posts, so only a rewrite will fit.',
    done_one: 'Split into {{formatted}} post at paragraphs and sentences.',
    done_other: 'Split into {{formatted}} posts at paragraphs and sentences.',
    mediaStays_one: 'The image stays on post 1.',
    mediaStays_other: 'The {{formatted}} images stay on post 1.',
    undo: 'Undo',
    undone: 'Back to a single post.',
    undoFailed: "Couldn't undo the split",
    failed: "Couldn't split this into a thread. Try again.",
    changed: 'The post changed while it was being split. Try again.',
    /** What "Rewrite as a thread" asks the assistant, in the post's thread. */
    instruction: 'Rewrite this as a thread',
  },

  /**
   * The one forward move a published post has. It is not a status change
   * (`published` has no outgoing edge) but a new post, so the label says
   * where the copy lands rather than what happens to this one.
   */
  duplicate: {
    action: 'Duplicate into draft',
    pending: 'Duplicating…',
    success: 'Draft created',
    error: "The post couldn't be duplicated. Try again.",
    /** Appended to the copy's title so the two are told apart in a list. */
    titleSuffix: '{{title}} (copy)',
    tooLong:
      "This is more than {{max}} posts, too long for one thread, so it wasn't copied.",
  },

  /**
   * The post screen's original and adaptations (CON-639). As on the
   * calendars, there is no noun for them together — never set, piece,
   * family, group or bundle; and the AI allowance is the "AI spending
   * limit", never credits. Readiness and platform counts are the
   * calendar's (`calendar.adaptations`).
   */
  adaptations: {
    strip: {
      /** The strip's `<nav>`. */
      label: 'Platforms for this post',
      adapt: 'Adapt',
      /** A tab's name: "X, thread, draft". */
      tabLabel: '{{platform}}, {{type}}, {{status}}',
      tabLabelOriginal: '{{platform}}, {{type}}, {{status}}, original',
      /** The tabs folded into one button when they don't fit. */
      platforms_one: '{{formatted}} platform',
      platforms_other: '{{formatted}} platforms',
      /** A tab's tooltip: where `n` / `p` go. */
      stepHint: 'Next or previous post',
      /** Added to a tab's name where its post is behind the original. */
      behind: 'behind the original',
    },
    /** Under an adaptation's title; `<link>` is the original. */
    adaptedFrom: 'Adapted from the <link>{{platform}}</link> original',
    section: {
      title_one: 'On {{formatted}} platform',
      title_other: 'On {{formatted}} platforms',
      thisPost: 'This post',
      noDate: 'No date',
      /** "Threads · Thread" */
      kind: '{{platform}} · {{type}}',
      threadPosts_one: '{{formatted}} post',
      threadPosts_other: '{{formatted}} posts',
      /** "Thread · 3 posts" */
      typeWithPosts: '{{type}} · {{posts}}',
      adapt: 'Adapt to another platform',
      link: 'Link a post',
      /** A row's ⋮. */
      more: 'More for the {{platform}} post',
    },
    menu: {
      makeOriginal: 'Make this the original',
      unlinkAdaptation: 'Unlink from the original',
      unlinkOriginal: 'Unlink from its adaptations',
    },
    madeOriginal: 'This is now the original',
    unlink: {
      title: 'Unlink this post?',
      body: 'It stays as a post on its own; nothing in it changes.',
      /** On an original with two or more adaptations. */
      handover: 'The {{platform}} post becomes the original.',
      confirm: 'Unlink',
    },
    behind: {
      title: 'The original changed after this was adapted',
      scheduledTitle: 'The original changed after this was scheduled',
      scheduledBody: 'Unschedule it to carry the change over.',
      /**
       * Who edited the original, when, what changed (the `What` forms) and
       * which post still says the old thing: `this`.
       */
      bodyYou:
        'You edited the {{platform}} post on {{date}}. {{this}} still says the old thing.',
      bodyYouWhat:
        'You edited the {{platform}} post on {{date}}: {{what}}. {{this}} still says the old thing.',
      bodyMember:
        '{{name}} edited the {{platform}} post on {{date}}. {{this}} still says the old thing.',
      bodyMemberWhat:
        '{{name}} edited the {{platform}} post on {{date}}: {{what}}. {{this}} still says the old thing.',
      bodyNobody:
        'The {{platform}} post was edited on {{date}}. {{this}} still says the old thing.',
      bodyNobodyWhat:
        'The {{platform}} post was edited on {{date}}: {{what}}. {{this}} still says the old thing.',
      what: {
        added: 'the {{ordinal}} paragraph is new',
        changed: 'the {{ordinal}} paragraph changed',
        addedAt: 'paragraph {{n}} is new',
        changedAt: 'paragraph {{n}} changed',
        removed: 'a paragraph was removed',
        many_one: '{{formatted}} paragraph changed',
        many_other: '{{formatted}} paragraphs changed',
      },
      ordinal: {
        first: 'first',
        second: 'second',
        third: 'third',
        fourth: 'fourth',
        fifth: 'fifth',
      },
      this: {
        thread: 'This {{platform}} thread',
        carousel: 'This {{platform}} carousel',
        'text-post': 'This {{platform}} text post',
        'image-post': 'This {{platform}} image post',
        'link-post': 'This {{platform}} link post',
        video: 'This {{platform}} video',
        reel: 'This {{platform}} reel',
        short: 'This {{platform}} short',
        story: 'This {{platform}} story',
        album: 'This {{platform}} album',
        article: 'This {{platform}} article',
        post: 'This {{platform}} post',
      },
      carry: 'Carry the change over',
      carrying: 'Carrying over…',
      carried: 'Carried over. Check it reads right.',
      undo: 'Undo',
      show: 'Show what changed',
      diffTitle: 'In the original since this was adapted',
      diffFailed: 'Couldn’t load the changes.',
      retry: 'Try again',
      keep: 'Keep as it is',
      kept: 'Kept as it is',
      wentOut: 'It went out meanwhile; published posts are left as they are.',
    },
    adapt: {
      button: 'Adapt',
      header: 'Adapt into a new draft',
      several: 'Several platforms…',
      unlinked: 'Duplicate without linking',
      already: 'Already adapted',
      created: 'Adaptation created',
      toPinterest: 'Adapt to Pinterest',
    },
    dialog: {
      title: 'Adapt to other platforms',
      subtitle:
        'From the {{platform}} original, “{{title}}”. Each new post is a draft adapted from it.',
      accounts: 'Accounts',
      how: 'How',
      when: 'When',
      /** An account row: "LinkedIn · Marta Kovalenko". */
      account: '{{platform}} · {{account}}',
      /** A row's type dropdown, by its account. */
      typeFor: 'Type for {{platform}} · {{account}}',
      /** Beside a row's type: what the dry run says it resolves to instead. */
      resolvesTo: 'Goes out as {{type}}',
      rewrite: 'Write each one for its platform',
      rewriteHint:
        'The assistant adapts length, tone and format, and splits threads. Uses AI credits.',
      copy: 'Copy the text as it is',
      copyHint:
        'Splits into a thread where the platform needs it, like Duplicate does today.',
      emptyBody: 'Nothing to write from yet',
      spread: 'Spread after the original',
      spreadLine: '{{from}} → {{to}}',
      spreadPending: 'One a day after the original',
      sameTime: 'Same time as the original',
      unscheduled: 'Leave unscheduled',
      noDate: 'The original has no date yet',
      create_one: 'Create {{formatted}} draft',
      create_other: 'Create {{formatted}} drafts',
      writing_one: 'Writing {{formatted}} draft…',
      writing_other: 'Writing {{formatted}} drafts…',
      copying: 'Copying…',
      done_one: '{{formatted}} draft created',
      done_other: '{{formatted}} drafts created',
      retry_one: 'Try {{formatted}} again',
      retry_other: 'Try {{formatted}} again',
      created: 'Created',
      open: 'Open',
      max: 'Up to 8 at a time',
      none: 'Every connected account on this campaign’s platforms already has an adaptation.',
      noneLink: 'Settings › Platforms',
      /** Why a row wasn't made, by the server's code. */
      failed: {
        account_already_in_piece: 'Already adapted',
        usage_limit_exceeded: 'AI spending limit reached',
        writer_failed: 'Couldn’t write this one',
        timeout: 'Took too long',
        internal: 'Something went wrong',
        account_unavailable: 'Reconnect this account first',
        invalid_platform: 'Not available for this campaign',
        invalid_post_type: 'Not available for this campaign',
      },
    },
    link: {
      title: 'Link a post',
      subtitle:
        'For a post written separately that carries the same message. It becomes an adaptation of this one; nothing in it changes.',
      subtitleAdaptation:
        'For a post written separately that carries the same message. It becomes an adaptation of the {{platform}} original; nothing in it changes.',
      search: 'Search posts in {{campaign}}',
      suggested: 'Looks like the same message',
      others: 'Other posts',
      reason: {
        same_idea: 'same idea',
        same_title: 'same title',
        similar_title: 'similar title',
        similar_opening: 'similar opening',
      },
      inOther: 'Already an adaptation of another post. Unlink it there first.',
      hasOwn: 'Already has its own adaptations.',
      button_one: 'Link {{formatted}} post',
      button_other: 'Link {{formatted}} posts',
      done_one: '{{formatted}} post linked',
      done_other: '{{formatted}} posts linked',
      empty: 'No other posts in this campaign yet.',
      noMatch: 'No posts match “{{query}}”.',
      differentCampaign: 'Only posts in this campaign can be linked.',
      inAnother:
        'That post is already an adaptation of another post. Unlink it there first.',
    },
    errors: {
      gone: 'That post no longer exists.',
      limitAdapt:
        'Your workspace has reached its AI spending limit, so Ogen can’t write these now. Copy the text as it is instead.',
      limitCarry:
        'Your workspace has reached its AI spending limit, so Ogen can’t carry the change over now.',
      noTargets: 'Pick at least one account.',
      makeOriginal: 'Couldn’t make this the original. Try again.',
      unlink: 'Couldn’t unlink the post. Try again.',
      link: 'Couldn’t link the posts. Try again.',
      adapt: 'Couldn’t adapt the post. Try again.',
      carry: 'Couldn’t carry the change over. Try again.',
      keep: 'Couldn’t keep it as it is. Try again.',
    },
  },

  /**
   * A post's first comment (CON-361) — text posted under the live post, with
   * it or a few minutes after it publishes.
   */
  firstComment: {
    heading: 'First comment',
    helper:
      'Great for links — LinkedIn and Instagram favour posts without links in the caption.',
    add: 'Add first comment',
    remove: 'Remove',
    fieldLabel: 'First comment',
    placeholder: 'A link, a source, or the rest of the story',
    delayLabel: 'Post it',
    delay: {
      now: 'Immediately — with the post',
      minutes_one: '{{count}} min after publish',
      minutes_other: '{{count}} min after publish',
    },
    accountNote: 'Ogen posts it from the account this post goes out on.',
    /** The platform and post type a comment cannot go out on. */
    target: '{{platform}} ({{type}})',
    unsupported:
      '{{target}} doesn’t take a first comment, so this post can’t go out with one. Remove it or pick another platform or post type.',
    check: {
      label: 'First comment',
      unsupported: 'Not supported on {{target}}',
      within: '{{length}} / {{limit}} characters',
      over: '{{length}} / {{limit}} characters — {{over}} over',
    },
    blocker: {
      over: 'Shorten the first comment to {{limit}} characters',
      unsupported: 'Remove the first comment — {{target}} doesn’t take one',
    },
    /** Under a locked comment: when it was set to go out. */
    timing: {
      withPost: 'With the post',
      after_one: '{{count}} min after publish',
      after_other: '{{count}} min after publish',
    },
    /**
     * The line beside the heading once the post has left drafting, one per
     * `first_comment_status` — plus the two plans a scheduled post shows
     * before there is any status at all.
     */
    status: {
      withPost: 'Goes out with the post',
      afterPublish_one: 'Posts ~{{count}} min after publish',
      afterPublish_other: 'Posts ~{{count}} min after publish',
      postingIn_one: 'Posting in ~{{count}} min',
      postingIn_other: 'Posting in ~{{count}} min',
      postingNow: 'Posting now',
      delegated: 'Sent with the post',
      posted: 'Posted · {{at}}',
      postedUndated: 'Posted',
      failed: 'Not posted: {{error}}',
      failedPermission: 'Not posted: the account isn’t allowed to comment.',
      failedUnexplained: 'Not posted',
      reconnect: 'Reconnect account',
      skipped: 'Not posted — the post didn’t publish',
    },
  },

  /**
   * The post's notes (CON-188) — draft theses the content plan captured,
   * prompts the assistant wrote, and anything typed by hand.
   */
  notes: {
    heading: 'Notes',
    add: 'Add note',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit note',

    titlePlaceholder: 'Title (optional)',
    titleLabel: 'Note title',
    bodyPlaceholder: 'What should this post remember?',
    bodyLabel: 'Note',

    deleteConfirm: 'Delete this note? There is no way to get it back.',

    /**
     * Has to be said on the card: queries get no global error toast, and a
     * post whose notes failed to load looks identical to one that has none.
     */
    loadError: "The notes couldn't be loaded. Reload the page to try again.",

    /**
     * Only the machine origins are marked. Labelling a hand-written note
     * "manual" would put a badge on the ordinary case.
     */
    origin: {
      assistant: 'Written by the post assistant',
      generated: 'Captured when this post was generated',
    },

    /**
     * What a note's type is called on screen. The API sends `draft_thesis`,
     * never a label, and `noteTypeKey` maps a type the server grew without
     * us onto `note` rather than leaking a snake_case identifier.
     */
    type: {
      note: 'Note',
      draftThesis: 'Draft thesis',
      imagePrompt: 'Image prompt',
    },
    added: 'Note added',
    deleted: 'Note deleted',
    addFailed: 'Unable to add the note',
    saveFailed: 'Unable to save the note',
    deleteFailed: 'Unable to delete the note',
  },
}

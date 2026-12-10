/**
 * Telegram channels and groups (CON-592): the bot connect, the chat rows and
 * topics, the switches, the preview, live edit and delete, and the analytics
 * that has no numbers. Behind the `telegram` flag.
 */
export const telegram = {
  chatType: {
    channel: 'Channel',
    group: 'Group',
    supergroup: 'Supergroup',
  },
  /** In place of `@handle` on a chat with no public username. */
  private: 'private',
  /** After the handle of a group: who members see as the sender. */
  postsAsBot: 'posts as Social Media Connector',
  connect: {
    title: 'Connect Telegram',
    intro:
      'Ogen posts through a bot that is an admin in your channel or group. No Telegram login.',
    step1: 'Add the bot as an admin of your channel or group',
    lookalike:
      'Shows as “Social Media Connector”. Check the exact username: lookalike bots copy the name.',
    rights:
      'In a channel, give it the Post Messages right. In a group, any admin role works. It only gets the rights you tick.',
    botFailed: 'We couldn’t load the bot’s name.',
    retry: 'Retry',
    copyBot: 'Copy',
    copyBotLabel: 'Copy the bot’s username',
    copied: 'Copied',
    openTelegram: 'Open Telegram',
    step2: 'Tell Ogen which chat it is',
    publicTitle: 'It has a public @username',
    publicBody: 'Channels and public groups. Ogen connects it straight away.',
    usernameLabel: 'Channel or group username',
    usernamePlaceholder: '@yourchannel',
    privateTitle: 'It’s private',
    privateBody:
      'No @username. You send the bot a one-time code from Telegram instead.',
    submit: 'Connect',
    next: 'Get a code',
    cancel: 'Cancel',
    back: 'Back',
    notAdmin:
      'The bot isn’t an admin in {{chat}} yet, or the chat doesn’t exist.',
    fixTitle: 'To fix it in Telegram',
    fixBody:
      'Open the chat’s settings → Administrators → Add admin → search {{bot}} → turn on Post Messages → Save. Then press Connect again.',
    invalidChat:
      'That isn’t a channel or group username. Use @name, or the chat’s t.me link.',
    failed: 'We couldn’t connect the chat. Please try again.',
    connected: '{{chat}} is connected. You’ll find it under Platform Settings.',
    code: {
      title: 'Connect a private chat',
      botAdded: 'Bot added as an admin',
      botAddedNote: 'Done in the previous step.',
      send: 'Send this code to the bot',
      copy: 'Copy code',
      howOpen: 'Open a private chat with {{bot}}.',
      howForward:
        'Forward any message from your private channel or group to the bot.',
      howSend: 'Send the code in the same chat.',
      open: 'Open {{bot}}',
      waiting: 'Waiting for the bot to get the code…',
      left: '{{time}} left',
      checkFailed: 'Couldn’t check the code just now: {{reason}}',
      checkAgain: 'Check again',
      expiredTitle: 'The code expired',
      expiredBody:
        'Codes last 15 minutes. Get a new one and send it to the bot again.',
      newCode: 'Get a new code',
      failed: 'We couldn’t start the connect. Please try again.',
    },
  },
  settings: {
    addChat: 'Add a channel or group',
    botLost: 'Bot isn’t an admin',
    fix: 'Fix',
  },
  selector: {
    pick: 'Choose a channel or group',
    channels: 'Channels',
    groups: 'Groups',
    add: 'Add a channel or group',
    botLostRow: 'bot isn’t an admin',
    groupNoticeTitle: 'Posts in groups come from the bot',
    groupNoticeBody:
      'Members see “Social Media Connector” as the sender, not {{chat}}. In channels, posts show the channel’s name.',
    topic: 'Topic',
    topicChange: 'Change the topic',
    general: 'General',
    generalSub: 'Default topic',
    recent: 'Recent topics in {{chat}}',
    /** The recent-topics lookup failed; the General topic and pasting a link still work. */
    topicsFailed: "Couldn't load the recent topics.",
    topicsRetry: 'Try again',
    topicSub: 'Topic {{id}}',
    topicName: 'Topic {{id}}',
    pasteLabel: 'Another topic: paste a link to any message in it',
    pastePlaceholder: 't.me/c/…/…/…',
    pasteHint:
      'Ogen reads topic {{id}} from the link. Telegram doesn’t let apps list topics.',
    pasteHintEmpty: 'Telegram doesn’t let apps list topics.',
    pasteInvalid: 'That link doesn’t point into a topic.',
    use: 'Use topic {{id}}',
  },
  editor: {
    titleHint: 'Only for you in Ogen. Telegram posts have no title.',
    formatting: 'Sent as Telegram formatting',
    spoiler: 'Spoiler',
    spoilerLabel: 'Hide the selection as a spoiler',
    counterText: 'Text message. With media the caption limit is {{caption}}.',
    counterCaption: 'Caption of a post with photos or videos',
    overCaptionTitle: 'Over the caption limit by {{over}}',
    overCaptionBody:
      'Telegram caps text under photos and videos at {{limit}} characters.',
    overTextTitle: 'Over Telegram’s limit by {{over}}',
    overTextBody: 'Telegram text messages take up to {{limit}} characters.',
    shorten: 'Shorten to fit',
    shortenInstruction:
      'Shorten this Telegram post to {{limit}} characters or fewer. Keep its formatting and its bold lead line.',
    textDropped: 'The text is gone',
    undo: 'Undo',
    dropText: 'Post the photos without text',
    rewrite: 'Rewrite for Telegram',
    rewriteInstruction:
      'Rewrite this post for a Telegram channel: a personal update to people who chose to follow, a bold lead line, short paragraphs, and formatting instead of hashtags.',
    writing:
      'Written for a Telegram channel: a personal update to people who chose to follow, a bold lead line, short paragraphs, no hashtags.',
  },
  options: {
    heading: 'Telegram',
    silent: 'Send silently',
    silentBody: 'Subscribers get it without a sound.',
    preview: 'Link preview',
    previewBody: 'Shows a card for the first link in the text.',
    protect: 'Protect content',
    protectBody: 'Nobody can forward or save this post.',
  },
  preview: {
    channel: 'channel',
    group: 'group',
    bot: 'bot',
    botName: 'Social Media Connector',
    topicLine: '{{chat}} · topic {{id}}',
    silent: 'Sent silently',
    spoiler: 'Spoiler',
    noteSender:
      'In a group the sender is the bot, “Social Media Connector”, with its own picture.',
    noteViews: 'Telegram shares no view counts with apps.',
  },
  checks: {
    botSender: 'Sent by the bot in groups',
    botSenderBody:
      'Members of {{chat}} see “Social Media Connector” as the sender.',
    downgraded: 'Headings become bold lines',
    downgradedBody:
      'Telegram has no headings or lists; Ogen sends them as bold text and “•”.',
    unreachable: 'The bot isn’t an admin there any more',
    unreachableBody:
      'Add it back as an admin of {{chat}}, then schedule the post again.',
  },
  live: {
    edit: 'Edit on Telegram',
    editSub: 'Change the text of the live post',
    open: 'Open on Telegram',
    delete: 'Delete from Telegram',
    deleteSub: 'Possible until {{time}}',
    deleteLate: 'Sent more than 48 hours ago — delete it in the Telegram app.',
    badge: 'Editing live post',
    noticeTitle: 'You’re editing the live post in {{chat}}',
    noticeBody:
      'Subscribers see the change with an “edited” mark. Text only: photos and videos can’t be swapped on Telegram.',
    cancel: 'Cancel',
    update: 'Update on Telegram',
    updated: 'Updated on Telegram',
    unchanged:
      'The edit didn’t reach Telegram: the text is the same as the live post.',
    empty: 'A live post can’t be left without text.',
    tooLong: 'Over the limit by {{over}}.',
    moved: 'The post changed meanwhile. Reload it and edit again.',
    failed: 'Telegram didn’t take the edit: {{reason}}',
    deleteTitle: 'Delete from Telegram?',
    deleteBody:
      'The post disappears from {{chat}} for every subscriber. Ogen keeps it here, marked “Deleted from Telegram”.',
    deleteWindowTitle: 'Only for 48 hours',
    deleteWindowBody:
      'Telegram lets the bot delete its posts for 48 hours after sending. This one can go until {{time}}.',
    keep: 'Keep it',
    confirmDelete: 'Delete from Telegram',
    deleted: 'Deleted from Telegram',
    deleteFailed: 'Telegram didn’t delete the post: {{reason}}',
    windowPassed:
      'Sent more than 48 hours ago — delete it in the Telegram app.',
  },
  duplicateChat: 'Telegram · {{chat}}',
  analytics: {
    noStats: 'Telegram doesn’t share post numbers with apps',
    noStatsBody:
      'Views, forwards and reactions are only visible in Telegram itself. Open the post there to see them. Ogen still counts it as published in your campaign and weekly report.',
    open: 'Open on Telegram',
    filterNoStats: 'no stats',
    filterNoStatsTitle: '{{platform}} shares no numbers with apps',
    totalsNote:
      'Telegram shares no numbers, so its posts count in Posts published only.',
  },
  failure: {
    retry: 'Retry',
    title: 'Telegram didn’t take this post',
    body: 'The bot isn’t an admin of {{chat}} any more: someone removed it or took away its rights.',
    step1: 'In Telegram, open {{chat}} → Administrators.',
    step2: 'Add {{bot}} back as an admin.',
    step3: 'Press Retry. Ogen checks the chat again first.',
  },
}

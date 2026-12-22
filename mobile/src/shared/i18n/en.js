// English. Every other language file must have the same keys (missing keys fall back to English).
export default {
  appName: 'Yaaro',
  tagline: 'Friends, every day.',

  // common
  ok: 'OK', cancel: 'Cancel', close: 'Close', save: 'Save', delete: 'Delete', edit: 'Edit', back: 'Back',
  search: 'Search', loading: 'Loading…', retry: 'Try again', send: 'Send', copy: 'Copy', copied: 'Copied',
  yes: 'Yes', you: 'You', someone: 'Someone', unknown: 'Unknown', language: 'Language', clearAll: 'Clear all',
  confirmDelete: 'Delete this?', failed: 'Something went wrong', done: 'Done',

  // auth
  login: 'Log in', register: 'Register', loginId: 'Email / username / mobile', password: 'Password',
  yourName: 'Your name', username: 'Username (e.g. ravi_74)', mobileOptional: 'Mobile number (optional)', email: 'Email',
  forgot: 'Forgot password?', newHere: 'New here? Register (one time only)', haveAccount: 'Already registered? Log in',
  resetSent: 'Reset link sent to {email}', enterIdFirst: 'Enter email / username / mobile first',
  newPassword: 'New password', setPassword: 'Set new password', resetDone: 'Password changed. Please log in.',
  logout: 'Log out', logoutConfirm: 'Log out?',

  // error codes from the server (e_<code>)
  e_taken: 'Username, email or mobile is already taken', e_no_account: 'No account found',
  e_invalid_credentials: 'Wrong password', e_weak_password: 'Password must be at least 8 characters',
  e_invalid_email: 'Enter a valid email', e_name_username_required: 'Enter your name and a username (min 3 characters)',
  e_too_many_requests: 'Too many attempts, please wait a few minutes',
  e_unauthorized: 'Please log in again', e_cannot_chat: "You can't message this account", e_blocked: 'This account is not available',
  e_file_too_large: 'File is too large (max 100 MB)', e_server_error: 'Server error, try again', e_network: 'No connection to the server',
  e_invalid_token: 'This reset link is invalid or expired', e_forbidden: 'Not allowed', e_not_found: 'Not found',
  e_no_close_friends: 'Add some close friends first (menu → Close friends)', e_snap_opened: 'This snap was already opened',
  e_file_type_not_allowed: 'This file type is not allowed', e_missing_fields: 'Please fill all fields',

  // navigation
  navHome: 'Home', navReels: 'Reels', navPost: 'Post', navChats: 'Chats', navProfile: 'Profile',

  // home
  yourStory: 'Your story', noPosts: 'No posts yet', noPostsHint: 'Tap ➕ Post below to add the first photo',
  noReels: 'No reels yet', noReelsHint: 'Tap ➕ above to add the first video',

  // menu
  menuEdit: '✏️ Edit profile', menuTheme: '🎨 Theme colour', menuPush: '📲 Push alerts', menuGallery: '🖼️ Gallery',
  menuDark: '🌙 Dark mode', menuDeleteMine: '🗑️ Delete my messages', menuActivity: '🔔 Activity', menuRequests: '👥 Follow requests',
  menuPrivate: '🔒 Private account: {state}', menuStoryFor: '📖 Story for: {who}', menuClose: '💚 Close friends',
  menuLimits: '🔕 Muted & restricted', menuSaved: '🔖 Saved', menuHistory: '🕘 History', menuBlocked: '🚫 Blocked accounts',
  menuData: '⬇ Download my data', menuDeactivate: '🤫 Deactivate account',
  menuDelete: '🗑️ Delete account permanently', deleteConfirm: 'Delete your account permanently? All your posts, comments and chats will be removed. This cannot be undone.',
  deletePassword: 'Enter your password to confirm', deleteBtn: 'Delete forever',
  agreePrefix: 'By signing up you agree to our', agreeSuffix: '', terms: 'Terms', privacy: 'Privacy Policy', andWord: 'and', loadMore: 'Load more',
  e_banned: 'This account has been suspended', e_bad_url: 'This file link is not allowed', menuLogout: '🚪 Logout', menuLanguage: '🌐 Language',
  on: 'On', off: 'Off', everyone: 'Everyone', closeFriendsShort: 'Close friends 💚',
  themeTitle: 'Theme colour', pushOn: 'Push alerts turned on', pushDenied: 'Notifications are blocked in your browser settings',
  deactivateConfirm: 'Deactivate your account? Logging in again will bring it back.',
  storyNowFor: 'New stories go to {who}', accountNowPrivate: 'Account is now private 🔒', accountNowPublic: 'Account is now public',

  // profile
  statPosts: 'Posts', statFollowers: 'Followers', statFollowing: 'Following', editProfile: 'Edit profile', changePhoto: 'Change photo',
  follow: 'Follow', followingBtn: 'Following', requested: 'Requested', message: 'Message', block: 'Block', unblock: 'Unblock',
  namePh: 'Name', bioPh: 'Bio', tabPosts: '▦ Posts', tabReels: '🎬 Reels', privateLocked: 'This account is private. Follow to see posts.',
  noPostsYet: 'No posts yet', blockConfirm: 'Block this account?', unfollow: 'Unfollow', removeFollower: 'Remove follower',

  // chats
  chatsTitle: 'Chats', callsTitle: 'Calls', searchUsers: '🔍 Search users', noChats: 'Follow someone to start chatting', noCalls: 'No calls yet',
  msgPh: 'Message', noMessages: 'No messages yet ❤️', today: 'Today', yesterday: 'Yesterday', typing: 'typing…', online: 'online',
  lastSeen: 'last seen {time}', edited: 'edited', searchMsgs: 'Search messages…', pinnedLabel: '📌 Pinned', snapTap: 'Tap to view',
  snapSent: 'Snap sent', snapOpened: 'Opened', saveFile: '⬇️ Save', recording: 'Recording… tap to send', micDenied: 'Microphone permission denied',
  attachTooBig: 'File is larger than {mb} MB', noChatOpen: 'Open a chat first', sendFailed: 'Send failed', unreadN: '{n} new',
  callOut: 'Outgoing', callIn: 'Incoming', callMissed: 'Missed', callDeclined: 'Declined', callCancelled: 'Cancelled',
  voiceCall: 'Voice call', videoCall: 'Video call', calling: 'Calling…', connecting: 'Connecting…', incomingVoice: '📞 Voice call — {name}',
  incomingVideo: '🎥 Video call — {name}', callBusy: 'The person is on another call', callNoAnswer: 'No answer', callPermDenied: 'Mic/Camera permission denied',

  // message menu
  mReply: '↩️ Reply', mCopy: '📋 Copy', mForward: '➤ Forward', mPin: '📌 Pin', mUnpin: '📌 Unpin', mEdit: '✏️ Edit', mDelete: '🗑️ Delete',
  forwardTo: 'Forward to…', replyingTo: 'Replying to {name}', editPrompt: 'Edit message', forwarded: 'Forwarded ✅', msgPhoto: '📷 Photo', msgVideo: '🎥 Video',
  attachFile: '📄 Attach file',
  msgAudio: '🎤 Voice message', msgFile: '📄 File', msgSnap: '📸 Snap',

  // posts / reels / stories
  captionPrompt: 'Caption (leave empty for none)', postAdded: 'Post added ✅', reelAdded: 'Reel added ✅', storyAdded: 'Story added ✅',
  chooseVideo: 'Please choose a video', choosePhotoVideo: 'Please choose a photo or video', deleteReel: 'Delete this reel?', deletePost: 'Delete this post?',
  comments: 'Comments', writeComment: 'Write a comment…', replyingToUser: 'Replying to {name}…', noComments: 'No comments yet', sentToChat: 'Sent to chat ✅',
  openChatToShare: 'Open a chat first, then share', savedToast: 'Saved 🔖', removedSaved: 'Removed from saved', storyOfName: '📖 {name}',
  report: 'Report', reportTitle: 'Report reason', rSpam: 'Spam', rAbusive: 'Abusive / hate', rNudity: 'Nudity', rScam: 'Scam / fake', rOther: 'Other',
  reportSent: 'Report sent. Thank you ✅', uploading: 'Uploading…',

  // hubs
  hubSaved: '🔖 Saved', hubHistory: '🕘 History', hubBlocked: '🚫 Blocked accounts', hubRequests: '👥 Follow requests', hubActivity: '🔔 Activity',
  hubClose: '💚 Close friends', hubLimits: '🔕 Muted & restricted', nothingSaved: 'Nothing saved yet', savedHint: 'Tap 🔖 on a post or reel', noHistory: 'No history yet',
  clearHistoryConfirm: 'Clear all history?', noBlocked: "You haven't blocked anyone", noRequests: 'No follow requests', noActivity: 'No activity yet',
  accept: 'Accept', decline: 'Decline', mute: 'Mute', unmute: 'Unmute', restrict: 'Restrict', unrestrict: 'Unrestrict', add: 'Add', remove: 'Remove',
  closeHint: 'Your close-friends stories are seen only by these people.', limitsHint: 'Muted: their posts and stories are hidden. Restricted: their comments are hidden and messages are silent.',
  gallery: 'Gallery', galAll: 'All', galPhotos: 'Photos', galVideos: 'Videos', galEmpty: 'No photos or videos in this chat yet', search_noResults: 'No results',

  // activity text
  nFollow: '{name} started following you', nRequest: '{name} requested to follow you', nAccepted: '{name} accepted your follow request',
  nLike: '{name} liked your post', nComment: '{name} commented: {text}', nReply: '{name} replied: {text}', nClike: '{name} liked your comment', nOther: '{name} sent you an update',
  nMention: '{name} mentioned you: {text}', editCaption: 'Edit caption', captionPh: 'Write a caption…', captionSaved: 'Caption updated',
  pinPost: 'Pin to profile', unpinPost: 'Unpin', pinnedToast: 'Pinned to your profile', unpinnedToast: 'Unpinned', e_too_many_pinned: 'You can pin up to 3 posts', trending: 'Trending',
  tagResults: '#{tag} · {n} results',
};

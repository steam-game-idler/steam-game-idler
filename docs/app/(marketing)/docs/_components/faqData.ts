export const faqData = [
  { section: 'General' },
  {
    question: 'Why are some games not showing up in my games list in SGI?',
    markdown:
      '**Why are some games not showing up in my games list in SGI?**\n' +
      '> There are several reasons why a game may not appear in your SGI games list:\n' +
      '> * You need to click the refresh button in the toolbar on the "Games" page to update the list\n' +
      '> * Free-to-play games only appear in your library after you\'ve launched them at least once, which grants you a license. Simply clicking "Add to library" on the store page doesn\'t grant you a license\n' +
      '> * Some demos and playtests (unvetted apps) may not show up correctly in SGI, or be able to be idled\n' +
      '> * The game may be [marked as private](https://help.steampowered.com/en/faqs/view/1150-C06F-4D62-4966) on your Steam profile\n' +
      '> * The game may have been removed from the Steam store or your license for the game may have been revoked\n' +
      '> * The game was part of a subscription service such as EA Play, and your subscription has expired\n' +
      '> * Some games may have region specific restrictions and you may not own the game in your current region\n' +
      '> * One or more of your [Steam profile privacy settings](https://steamcommunity.com/my/edit/settings) is set to private\n' +
      '>\n' +
      '> ![Profile settings](/examples/profile-settings.webp)',
  },
  {
    question:
      'Do I need to make my Steam profile and game details public for the Steam card idler to work?',
    markdown:
      '**Do I need to make my Steam profile and game details public for the Steam card idler to work?**\n' +
      '> In most cases, yes. For some features to function correctly SGI requires your Steam profile and game details to be set to public in your [Steam profile privacy settings](https://steamcommunity.com/my/edit/settings).\n' +
      '>\n' +
      '> However, providing your own Steam Web API key in [Settings → General](/docs/settings/general#steam-web-api-key) will allow you to use SGI with a private profile.\n' +
      '>\n' +
      '> ![Profile settings](/examples/profile-settings.webp)',
  },
  {
    question: 'What makes this different from other Steam tools?',
    markdown:
      '**What makes this different from other Steam tools?**\n' +
      '> Other Steam tools available today only specialize in one specific feature. Some require you to buy a subscription, download and install add-ons and plugins to gain access to other features, and even requiring you to use multiple applications.\n' +
      '>\n' +
      '> SGI streamlines this by integrating all of these features into a single free and comprehensive app with an easy-to-use interface.',
  },
  {
    question: 'Do I need an internet connection to use SGI?',
    markdown:
      '**Do I need an internet connection to use SGI?**\n' +
      "> Yes, SGI requires an active internet connection to communicate with Steam's servers for signing in, fetching games lists, idling games, managing achievements, farming trading cards, and more.",
  },
  {
    question:
      'What is the "Do you want to allow public/private networks to access this app" message when I first launched SGI?',
    markdown:
      '**What is the "Do you want to allow public/private networks to access this app" message when I first launched SGI?**\n' +
      "> SGI needs to make outbound HTTP requests to communicate with Steam's servers and check for automatic updates. For SGI to function correctly, you will need to accept this prompt.\n" +
      '>\n' +
      '> If you declined the prompt already, you will need to add SGI as an allowed app in Windows Defender Firewall:\n' +
      '>\n' +
      '> 1. Open the Windows Control Panel\n' +
      '> 2. Go to System and Security > Windows Defender Firewall\n' +
      '> 3. Click on "Allow an app or feature through Windows Defender Firewall"\n' +
      '> 4. Click "Change settings" then "Allow another app..." and then "Browse"\n' +
      '> 5. Navigate to the install directory of the app you want to add, select it, and click "Open"\n' +
      '> 6. Check the boxes for "Private" and/or "Public" networks as needed\n' +
      '> 7. Click "OK" to save the changes',
  },
  {
    question: 'Do I need administrator rights to install or update SGI?',
    markdown:
      '**Do I need administrator rights to install or update SGI?**\n' +
      '> No. On Windows, SGI installs just for your Windows account, in `%LOCALAPPDATA%\\Steam Game Idler`, so installing and updating never ask for administrator approval. Each Windows account that uses SGI installs it separately.\n' +
      '>\n' +
      '> Older versions installed to `C:\\Program Files\\Steam Game Idler`. After updating from one of those, SGI asks Windows once for permission to remove the old files. See [SGI asks to remove old files](/docs/troubleshooting/install-and-startup#remove-old-files).',
  },
  {
    question: 'Can I get banned for using a Steam idler or achievement unlocker?',
    markdown:
      '**Can I get banned for using a Steam idler or achievement unlocker?**\n' +
      '> No. Steam idlers and achievement unlockers have been around for 10+ years with no valid reports of people getting banned.\n' +
      '>\n' +
      "> SGI interacts with Steam through Valve's official Steamworks SDK ([Local Sign-in](/docs/get-started/how-to-sign-in#local-sign-in)) or the same protocol the official Steam apps use ([Steam Sign-in](/docs/get-started/how-to-sign-in#steam-sign-in)) — either way, just like normal gaming activity.",
  },
  {
    question: "What's the difference between 'Steam Sign-in' and 'Local Sign-in'?",
    markdown:
      "**What's the difference between 'Steam Sign-in' and 'Local Sign-in'?**\n" +
      '> See the full breakdown on the [How to Sign In](/docs/get-started/how-to-sign-in) page. In short: **Steam Sign-in** is the recommended method and needs no local Steam client, while **Local Sign-in** requires the Steam client to be installed, running, and signed in.',
  },
  {
    question: 'What happens if I change my Steam password while using SGI?',
    markdown:
      '**What happens if I change my Steam password while using SGI?**\n' +
      "> With **Steam Sign-in**, Steam ends SGI's session for that account. SGI stops everything running on it and shows a **Steam ended this session** prompt, so click **Sign in again**, sign back in, then restart what was running.",
  },
  {
    question: 'Is it possible to run SGI in sleep/hibernation mode?',
    markdown:
      '**Is it possible to run SGI in sleep mode?**\n' +
      '> No. Sleep and hibernation modes suspend most running processes on your computer, including SGI. This means that SGI will not be able to idle games, farm cards, or unlock achievements while your computer is in sleep or hibernation mode.\n' +
      '>\n' +
      '> However, with a little setup, you can schedule a task using Windows Task Scheduler to wake up and put your computer to sleep at specific times. This way, you can ensure that SGI is running and able to perform its functions when you need it to.',
  },
  { section: 'Farming cards' },
  {
    question: 'What are trading cards and how do they work with Steam idlers?',
    markdown:
      '**What are trading cards and how do they work with Steam idlers?**\n' +
      "> This is covered in great detail in [Steam's Trading Cards FAQ](https://steamcommunity.com/tradingcards/faq). Our Steam trading card idler automates the process of collecting these cards.",
  },
  {
    question: 'Why am I not getting any card drops with the Steam card idler?',
    markdown:
      '**Why am I not getting any card drops with the Steam card idler?**\n' +
      '> * You can only receive a limited amount of card drops per game, check "[How do I know if my games have card drops remaining?](/docs/faq#How%20do%20I%20know%20if%20my%20games%20have%20card%20drops%20remaining?:~:text=How%20do%20I%20know%20if%20my%20games%20have%20card%20drops%20remaining%3F,-Go%20to%20https)" below for more information\n' +
      '> * New accounts, accounts with recently refunded games, or accounts with [other restrictions](https://help.steampowered.com/en/faqs/view/71D3-35C2-AD96-AA3A) might experience a delay of up to 3 hours before receiving their first card drop, or even no card drops at all\n' +
      '> * You must have a stable internet connection while farming cards. If you lose connection, card drops may not be tracked correctly\n' +
      '> * Free-to-play games require you to spend at least $9 USD (or equivalent) in-game to become eligible for card drops\n' +
      "> * Games (which usually have a price) obtained for free during promotional giveaways typically won't drop cards\n" +
      '> * You need to own a license for the game on your account\n' +
      '> * You can not farm cards for family shared games\n' +
      '> * Games must not be [marked as private](https://help.steampowered.com/en/faqs/view/1150-C06F-4D62-4966)\n' +
      '> * The game may be in your [Card Farming blacklist](/docs/features/card-farming/blacklisting-games) — check the Blacklisted tab\n' +
      '> * The game may be [hidden](/docs/features/hidden-games). Hidden games are never farmed',
  },
  {
    question: 'How do I know if my games have card drops remaining?',
    markdown:
      '**How do I know if my games have card drops remaining?**\n' +
      '> 1. Go to [https://steamcommunity.com/my/badges/](https://steamcommunity.com/my/badges/)\n' +
      "> 2. Scroll down, or press `CTRL+F` to search for the game's title\n" +
      '> 3. In the top-right of the game card, you will see either `X card drops remaining` or `no card drops remaining`',
  },
  {
    question: 'How long does it take for cards to drop?',
    markdown:
      '**How long does it take for cards to drop?**\n' +
      '> Card drop timers can be different for every game. The developer sets these timers and they can vary anywhere from 10 minutes to 2 hours between drops.',
  },
  {
    question: 'Why does Card Farming need Steam Credentials?',
    markdown:
      '**Why does Card Farming need Steam Credentials?**\n' +
      '> SGI requires [Steam Credentials](/docs/steam-credentials) for the account you plan to farm cards or manage inventory on, to check card drops and access the Steam marketplace. If you used [Steam Sign-in](/docs/get-started/how-to-sign-in#steam-sign-in) on a Gamer tier account this is handled automatically — otherwise, read the [Steam Credentials](/docs/steam-credentials) page for how to add them.',
  },
  {
    question: 'Can SGI craft badges from my trading cards?',
    markdown:
      '**Can SGI craft badges from my trading cards?**\n' +
      "> Yes. Once you own a full set of a game's trading cards, its badge appears on the **Badges** tab of the [Inventory Manager](/docs/features/inventory-manager/badge-crafting). Crafting one badge at a time is free; crafting several at once with **Craft all** is part of the [Gamer tier](/pro). Crafting uses up the cards and can't be undone.",
  },
  { section: 'Idling games' },
  {
    question: 'Can I idle family shared games?',
    markdown:
      '**Can I idle family shared games?**\n' +
      '> Yes. Games shared with you through Steam Families appear in your games list alongside your own, so you can idle them, add them to Favorites and Auto-Idle, and manage their achievements.\n' +
      '>\n' +
      "> Only one person can play a shared copy at a time, and whoever started first keeps it. That includes games you own that someone in your family is borrowing. With Steam Sign-in, SGI pauses idling just that game while they play (its timer shows a pause icon) and picks it back up a few seconds after they stop, while your other games keep idling. With Local Sign-in, the game won't start idling and SGI tells you why. Shared games also don't drop trading cards, because cards only drop for the account that owns the game.",
  },
  {
    question: 'Why am I unable to idle some games?',
    markdown:
      '**Why am I unable to idle some games?**\n' +
      '> There could be several reasons why you are unable to idle certain games:\n' +
      '> * If using [Local Sign-in](/docs/get-started/how-to-sign-in#local-sign-in), the Steam client may not be running, or you may not be signed in to the correct account\n' +
      '> * Another person may be currently playing the game on your account\n' +
      '> * You may not own the game on your account\n' +
      '> * The game may be [marked as private](https://help.steampowered.com/en/faqs/view/1150-C06F-4D62-4966) on your Steam profile\n' +
      '> * Some demos and playtests may not show up correctly in SGI, or be able to be idled\n' +
      '> * Some games may have restrictions that prevent them from being idled, such as region locks or account bans\n' +
      '> * Some games may have their own third-party launcher that needs to be used to launch the game instead of the Steam client (EA, Ubisoft, etc.)\n' +
      "> * [Game Coordinator titles](/docs/get-started/how-to-sign-in#whats-different-between-the-two) (TF2, Dota 2, CS2, Left 4 Dead 2, Portal 2) don't idle correctly with Steam Sign-in — use Local Sign-in for these\n" +
      '>\n' +
      '> If using Local Sign-in, sometimes running SGI as an administrator can help resolve some issues with idling certain games.',
  },
  {
    question: 'Why is my playtime not increasing on Steam when using SGI?',
    markdown:
      '**Why is my playtime not increasing on Steam?**\n' +
      "> Playtime not being counted when idling games in SGI isn't strictly an issue with SGI, but rather, it's an issue on Steam's servers. This issue has been reported many times over the years and happens even when playing games legitimately.\n" +
      '>\n' +
      '> The Steam client also shows inconsistencies between playtime displayed in the "Library" tab versus the playtime displayed on the "Profile". Be sure to check both to see if one is showing the correct playtime.\n' +
      '>\n' +
      '> Some users have reported that simply closing the Steam client completely, or signing out and then back in can fix this inconsistency. And sometimes it resolves on its own after a few hours.\n' +
      '>\n' +
      '> While this is generally always a Steam server issue, there are some things that can affect playtime being tracked correctly:\n' +
      '> * If using Local Sign-in, the Steam client may have been closed while idling, or you may not be signed in to the correct account\n' +
      '> * You were disconnected from the internet while idling and only playtime before the disconnection was recorded\n' +
      "> * The game didn't exit properly when stopping idling. Try restarting SGI (and the Steam client, if using Local Sign-in) to resolve this issue",
  },
  {
    question: 'Can I use SGI to idle in-game items or join game servers?',
    markdown:
      '**Can I use SGI to idle in-game items or join game servers?**\n' +
      "> No. SGI cannot idle in-game items or join game servers as it doesn't run an actual instance of the game.",
  },
  {
    question: 'Can I use SGI and play Steam games at the same time?',
    markdown:
      '**Can I use SGI and play Steam games at the same time?**\n' +
      '> Yes. You can idle games with SGI while playing others.\n' +
      '>\n' +
      "> Keep in mind that Steam only allows a maximum of 32 simultaneous game instances across all of SGI's features combined (and the Steam client, if you're also playing a game through it). So, just make sure that the total number of games being idled by SGI and the game you are playing does not exceed this limit, and that you are not trying to idle the same game you are trying to play.\n" +
      '>\n' +
      '> Start games with **Play** in your Steam library while idling. See [Steam signed me out while SGI was idling](/docs/troubleshooting/idling#steam-signed-out-while-idling) for why.',
  },
  {
    question: 'Why did Steam sign me out while SGI was idling?',
    markdown:
      '**Why did Steam sign me out while SGI was idling?**\n' +
      '> Steam only lets one session on your account count as playing at a time, and SGI holds that spot while it idles. If another app, such as Wallpaper Engine, starts without going through **Play** in your Steam library, Steam may sign out the Steam client on that PC and show "This account logged in on another computer".\n' +
      '>\n' +
      '> Stop idling before you start that app, or start it with **Play** in your Steam library and choose to continue when Steam warns you. See [Steam signed me out while SGI was idling](/docs/troubleshooting/idling#steam-signed-out-while-idling) for more detail, including a warning for Local Sign-in.',
  },
  {
    question: 'How many games can SGI idle simultaneously?',
    markdown:
      '**How many games can SGI idle simultaneously?**\n' +
      '> You can idle a maximum of 32 games simultaneously, combined across manual [Playtime Booster](/docs/features/playtime-booster), [Auto-Idle](/docs/features/auto-idle), [Card Farming](/docs/features/card-farming), and the [Achievement Unlocker](/docs/features/achievement-unlocker). This limit is imposed by the Steam client.',
  },
  { section: 'Unlocking & locking achievements (auto & manual)' },
  {
    question: 'Why am I unable to unlock/lock some achievement for some games?',
    markdown:
      '**Why am I unable to unlock/lock some achievement for some games?**\n' +
      "> While most achievements for most games can be unlocked with SGI, some can't be. Some games contain `protected` achievements and statistics that can only be modified by official game servers. [Learn more](https://partner.steamgames.com/doc/features/achievements#game_server_stats:~:text=Stats%20and%20achievements%20that%20are%20settable%20by%20game%20servers%20cannot%20be%20set%20by%20clients).\n" +
      '>\n' +
      '> Additionally, some games may have removed their achievements entirely, or have other restrictions that prevent achievements from being unlocked/locked.',
  },
  {
    question:
      'Why do I see "No achievements found" and "No statistics found" on the game\'s achievement manager screen?',
    markdown:
      '**Why do I see "No achievements found" and "No statistics found" on the game\'s achievement manager screen?**\n' +
      '> * The game you are trying to view achievements for does not have any achievements\n' +
      '> * Your "Game Details" are set to private in your [Steam profile privacy settings](https://steamcommunity.com/my/edit/settings)',
  },
  {
    question: 'Will unlocking achievements affect my completion percentage on tracking sites?',
    markdown:
      '**Will unlocking achievements affect my completion percentage on tracking sites?**\n' +
      '> Yes, achievements unlocked with SGI will count toward your completion percentage on sites like Steam, TrueSteamAchievements, SteamHunters, and others that track Steam achievements.',
  },
  {
    question: "Can I unlock achievements for games I don't own?",
    markdown:
      "**Can I unlock achievements for games I don't own?**\n" +
      '> No. You can only unlock achievements for games that are owned by your Steam account. The game must be in your library.',
  },
  {
    question: 'Can I unlock achievements for family shared games?',
    markdown:
      '**Can I unlock achievements for family shared games?**\n' +
      "> Yes. Family shared games appear in your games list, so you can open them in the Achievement Manager or add them to the Achievement Unlocker. The achievements you unlock are added to your own profile, not the owner's.",
  },
  {
    question: 'Is there a way to unlock achievements in a specific order?',
    markdown:
      '**Is there a way to unlock achievements in a specific order?**\n' +
      '> By default, the automatic [Achievement Unlocker](/docs/features/achievement-unlocker) will unlock achievements in order of global completion percentage, most common first.\n' +
      '>\n' +
      '> If you need to unlock achievements in a specific order, see [Custom Order & Unlock Delay](/docs/features/achievement-unlocker/custom-order-and-unlock-delay).',
  },
  { section: 'Error messages' },
  {
    question: "Steam isn't running. Please start Steam and try again.",
    markdown:
      "**Steam isn't running. Please start Steam and try again.**\n" +
      '> This only affects accounts using [Local Sign-in](/docs/get-started/how-to-sign-in#local-sign-in), which needs the Steam client running. Start Steam, sign in to the same account you use in SGI, then try again.\n' +
      '>\n' +
      "> If you'd rather not depend on the Steam client at all, switch to [Steam Sign-in](/docs/get-started/how-to-sign-in#steam-sign-in) instead.",
  },
  {
    question:
      "Steam is open but isn't signed in yet. Sign in to Steam, or wait for it to finish starting, then try again.",
    markdown:
      "**Steam is open but isn't signed in yet. Sign in to Steam, or wait for it to finish starting, then try again.**\n" +
      "> This only affects [Local Sign-in](/docs/get-started/how-to-sign-in#local-sign-in). The Steam client is running, but it hasn't finished loading your account. Either it's still starting up, or it's sitting on its sign-in screen.\n" +
      '>\n' +
      '> SGI already waits about 20 seconds for Steam to finish starting before showing this. If you see it, make sure Steam is signed in to the same account you use in SGI and that its library has loaded, then try again.',
  },
  {
    question: "The Steam account signed in on this PC doesn't own this game.",
    markdown:
      "**The Steam account signed in on this PC doesn't own this game.**\n" +
      "> This only affects [Local Sign-in](/docs/get-started/how-to-sign-in#local-sign-in). The Steam client told SGI that the account it is signed in to doesn't own the game. The usual causes are:\n" +
      '> * The Steam client is signed in to a different account than the one you use in SGI. Switch Steam to the right account\n' +
      '> * The game was refunded, removed from your library, or is no longer shared with you through Steam Families\n' +
      '>\n' +
      '> Refresh your games list to remove games you no longer have access to.',
  },
  {
    question:
      "Steam wouldn't load this game right now. If it's shared through Steam Families, another user may be playing it. Try again once they've stopped.",
    markdown:
      "**Steam wouldn't load this game right now. If it's shared through Steam Families, another user may be playing it. Try again once they've stopped.**\n" +
      '> This only affects [Local Sign-in](/docs/get-started/how-to-sign-in#local-sign-in). Your account has access to the game, but Steam refused to start it.\n' +
      '>\n' +
      '> The usual cause is Steam Families: only one person can play a shared copy at a time, so a shared game is locked while someone else in your family is playing it. It becomes available again as soon as they stop. The [Achievement Unlocker](/docs/features/achievement-unlocker) keeps a locked game in its queue and tries it again every minute, rather than removing it.',
  },
  {
    question: 'Your Steam client is out of date. Restart Steam so it can update, then try again.',
    markdown:
      '**Your Steam client is out of date. Restart Steam so it can update, then try again.**\n' +
      '> This only affects [Local Sign-in](/docs/get-started/how-to-sign-in#local-sign-in). Your Steam client is older than the version SGI was built for. Fully exit Steam (right-click its tray icon, then **Exit**) and start it again so it installs its pending update.',
  },
  {
    question: "The update couldn't be completed. Check your internet connection and try again.",
    markdown:
      "**The update couldn't be completed. Check your internet connection and try again.**\n" +
      "> SGI couldn't download or install an update, usually because your internet connection dropped or GitHub couldn't be reached. A download that stops receiving data for 30 seconds is treated as failed rather than left running.\n" +
      '>\n' +
      '> Click **Try again** once your connection is back, or **Continue without updating** to keep using your current version. The update button stays in the titlebar so you can install it later. If it keeps failing, download the latest release from the [GitHub releases page](https://github.com/zevnda/steam-game-idler/releases).',
  },
  {
    question: "Couldn't find a local Steam installation.",
    markdown:
      "**Couldn't find a local Steam installation.**\n" +
      '> This error only appears when using [Local Sign-in](/docs/get-started/how-to-sign-in#local-sign-in):\n' +
      '> * The Steam client needs to be installed\n' +
      '> * You need to be signed in to at least one Steam account in the Steam client\n' +
      '> * SGI failed to find the install directory for Steam. Try reinstalling Steam in its default location `C:\\Program Files (x86)\\Steam`\n' +
      '>\n' +
      '> SGI will automatically search for the Steam install directory by referencing Windows registry keys. Make sure the registry keys are correct by following these steps:\n' +
      '> 1. Press `WinKey + S` to open the search bar\n' +
      '> 2. Type `Registry Editor` and press `Enter` to open the Registry Editor\n' +
      '> 3. Navigate to `HKEY_CURRENT_USER\\Software\\Valve\\Steam` and make sure the value of `SteamPath` is set to the correct path of your Steam installation\n' +
      '> 4. If the value is not set to the correct path of your Steam installation, you can manually set it by right-clicking on `SteamPath`, selecting `Modify`, and entering the correct path (e.g., `c:/program files (x86)/steam`)\n' +
      '> 5. Close the Registry Editor and restart SGI\n' +
      '>\n' +
      '> Alternatively, use [Steam Sign-in](/docs/get-started/how-to-sign-in#steam-sign-in) to skip this requirement entirely.',
  },
  {
    question: "Couldn't sign in to Steam Community. Check your cookies and try again.",
    markdown:
      "**Couldn't sign in to Steam Community. Check your cookies and try again.**\n" +
      '> * You have entered the incorrect cookies. Follow the steps found in the [Steam Credentials](/docs/steam-credentials) section\n' +
      '> * If [Family View](https://store.steampowered.com/parental/) _(parental restrictions)_ is enabled, you will see the Family View error below instead. Card Farming and Inventory Manager need it disabled\n' +
      "> * In some cases, Steam accounts might have a `steamMachineAuth` cookie that needs to be saved in SGI's settings",
  },
  {
    question: 'Your Steam Community session has expired. Please reconnect to continue.',
    markdown:
      '**Your Steam Community session has expired. Please reconnect to continue.**\n' +
      '> From time to time the cookies you supply to SGI will expire for several reasons and they will need to be updated. Follow the [Steam Credentials](/docs/steam-credentials) steps to get updated cookies.',
  },
  {
    question: 'Family View is enabled on your Steam account. Disable Family View and try again.',
    markdown:
      '**Family View is enabled on your Steam account. Disable Family View and try again.**\n' +
      "> Card Farming and Inventory Manager don't work while [Family View](https://store.steampowered.com/parental/) _(parental restrictions)_ is enabled, whichever way you sign in to SGI. Disable Family View on [Steam's Family View page](https://store.steampowered.com/parental/) (you'll need your Family View PIN), then try again. Adding cookies by hand doesn't get around it.",
  },
  {
    question: 'Please wait X seconds before fetching more item prices',
    markdown:
      '**Please wait X seconds before fetching more item prices**\n' +
      '> SGI uses an undocumented Steam API endpoint with strict rate limits to fetch item prices. To avoid being rate limited by Steam, SGI enforces a 5 second cooldown when manually fetching prices. This ensures that users have a smooth experience when fetching item prices without running into rate limit issues.',
  },
  {
    question: 'Steam is rate-limiting price lookups right now. Please try again in a moment.',
    markdown:
      '**Steam is rate-limiting price lookups right now. Please try again in a moment.**\n' +
      '> SGI uses an undocumented Steam API endpoint with strict rate limits to fetch item prices. If you encounter this message, it means that the rate limit has been exceeded while listing cards on the Steam market.\n' +
      '>\n' +
      '> Rate limit times can vary, so you may need to wait a few minutes to an hour before trying again.\n' +
      '>\n' +
      '> To avoid hitting the rate limit in the future, consider increasing the [Listing Delay](/docs/settings/inventory-manager#listing-delay) in [Settings → Inventory Manager](/docs/settings/inventory-manager).',
  },
]

# Keeping the library

This page covers adding and changing games. All of it needs the admin password: press the padlock and type it once, and that device can edit for 30 days. Pressing the open padlock in the library logs out.

## What it starts with

A new library starts with 62 classics that need only a table, a deck, some dice, a pencil, or nothing at all. Each has its rules, and the ones that keep score have [their tools](tools.md) set.

Covers for 45 of them are fetched from Wikimedia Commons in the background on that first start. A cover that can't be fetched then isn't tried again. The game keeps an icon until you give it a picture.

Change or delete any of them. An empty library is filled with the classics again the next time game-night starts.

## Adding a game

Press **+**, then **Add a game**. Only the name is needed. Saving opens the new game's page, ready for its rules.

To edit or delete a game from the library, right-click its card, or hold it on a phone.

## Its details

**Edit details** on a game's page has everything but the writing:

<img src="../img/details.png" alt="The details of Backyard Bolf, a made-up yard game: setting, complexity, players, play time, a link, two tags, a related game, its tools as JSON, and two attached files" width="560">

- **Players and play time** can have one end or both. A range typed backwards is turned round.
- **Links** go one to a line, with a name in front if you like: `Pin template | https://bolf.example/pins`.
- **Tags** are any words you want to filter by.
- **Related Games** takes names of games in the library, and suggests them as you type.
- **Tools** is covered in [Choosing a game's tools](tools.md#choosing-a-games-tools). Blank is fine for most games.
- **Pictures & Attachments** takes images, PDFs, and `.txt` and `.md` files, up to 15 MB each and 40 to a game. You can also drop files on the button.

The first picture is the game's cover. To change the cover, remove that one: the next picture takes its place.

If [ImageMagick](https://imagemagick.org) 7 is installed where game-night runs, large JPEG, PNG and WebP pictures are shrunk to 800 pixels as they're added. Without it they're kept as they are.

## Its rules

**Edit** on a game's page opens the description and the rules, with how they'll look beside what you type.

![The editor for Backyard Bolf: the rules as Markdown on the left, and on the right the same with headings, a table and a note](../img/editor.png)

They're [Markdown](https://www.markdownguide.org/basic-syntax/), with tables, and with a line break wherever you press Enter. A quote that starts with `[!NOTE]`, `[!TIP]`, `[!WARNING]` or `[!CAUTION]` is set apart in its own color. HTML is shown as text.

Nothing is saved until you press **Save**. Cancel asks first if you've changed something.

## Deleting a game

Deleting a game deletes its pictures and attachments too. It asks first, and it can't be undone.

## Importing from Steam

Press **+**, then **Import a Steam library**. It needs two things from you:

- a free [Steam Web API key](https://steamcommunity.com/dev/apikey)
- your Steam id, your vanity name, or your profile's address, with **Game details** set to public in the profile's privacy settings

You can leave out games you've played for less than some number of hours. Games already in the library, by Steam's id or by name, are skipped.

The games are added at once, as `Couch` games tagged `video-game`. Covers, descriptions, genre tags and player counts follow from the Steam store at about one game every two seconds. If game-night is stopped partway, it picks up where it left off on the next start.

The key and the id are saved in [your library's file](running.md#your-files), so the next import can leave them blank. Anyone who can read that file can read the key.

# Running it

This page covers starting game-night, the password, who can change what, keeping it running, and where your library is.

## Starting it

It needs [Bun](https://bun.sh).

```sh
git clone https://github.com/fatlard1993/game-night.git
cd game-night
bun install    # also builds the page
bun start      # http://localhost:8034
```

Three options go after `bun start`:

| Option                    | What it does                                        | Without it          |
| ------------------------- | --------------------------------------------------- | ------------------- |
| `--port 8034`, `-p`       | the port it's on                                    | `8034`              |
| `--database <file>`, `-d` | the file your library is in, made if it isn't there | `~/.gameNight.json` |
| `--password <password>`   | sets the admin password                             | the one already set |

From a phone on the same network, open the computer's name or address with the port, such as `http://192.168.1.20:8034`.

## The password

Set it once, with `--password` or in `GAME_NIGHT_PASSWORD`. It's remembered, so later starts don't need it. If you never set one, the first start makes one up and prints it that one time.

Forgotten it? Stop game-night, and start it once with a new one. A new password logs every device out.

Only a hash of it is stored. Each wrong guess from a device makes the next one slower, up to ten seconds.

## Who can change what

|                                                      | Anyone on your network | With the password |
| ---------------------------------------------------- | ---------------------- | ----------------- |
| Browse, search, read rules, open attachments         | yes                    | yes               |
| Players, teams and scores, and starting a new night  | yes                    | yes               |
| Add, edit and delete games, their pictures and files | no                     | yes               |
| Import from Steam                                    | no                     | yes               |

It listens on every address the computer has, over plain `http`, so someone on the same network could read the password as you type it. Run it on a network you trust, and don't open its port to the internet.

It answers to `localhost`, to an address, to a computer's bare name, and to names kept for private networks, such as `.local`, `.lan` and `.home.arpa`. It refuses any other name, so it won't work behind a proxy that passes on a public one such as `games.example.com`.

## Keeping it running

Start it once with a password of your own, stop it, and then:

```sh
bun run service:enable
```

That runs it in the background from login on, and restarts it if it stops: a systemd user unit on Linux, a launchd agent on a Mac. It's on port 8034 with the usual file.

| Command                   | What it does                       |
| ------------------------- | ---------------------------------- |
| `bun run service:stop`    | stops it until the next login      |
| `bun run service:start`   | starts it again                    |
| `bun run service:reload`  | restarts it                        |
| `bun run service:disable` | stops it and takes it out of login |
| `bunx vbc-service logs`   | follows what it prints             |

For another port or file, enable it with your own, the options for game-night after `--`:

```sh
bunx vbc-service enable --port 8050 -- --database /home/you/games.json
```

On a Linux computer no one logs in to, `loginctl enable-linger` keeps it running without a login.

To update it:

```sh
git pull
bun install
bun run deploy    # rebuilds the page and restarts the service
```

A Mac still running the service under its old name, `com.justfatlard.game-night`, unloads that first: `launchctl unload ~/Library/LaunchAgents/com.justfatlard.game-night.plist`.

## Your files

| File                      | What's in it                                                       |
| ------------------------- | ------------------------------------------------------------------ |
| `~/.gameNight.json`       | the games, the password's hash, and your Steam key if you gave one |
| `~/.gameNight-files/`     | pictures and attachments, a folder to a game                       |
| `~/.gameNight-table.json` | tonight's players, teams and scores                                |

With `--database`, all three are beside the file you name and start with its name. There's also a `-play.json`, where scores were kept in older versions. It's used only when there's no table file yet.

Nothing backs these up for you. Copy the first two and you have the library. Put them in place on another computer before starting game-night there, and it's the same one.

**Stop game-night before changing a file yourself.** It reads them when it starts and works from memory after that, so its next save would put back what it had.

## What it sends out

The server asks the web for two things:

- **The first start** asks Wikimedia Commons for the classics' covers. The request says it's game-night and carries its author's email address, since Wikimedia holds back requests with no one to contact.
- **A Steam import** asks Steam for your list of games, then for each game's cover and description.

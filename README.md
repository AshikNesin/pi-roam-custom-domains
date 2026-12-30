# Custom Domains

A [Pi Roam](https://pi.dev/roam) plugin that opens a different app for each domain your Pi answers on, like custom
domains on a white-labelled SaaS app.

| You open | You get |
| --- | --- |
| `https://code.example.com` | Coding |
| `https://board.example.com` | Board, or any other app you have installed |
| any other domain | the app you pick as the fallback |

![The Custom Domains settings page](docs/settings.png)

## Install

Needs Pi Roam 1.12 or newer.

```sh
pi-roam plugin install git:github.com/AshikNesin/pi-roam-custom-domains
```

Or open the **Plugins** page in Pi, choose **Add plugin** and enter
`git:github.com/AshikNesin/pi-roam-custom-domains`.

To update it later:

```sh
pi-roam plugin update git:github.com/AshikNesin/pi-roam-custom-domains
```

## Set it up

1. Point your domains at Pi through an HTTPS proxy that keeps the browser's `Host` header and passes WebSockets. Plain
   HTTP doesn't work on a custom domain, because Pi's security policy asks for HTTPS. With
   [Caddy](https://caddyserver.com/docs/quick-starts/reverse-proxy), using your Pi's port:

   ```
   code.example.com, board.example.com {
   	reverse_proxy 127.0.0.1:PORT
   }
   ```

2. Open **Global Settings → Custom Domains** and add each domain with the app it opens. This also adds the domain to
   **Public address**, without which Pi refuses it.
3. Pick an app under **Every other domain opens**.
4. Turn on **Open apps by domain**. Only an owner can, and it applies to everyone on this Pi.

Sign in once on each domain: Pi keeps a separate sign-in per domain.

## What opens

- A bare domain opens its app. If that app isn't installed or is off, the fallback app opens. If that is missing too,
  Home opens.
- A link that names an app (`?app=`) or a place still opens what it names.
- Pi's logo links to the bare domain, so on a paired domain it opens that domain's app. Home is at
  `/?app=pi.home.app`.

> [!IMPORTANT]
> Domains choose an app; they are not access control. Anyone signed in can open any app on any domain, as far as their
> role lets them.

## Who can change it

| Role | Can |
| --- | --- |
| Owner | Everything, including the **Open apps by domain** switch |
| Admin | Add, change and remove domains, and pick the fallback. Adding one needs Edit on Public address |
| Viewer | See the list |
| Agents | Nothing: they have no tool for it |

## Turn it off or remove it

Turn **Open apps by domain** off first, then turn off or remove the plugin:

```sh
pi-roam plugin remove git:github.com/AshikNesin/pi-roam-custom-domains
```

If the plugin goes while routing is still on, bare domains open the first app Pi has (Coding on a plain install).
Removing a domain here leaves it in Public address.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| Pi refuses the domain | Press **Allow** on its row, which adds it to Public address |
| The page is blank or unstyled | Check that the domain is served over HTTPS |
| **Not installed** on a row | Install that app or turn it on, or pick another |
| Every domain opens the same app | Turn on **Open apps by domain**, and check that your proxy keeps the `Host` header |

## Develop

```sh
git clone https://github.com/AshikNesin/pi-roam-custom-domains.git
cd pi-roam-custom-domains
npm install --ignore-scripts
npm run check       # types, lint and Pi's own plugin check
npm test            # server tests
npm run test:page   # browser tests: needs Chrome or Chromium (CHROMIUM_BIN names one it doesn't find)
```

To try your copy in a running Pi, run `pi-roam plugin install <folder>`, then `pi-roam apply` after each change.

The plugin's ID in Pi is `io.nesin.custom-domains`; its package is `pi-roam-custom-domains`.

## Links

- [Changelog](CHANGELOG.md)
- [Report a bug or ask for something](https://github.com/AshikNesin/pi-roam-custom-domains/issues)
- [Pi Roam](https://pi.dev/roam)

## License

[MIT](LICENSE)

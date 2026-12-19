# MRKT

A self-hosted, open-source marketing stack. Each tool lives in its own folder as a git submodule pointing at the upstream project.

| Area | Tool | Folder | Upstream | License |
| --- | --- | --- | --- | --- |
| CRM | Twenty | `crm-twenty/` | https://github.com/twentyhq/twenty | AGPL-3.0 (some files under a commercial Enterprise license) |
| Email and automation | MailCheap | `email-mailcheap/` | https://github.com/marclou/mailcheap ([mailcheap.ai](https://mailcheap.ai/)) | AGPL-3.0 |
| Website and content | Ghost | `website-ghost/` | https://github.com/TryGhost/Ghost | MIT |
| Analytics and tracking | Umami | `analytics-umami/` | https://github.com/umami-software/umami | MIT |
| SEO | OpenSEO | `seo-openseo/` | https://github.com/every-app/open-seo ([openseo.so](https://openseo.so/)) | MIT |
| Social | Postiz | `social-postiz/` | https://github.com/gitroomhq/postiz-app | AGPL-3.0 |

## Getting the code

```bash
git clone --recurse-submodules https://github.com/TayoAki/MRKT.git
```

If you already cloned without submodules:

```bash
git submodule update --init --depth 1
```

Pull the latest upstream code for every tool:

```bash
git submodule update --remote --depth 1
```

## License notes

Twenty, MailCheap and Postiz are AGPL-3.0. If you modify them and let others use them over a network, you must publish your changes under the same license. Ghost, Umami and OpenSEO are MIT.
